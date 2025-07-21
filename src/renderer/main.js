/*
---
task_id: "7.1"
status: "Completed"
next_task: "7.2"
documentation_status: "Completed"  
documentation_next_task: "7.2"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * 渲染程序主要入口點 (main.js)
 * 負責初始化各個模組並建立模組間的連接
 * 實作應用程式啟動流程和錯誤處理
 * 專為 Electron 渲染程序設計，整合 IPC 通信
 */

// 匯入核心模組
const { ipcRenderer } = require('electron');
const path = require('path');

// 匯入應用程式模組 
const UIManager = require('./modules/ui/ui-manager');
const SettingsManager = require('./modules/settings/settings-manager');

/**
 * 主應用程式控制器
 * 管理整個渲染程序的應用程式生命週期
 */
class RendererApp {
  constructor() {
    // 應用程式狀態
    this.state = {
      isInitialized: false,
      isLoading: true,
      currentView: 'editor',
      errorState: null,
      modules: {},
      ipcReady: false
    };

    // 事件發射器
    this.eventEmitter = new EventTarget();
    
    // 錯誤處理器
    this.errorHandlers = new Map();
    
    // 模組註冊表
    this.moduleRegistry = new Map();
    
    // IPC 通信處理器
    this.ipcHandlers = new Map();
    
    console.log('RendererApp 已建立');
  }

  /**
   * 初始化應用程式
   */
  async initialize() {
    try {
      console.log('正在初始化渲染程序應用程式...');
      
      // 顯示載入狀態
      this.showLoadingState();
      
      // 1. 設定錯誤處理
      await this.setupErrorHandling();
      
      // 2. 初始化 IPC 通信
      await this.initializeIPC();
      
      // 3. 載入應用程式設定
      await this.loadApplicationSettings();
      
      // 4. 初始化核心模組
      await this.initializeCoreModules();
      
      // 5. 建立模組間連接
      await this.establishModuleConnections();
      
      // 6. 設定事件監聽器
      await this.setupEventListeners();
      
      // 7. 執行啟動後處理
      await this.performPostInitialization();
      
      // 標記初始化完成
      this.state.isInitialized = true;
      this.state.isLoading = false;
      
      // 隱藏載入狀態
      this.hideLoadingState();
      
      console.log('渲染程序應用程式初始化完成');
      
      // 發射初始化完成事件
      this.emit('app-initialized', { timestamp: new Date().toISOString() });
      
      // 通知主程序應用程式就緒
      await this.notifyMainProcessReady();
      
    } catch (error) {
      await this.handleInitializationError(error);
    }
  }

  /**
   * 設定錯誤處理
   */
  async setupErrorHandling() {
    console.log('設定錯誤處理機制...');
    
    // 只在瀏覽器環境中設定全域錯誤處理
    if (typeof window !== 'undefined') {
      // 全域錯誤處理
      window.addEventListener('error', (event) => {
        this.handleGlobalError('script-error', event.error, {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno
        });
      });
      
      // Promise 拒絕處理
      window.addEventListener('unhandledrejection', (event) => {
        this.handleGlobalError('unhandled-promise', event.reason, {
          promise: event.promise
        });
      });
    }
    
    // IPC 錯誤處理
    this.errorHandlers.set('ipc-error', (error, context) => {
      console.error('IPC 通信錯誤:', error);
      this.reportErrorToMain('ipc-error', error, context);
    });
    
    // 模組錯誤處理
    this.errorHandlers.set('module-error', (error, context) => {
      console.error('模組錯誤:', error);
      this.handleModuleError(error, context);
    });
    
    console.log('錯誤處理機制設定完成');
  }

  /**
   * 初始化 IPC 通信
   */
  async initializeIPC() {
    console.log('初始化 IPC 通信...');
    
    try {
      // 測試 IPC 連接
      const appInfo = await ipcRenderer.invoke('app-get-info');
      console.log('IPC 連接測試成功:', appInfo);
      
      // 設定 IPC 事件監聽器
      this.setupIPCListeners();
      
      // 註冊 IPC 處理器
      this.registerIPCHandlers();
      
      this.state.ipcReady = true;
      console.log('IPC 通信初始化完成');
      
    } catch (error) {
      console.error('IPC 初始化失敗:', error);
      throw new Error(`IPC 初始化失敗: ${error.message}`);
    }
  }

  /**
   * 設定 IPC 事件監聽器
   */
  setupIPCListeners() {
    // 主程序發送的事件
    ipcRenderer.on('theme-changed', (event, theme) => {
      this.handleThemeChange(theme);
    });
    
    ipcRenderer.on('window-focus', () => {
      this.handleWindowFocus();
    });
    
    ipcRenderer.on('window-blur', () => {
      this.handleWindowBlur();
    });
    
    ipcRenderer.on('menu-action', (event, action, data) => {
      this.handleMenuAction(action, data);
    });
    
    console.log('IPC 事件監聽器設定完成');
  }

  /**
   * 註冊 IPC 處理器
   */
  registerIPCHandlers() {
    // 應用程式狀態請求
    this.ipcHandlers.set('get-app-state', () => {
      return this.getApplicationState();
    });
    
    // 筆記操作請求
    this.ipcHandlers.set('note-operation', (operation, data) => {
      return this.handleNoteOperation(operation, data);
    });
    
    // 設定操作請求
    this.ipcHandlers.set('settings-operation', (operation, data) => {
      return this.handleSettingsOperation(operation, data);
    });
    
    console.log('IPC 處理器註冊完成');
  }

  /**
   * 載入應用程式設定
   */
  async loadApplicationSettings() {
    console.log('載入應用程式設定...');
    
    try {
      // 從主程序獲取用戶資料路徑
      const userDataPath = await ipcRenderer.invoke('app-get-user-data-path');
      
      // 初始化設定管理器
      this.state.modules.settingsManager = new SettingsManager({
        userDataPath: userDataPath?.path || '/default/path',
        defaultSettings: {
          theme: 'light',
          fontSize: 14,
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          autoSave: true,
          autoSaveInterval: 30000,
          sidebarWidth: 250,
          editorLineNumbers: true,
          editorWordWrap: true,
          previewMode: 'split'
        }
      });
      
      // 載入設定
      await this.state.modules.settingsManager.loadSettings();
      
      console.log('應用程式設定載入完成');
      
    } catch (error) {
      console.error('載入應用程式設定失敗:', error);
      // 使用預設設定繼續
    }
  }

  /**
   * 初始化核心模組
   */
  async initializeCoreModules() {
    console.log('初始化核心模組...');
    
    try {
      // 初始化 UI 管理器
      this.state.modules.uiManager = new UIManager({
        container: (typeof document !== 'undefined' && document.body) || null,
        settings: this.state.modules.settingsManager?.getSettings() || {}
      });
      
      await this.state.modules.uiManager.initialize();
      
      // 註冊模組到註冊表
      this.moduleRegistry.set('settingsManager', this.state.modules.settingsManager);
      this.moduleRegistry.set('uiManager', this.state.modules.uiManager);
      
      console.log('核心模組初始化完成');
      
    } catch (error) {
      throw new Error(`核心模組初始化失敗: ${error.message}`);
    }
  }

  /**
   * 建立模組間連接
   */
  async establishModuleConnections() {
    console.log('建立模組間連接...');
    
    try {
      const { settingsManager, uiManager } = this.state.modules;
      
      // 設定變更時更新 UI
      if (settingsManager) {
        settingsManager.on('settings-changed', (settings) => {
          if (uiManager) {
            uiManager.updateSettings(settings);
          }
          this.applyGlobalSettings(settings);
        });
      }
      
      // UI 事件轉發到應用程式層
      if (uiManager) {
        uiManager.on('note-selected', (noteId) => {
          this.handleNoteSelection(noteId);
        });
        
        uiManager.on('note-created', (noteData) => {
          this.handleNoteCreation(noteData);
        });
        
        uiManager.on('note-updated', (noteId, updateData) => {
          this.handleNoteUpdate(noteId, updateData);
        });
        
        uiManager.on('export-requested', (exportData) => {
          this.handleExportRequest(exportData);
        });
        
        uiManager.on('settings-requested', () => {
          this.showSettingsPanel();
        });
      }
      
      console.log('模組間連接建立完成');
      
    } catch (error) {
      throw new Error(`建立模組間連接失敗: ${error.message}`);
    }
  }

  /**
   * 設定事件監聽器
   */
  async setupEventListeners() {
    console.log('設定應用程式事件監聽器...');
    
    // 只在瀏覽器環境中設定事件監聽器
    if (typeof window !== 'undefined') {
      // 視窗事件
      window.addEventListener('beforeunload', (event) => {
        this.handleBeforeUnload(event);
      });
    }
    
    if (typeof document !== 'undefined') {
      // 鍵盤快捷鍵
      document.addEventListener('keydown', (event) => {
        this.handleKeyboardShortcut(event);
      });
    }
    
    // 自訂應用程式事件
    this.addEventListener('note-saved', (event) => {
      this.handleNoteSaved(event.detail);
    });
    
    this.addEventListener('error-occurred', (event) => {
      this.handleApplicationError(event.detail);
    });
    
    console.log('應用程式事件監聽器設定完成');
  }

  /**
   * 執行啟動後處理
   */
  async performPostInitialization() {
    console.log('執行啟動後處理...');
    
    try {
      // 應用全域設定
      if (this.state.modules.settingsManager) {
        const settings = this.state.modules.settingsManager.getSettings();
        this.applyGlobalSettings(settings);
      }
      
      // 載入最後的工作狀態
      await this.restoreWorkspaceState();
      
      // 檢查更新（如果啟用）
      await this.checkForUpdates();
      
      console.log('啟動後處理完成');
      
    } catch (error) {
      console.error('啟動後處理失敗:', error);
      // 不阻止應用程式啟動
    }
  }

  /**
   * 處理初始化錯誤
   */
  async handleInitializationError(error) {
    console.error('應用程式初始化失敗:', error);
    
    this.state.errorState = {
      type: 'initialization-error',
      message: error.message,
      timestamp: new Date().toISOString()
    };
    
    // 顯示錯誤介面
    this.showErrorState(error);
    
    // 報告錯誤到主程序
    await this.reportErrorToMain('initialization-error', error);
  }

  /**
   * 處理全域錯誤
   */
  handleGlobalError(type, error, context = {}) {
    console.error(`全域錯誤 (${type}):`, error);
    
    const errorData = {
      type,
      message: error.message || error,
      stack: error.stack,
      context,
      timestamp: new Date().toISOString()
    };
    
    // 發射錯誤事件
    this.emit('error-occurred', errorData);
    
    // 報告錯誤到主程序
    this.reportErrorToMain(type, error, context);
  }

  /**
   * 報告錯誤到主程序
   */
  async reportErrorToMain(type, error, context = {}) {
    try {
      await ipcRenderer.invoke('error-report', {
        type,
        message: error.message || error,
        stack: error.stack,
        context,
        timestamp: new Date().toISOString(),
        renderer: true
      });
    } catch (ipcError) {
      console.error('無法報告錯誤到主程序:', ipcError);
    }
  }

  /**
   * 處理主題變更
   */
  handleThemeChange(theme) {
    console.log('處理主題變更:', theme);
    
    // 更新 DOM (只在瀏覽器環境中)
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
    }
    
    // 更新設定
    if (this.state.modules.settingsManager) {
      this.state.modules.settingsManager.updateSetting('theme', theme);
    }
    
    // 通知模組
    this.emit('theme-changed', { theme });
  }

  /**
   * 處理視窗焦點
   */
  handleWindowFocus() {
    console.log('視窗獲得焦點');
    if (typeof document !== 'undefined') {
      document.body.classList.add('window-focused');
    }
    this.emit('window-focused');
  }

  /**
   * 處理視窗失焦
   */
  handleWindowBlur() {
    console.log('視窗失去焦點');
    if (typeof document !== 'undefined') {
      document.body.classList.remove('window-focused');
    }
    this.emit('window-blurred');
  }

  /**
   * 處理選單動作
   */
  handleMenuAction(action, data) {
    console.log('處理選單動作:', action, data);
    
    switch (action) {
      case 'new-note':
        this.createNewNote();
        break;
      case 'save-note':
        this.saveCurrentNote();
        break;
      case 'export-note':
        this.handleExportRequest(data);
        break;
      case 'show-settings':
        this.showSettingsPanel();
        break;
      case 'toggle-sidebar':
        this.toggleSidebar();
        break;
      case 'toggle-preview':
        this.togglePreview();
        break;
      default:
        console.warn('未知的選單動作:', action);
    }
  }

  /**
   * 處理鍵盤快捷鍵
   */
  handleKeyboardShortcut(event) {
    const { ctrlKey, metaKey, shiftKey, altKey, key } = event;
    const modifier = ctrlKey || metaKey;
    
    // 快捷鍵映射
    const shortcuts = {
      'Ctrl+S': () => this.saveCurrentNote(),
      'Ctrl+N': () => this.createNewNote(),
      'Ctrl+O': () => this.openNote(),
      'Ctrl+E': () => this.handleExportRequest(),
      'Ctrl+,': () => this.showSettingsPanel(),
      'Ctrl+B': () => this.toggleSidebar(),
      'Ctrl+P': () => this.togglePreview(),
      'F11': () => this.toggleFullscreen(),
      'Escape': () => this.handleEscape()
    };
    
    const shortcutKey = [
      modifier && 'Ctrl',
      shiftKey && 'Shift',
      altKey && 'Alt',
      key
    ].filter(Boolean).join('+');
    
    const action = shortcuts[shortcutKey];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  /**
   * 應用全域設定
   */
  applyGlobalSettings(settings) {
    console.log('應用全域設定:', settings);
    
    // 只在瀏覽器環境中應用設定
    if (typeof document === 'undefined') {
      return;
    }
    
    // 主題
    if (settings.theme) {
      document.documentElement.setAttribute('data-theme', settings.theme);
    }
    
    // 字型大小
    if (settings.fontSize) {
      document.documentElement.style.setProperty('--font-size-base', `${settings.fontSize}px`);
    }
    
    // 字型家族
    if (settings.fontFamily) {
      document.documentElement.style.setProperty('--font-family-base', settings.fontFamily);
    }
    
    // CSS 變數
    const cssVars = {
      '--sidebar-width': `${settings.sidebarWidth || 250}px`,
      '--transition-duration': '0.2s'
    };
    
    Object.entries(cssVars).forEach(([property, value]) => {
      document.documentElement.style.setProperty(property, value);
    });
  }

  /**
   * 恢復工作區狀態
   */
  async restoreWorkspaceState() {
    console.log('恢復工作區狀態...');
    
    try {
      // 從設定中獲取上次的狀態
      if (this.state.modules.settingsManager) {
        const workspaceState = this.state.modules.settingsManager.getSetting('workspaceState');
        
        if (workspaceState) {
          // 恢復視窗狀態
          if (workspaceState.windowBounds) {
            await ipcRenderer.invoke('window-set-bounds', workspaceState.windowBounds);
          }
          
          // 恢復 UI 狀態
          if (this.state.modules.uiManager && workspaceState.uiState) {
            this.state.modules.uiManager.restoreState(workspaceState.uiState);
          }
          
          console.log('工作區狀態恢復完成');
        } else {
          console.log('無先前工作區狀態可恢復');
        }
      }
      
    } catch (error) {
      console.error('恢復工作區狀態失敗:', error);
    }
  }

  /**
   * 儲存工作區狀態
   */
  async saveWorkspaceState() {
    console.log('儲存工作區狀態...');
    
    try {
      const workspaceState = {
        timestamp: new Date().toISOString(),
        windowBounds: await ipcRenderer.invoke('window-get-state'),
        uiState: this.state.modules.uiManager?.getState() || {}
      };
      
      if (this.state.modules.settingsManager) {
        this.state.modules.settingsManager.updateSetting('workspaceState', workspaceState);
        await this.state.modules.settingsManager.saveSettings();
      }
      
      console.log('工作區狀態儲存完成');
      
    } catch (error) {
      console.error('儲存工作區狀態失敗:', error);
    }
  }

  /**
   * 檢查更新
   */
  async checkForUpdates() {
    console.log('檢查應用程式更新...');
    
    try {
      // 通知主程序檢查更新
      await ipcRenderer.invoke('check-for-updates');
      
    } catch (error) {
      console.error('檢查更新失敗:', error);
    }
  }

  /**
   * 通知主程序應用程式就緒
   */
  async notifyMainProcessReady() {
    try {
      await ipcRenderer.invoke('renderer-ready', {
        timestamp: new Date().toISOString(),
        modules: Object.keys(this.state.modules),
        version: await this.getAppVersion()
      });
      
      console.log('已通知主程序應用程式就緒');
      
    } catch (error) {
      console.error('通知主程序失敗:', error);
    }
  }

  /**
   * 取得應用程式版本
   */
  async getAppVersion() {
    try {
      const versionInfo = await ipcRenderer.invoke('app-get-version');
      return versionInfo.version;
    } catch (error) {
      return 'unknown';
    }
  }

  /**
   * 顯示載入狀態
   */
  showLoadingState() {
    if (typeof document !== 'undefined') {
      document.body.classList.add('app-loading');
      
      // 建立載入指示器
      const loader = document.createElement('div');
      loader.id = 'app-loader';
      loader.className = 'app-loader';
      loader.innerHTML = `
        <div class="loader-content">
          <div class="loader-spinner"></div>
          <div class="loader-text">正在載入應用程式...</div>
        </div>
      `;
      
      document.body.appendChild(loader);
    }
  }

  /**
   * 隱藏載入狀態
   */
  hideLoadingState() {
    if (typeof document !== 'undefined') {
      document.body.classList.remove('app-loading');
      
      const loader = document.getElementById('app-loader');
      if (loader) {
        loader.remove();
      }
    }
  }

  /**
   * 顯示錯誤狀態
   */
  showErrorState(error) {
    if (typeof document !== 'undefined') {
      const errorContainer = document.createElement('div');
      errorContainer.id = 'app-error';
      errorContainer.className = 'app-error';
      errorContainer.innerHTML = `
        <div class="error-content">
          <h1>應用程式初始化失敗</h1>
          <p class="error-message">${error.message}</p>
          <button id="retry-button" class="retry-button">重試</button>
          <button id="report-button" class="report-button">回報問題</button>
        </div>
      `;
      
      document.body.appendChild(errorContainer);
      
      // 綁定按鈕事件
      document.getElementById('retry-button')?.addEventListener('click', () => {
        if (typeof window !== 'undefined') {
          window.location.reload();
        }
      });
      
      document.getElementById('report-button')?.addEventListener('click', () => {
        this.reportErrorToMain('user-report', error);
      });
    }
  }

  /**
   * 事件發射器方法
   */
  emit(eventName, data) {
    const event = new CustomEvent(eventName, { detail: data });
    this.eventEmitter.dispatchEvent(event);
  }

  addEventListener(eventName, handler) {
    this.eventEmitter.addEventListener(eventName, handler);
  }

  removeEventListener(eventName, handler) {
    this.eventEmitter.removeEventListener(eventName, handler);
  }

  /**
   * 取得應用程式狀態
   */
  getApplicationState() {
    return {
      ...this.state,
      modules: Object.keys(this.state.modules),
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 處理視窗關閉前事件
   */
  handleBeforeUnload(event) {
    // 儲存工作區狀態
    this.saveWorkspaceState();
    
    // 檢查未儲存的變更
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
      event.returnValue = '您有未儲存的變更，確定要離開嗎？';
      return event.returnValue;
    }
  }

  /**
   * 檢查是否有未儲存的變更
   */
  hasUnsavedChanges() {
    // 檢查各模組是否有未儲存的變更
    return Object.values(this.state.modules).some(module => 
      module.hasUnsavedChanges && module.hasUnsavedChanges()
    );
  }

  /**
   * 銷毀應用程式
   */
  async destroy() {
    console.log('正在銷毀渲染程序應用程式...');
    
    try {
      // 儲存工作區狀態
      await this.saveWorkspaceState();
      
      // 銷毀所有模組
      for (const module of Object.values(this.state.modules)) {
        if (module.destroy) {
          await module.destroy();
        }
      }
      
      // 清理事件監聽器
      this.eventEmitter = null;
      this.errorHandlers.clear();
      this.moduleRegistry.clear();
      this.ipcHandlers.clear();
      
      // 重置狀態
      this.state = {
        isInitialized: false,
        isLoading: false,
        modules: {}
      };
      
      console.log('渲染程序應用程式已銷毀');
      
    } catch (error) {
      console.error('銷毀應用程式時發生錯誤:', error);
    }
  }

  // 佔位符方法 - 將在後續任務中實作
  createNewNote() { console.log('createNewNote - 待實作'); }
  saveCurrentNote() { console.log('saveCurrentNote - 待實作'); }
  openNote() { console.log('openNote - 待實作'); }
  handleExportRequest(data) { console.log('handleExportRequest - 待實作', data); }
  showSettingsPanel() { console.log('showSettingsPanel - 待實作'); }
  toggleSidebar() { console.log('toggleSidebar - 待實作'); }
  togglePreview() { console.log('togglePreview - 待實作'); }
  toggleFullscreen() { console.log('toggleFullscreen - 待實作'); }
  handleEscape() { console.log('handleEscape - 待實作'); }
  handleNoteSelection(noteId) { console.log('handleNoteSelection - 待實作', noteId); }
  handleNoteCreation(noteData) { console.log('handleNoteCreation - 待實作', noteData); }
  handleNoteUpdate(noteId, updateData) { console.log('handleNoteUpdate - 待實作', noteId, updateData); }
  handleNoteSaved(data) { console.log('handleNoteSaved - 待實作', data); }
  handleApplicationError(error) { console.log('handleApplicationError - 待實作', error); }
  handleModuleError(error, context) { console.log('handleModuleError - 待實作', error, context); }
  handleNoteOperation(operation, data) { console.log('handleNoteOperation - 待實作', operation, data); }
  handleSettingsOperation(operation, data) { console.log('handleSettingsOperation - 待實作', operation, data); }
}

// 全域應用程式實例
let rendererApp = null;

/**
 * 初始化渲染程序應用程式
 */
async function initializeRendererApp() {
  if (rendererApp) {
    console.warn('渲染程序應用程式已經初始化');
    return rendererApp;
  }
  
  try {
    rendererApp = new RendererApp();
    await rendererApp.initialize();
    return rendererApp;
  } catch (error) {
    console.error('初始化渲染程序應用程式失敗:', error);
    throw error;
  }
}

/**
 * 取得渲染程序應用程式實例
 */
function getRendererApp() {
  return rendererApp;
}

/**
 * 應用程式入口點
 */
async function main() {
  console.log('啟動 Markdown 編輯器渲染程序...');
  
  try {
    // 檢查是否在瀏覽器環境中
    if (typeof document !== 'undefined') {
      // 等待 DOM 載入完成
      if (document.readyState === 'loading') {
        await new Promise(resolve => {
          document.addEventListener('DOMContentLoaded', resolve);
        });
      }
    }
    
    // 初始化應用程式
    await initializeRendererApp();
    
    console.log('Markdown 編輯器渲染程序啟動完成');
    
  } catch (error) {
    console.error('啟動渲染程序失敗:', error);
    
    // 顯示錯誤介面 (只在瀏覽器環境中)
    if (typeof document !== 'undefined') {
      document.body.innerHTML = `
        <div class="startup-error">
          <h1>啟動失敗</h1>
          <p>${error.message}</p>
          <button onclick="window.location.reload()">重試</button>
        </div>
      `;
    }
  }
}

// 導出模組
module.exports = {
  RendererApp,
  initializeRendererApp,
  getRendererApp,
  main
};

// 立即執行主函式
main().catch(console.error);