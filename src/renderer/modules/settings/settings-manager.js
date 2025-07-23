/*
---
task_id: "5.4"
status: "Completed"
next_task: "6.1"
documentation_status: "Completed"  
documentation_next_task: "6.1"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * SettingsManager 類別
 * 統一管理應用程式設定，包括使用者偏好、視窗狀態、快捷鍵配置等
 * 提供設定的儲存、載入、驗證和同步功能
 */

// 導入相關模組
const path = require('path');
const { EVENTS, EDITOR_CONFIG, THEME_CONFIG, SHORTCUTS_CONFIG, WINDOW_CONFIG } = require('../../../shared/constants');
const { PathUtils, ValidationUtils } = require('../../../shared/utils');
const { ipcRenderer } = require('electron');

class SettingsManager {
  constructor() {
    // 預設設定
    this.defaultSettings = {
      // 外觀設定
      theme: THEME_CONFIG.DEFAULT_THEME,
      fontSize: EDITOR_CONFIG.DEFAULT_FONT_SIZE,
      fontFamily: EDITOR_CONFIG.DEFAULT_FONT_FAMILY,
      
      // 編輯器設定
      autoSave: true,
      autoSaveInterval: EDITOR_CONFIG.AUTO_SAVE_INTERVAL,
      tabSize: EDITOR_CONFIG.DEFAULT_TAB_SIZE,
      lineNumbers: false,
      wordWrap: true,
      
      // 視窗狀態
      windowState: {
        width: WINDOW_CONFIG.DEFAULT_WIDTH,
        height: WINDOW_CONFIG.DEFAULT_HEIGHT,
        x: null,
        y: null,
        maximized: false
      },
      
      // 快捷鍵配置
      shortcuts: { ...SHORTCUTS_CONFIG.DEFAULT_SHORTCUTS },
      
      // UI 偏好
      sidebarVisible: true,
      toolbarVisible: true,
      previewMode: 'split',
      
      // 進階設定
      language: 'zh-TW',
      autoUpdate: true,
      sendUsageData: false,
      
      // 效能設定
      maxRecentFiles: 10,
      searchCacheSize: 100,
      previewUpdateDelay: 300
    };
    
    // 當前設定
    this.settings = { ...this.defaultSettings };
    
    // 設定檔案路徑
    this.settingsPath = PathUtils.getUserDataPath('config', 'settings.json');
    this.windowStatePath = PathUtils.getUserDataPath('config', 'window-state.json');
    
    // 設定變更監聽器
    this.listeners = new Map();
    
    // 自動儲存定時器
    this.autoSaveTimer = null;
    
    // 初始化標記
    this.isInitialized = false;
    
    // 設定驗證規則
    this.validationRules = {
      theme: (value) => THEME_CONFIG.THEMES.includes(value),
      fontSize: (value) => typeof value === 'number' && value >= EDITOR_CONFIG.MIN_FONT_SIZE && value <= EDITOR_CONFIG.MAX_FONT_SIZE,
      fontFamily: (value) => typeof value === 'string' && value.length > 0,
      autoSave: (value) => typeof value === 'boolean',
      autoSaveInterval: (value) => typeof value === 'number' && value >= EDITOR_CONFIG.MIN_AUTO_SAVE_INTERVAL && value <= EDITOR_CONFIG.MAX_AUTO_SAVE_INTERVAL,
      tabSize: (value) => typeof value === 'number' && value >= EDITOR_CONFIG.MIN_TAB_SIZE && value <= EDITOR_CONFIG.MAX_TAB_SIZE,
      windowState: (value) => typeof value === 'object' && value.width > 0 && value.height > 0,
      language: (value) => typeof value === 'string' && value.length === 5
    };
  }

  /**
   * 初始化設定管理器
   */
  async initialize() {
    try {
      console.log('初始化 SettingsManager...');
      
      // 確保設定目錄存在
      await this.ensureConfigDirectory();
      
      // 載入儲存的設定
      await this.loadSettings();
      
      // 載入視窗狀態
      await this.loadWindowState();
      
      // 驗證設定
      this.validateAllSettings();
      
      // 設定自動儲存
      this.setupAutoSave();
      
      this.isInitialized = true;
      console.log('SettingsManager 初始化完成');
      
      // 觸發初始化完成事件
      this.emit(EVENTS.SETTINGS.INITIALIZED, this.settings);
      
      return true;
    } catch (error) {
      console.error('SettingsManager 初始化失敗:', error);
      throw error;
    }
  }

  /**
   * 確保設定目錄存在
   */
  async ensureConfigDirectory() {
    const configDir = PathUtils.getUserDataPath('config');
    
    try {
      await ipcRenderer.invoke('fs-ensure-dir', configDir);
      console.log('設定目錄確認存在:', configDir);
    } catch (error) {
      console.error('建立設定目錄失敗:', error);
      throw error;
    }
  }

  /**
   * 載入設定檔案
   */
  async loadSettings() {
    try {
      const exists = await ipcRenderer.invoke('fs-exists', this.settingsPath);
      
      if (exists) {
        const savedSettings = await ipcRenderer.invoke('fs-read-json', this.settingsPath);
        
        // 合併設定，確保所有新的預設值都被包含
        this.settings = this.mergeSettings(this.defaultSettings, savedSettings);
        
        console.log('設定載入成功');
      } else {
        console.log('設定檔案不存在，使用預設設定');
        // 儲存預設設定
        await this.saveSettings();
      }
    } catch (error) {
      console.error('載入設定時發生錯誤:', error);
      // 使用預設設定但不重寫檔案
    }
  }

  /**
   * 載入視窗狀態
   */
  async loadWindowState() {
    try {
      const exists = await ipcRenderer.invoke('fs-exists', this.windowStatePath);
      
      if (exists) {
        const windowState = await ipcRenderer.invoke('fs-read-json', this.windowStatePath);
        
        // 驗證視窗狀態
        if (this.isValidWindowState(windowState)) {
          this.settings.windowState = windowState;
          console.log('視窗狀態載入成功');
        } else {
          console.log('視窗狀態無效，使用預設值');
        }
      } else {
        console.log('視窗狀態檔案不存在，使用預設值');
      }
    } catch (error) {
      console.error('載入視窗狀態時發生錯誤:', error);
    }
  }

  /**
   * 儲存設定到檔案
   */
  async saveSettings() {
    try {
      // 分離視窗狀態
      const { windowState, ...otherSettings } = this.settings;
      
      // 儲存一般設定
      await ipcRenderer.invoke('fs-write-json', this.settingsPath, otherSettings);
      
      // 儲存視窗狀態
      await ipcRenderer.invoke('fs-write-json', this.windowStatePath, windowState);
      
      console.log('設定儲存成功');
    } catch (error) {
      console.error('儲存設定時發生錯誤:', error);
      throw error;
    }
  }

  /**
   * 合併設定物件
   * @param {Object} defaultSettings - 預設設定
   * @param {Object} savedSettings - 儲存的設定
   * @returns {Object} 合併後的設定
   */
  mergeSettings(defaultSettings, savedSettings) {
    const merged = { ...defaultSettings };
    
    for (const [key, value] of Object.entries(savedSettings)) {
      if (key in defaultSettings) {
        if (typeof defaultSettings[key] === 'object' && defaultSettings[key] !== null) {
          // 對於物件類型，進行深度合併
          merged[key] = { ...defaultSettings[key], ...value };
        } else {
          merged[key] = value;
        }
      }
    }
    
    return merged;
  }

  /**
   * 驗證所有設定
   */
  validateAllSettings() {
    const validatedSettings = { ...this.settings };
    let hasChanges = false;
    
    for (const [key, rule] of Object.entries(this.validationRules)) {
      if (key in validatedSettings && !rule(validatedSettings[key])) {
        console.warn(`設定 ${key} 值無效，恢復為預設值`);
        validatedSettings[key] = this.defaultSettings[key];
        hasChanges = true;
      }
    }
    
    if (hasChanges) {
      this.settings = validatedSettings;
    }
  }

  /**
   * 驗證視窗狀態
   * @param {Object} windowState - 視窗狀態物件
   * @returns {boolean} 是否有效
   */
  isValidWindowState(windowState) {
    return windowState &&
           typeof windowState.width === 'number' &&
           typeof windowState.height === 'number' &&
           windowState.width >= WINDOW_CONFIG.MIN_WIDTH &&
           windowState.height >= WINDOW_CONFIG.MIN_HEIGHT &&
           windowState.width <= 4000 && // 合理的最大值
           windowState.height <= 3000;
  }

  /**
   * 設定自動儲存
   */
  setupAutoSave() {
    // 設定變更時自動儲存（防抖處理）
    this.on(EVENTS.SETTINGS.CHANGED, () => {
      if (this.autoSaveTimer) {
        clearTimeout(this.autoSaveTimer);
      }
      
      this.autoSaveTimer = setTimeout(async () => {
        try {
          await this.saveSettings();
        } catch (error) {
          console.error('自動儲存設定失敗:', error);
        }
      }, 1000); // 1 秒延遲
    });
  }

  // ================== 公共 API 方法 ==================

  /**
   * 取得設定值
   * @param {string} key - 設定鍵名
   * @param {*} defaultValue - 預設值
   * @returns {*} 設定值
   */
  get(key, defaultValue = null) {
    if (!this.isInitialized) {
      console.warn('SettingsManager 尚未初始化');
      return defaultValue;
    }
    
    const keys = key.split('.');
    let value = this.settings;
    
    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = value[k];
      } else {
        return defaultValue;
      }
    }
    
    return value;
  }

  /**
   * 設定值
   * @param {string} key - 設定鍵名
   * @param {*} value - 設定值
   * @param {boolean} immediate - 是否立即儲存
   */
  async set(key, value, immediate = false) {
    if (!this.isInitialized) {
      console.warn('SettingsManager 尚未初始化');
      return;
    }
    
    const oldValue = this.get(key);
    
    // 驗證設定值
    if (key in this.validationRules && !this.validationRules[key](value)) {
      throw new Error(`設定 ${key} 的值無效: ${value}`);
    }
    
    // 設定值
    const keys = key.split('.');
    let target = this.settings;
    
    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i];
      if (!(k in target) || typeof target[k] !== 'object') {
        target[k] = {};
      }
      target = target[k];
    }
    
    target[keys[keys.length - 1]] = value;
    
    // 觸發變更事件
    this.emit(EVENTS.SETTINGS.CHANGED, { key, value, oldValue });
    
    // 立即儲存
    if (immediate) {
      await this.saveSettings();
    }
  }

  /**
   * 取得所有設定
   * @returns {Object} 設定物件的副本
   */
  getAll() {
    return JSON.parse(JSON.stringify(this.settings));
  }

  /**
   * 批量設定
   * @param {Object} settings - 設定物件
   * @param {boolean} immediate - 是否立即儲存
   */
  async setMultiple(settings, immediate = false) {
    const changes = [];
    
    for (const [key, value] of Object.entries(settings)) {
      const oldValue = this.get(key);
      
      try {
        await this.set(key, value, false); // 不立即儲存
        changes.push({ key, value, oldValue });
      } catch (error) {
        console.error(`設定 ${key} 失敗:`, error);
      }
    }
    
    // 觸發批量變更事件
    if (changes.length > 0) {
      this.emit(EVENTS.SETTINGS.BULK_CHANGED, changes);
    }
    
    // 立即儲存
    if (immediate) {
      await this.saveSettings();
    }
  }

  /**
   * 重設為預設值
   * @param {string|Array} keys - 要重設的鍵名，null 表示重設所有
   */
  async reset(keys = null) {
    if (keys === null) {
      // 重設所有設定
      this.settings = { ...this.defaultSettings };
      this.emit(EVENTS.SETTINGS.RESET, { type: 'all' });
    } else {
      // 重設特定設定
      const keysArray = Array.isArray(keys) ? keys : [keys];
      
      for (const key of keysArray) {
        if (key in this.defaultSettings) {
          await this.set(key, this.defaultSettings[key], false);
        }
      }
      
      this.emit(EVENTS.SETTINGS.RESET, { type: 'partial', keys: keysArray });
    }
    
    await this.saveSettings();
  }

  /**
   * 匯出設定
   * @param {string} filePath - 匯出檔案路徑
   */
  async exportSettings(filePath) {
    try {
      const exportData = {
        version: '1.0.0',
        exportDate: new Date().toISOString(),
        settings: this.getAll()
      };
      
      await ipcRenderer.invoke('fs-write-json', filePath, exportData);
      
      this.emit(EVENTS.SETTINGS.EXPORTED, { filePath });
      console.log('設定匯出成功:', filePath);
    } catch (error) {
      console.error('匯出設定失敗:', error);
      throw error;
    }
  }

  /**
   * 匯入設定
   * @param {string} filePath - 匯入檔案路徑
   */
  async importSettings(filePath) {
    try {
      const data = await ipcRenderer.invoke('fs-read-json', filePath);
      
      // 驗證匯入檔案格式
      if (!data.settings || typeof data.settings !== 'object') {
        throw new Error('無效的設定檔案格式');
      }
      
      // 備份當前設定
      const backup = this.getAll();
      
      try {
        // 匯入設定
        await this.setMultiple(data.settings, true);
        
        this.emit(EVENTS.SETTINGS.IMPORTED, { filePath, backup });
        console.log('設定匯入成功:', filePath);
      } catch (error) {
        // 恢復備份
        this.settings = backup;
        throw error;
      }
    } catch (error) {
      console.error('匯入設定失敗:', error);
      throw error;
    }
  }

  /**
   * 更新視窗狀態
   * @param {Object} windowState - 新的視窗狀態
   */
  async updateWindowState(windowState) {
    if (this.isValidWindowState(windowState)) {
      await this.set('windowState', windowState, true);
      console.log('視窗狀態已更新');
    } else {
      console.warn('無效的視窗狀態:', windowState);
    }
  }

  /**
   * 取得視窗狀態
   * @returns {Object} 視窗狀態
   */
  getWindowState() {
    return this.get('windowState', this.defaultSettings.windowState);
  }

  /**
   * 註冊設定變更監聽器
   * @param {string} event - 事件名稱
   * @param {Function} callback - 回調函式
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  /**
   * 移除設定變更監聽器
   * @param {string} event - 事件名稱
   * @param {Function} callback - 回調函式
   */
  off(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event);
      const index = callbacks.indexOf(callback);
      if (index !== -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  /**
   * 觸發事件
   * @param {string} event - 事件名稱
   * @param {*} data - 事件資料
   */
  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('設定事件處理器錯誤:', error);
        }
      });
    }
    
    // 也觸發全域 DOM 事件
    if (typeof document !== 'undefined') {
      const customEvent = new CustomEvent(event, { detail: data });
      document.dispatchEvent(customEvent);
    }
  }

  /**
   * 檢查設定是否已變更
   * @returns {boolean} 是否有變更
   */
  hasChanges() {
    return JSON.stringify(this.settings) !== JSON.stringify(this.defaultSettings);
  }

  /**
   * 取得設定摘要（用於除錯）
   * @returns {Object} 設定摘要
   */
  getSummary() {
    return {
      initialized: this.isInitialized,
      hasChanges: this.hasChanges(),
      settingsPath: this.settingsPath,
      windowStatePath: this.windowStatePath,
      settingsKeys: Object.keys(this.settings),
      listenerCount: Array.from(this.listeners.values()).reduce((sum, arr) => sum + arr.length, 0)
    };
  }

  /**
   * 銷毀設定管理器
   */
  async destroy() {
    // 清除自動儲存定時器
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    
    // 最後儲存設定
    if (this.isInitialized) {
      try {
        await this.saveSettings();
      } catch (error) {
        console.error('銷毀時儲存設定失敗:', error);
      }
    }
    
    // 清除監聽器
    this.listeners.clear();
    
    console.log('SettingsManager 已銷毀');
  }
}

module.exports = SettingsManager;