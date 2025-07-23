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
 * 更新設定介面模組
 * 提供用戶控制自動更新行為的設定介面
 */

const path = require('path');
const { ipcRenderer } = require('electron');
const { logger } = require('../../../shared/logger');

/**
 * 更新設定管理器
 */
class UpdateSettings {
  constructor(settingsManager) {
    this.settingsManager = settingsManager;
    this.updateSettings = {};
    this.intelligentUpdaterEnabled = true;
    
    this.initializeSettings();
  }

  /**
   * 初始化設定
   */
  async initializeSettings() {
    try {
      // 載入現有設定
      this.updateSettings = await this.settingsManager.get('updates', {
        autoCheck: true,
        autoDownload: true,
        autoInstall: false,
        checkInterval: 'daily',
        downloadOnMetered: false,
        installOnBattery: false,
        notifyNewVersion: true,
        skipMinorUpdates: false,
        useIntelligentUpdater: true
      });
      
      this.intelligentUpdaterEnabled = this.updateSettings.useIntelligentUpdater;
      logger.info('更新設定已載入', this.updateSettings);
      
    } catch (error) {
      logger.error('載入更新設定失敗:', error);
    }
  }

  /**
   * 建立設定介面
   */
  createSettingsPanel() {
    const panel = document.createElement('div');
    panel.className = 'update-settings-panel';
    panel.innerHTML = this.generateSettingsHTML();
    
    this.bindEvents(panel);
    return panel;
  }

  /**
   * 生成設定介面 HTML
   */
  generateSettingsHTML() {
    return `
      <div class="settings-section">
        <h3 class="settings-title">
          <svg class="settings-icon" width="20" height="20" viewBox="0 0 24 24">
            <path fill="currentColor" d="M12 2C13.1 2 14 2.9 14 4C14 5.1 13.1 6 12 6C10.9 6 10 5.1 10 4C10 2.9 10.9 2 12 2M21 9V7L19 6.63C18.86 6.19 18.67 5.78 18.43 5.4L19.28 3.84L17.16 1.72L15.6 2.57C15.22 2.33 14.81 2.14 14.37 2L14 0H10L9.63 2C9.19 2.14 8.78 2.33 8.4 2.57L6.84 1.72L4.72 3.84L5.57 5.4C5.33 5.78 5.14 6.19 5 6.63L3 7V9L5 9.37C5.14 9.81 5.33 10.22 5.57 10.6L4.72 12.16L6.84 14.28L8.4 13.43C8.78 13.67 9.19 13.86 9.63 14L10 16H14L14.37 14C14.81 13.86 15.22 13.67 15.6 13.43L17.16 14.28L19.28 12.16L18.43 10.6C18.67 10.22 18.86 9.81 19 9.37L21 9M12 15C10.34 15 9 13.66 9 12C9 10.34 10.34 9 12 9C13.66 9 15 10.34 15 12C15 13.66 13.66 15 12 15Z"/>
          </svg>
          自動更新設定
        </h3>
        
        <!-- 更新器類型選擇 -->
        <div class="setting-group">
          <label class="setting-label">更新管理模式</label>
          <div class="radio-group">
            <label class="radio-option">
              <input type="radio" name="updater-type" value="intelligent" ${this.intelligentUpdaterEnabled ? 'checked' : ''}>
              <span class="radio-custom"></span>
              <div class="option-content">
                <strong>智能更新（推薦）</strong>
                <p>根據系統狀況和網路條件智能安排更新時機</p>
              </div>
            </label>
            <label class="radio-option">
              <input type="radio" name="updater-type" value="traditional" ${!this.intelligentUpdaterEnabled ? 'checked' : ''}>
              <span class="radio-custom"></span>
              <div class="option-content">
                <strong>傳統更新</strong>
                <p>固定時間檢查更新，適用於需要精確控制的情況</p>
              </div>
            </label>
          </div>
        </div>

        <!-- 基本更新設定 -->
        <div class="setting-group">
          <div class="setting-item">
            <label class="setting-label">
              <input type="checkbox" ${this.updateSettings.autoCheck ? 'checked' : ''} data-setting="autoCheck">
              <span class="checkbox-custom"></span>
              自動檢查更新
            </label>
            <p class="setting-description">定期檢查是否有新版本可用</p>
          </div>

          <div class="setting-item">
            <label class="setting-label">
              <input type="checkbox" ${this.updateSettings.autoDownload ? 'checked' : ''} data-setting="autoDownload">
              <span class="checkbox-custom"></span>
              自動下載更新
            </label>
            <p class="setting-description">發現新版本時自動在背景下載</p>
          </div>

          <div class="setting-item">
            <label class="setting-label">
              <input type="checkbox" ${this.updateSettings.autoInstall ? 'checked' : ''} data-setting="autoInstall">
              <span class="checkbox-custom"></span>
              自動安裝更新
            </label>
            <p class="setting-description">下載完成後自動安裝並重新啟動</p>
          </div>

          <div class="setting-item">
            <label class="setting-label">
              <input type="checkbox" ${this.updateSettings.notifyNewVersion ? 'checked' : ''} data-setting="notifyNewVersion">
              <span class="checkbox-custom"></span>
              新版本通知
            </label>
            <p class="setting-description">有新版本時顯示通知</p>
          </div>
        </div>

        <!-- 檢查頻率設定 -->
        <div class="setting-group">
          <label class="setting-label">檢查更新頻率</label>
          <select class="setting-select" data-setting="checkInterval">
            <option value="hourly" ${this.updateSettings.checkInterval === 'hourly' ? 'selected' : ''}>每小時</option>
            <option value="daily" ${this.updateSettings.checkInterval === 'daily' ? 'selected' : ''}>每日</option>
            <option value="weekly" ${this.updateSettings.checkInterval === 'weekly' ? 'selected' : ''}>每週</option>
            <option value="manual" ${this.updateSettings.checkInterval === 'manual' ? 'selected' : ''}>僅手動</option>
          </select>
        </div>

        <!-- 進階設定 -->
        <div class="setting-group advanced-settings">
          <h4 class="setting-subtitle">進階設定</h4>
          
          <div class="setting-item">
            <label class="setting-label">
              <input type="checkbox" ${this.updateSettings.downloadOnMetered ? 'checked' : ''} data-setting="downloadOnMetered">
              <span class="checkbox-custom"></span>
              在計量網路下載更新
            </label>
            <p class="setting-description">允許在行動網路或計量網路連線下載更新</p>
          </div>

          <div class="setting-item">
            <label class="setting-label">
              <input type="checkbox" ${this.updateSettings.installOnBattery ? 'checked' : ''} data-setting="installOnBattery">
              <span class="checkbox-custom"></span>
              使用電池時安裝更新
            </label>
            <p class="setting-description">允許在筆記型電腦使用電池時安裝更新</p>
          </div>

          <div class="setting-item">
            <label class="setting-label">
              <input type="checkbox" ${this.updateSettings.skipMinorUpdates ? 'checked' : ''} data-setting="skipMinorUpdates">
              <span class="checkbox-custom"></span>
              跳過小版本更新
            </label>
            <p class="setting-description">只通知重大版本更新，忽略小版本修復</p>
          </div>
        </div>

        <!-- 操作按鈕 -->
        <div class="setting-actions">
          <button class="btn-secondary" id="check-updates-now">立即檢查更新</button>
          <button class="btn-secondary" id="update-history">更新歷史</button>
          <button class="btn-secondary" id="reset-update-settings">重設設定</button>
        </div>

        <!-- 目前狀態顯示 -->
        <div class="update-status" id="update-status">
          <div class="status-item">
            <span class="status-label">目前版本：</span>
            <span class="status-value" id="current-version">載入中...</span>
          </div>
          <div class="status-item">
            <span class="status-label">最後檢查：</span>
            <span class="status-value" id="last-check">載入中...</span>
          </div>
          <div class="status-item">
            <span class="status-label">更新狀態：</span>
            <span class="status-value" id="update-state">載入中...</span>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 綁定事件處理器
   */
  bindEvents(panel) {
    // 更新器類型切換
    const updaterRadios = panel.querySelectorAll('input[name="updater-type"]');
    updaterRadios.forEach(radio => {
      radio.addEventListener('change', (e) => {
        if (e.target.checked) {
          this.switchUpdaterType(e.target.value);
        }
      });
    });

    // 設定項目變更
    const settingInputs = panel.querySelectorAll('[data-setting]');
    settingInputs.forEach(input => {
      input.addEventListener('change', (e) => {
        this.updateSetting(e.target.dataset.setting, this.getInputValue(e.target));
      });
    });

    // 操作按鈕
    panel.getElementById('check-updates-now')?.addEventListener('click', () => {
      this.checkUpdatesNow();
    });

    panel.getElementById('update-history')?.addEventListener('click', () => {
      this.showUpdateHistory();
    });

    panel.getElementById('reset-update-settings')?.addEventListener('click', () => {
      this.resetSettings();
    });

    // 初始化狀態顯示
    this.updateStatusDisplay(panel);
  }

  /**
   * 取得輸入值
   */
  getInputValue(input) {
    switch (input.type) {
      case 'checkbox':
        return input.checked;
      case 'radio':
        return input.checked ? input.value : null;
      default:
        return input.value;
    }
  }

  /**
   * 切換更新器類型
   */
  async switchUpdaterType(type) {
    try {
      this.intelligentUpdaterEnabled = (type === 'intelligent');
      await this.updateSetting('useIntelligentUpdater', this.intelligentUpdaterEnabled);
      
      // 通知主程序切換更新器
      await ipcRenderer.invoke('updater-switch-type', type);
      
      logger.info('已切換更新器類型', { type });
      
    } catch (error) {
      logger.error('切換更新器類型失敗:', error);
    }
  }

  /**
   * 更新設定
   */
  async updateSetting(key, value) {
    try {
      this.updateSettings[key] = value;
      await this.settingsManager.set(`updates.${key}`, value);
      
      // 通知主程序設定變更
      await ipcRenderer.invoke('updater-setting-changed', { key, value });
      
      logger.info('更新設定已變更', { key, value });
      
    } catch (error) {
      logger.error('更新設定失敗:', error);
    }
  }

  /**
   * 立即檢查更新
   */
  async checkUpdatesNow() {
    try {
      const result = await ipcRenderer.invoke('updater-check-now');
      
      if (result.updateAvailable) {
        this.showUpdateDialog(result.updateInfo);
      } else {
        this.showNoUpdateDialog();
      }
      
    } catch (error) {
      logger.error('檢查更新失敗:', error);
      this.showUpdateErrorDialog(error);
    }
  }

  /**
   * 顯示更新對話框
   */
  showUpdateDialog(updateInfo) {
    // 實作更新對話框
    console.log('發現更新:', updateInfo);
  }

  /**
   * 顯示無更新對話框
   */
  showNoUpdateDialog() {
    // 實作無更新對話框
    console.log('已是最新版本');
  }

  /**
   * 顯示更新錯誤對話框
   */
  showUpdateErrorDialog(error) {
    // 實作錯誤對話框
    console.error('更新檢查失敗:', error);
  }

  /**
   * 顯示更新歷史
   */
  async showUpdateHistory() {
    try {
      const history = await ipcRenderer.invoke('updater-get-history');
      // 實作更新歷史對話框
      console.log('更新歷史:', history);
      
    } catch (error) {
      logger.error('獲取更新歷史失敗:', error);
    }
  }

  /**
   * 重設設定
   */
  async resetSettings() {
    const confirmed = confirm('確定要重設所有更新設定為預設值嗎？');
    if (!confirmed) return;

    try {
      const defaultSettings = {
        autoCheck: true,
        autoDownload: true,
        autoInstall: false,
        checkInterval: 'daily',
        downloadOnMetered: false,
        installOnBattery: false,
        notifyNewVersion: true,
        skipMinorUpdates: false,
        useIntelligentUpdater: true
      };

      this.updateSettings = defaultSettings;
      await this.settingsManager.set('updates', defaultSettings);
      
      // 重新載入介面
      location.reload();
      
      logger.info('更新設定已重設');
      
    } catch (error) {
      logger.error('重設更新設定失敗:', error);
    }
  }

  /**
   * 更新狀態顯示
   */
  async updateStatusDisplay(panel) {
    try {
      const status = await ipcRenderer.invoke('updater-get-status');
      
      const currentVersionEl = panel.getElementById('current-version');
      const lastCheckEl = panel.getElementById('last-check');
      const updateStateEl = panel.getElementById('update-state');
      
      if (currentVersionEl) {
        currentVersionEl.textContent = status.currentVersion || '未知';
      }
      
      if (lastCheckEl) {
        lastCheckEl.textContent = status.lastCheck 
          ? new Date(status.lastCheck).toLocaleString('zh-TW')
          : '從未檢查';
      }
      
      if (updateStateEl) {
        updateStateEl.textContent = this.getStatusText(status.updateState);
        updateStateEl.className = `status-value status-${status.updateState}`;
      }
      
    } catch (error) {
      logger.error('更新狀態顯示失敗:', error);
    }
  }

  /**
   * 取得狀態文字
   */
  getStatusText(state) {
    const statusMap = {
      idle: '閒置',
      checking: '檢查中',
      available: '有更新可用',
      downloading: '下載中',
      downloaded: '已下載',
      error: '錯誤'
    };
    
    return statusMap[state] || '未知';
  }

  /**
   * 獲取當前設定
   */
  getSettings() {
    return this.updateSettings;
  }

  /**
   * 銷毀設定面板
   */
  destroy() {
    // 清理事件監聽器
    logger.info('更新設定面板已銷毀');
  }
}

module.exports = UpdateSettings;