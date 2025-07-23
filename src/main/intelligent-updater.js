/**
 * 智能更新管理器
 * 提供更智能的更新策略，包括網路狀況檢測、系統資源評估等
 */

const path = require('path');
const { autoUpdater } = require('electron-updater');
const { dialog, BrowserWindow, app, net, powerMonitor } = require('electron');
const { logger } = require(path.join(__dirname, '../shared/logger'));
const { platformDetector } = require(path.join(__dirname, '../shared/platform-detector'));

// 更新策略枚舉
const UpdateStrategy = {
  IMMEDIATE: 'immediate',      // 立即更新
  SCHEDULED: 'scheduled',      // 排程更新
  MANUAL: 'manual',           // 手動更新
  POSTPONED: 'postponed'      // 延遲更新
};

// 網路類型枚舉
const NetworkType = {
  WIFI: 'wifi',
  ETHERNET: 'ethernet',
  CELLULAR: 'cellular',
  METERED: 'metered',
  UNKNOWN: 'unknown'
};

class IntelligentUpdater {
  constructor() {
    this.updateSchedule = {
      checkInterval: 24 * 60 * 60 * 1000,    // 24小時檢查一次
      downloadCondition: 'wifi',              // 僅WiFi下載
      installTiming: 'idle',                  // 閒置時安裝
      maxRetries: 3,                          // 最大重試次數
      retryDelay: 60 * 60 * 1000             // 重試間隔1小時
    };
    
    this.systemRequirements = {
      minFreeMemory: 100 * 1024 * 1024,      // 100MB
      minFreeDisk: 500 * 1024 * 1024,        // 500MB
      maxCpuUsage: 80,                        // 80% CPU使用率
      batteryThreshold: 20                    // 20% 電池電量
    };
    
    this.updateState = {
      lastCheck: null,
      postponedUntil: null,
      retryCount: 0,
      skippedVersion: null,
      userPreferences: {}
    };
    
    this.progressWindow = null;
    this.notificationQueue = [];
    
    this.initialize();
  }

  /**
   * 初始化智能更新系統
   */
  initialize() {
    logger.info('初始化智能更新系統');
    
    // 載入用戶偏好設定
    this.loadUserPreferences();
    
    // 設定事件監聽
    this.setupEventListeners();
    
    // 設定系統監控
    this.setupSystemMonitoring();
    
    // 開始智能更新檢查
    this.startIntelligentUpdateCycle();
  }

  /**
   * 載入用戶偏好設定
   */
  async loadUserPreferences() {
    try {
      // 這裡應該從設定管理器載入偏好設定
      this.updateState.userPreferences = {
        autoCheck: true,
        autoDownload: true,
        autoInstall: false,
        notifyNewVersion: true,
        downloadOnMetered: false,
        installOnBattery: false,
        skipMinorUpdates: false
      };
    } catch (error) {
      logger.error('載入更新偏好設定失敗:', error);
    }
  }

  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    // 系統電源狀態監控 (檢查方法是否可用)
    if (typeof powerMonitor.isSupported === 'function' && powerMonitor.isSupported()) {
      powerMonitor.on('on-ac', () => {
        logger.info('系統連接電源，可以進行更新');
        this.evaluateUpdateOpportunity();
      });

      powerMonitor.on('on-battery', () => {
        logger.info('系統使用電池，限制更新活動');
      });
    }

    // 應用程式閒置檢測
    powerMonitor.on('user-did-become-active', () => {
      this.lastUserActivity = Date.now();
    });

    // 網路狀態變化
    app.on('network-changed', () => {
      this.checkNetworkConditions().then(networkInfo => {
        if (networkInfo.suitable && this.hasPendingUpdate()) {
          this.evaluateUpdateOpportunity();
        }
      });
    });
  }

  /**
   * 設定系統監控
   */
  setupSystemMonitoring() {
    // 定期監控系統資源
    setInterval(async () => {
      const systemStatus = await this.getSystemStatus();
      
      if (systemStatus.suitable && this.hasPendingUpdate()) {
        this.evaluateUpdateOpportunity();
      }
    }, 5 * 60 * 1000); // 每5分鐘檢查一次
  }

  /**
   * 開始智能更新循環
   */
  startIntelligentUpdateCycle() {
    // 立即進行首次檢查
    setTimeout(() => {
      this.intelligentUpdateCheck();
    }, 5000); // 啟動5秒後檢查

    // 設定定期檢查
    setInterval(() => {
      this.intelligentUpdateCheck();
    }, this.updateSchedule.checkInterval);
  }

  /**
   * 智能更新檢查
   */
  async intelligentUpdateCheck() {
    logger.info('開始智能更新檢查');

    // 檢查是否需要檢查更新
    if (!this.shouldCheckForUpdates()) {
      logger.info('跳過更新檢查 - 條件不滿足');
      return;
    }

    try {
      // 檢查網路條件
      const networkInfo = await this.checkNetworkConditions();
      if (!networkInfo.available) {
        logger.info('網路不可用，延後更新檢查');
        return;
      }

      // 檢查系統資源
      const systemStatus = await this.getSystemStatus();
      if (!systemStatus.suitable) {
        logger.info('系統資源不足，延後更新檢查');
        return;
      }

      // 執行更新檢查
      await this.performUpdateCheck();

    } catch (error) {
      logger.error('智能更新檢查失敗:', error);
      this.scheduleRetry();
    }
  }

  /**
   * 檢查是否應該進行更新檢查
   */
  shouldCheckForUpdates() {
    // 檢查用戶偏好
    if (!this.updateState.userPreferences.autoCheck) {
      return false;
    }

    // 檢查是否被延遲
    if (this.updateState.postponedUntil && Date.now() < this.updateState.postponedUntil) {
      return false;
    }

    // 檢查上次檢查時間
    if (this.updateState.lastCheck) {
      const timeSinceLastCheck = Date.now() - this.updateState.lastCheck;
      if (timeSinceLastCheck < this.updateSchedule.checkInterval) {
        return false;
      }
    }

    return true;
  }

  /**
   * 檢查網路條件
   */
  async checkNetworkConditions() {
    return new Promise((resolve) => {
      const networkInfo = {
        available: net.isOnline(),
        type: NetworkType.UNKNOWN,
        suitable: false,
        speed: 0,
        metered: false
      };

      if (!networkInfo.available) {
        resolve(networkInfo);
        return;
      }

      // 檢測網路類型
      this.detectNetworkType().then(type => {
        networkInfo.type = type;
        networkInfo.metered = (type === NetworkType.CELLULAR);
        
        // 判斷是否適合下載
        const downloadCondition = this.updateSchedule.downloadCondition;
        
        switch (downloadCondition) {
          case 'always':
            networkInfo.suitable = true;
            break;
          case 'wifi':
            networkInfo.suitable = (type === NetworkType.WIFI || type === NetworkType.ETHERNET);
            break;
          case 'unmetered':
            networkInfo.suitable = !networkInfo.metered;
            break;
          default:
            networkInfo.suitable = networkInfo.available;
        }

        // 用戶偏好檢查
        if (networkInfo.metered && !this.updateState.userPreferences.downloadOnMetered) {
          networkInfo.suitable = false;
        }

        resolve(networkInfo);
      });
    });
  }

  /**
   * 檢測網路類型
   */
  async detectNetworkType() {
    // 這是一個簡化的網路類型檢測
    // 實際實現可能需要更複雜的邏輯或系統API調用
    
    if (platformDetector.isWindows()) {
      // Windows 可以檢查網路配置
      return NetworkType.UNKNOWN;
    } else if (platformDetector.isMacOS()) {
      // macOS 可以使用 SystemConfiguration
      return NetworkType.UNKNOWN;
    } else {
      // Linux 可以檢查 NetworkManager
      return NetworkType.UNKNOWN;
    }
  }

  /**
   * 獲取系統狀態
   */
  async getSystemStatus() {
    const systemInfo = platformDetector.getSystemInfo();
    
    const status = {
      suitable: true,
      freeMemory: systemInfo.freeMemory,
      cpuUsage: 0, // 需要實際實現CPU使用率檢測
      batteryLevel: 100, // 需要實際實現電池電量檢測
      userIdle: this.isUserIdle()
    };

    // 檢查記憶體
    if (status.freeMemory < this.systemRequirements.minFreeMemory) {
      status.suitable = false;
      logger.warn('系統記憶體不足，暫停更新');
    }

    // 檢查電池狀態
    if (platformDetector.isWindows() || platformDetector.isMacOS()) {
      const onBattery = !powerMonitor.isPluggedIn?.() ?? false;
      if (onBattery && !this.updateState.userPreferences.installOnBattery) {
        if (status.batteryLevel < this.systemRequirements.batteryThreshold) {
          status.suitable = false;
          logger.warn('電池電量不足，暫停更新');
        }
      }
    }

    return status;
  }

  /**
   * 檢查用戶是否閒置
   */
  isUserIdle() {
    if (!this.lastUserActivity) return false;
    
    const idleTime = Date.now() - this.lastUserActivity;
    const idleThreshold = 10 * 60 * 1000; // 10分鐘
    
    return idleTime > idleThreshold;
  }

  /**
   * 執行更新檢查
   */
  async performUpdateCheck() {
    logger.info('執行更新檢查');
    
    this.updateState.lastCheck = Date.now();
    
    // 使用 electron-updater 檢查更新
    try {
      const updateInfo = await autoUpdater.checkForUpdates();
      
      if (updateInfo && updateInfo.updateInfo) {
        await this.handleUpdateAvailable(updateInfo.updateInfo);
      } else {
        logger.info('沒有可用更新');
      }
    } catch (error) {
      logger.error('檢查更新失敗:', error);
      throw error;
    }
  }

  /**
   * 處理發現可用更新
   */
  async handleUpdateAvailable(updateInfo) {
    logger.info('發現可用更新:', updateInfo);

    // 檢查是否為跳過的版本
    if (this.updateState.skippedVersion === updateInfo.version) {
      logger.info('用戶已選擇跳過此版本');
      return;
    }

    // 決定更新策略
    const strategy = await this.determineUpdateStrategy(updateInfo);
    
    switch (strategy) {
      case UpdateStrategy.IMMEDIATE:
        await this.startImmediateUpdate(updateInfo);
        break;
      case UpdateStrategy.SCHEDULED:
        await this.scheduleUpdate(updateInfo);
        break;
      case UpdateStrategy.MANUAL:
        await this.promptUserForUpdate(updateInfo);
        break;
      case UpdateStrategy.POSTPONED:
        this.postponeUpdate(updateInfo);
        break;
    }
  }

  /**
   * 決定更新策略
   */
  async determineUpdateStrategy(updateInfo) {
    // 檢查是否為重大更新
    const isMajorUpdate = this.isMajorUpdate(updateInfo);
    const isSecurityUpdate = this.isSecurityUpdate(updateInfo);
    
    // 安全更新優先
    if (isSecurityUpdate) {
      return UpdateStrategy.IMMEDIATE;
    }

    // 檢查用戶偏好
    if (!this.updateState.userPreferences.autoDownload) {
      return UpdateStrategy.MANUAL;
    }

    // 檢查系統狀況
    const networkInfo = await this.checkNetworkConditions();
    const systemStatus = await this.getSystemStatus();

    if (!networkInfo.suitable || !systemStatus.suitable) {
      return UpdateStrategy.SCHEDULED;
    }

    // 重大更新需要用戶確認
    if (isMajorUpdate && !this.updateState.userPreferences.autoInstall) {
      return UpdateStrategy.MANUAL;
    }

    // 用戶閒置時自動更新
    if (systemStatus.userIdle && this.updateState.userPreferences.autoInstall) {
      return UpdateStrategy.IMMEDIATE;
    }

    return UpdateStrategy.MANUAL;
  }

  /**
   * 檢查是否為重大更新
   */
  isMajorUpdate(updateInfo) {
    const currentVersion = app.getVersion();
    const newVersion = updateInfo.version;
    
    const currentMajor = parseInt(currentVersion.split('.')[0]);
    const newMajor = parseInt(newVersion.split('.')[0]);
    
    return newMajor > currentMajor;
  }

  /**
   * 檢查是否為安全更新
   */
  isSecurityUpdate(updateInfo) {
    // 檢查更新說明中是否包含安全關鍵字
    const securityKeywords = ['security', 'vulnerability', 'cve', '安全', '漏洞', '修復'];
    const releaseNotes = (updateInfo.releaseNotes || '').toLowerCase();
    
    return securityKeywords.some(keyword => releaseNotes.includes(keyword));
  }

  /**
   * 開始立即更新
   */
  async startImmediateUpdate(updateInfo) {
    logger.info('開始立即更新');
    
    try {
      await this.downloadUpdate(updateInfo);
    } catch (error) {
      logger.error('立即更新失敗:', error);
      await this.promptUserForUpdate(updateInfo);
    }
  }

  /**
   * 下載更新
   */
  async downloadUpdate(updateInfo) {
    logger.info('開始下載更新');
    
    // 顯示下載進度視窗
    this.showProgressWindow(updateInfo);
    
    return new Promise((resolve, reject) => {
      // 監聽下載進度
      const onProgress = (progressObj) => {
        this.updateProgressWindow(progressObj);
      };
      
      // 監聽下載完成
      const onDownloaded = (info) => {
        autoUpdater.off('download-progress', onProgress);
        autoUpdater.off('update-downloaded', onDownloaded);
        autoUpdater.off('error', onError);
        
        this.hideProgressWindow();
        this.showInstallPrompt(info);
        resolve(info);
      };
      
      // 監聽下載錯誤
      const onError = (error) => {
        autoUpdater.off('download-progress', onProgress);
        autoUpdater.off('update-downloaded', onDownloaded);
        autoUpdater.off('error', onError);
        
        this.hideProgressWindow();
        reject(error);
      };
      
      autoUpdater.on('download-progress', onProgress);
      autoUpdater.on('update-downloaded', onDownloaded);
      autoUpdater.on('error', onError);
      
      // 開始下載
      autoUpdater.downloadUpdate();
    });
  }

  /**
   * 顯示進度視窗
   */
  showProgressWindow(updateInfo) {
    if (this.progressWindow) {
      this.progressWindow.focus();
      return;
    }

    this.progressWindow = new BrowserWindow({
      width: 400,
      height: 200,
      resizable: false,
      minimizable: false,
      maximizable: false,
      closable: false,
      alwaysOnTop: true,
      title: '正在更新 Markdown Editor',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    const html = this.generateProgressHTML(updateInfo);
    this.progressWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  }

  /**
   * 生成進度視窗HTML
   */
  generateProgressHTML(updateInfo) {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <title>正在更新</title>
          <style>
            body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; 
              padding: 30px; 
              text-align: center;
              background: #fff;
              margin: 0;
            }
            .progress-container { 
              margin: 20px 0; 
            }
            .progress-bar {
              width: 100%;
              height: 8px;
              background: #e0e0e0;
              border-radius: 4px;
              overflow: hidden;
            }
            .progress-fill {
              height: 100%;
              background: linear-gradient(90deg, #007AFF, #34C759);
              width: 0%;
              transition: width 0.3s ease;
            }
            .progress-text { 
              margin-top: 15px; 
              color: #666; 
              font-size: 14px;
            }
            .version-info {
              margin-bottom: 20px;
              font-size: 16px;
              color: #333;
            }
          </style>
        </head>
        <body>
          <div class="version-info">
            <strong>正在下載 Markdown Editor ${updateInfo.version}</strong>
          </div>
          <div class="progress-container">
            <div class="progress-bar">
              <div class="progress-fill" id="progress-fill"></div>
            </div>
            <div class="progress-text" id="progress-text">
              準備下載...
            </div>
          </div>
          <p style="color: #999; font-size: 12px;">
            請稍候，下載完成後將自動安裝
          </p>
        </body>
      </html>
    `;
  }

  /**
   * 更新進度視窗
   */
  updateProgressWindow(progressObj) {
    if (!this.progressWindow) return;

    const script = `
      const progressFill = document.getElementById('progress-fill');
      const progressText = document.getElementById('progress-text');
      
      if (progressFill && progressText) {
        progressFill.style.width = '${Math.round(progressObj.percent)}%';
        progressText.textContent = '${this.formatBytes(progressObj.transferred)} / ${this.formatBytes(progressObj.total)} (${Math.round(progressObj.percent)}%)';
      }
    `;

    this.progressWindow.webContents.executeJavaScript(script);
  }

  /**
   * 隱藏進度視窗
   */
  hideProgressWindow() {
    if (this.progressWindow) {
      this.progressWindow.close();
      this.progressWindow = null;
    }
  }

  /**
   * 顯示安裝提示
   */
  showInstallPrompt(updateInfo) {
    const result = dialog.showMessageBoxSync(null, {
      type: 'info',
      title: '更新已下載',
      message: `Markdown Editor ${updateInfo.version} 已下載完成`,
      detail: '點擊「立即重啟」安裝更新，或「稍後」在下次啟動時安裝。',
      buttons: ['立即重啟', '稍後安裝'],
      defaultId: 0,
      cancelId: 1
    });

    if (result === 0) {
      this.quitAndInstall();
    } else {
      logger.info('用戶選擇稍後安裝更新');
    }
  }

  /**
   * 提示用戶更新
   */
  async promptUserForUpdate(updateInfo) {
    const isMajor = this.isMajorUpdate(updateInfo);
    const isSecurity = this.isSecurityUpdate(updateInfo);
    
    let message = `發現新版本 ${updateInfo.version}`;
    let detail = '是否要下載並安裝此更新？';
    
    if (isSecurity) {
      message = `重要安全更新 ${updateInfo.version}`;
      detail = '此更新包含重要安全修復，建議立即安裝。';
    } else if (isMajor) {
      message = `重大版本更新 ${updateInfo.version}`;
      detail = '此為重大版本更新，可能包含新功能和重要改進。';
    }

    const result = dialog.showMessageBoxSync(null, {
      type: isSecurity ? 'warning' : 'info',
      title: '軟體更新',
      message,
      detail,
      buttons: ['立即更新', '稍後提醒', '跳過此版本'],
      defaultId: isSecurity ? 0 : 1,
      cancelId: 1
    });

    switch (result) {
      case 0: // 立即更新
        await this.downloadUpdate(updateInfo);
        break;
      case 1: // 稍後提醒
        this.postponeUpdate(updateInfo, 4 * 60 * 60 * 1000); // 4小時後
        break;
      case 2: // 跳過版本
        this.skipVersion(updateInfo.version);
        break;
    }
  }

  /**
   * 延遲更新
   */
  postponeUpdate(updateInfo, delay = 24 * 60 * 60 * 1000) {
    this.updateState.postponedUntil = Date.now() + delay;
    logger.info(`更新已延遲到 ${new Date(this.updateState.postponedUntil)}`);
  }

  /**
   * 跳過版本
   */
  skipVersion(version) {
    this.updateState.skippedVersion = version;
    logger.info(`已跳過版本 ${version}`);
  }

  /**
   * 退出並安裝
   */
  quitAndInstall() {
    logger.info('退出應用程式並安裝更新');
    autoUpdater.quitAndInstall();
  }

  /**
   * 檢查是否有待處理的更新
   */
  hasPendingUpdate() {
    return this.updateState.postponedUntil && Date.now() >= this.updateState.postponedUntil;
  }

  /**
   * 評估更新機會
   */
  async evaluateUpdateOpportunity() {
    if (!this.hasPendingUpdate()) return;

    const networkInfo = await this.checkNetworkConditions();
    const systemStatus = await this.getSystemStatus();

    if (networkInfo.suitable && systemStatus.suitable) {
      logger.info('系統條件滿足，繼續待處理的更新');
      this.updateState.postponedUntil = null;
      await this.intelligentUpdateCheck();
    }
  }

  /**
   * 排程重試
   */
  scheduleRetry() {
    this.updateState.retryCount++;
    
    if (this.updateState.retryCount >= this.updateSchedule.maxRetries) {
      logger.warn('達到最大重試次數，停止更新嘗試');
      return;
    }

    const delay = this.updateSchedule.retryDelay * this.updateState.retryCount;
    setTimeout(() => {
      this.intelligentUpdateCheck();
    }, delay);

    logger.info(`將在 ${delay/1000/60} 分鐘後重試更新檢查`);
  }

  /**
   * 格式化位元組大小
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * 獲取更新狀態
   */
  getStatus() {
    return {
      ...this.updateState,
      schedule: this.updateSchedule,
      requirements: this.systemRequirements
    };
  }

  /**
   * 設定用戶偏好
   */
  setUserPreferences(preferences) {
    this.updateState.userPreferences = {
      ...this.updateState.userPreferences,
      ...preferences
    };
    
    logger.info('更新偏好設定已更新', preferences);
  }

  /**
   * 重設更新狀態
   */
  reset() {
    this.updateState = {
      lastCheck: null,
      postponedUntil: null,
      retryCount: 0,
      skippedVersion: null,
      userPreferences: this.updateState.userPreferences
    };
    
    logger.info('更新狀態已重設');
  }
}

module.exports = IntelligentUpdater;