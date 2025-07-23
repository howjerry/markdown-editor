/**
 * 自動更新管理模組
 * 提供應用程式的自動更新檢查、下載和安裝功能
 * 整合智能更新器提供更好的用戶體驗
 */

const path = require('path');
const { autoUpdater } = require('electron-updater');
const { dialog, BrowserWindow, app } = require('electron');
const { logger } = require(path.join(__dirname, '../shared/logger'));
const IntelligentUpdater = require('./intelligent-updater');

// 更新狀態枚舉
const UpdateStatus = {
  IDLE: 'idle',
  CHECKING: 'checking',
  AVAILABLE: 'available',
  DOWNLOADING: 'downloading',
  DOWNLOADED: 'downloaded',
  ERROR: 'error'
};

class AutoUpdater {
  constructor() {
    this.updateCheckInterval = 24 * 60 * 60 * 1000; // 24 小時
    this.status = UpdateStatus.IDLE;
    this.downloadProgress = 0;
    this.updateInfo = null;
    this.checkTimer = null;
    
    // 初始化智能更新器
    this.intelligentUpdater = new IntelligentUpdater();
    
    // 配置更新設定
    this.configureUpdater();
  }
  
  /**
   * 配置更新器設定
   */
  configureUpdater() {
    // 設定更新來源
    if (process.env.NODE_ENV === 'development') {
      // 開發環境使用本地測試伺服器
      autoUpdater.updateConfigPath = './dev-app-update.yml';
      autoUpdater.forceDevUpdateConfig = true;
    }
    
    // 設定自動下載選項
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowPrerelease = false;
    autoUpdater.allowDowngrade = false;
    
    // 設定日誌
    autoUpdater.logger = logger;
    if (autoUpdater.logger.transports && autoUpdater.logger.transports.file) {
      autoUpdater.logger.transports.file.level = 'info';
    }
  }
  
  /**
   * 初始化自動更新
   */
  initialize() {
    logger.info('初始化自動更新系統');
    
    // 檢查是否啟用智能更新
    const useIntelligentUpdater = this.shouldUseIntelligentUpdater();
    
    if (useIntelligentUpdater) {
      logger.info('使用智能更新器');
      // 智能更新器會自行管理更新流程
      return;
    }
    
    // 使用傳統更新模式
    logger.info('使用傳統更新器');
    this.setupEventListeners();
    this.checkForUpdates();
    this.startPeriodicCheck();
  }
  
  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    // 檢查更新開始
    autoUpdater.on('checking-for-update', () => {
      logger.info('開始檢查更新');
      this.status = UpdateStatus.CHECKING;
    });
    
    // 更新可用
    autoUpdater.on('update-available', (info) => {
      logger.info('發現可用更新', info);
      this.status = UpdateStatus.AVAILABLE;
      this.updateInfo = info;
      this.showUpdateAvailableDialog(info);
    });
    
    // 無可用更新
    autoUpdater.on('update-not-available', (info) => {
      logger.info('已是最新版本', info);
      this.status = UpdateStatus.IDLE;
    });
    
    // 更新錯誤
    autoUpdater.on('error', (error) => {
      logger.error('更新錯誤', error);
      this.status = UpdateStatus.ERROR;
      this.showErrorDialog(error);
    });
    
    // 下載進度
    autoUpdater.on('download-progress', (progressObj) => {
      const logMessage = `下載速度: ${progressObj.bytesPerSecond} - 已下載 ${progressObj.percent}% (${progressObj.transferred}/${progressObj.total})`;
      logger.info(logMessage);
      this.downloadProgress = progressObj.percent;
      this.status = UpdateStatus.DOWNLOADING;
      
      // 更新進度視窗
      this.updateProgressWindow(progressObj);
    });
    
    // 更新下載完成
    autoUpdater.on('update-downloaded', (info) => {
      logger.info('更新下載完成', info);
      this.status = UpdateStatus.DOWNLOADED;
      this.showUpdateReadyDialog(info);
    });
    
    // 應用程式退出前
    app.on('before-quit-for-update', () => {
      logger.info('準備退出應用程式以進行更新');
    });
  }
  
  /**
   * 檢查更新
   */
  async checkForUpdates() {
    try {
      logger.info('手動檢查更新');
      const result = await autoUpdater.checkForUpdatesAndNotify();
      return result;
    } catch (error) {
      logger.error('檢查更新失敗', error);
      throw error;
    }
  }
  
  /**
   * 開始定期檢查更新
   */
  startPeriodicCheck() {
    // 清除現有計時器
    if (this.checkTimer) {
      clearInterval(this.checkTimer);
    }
    
    // 設定新的定期檢查
    this.checkTimer = setInterval(() => {
      this.checkForUpdates();
    }, this.updateCheckInterval);
    
    logger.info(`設定定期更新檢查，間隔: ${this.updateCheckInterval / 1000 / 60 / 60} 小時`);
  }
  
  /**
   * 停止定期檢查
   */
  stopPeriodicCheck() {
    if (this.checkTimer) {
      clearInterval(this.checkTimer);
      this.checkTimer = null;
      logger.info('停止定期更新檢查');
    }
  }
  
  /**
   * 顯示更新可用對話框
   */
  showUpdateAvailableDialog(updateInfo) {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    const releaseNotes = updateInfo.releaseNotes || '無更新說明';
    const version = updateInfo.version;
    
    const options = {
      type: 'info',
      title: '發現新版本',
      message: `新版本 ${version} 已可用，是否要下載？`,
      detail: `更新內容:\n${releaseNotes}`,
      buttons: ['立即下載', '稍後提醒', '跳過此版本'],
      defaultId: 0,
      cancelId: 1
    };
    
    dialog.showMessageBox(focusedWindow, options).then(result => {
      const { response } = result;
      
      switch (response) {
        case 0: // 立即下載
          this.downloadUpdate();
          break;
        case 1: // 稍後提醒
          logger.info('使用者選擇稍後更新');
          break;
        case 2: // 跳過此版本
          this.skipVersion(version);
          break;
      }
    });
  }
  
  /**
   * 顯示更新就緒對話框
   */
  showUpdateReadyDialog(updateInfo) {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    const version = updateInfo.version;
    
    const options = {
      type: 'info',
      title: '更新已就緒',
      message: `版本 ${version} 已下載完成，是否要立即安裝？`,
      detail: '應用程式將重新啟動以完成更新。',
      buttons: ['立即安裝', '稍後安裝'],
      defaultId: 0,
      cancelId: 1
    };
    
    dialog.showMessageBox(focusedWindow, options).then(result => {
      const { response } = result;
      
      if (response === 0) {
        this.quitAndInstall();
      } else {
        logger.info('使用者選擇稍後安裝更新');
      }
    });
  }
  
  /**
   * 顯示錯誤對話框
   */
  showErrorDialog(error) {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    
    const options = {
      type: 'error',
      title: '更新錯誤',
      message: '檢查或下載更新時發生錯誤',
      detail: error.message,
      buttons: ['確定']
    };
    
    dialog.showMessageBox(focusedWindow, options);
  }
  
  /**
   * 下載更新
   */
  async downloadUpdate() {
    try {
      logger.info('開始下載更新');
      this.showProgressWindow();
      await autoUpdater.downloadUpdate();
    } catch (error) {
      logger.error('下載更新失敗', error);
      this.hideProgressWindow();
      throw error;
    }
  }
  
  /**
   * 退出並安裝更新
   */
  quitAndInstall() {
    logger.info('退出並安裝更新');
    
    // 儲存應用程式狀態
    this.saveAppState();
    
    // 強制退出並安裝
    setImmediate(() => {
      autoUpdater.quitAndInstall(false, true);
    });
  }
  
  /**
   * 跳過指定版本
   */
  skipVersion(version) {
    logger.info(`跳過版本: ${version}`);
    // TODO: 實作版本跳過邏輯，儲存到設定中
  }
  
  /**
   * 顯示進度視窗
   */
  showProgressWindow() {
    if (this.progressWindow) {
      return;
    }
    
    this.progressWindow = new BrowserWindow({
      width: 350,
      height: 150,
      resizable: false,
      minimizable: false,
      maximizable: false,
      alwaysOnTop: true,
      frame: false,
      backgroundColor: '#fff',
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false
      }
    });
    
    // 載入進度頁面
    const progressHTML = this.getProgressHTML();
    this.progressWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(progressHTML)}`);
    
    this.progressWindow.on('closed', () => {
      this.progressWindow = null;
    });
  }
  
  /**
   * 更新進度視窗
   */
  updateProgressWindow(progressObj) {
    if (!this.progressWindow) {
      return;
    }
    
    this.progressWindow.webContents.executeJavaScript(`
      document.getElementById('progress').value = ${progressObj.percent};
      document.getElementById('percent').textContent = '${Math.round(progressObj.percent)}%';
      document.getElementById('speed').textContent = '速度: ${(progressObj.bytesPerSecond / 1024 / 1024).toFixed(2)} MB/s';
    `);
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
   * 取得進度視窗 HTML
   */
  getProgressHTML() {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body {
            margin: 0;
            padding: 20px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: #fff;
            user-select: none;
          }
          h3 {
            margin: 0 0 15px 0;
            font-size: 16px;
            font-weight: normal;
          }
          progress {
            width: 100%;
            height: 20px;
            -webkit-appearance: none;
            appearance: none;
          }
          progress::-webkit-progress-bar {
            background-color: #eee;
            border-radius: 4px;
          }
          progress::-webkit-progress-value {
            background-color: #007aff;
            border-radius: 4px;
          }
          .info {
            display: flex;
            justify-content: space-between;
            margin-top: 10px;
            font-size: 12px;
            color: #666;
          }
        </style>
      </head>
      <body>
        <h3>正在下載更新...</h3>
        <progress id="progress" max="100" value="0"></progress>
        <div class="info">
          <span id="speed">準備中...</span>
          <span id="percent">0%</span>
        </div>
      </body>
      </html>
    `;
  }
  
  /**
   * 儲存應用程式狀態
   */
  saveAppState() {
    try {
      // 通知渲染程序儲存狀態
      const windows = BrowserWindow.getAllWindows();
      windows.forEach(window => {
        window.webContents.send('app-before-update');
      });
      
      logger.info('應用程式狀態已儲存');
    } catch (error) {
      logger.error('儲存應用程式狀態失敗', error);
    }
  }
  
  /**
   * 取得更新狀態
   */
  getStatus() {
    return {
      status: this.status,
      progress: this.downloadProgress,
      updateInfo: this.updateInfo
    };
  }
  
  /**
   * 設定更新檢查間隔
   */
  setCheckInterval(hours) {
    this.updateCheckInterval = hours * 60 * 60 * 1000;
    
    // 重新啟動定期檢查
    this.stopPeriodicCheck();
    this.startPeriodicCheck();
    
    logger.info(`更新檢查間隔已設定為 ${hours} 小時`);
  }
  
  /**
   * 檢查是否應該使用智能更新器
   */
  shouldUseIntelligentUpdater() {
    // 在生產環境中優先使用智能更新器
    if (process.env.NODE_ENV === 'production') {
      return true;
    }
    
    // 開發環境中可以通過環境變數控制
    if (process.env.USE_INTELLIGENT_UPDATER === 'true') {
      return true;
    }
    
    // 預設在開發環境中使用傳統更新器以便除錯
    return false;
  }
  
  /**
   * 獲取智能更新器實例（供外部使用）
   */
  getIntelligentUpdater() {
    return this.intelligentUpdater;
  }
  
  /**
   * 強制使用智能更新器
   */
  forceIntelligentUpdater() {
    logger.info('強制切換到智能更新器');
    this.stopPeriodicCheck();
    // 智能更新器會自行初始化
  }
  
  /**
   * 強制使用傳統更新器
   */
  forceLegacyUpdater() {
    logger.info('強制切換到傳統更新器');
    this.setupEventListeners();
    this.startPeriodicCheck();
  }
}

// 建立單例實例
const updater = new AutoUpdater();

module.exports = updater;