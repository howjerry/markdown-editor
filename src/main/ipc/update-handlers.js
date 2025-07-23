/*
---
task_id: "update-mechanism"
status: "In Progress"
next_task: "completion"
documentation_status: "In Progress"
documentation_next_task: "completion"
testing_hook: "Pending"
git_commit_hook: "Pending"
---
*/

/**
 * 更新相關的 IPC 處理器
 * 處理更新設定、狀態查詢和操作請求
 */

const path = require('path');
const { ipcMain, app } = require('electron');
const { logger } = require(path.join(__dirname, '../../shared/logger'));

/**
 * 更新 IPC 處理器類別
 */
class UpdateIPCHandlers {
  constructor(updater) {
    this.updater = updater;
    this.intelligentUpdater = updater.getIntelligentUpdater();
    this.updateHistory = [];
    
    this.registerHandlers();
  }

  /**
   * 註冊所有 IPC 處理器
   */
  registerHandlers() {
    // 切換更新器類型
    ipcMain.handle('updater-switch-type', async (event, type) => {
      return this.handleSwitchUpdaterType(type);
    });

    // 更新設定變更
    ipcMain.handle('updater-setting-changed', async (event, { key, value }) => {
      return this.handleSettingChanged(key, value);
    });

    // 立即檢查更新
    ipcMain.handle('updater-check-now', async (event) => {
      return this.handleCheckNow();
    });

    // 獲取更新狀態
    ipcMain.handle('updater-get-status', async (event) => {
      return this.handleGetStatus();
    });

    // 獲取更新歷史
    ipcMain.handle('updater-get-history', async (event) => {
      return this.handleGetHistory();
    });

    // 下載更新
    ipcMain.handle('updater-download', async (event) => {
      return this.handleDownloadUpdate();
    });

    // 安裝更新
    ipcMain.handle('updater-install', async (event) => {
      return this.handleInstallUpdate();
    });

    // 跳過版本
    ipcMain.handle('updater-skip-version', async (event, version) => {
      return this.handleSkipVersion(version);
    });

    // 重新啟動並安裝
    ipcMain.handle('updater-restart-install', async (event) => {
      return this.handleRestartAndInstall();
    });

    // 獲取發行說明
    ipcMain.handle('updater-get-release-notes', async (event, version) => {
      return this.handleGetReleaseNotes(version);
    });

    logger.info('更新 IPC 處理器已註冊');
  }

  /**
   * 處理切換更新器類型
   */
  async handleSwitchUpdaterType(type) {
    try {
      logger.info('切換更新器類型', { type });

      if (type === 'intelligent') {
        this.updater.forceIntelligentUpdater();
      } else {
        this.updater.forceLegacyUpdater();
      }

      this.addToHistory({
        action: 'switch_updater_type',
        type: type,
        timestamp: new Date().toISOString()
      });

      return { success: true };

    } catch (error) {
      logger.error('切換更新器類型失敗:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 處理設定變更
   */
  async handleSettingChanged(key, value) {
    try {
      logger.info('更新設定變更', { key, value });

      // 將設定應用到相應的更新器
      if (this.intelligentUpdater && this.intelligentUpdater.setUserPreferences) {
        const preferences = {};
        preferences[key] = value;
        this.intelligentUpdater.setUserPreferences(preferences);
      }

      // 特定設定的處理
      switch (key) {
        case 'checkInterval':
          await this.handleCheckIntervalChange(value);
          break;
        case 'autoCheck':
          await this.handleAutoCheckChange(value);
          break;
        case 'autoDownload':
          await this.handleAutoDownloadChange(value);
          break;
      }

      this.addToHistory({
        action: 'setting_changed',
        key: key,
        value: value,
        timestamp: new Date().toISOString()
      });

      return { success: true };

    } catch (error) {
      logger.error('處理設定變更失敗:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 處理檢查間隔變更
   */
  async handleCheckIntervalChange(interval) {
    const hours = this.intervalToHours(interval);
    if (hours > 0) {
      this.updater.setCheckInterval(hours);
    }
  }

  /**
   * 處理自動檢查變更
   */
  async handleAutoCheckChange(enabled) {
    if (!enabled) {
      this.updater.stopPeriodicCheck();
    } else {
      this.updater.startPeriodicCheck();
    }
  }

  /**
   * 處理自動下載變更
   */
  async handleAutoDownloadChange(enabled) {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.autoDownload = enabled;
  }

  /**
   * 處理立即檢查更新
   */
  async handleCheckNow() {
    try {
      logger.info('開始手動檢查更新');

      const result = await this.updater.checkForUpdates();
      
      this.addToHistory({
        action: 'manual_check',
        result: result ? 'update_available' : 'no_update',
        timestamp: new Date().toISOString()
      });

      return {
        success: true,
        updateAvailable: !!result,
        updateInfo: result?.updateInfo || null
      };

    } catch (error) {
      logger.error('手動檢查更新失敗:', error);
      
      this.addToHistory({
        action: 'manual_check',
        result: 'error',
        error: error.message,
        timestamp: new Date().toISOString()
      });

      return { success: false, error: error.message };
    }
  }

  /**
   * 處理獲取更新狀態
   */
  async handleGetStatus() {
    try {
      const updaterStatus = this.updater.getStatus();
      const intelligentStatus = this.intelligentUpdater?.getStatus() || {};

      return {
        success: true,
        currentVersion: app.getVersion(),
        updateState: updaterStatus.status || 'idle',
        progress: updaterStatus.progress || 0,
        updateInfo: updaterStatus.updateInfo || null,
        lastCheck: intelligentStatus.lastCheck || null,
        intelligentUpdaterEnabled: !!this.intelligentUpdater
      };

    } catch (error) {
      logger.error('獲取更新狀態失敗:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 處理獲取更新歷史
   */
  async handleGetHistory() {
    try {
      return {
        success: true,
        history: this.updateHistory.slice(-50) // 返回最近 50 筆記錄
      };

    } catch (error) {
      logger.error('獲取更新歷史失敗:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 處理下載更新
   */
  async handleDownloadUpdate() {
    try {
      logger.info('開始下載更新');

      await this.updater.downloadUpdate();
      
      this.addToHistory({
        action: 'download_start',
        timestamp: new Date().toISOString()
      });

      return { success: true };

    } catch (error) {
      logger.error('下載更新失敗:', error);
      
      this.addToHistory({
        action: 'download_error',
        error: error.message,
        timestamp: new Date().toISOString()
      });

      return { success: false, error: error.message };
    }
  }

  /**
   * 處理安裝更新
   */
  async handleInstallUpdate() {
    try {
      logger.info('開始安裝更新');

      this.addToHistory({
        action: 'install_start',
        timestamp: new Date().toISOString()
      });

      // 延遲執行以確保回應已送出
      setTimeout(() => {
        this.updater.quitAndInstall();
      }, 1000);

      return { success: true };

    } catch (error) {
      logger.error('安裝更新失敗:', error);
      
      this.addToHistory({
        action: 'install_error',
        error: error.message,
        timestamp: new Date().toISOString()
      });

      return { success: false, error: error.message };
    }
  }

  /**
   * 處理跳過版本
   */
  async handleSkipVersion(version) {
    try {
      logger.info('跳過版本', { version });

      this.updater.skipVersion?.(version);
      this.intelligentUpdater?.skipVersion?.(version);

      this.addToHistory({
        action: 'skip_version',
        version: version,
        timestamp: new Date().toISOString()
      });

      return { success: true };

    } catch (error) {
      logger.error('跳過版本失敗:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 處理重新啟動並安裝
   */
  async handleRestartAndInstall() {
    try {
      logger.info('重新啟動並安裝更新');

      this.addToHistory({
        action: 'restart_install',
        timestamp: new Date().toISOString()
      });

      // 延遲執行
      setTimeout(() => {
        this.updater.quitAndInstall();
      }, 1000);

      return { success: true };

    } catch (error) {
      logger.error('重新啟動安裝失敗:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 處理獲取發行說明
   */
  async handleGetReleaseNotes(version) {
    try {
      // 這裡可以實作從 GitHub API 或其他來源獲取發行說明
      const releaseNotes = await this.fetchReleaseNotes(version);

      return {
        success: true,
        releaseNotes: releaseNotes
      };

    } catch (error) {
      logger.error('獲取發行說明失敗:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * 從遠端獲取發行說明
   */
  async fetchReleaseNotes(version) {
    // 實作從 GitHub API 獲取發行說明的邏輯
    // 這裡先返回模擬資料
    return `## 版本 ${version}\n\n### 新功能\n- 功能改進\n- 錯誤修正\n\n### 修復\n- 修復已知問題`;
  }

  /**
   * 將間隔字串轉換為小時數
   */
  intervalToHours(interval) {
    switch (interval) {
      case 'hourly': return 1;
      case 'daily': return 24;
      case 'weekly': return 168;
      case 'manual': return 0;
      default: return 24;
    }
  }

  /**
   * 添加到歷史記錄
   */
  addToHistory(entry) {
    this.updateHistory.push(entry);
    
    // 限制歷史記錄數量
    if (this.updateHistory.length > 100) {
      this.updateHistory = this.updateHistory.slice(-50);
    }
  }

  /**
   * 清理資源
   */
  destroy() {
    // 移除所有 IPC 處理器
    ipcMain.removeHandler('updater-switch-type');
    ipcMain.removeHandler('updater-setting-changed');
    ipcMain.removeHandler('updater-check-now');
    ipcMain.removeHandler('updater-get-status');
    ipcMain.removeHandler('updater-get-history');
    ipcMain.removeHandler('updater-download');
    ipcMain.removeHandler('updater-install');
    ipcMain.removeHandler('updater-skip-version');
    ipcMain.removeHandler('updater-restart-install');
    ipcMain.removeHandler('updater-get-release-notes');

    logger.info('更新 IPC 處理器已清理');
  }
}

module.exports = UpdateIPCHandlers;