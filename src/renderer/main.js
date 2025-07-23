/*
---
task_id: "7.1"
status: "Completed"
next_task: "7.2"
documentation_status: "Completed"  
documentation_next_task: "7.2"
testing_hook: "Completed"
git_commit_hook: "Completed"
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

// 匯入錯誤處理和日誌系統
const { errorHandler, ErrorTypes } = require(path.join(__dirname, '../shared/error-handler'));
const { logger } = require(path.join(__dirname, '../shared/logger'));

// 匯入應用程式模組 
const UIManager = require('./modules/ui/ui-manager');
const SettingsManager = require('./modules/settings/settings-manager');
const StorageManager = require('./modules/storage/storage-manager');
const NoteManager = require('./modules/notes/note-manager');
const MarkdownEditor = require('./modules/editor/markdown-editor');
const { PerformanceMonitor } = require('./modules/performance/performance-monitor');

/**
 * 主應用程式控制器
 * 管理整個渲染程序的應用程式生命週期
 */
class RendererApp {
  constructor() {
    // 初始化效能監控器
    this.performanceMonitor = new PerformanceMonitor();
    this.performanceMonitor.startMonitoring();
    this.performanceMonitor.recordStartupPhase('constructor', 'RendererApp 建構函數執行');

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
    
    // 將效能監控器添加到模組註冊表
    this.moduleRegistry.set('performanceMonitor', this.performanceMonitor);
    
    logger.info('RendererApp 已建立，效能監控已啟動');
  }

  /**
   * 初始化應用程式
   */
  async initialize() {
    try {
      logger.info('=== 開始初始化渲染程序應用程式 ===');
      this.performanceMonitor.recordStartupPhase('init-start', '開始初始化流程');
      
      // 顯示載入狀態
      this.showLoadingState();
      logger.info('✓ 載入狀態已顯示');
      this.performanceMonitor.recordStartupPhase('loading-state', '載入狀態顯示完成');
      
      // 1. 設定錯誤處理
      logger.info('步驟 1: 設定錯誤處理...');
      await this.setupErrorHandling();
      logger.info('✓ 錯誤處理設定完成');
      this.performanceMonitor.recordStartupPhase('error-handling', '錯誤處理設定完成');
      
      // 2. 初始化 IPC 通信
      logger.info('步驟 2: 初始化 IPC 通信...');
      await this.initializeIPC();
      logger.info('✓ IPC 通信初始化完成');
      this.performanceMonitor.recordStartupPhase('ipc-init', 'IPC 通信初始化完成');
      
      // 3. 載入應用程式設定
      logger.info('步驟 3: 載入應用程式設定...');
      await this.loadApplicationSettings();
      logger.info('✓ 應用程式設定載入完成');
      this.performanceMonitor.recordStartupPhase('settings-load', '應用程式設定載入完成');
      
      // 4. 初始化核心模組
      logger.info('步驟 4: 初始化核心模組...');
      await this.initializeCoreModules();
      logger.info('✓ 核心模組初始化完成');
      this.performanceMonitor.recordStartupPhase('core-modules-init', '核心模組初始化完成');
      
      // 5. 建立模組間連接
      logger.info('步驟 5: 建立模組間連接...');
      await this.establishModuleConnections();
      logger.info('✓ 模組間連接建立完成');
      this.performanceMonitor.recordStartupPhase('module-connections', '模組間連接建立完成');
      
      // 6. 設定事件監聽器
      logger.info('步驟 6: 設定事件監聽器...');
      await this.setupEventListeners();
      logger.info('✓ 事件監聽器設定完成');
      this.performanceMonitor.recordStartupPhase('event-listeners', '事件監聽器設定完成');
      
      // 7. 執行啟動後處理
      logger.info('步驟 7: 執行啟動後處理...');
      await this.performPostInitialization();
      logger.info('✓ 啟動後處理完成');
      this.performanceMonitor.recordStartupPhase('post-init', '啟動後處理完成');
      
      // 標記初始化完成
      logger.info('步驟 8: 標記初始化完成...');
      this.state.isInitialized = true;
      this.state.isLoading = false;
      logger.info('✓ 狀態已更新: isInitialized =', this.state.isInitialized);
      
      // 隱藏載入狀態
      this.hideLoadingState();
      logger.info('✓ 載入狀態已隱藏');
      this.performanceMonitor.recordStartupPhase('ui-ready', 'UI 準備完成');
      
      logger.info('=== 渲染程序應用程式初始化完成 ===');
      
      // 發射初始化完成事件
      this.emit('app-initialized', { timestamp: new Date().toISOString() });
      logger.info('✓ 初始化完成事件已發射');
      
      // 通知主程序應用程式就緒
      await this.notifyMainProcessReady();
      logger.info('✓ 主程序通知完成');
      
      // 完成啟動時間測量
      const totalStartupTime = this.performanceMonitor.completeStartupMeasurement();
      logger.info(`總啟動時間: ${totalStartupTime}ms`);
      
    } catch (error) {
      logger.error('在 initialize() 中捕獲錯誤:', error);
      logger.error('錯誤堆疊:', error.stack);
      this.performanceMonitor.recordStartupPhase('init-error', `初始化失敗: ${error.message}`);
      await this.handleInitializationError(error);
    }
  }

  /**
   * 設定錯誤處理
   */
  async setupErrorHandling() {
    logger.info('設定錯誤處理機制...');
    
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
      logger.error('IPC 通信錯誤:', error);
      this.reportErrorToMain('ipc-error', error, context);
    });
    
    // 模組錯誤處理
    this.errorHandlers.set('module-error', (error, context) => {
      logger.error('模組錯誤:', error);
      this.handleModuleError(error, context);
    });
    
    logger.info('錯誤處理機制設定完成');
  }

  /**
   * 初始化 IPC 通信
   */
  async initializeIPC() {
    logger.info('初始化 IPC 通信...');
    
    try {
      // 測試 IPC 連接
      const appInfo = await ipcRenderer.invoke('app-get-info');
      logger.info('IPC 連接測試成功:', appInfo);
      
      // 設定 IPC 事件監聽器
      this.setupIPCListeners();
      
      // 註冊 IPC 處理器
      this.registerIPCHandlers();
      
      this.state.ipcReady = true;
      logger.info('IPC 通信初始化完成');
      
    } catch (error) {
      logger.error('IPC 初始化失敗:', error);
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
    
    logger.info('IPC 事件監聽器設定完成');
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
    
    logger.info('IPC 處理器註冊完成');
  }

  /**
   * 載入應用程式設定
   */
  async loadApplicationSettings() {
    logger.info('載入應用程式設定...');
    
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
      
      logger.info('應用程式設定載入完成');
      
    } catch (error) {
      logger.error('載入應用程式設定失敗:', error);
      // 使用預設設定繼續
    }
  }

  /**
   * 初始化核心模組
   */
  async initializeCoreModules() {
    logger.info('初始化核心模組...');
    
    try {
      // 1. 初始化儲存管理器
      const userDataPath = await ipcRenderer.invoke('app-get-user-data-path');
      this.state.modules.storageManager = new StorageManager({
        userDataPath: userDataPath?.path || '/default/path',
        enableBackup: true,
        backupInterval: 5 * 60 * 1000 // 5分鐘
      });
      
      await this.state.modules.storageManager.initialize();
      
      // 2. 初始化筆記管理器
      this.state.modules.noteManager = new NoteManager(this.state.modules.storageManager, {
        autoSave: true,
        autoSaveDelay: 2000
      });
      
      await this.state.modules.noteManager.initialize();
      
      // 3. 初始化 Markdown 編輯器
      if (typeof document !== 'undefined') {
        // 建立編輯器容器
        const editorContainer = document.createElement('div');
        editorContainer.id = 'markdown-editor-container';
        
        this.state.modules.markdownEditor = new MarkdownEditor(editorContainer, {
          theme: this.state.modules.settingsManager?.get('theme') || 'light',
          viewMode: 'split',
          enableLineNumbers: true,
          enableWordWrap: true,
          fontSize: this.state.modules.settingsManager?.get('fontSize') || 14
        });
        
        await this.state.modules.markdownEditor.initialize();
      } else {
        // 在測試環境中建立一個空的編輯器實例
        logger.info('在測試環境中跳過 MarkdownEditor DOM 初始化');
        this.state.modules.markdownEditor = null;
      }
      
      // 4. 初始化 UI 管理器
      this.state.modules.uiManager = new UIManager({
        container: (typeof document !== 'undefined' && document.body) || null,
        settings: this.state.modules.settingsManager?.getAll() || {},
        storageManager: this.state.modules.storageManager,
        noteManager: this.state.modules.noteManager,
        markdownEditor: this.state.modules.markdownEditor
      });
      
      await this.state.modules.uiManager.initialize();
      
      // 註冊模組到註冊表
      this.moduleRegistry.set('settingsManager', this.state.modules.settingsManager);
      this.moduleRegistry.set('storageManager', this.state.modules.storageManager);
      this.moduleRegistry.set('noteManager', this.state.modules.noteManager);
      this.moduleRegistry.set('markdownEditor', this.state.modules.markdownEditor);
      this.moduleRegistry.set('uiManager', this.state.modules.uiManager);
      
      logger.info('核心模組初始化完成');
      
    } catch (error) {
      throw new Error(`核心模組初始化失敗: ${error.message}`);
    }
  }

  /**
   * 建立模組間連接
   */
  async establishModuleConnections() {
    logger.info('建立模組間連接...');
    
    try {
      const { settingsManager, storageManager, noteManager, markdownEditor, uiManager } = this.state.modules;
      
      // 1. 設定管理器事件
      if (settingsManager) {
        settingsManager.on('settings-changed', (settings) => {
          // 更新所有模組的設定
          if (uiManager) {
            uiManager.updateSettings(settings);
          }
          if (markdownEditor) {
            markdownEditor.updateSettings(settings);
          }
          this.applyGlobalSettings(settings);
        });
      }
      
      // 2. 儲存管理器事件
      if (storageManager) {
        storageManager.on('storage-initialized', () => {
          logger.info('儲存系統已初始化');
          this.emit('storage-ready');
        });
        
        storageManager.on('migration-completed', (data) => {
          logger.info(`資料遷移完成，遷移了 ${data.notesCount} 個筆記`);
          this.emit('migration-completed', data);
        });
        
        storageManager.on('backup-created', (data) => {
          logger.info(`備份已建立: ${data.timestamp}`);
          this.emit('backup-created', data);
        });
      }
      
      // 3. 筆記管理器事件
      if (noteManager) {
        noteManager.on('note-created', (note) => {
          logger.info(`筆記已建立: ${note.title}`);
          if (uiManager) {
            uiManager.addNote(note);
          }
          this.emit('note-created', note);
        });
        
        noteManager.on('note-updated', (note) => {
          logger.info(`筆記已更新: ${note.title}`);
          if (uiManager) {
            uiManager.updateNote(note);
          }
          this.emit('note-updated', note);
        });
        
        noteManager.on('note-deleted', (note) => {
          logger.info(`筆記已刪除: ${note.title || note.id}`);
          if (uiManager) {
            uiManager.removeNote(note.id || note);
          }
          this.emit('note-deleted', note);
        });
        
        noteManager.on('current-note-changed', (note) => {
          if (markdownEditor) {
            markdownEditor.loadNote(note);
          }
          this.emit('current-note-changed', note);
        });
      }
      
      // 4. Markdown 編輯器事件
      if (markdownEditor) {
        markdownEditor.on('content-changed', (data) => {
          if (noteManager && noteManager.getCurrentNote()) {
            // 排程自動儲存
            noteManager.scheduleAutoSave(noteManager.getCurrentNote().id, {
              content: data.content,
              metadata: {
                wordCount: markdownEditor.calculateWordCount(data.content),
                readingTime: markdownEditor.calculateReadingTime(data.content)
              }
            });
          }
          this.emit('editor-content-changed', data);
        });
        
        markdownEditor.on('save-requested', (data) => {
          if (noteManager) {
            noteManager.saveNote(data.noteId, data.updates);
          }
        });
        
        markdownEditor.on('view-mode-changed', (mode) => {
          this.emit('view-mode-changed', mode);
        });
      }
      
      // 5. UI 管理器事件
      if (uiManager) {
        uiManager.on('note-selected', (noteId) => {
          this.handleNoteSelection(noteId);
        });
        
        uiManager.on('note-create-requested', (noteData) => {
          this.handleNoteCreation(noteData);
        });
        
        uiManager.on('note-delete-requested', (noteId) => {
          this.handleNoteDeletion(noteId);
        });
        
        uiManager.on('search-requested', (query) => {
          this.handleSearchRequest(query);
        });
        
        uiManager.on('export-requested', (exportData) => {
          this.handleExportRequest(exportData);
        });
        
        uiManager.on('settings-requested', () => {
          this.showSettingsPanel();
        });
        
        uiManager.on('sidebar-toggled', (visible) => {
          this.emit('sidebar-toggled', visible);
        });
      }
      
      // 6. 應用程式層事件處理
      this.setupApplicationEventHandlers();
      
      logger.info('模組間連接建立完成');
      
    } catch (error) {
      throw new Error(`建立模組間連接失敗: ${error.message}`);
    }
  }

  /**
   * 設定事件監聽器
   */
  async setupEventListeners() {
    logger.info('設定應用程式事件監聽器...');
    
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
    
    logger.info('應用程式事件監聽器設定完成');
  }

  /**
   * 執行啟動後處理
   */
  async performPostInitialization() {
    logger.info('執行啟動後處理...');
    
    try {
      // 應用全域設定
      if (this.state.modules.settingsManager) {
        const settings = this.state.modules.settingsManager.getAll();
        this.applyGlobalSettings(settings);
      }
      
      // 載入最後的工作狀態
      await this.restoreWorkspaceState();
      
      // 檢查更新（如果啟用）
      await this.checkForUpdates();
      
      logger.info('啟動後處理完成');
      
    } catch (error) {
      logger.error('啟動後處理失敗:', error);
      // 不阻止應用程式啟動
    }
  }

  /**
   * 處理初始化錯誤
   */
  async handleInitializationError(error) {
    logger.error('應用程式初始化失敗:', error);
    
    // 標記為初始化失敗，但不是成功
    this.state.isInitialized = false;
    this.state.isLoading = false;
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
  async handleGlobalError(type, error, context = {}) {
    logger.error(`全域錯誤 (${type}):`, error);
    
    // 使用統一錯誤處理器
    const errorType = this.mapErrorType(type);
    await errorHandler.handleError(error, {
      type: errorType,
      context: { ...context, source: 'renderer', errorType: type }
    });
    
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
   * 映射錯誤類型到 ErrorTypes
   */
  mapErrorType(type) {
    const typeMap = {
      'initialization-error': ErrorTypes.APPLICATION,
      'module-error': ErrorTypes.APPLICATION,
      'file-error': ErrorTypes.FILESYSTEM,
      'network-error': ErrorTypes.NETWORK,
      'validation-error': ErrorTypes.VALIDATION,
      'permission-error': ErrorTypes.PERMISSION
    };
    
    return typeMap[type] || ErrorTypes.APPLICATION;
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
      logger.error('無法報告錯誤到主程序:', ipcError);
    }
  }

  /**
   * 處理主題變更
   */
  handleThemeChange(theme) {
    logger.info('處理主題變更:', theme);
    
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
    logger.info('視窗獲得焦點');
    if (typeof document !== 'undefined') {
      document.body.classList.add('window-focused');
    }
    this.emit('window-focused');
  }

  /**
   * 處理視窗失焦
   */
  handleWindowBlur() {
    logger.info('視窗失去焦點');
    if (typeof document !== 'undefined') {
      document.body.classList.remove('window-focused');
    }
    this.emit('window-blurred');
  }

  /**
   * 處理選單動作
   */
  handleMenuAction(action, data) {
    logger.info('處理選單動作:', action, data);
    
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
        logger.warn('未知的選單動作:', action);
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
      key.toUpperCase()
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
    logger.info('應用全域設定:', settings);
    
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
    logger.info('恢復工作區狀態...');
    
    try {
      // 從設定中獲取上次的狀態
      if (this.state.modules.settingsManager) {
        const workspaceState = this.state.modules.settingsManager.get('workspaceState');
        
        if (workspaceState) {
          // 恢復視窗狀態
          if (workspaceState.windowBounds) {
            await ipcRenderer.invoke('window-set-bounds', workspaceState.windowBounds);
          }
          
          // 恢復 UI 狀態
          if (this.state.modules.uiManager && workspaceState.uiState) {
            this.state.modules.uiManager.restoreState(workspaceState.uiState);
          }
          
          logger.info('工作區狀態恢復完成');
        } else {
          logger.info('無先前工作區狀態可恢復');
        }
      }
      
    } catch (error) {
      logger.error('恢復工作區狀態失敗:', error);
    }
  }

  /**
   * 儲存工作區狀態
   */
  async saveWorkspaceState() {
    logger.info('儲存工作區狀態...');
    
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
      
      logger.info('工作區狀態儲存完成');
      
    } catch (error) {
      logger.error('儲存工作區狀態失敗:', error);
    }
  }

  /**
   * 檢查更新
   */
  async checkForUpdates() {
    logger.info('檢查應用程式更新...');
    
    try {
      // 通知主程序檢查更新
      await ipcRenderer.invoke('check-for-updates');
      
    } catch (error) {
      logger.error('檢查更新失敗:', error);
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
      
      logger.info('已通知主程序應用程式就緒');
      
    } catch (error) {
      logger.error('通知主程序失敗:', error);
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
    logger.info('正在銷毀渲染程序應用程式...');
    
    try {
      // 生成最終效能報告
      if (this.performanceMonitor) {
        const finalReport = this.performanceMonitor.generatePerformanceReport();
        logger.info('最終效能報告:', finalReport);
      }
      
      // 儲存工作區狀態
      await this.saveWorkspaceState();
      
      // 銷毀所有模組
      for (const module of Object.values(this.state.modules)) {
        if (module.destroy) {
          await module.destroy();
        }
      }
      
      // 銷毀效能監控器
      if (this.performanceMonitor) {
        this.performanceMonitor.destroy();
        this.performanceMonitor = null;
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
      
      logger.info('渲染程序應用程式已銷毀');
      
    } catch (error) {
      logger.error('銷毀應用程式時發生錯誤:', error);
    }
  }

  /**
   * 設定應用程式層事件處理器
   */
  setupApplicationEventHandlers() {
    // 全域應用程式事件已在 setupEventHandlers() 中設置
    logger.info('設置應用程式事件處理器完成');
  }


  // 實作應用程式功能方法
  
  /**
   * 建立新筆記
   */
  async createNewNote(noteData = {}) {
    try {
      if (this.state.modules.noteManager) {
        const note = await this.state.modules.noteManager.createNote(
          noteData.title || '新筆記',
          noteData.content || '',
          noteData
        );
        
        // 設定為當前筆記
        this.state.modules.noteManager.setCurrentNote(note.id);
        
        logger.info(`建立新筆記: ${note.title}`);
        return note;
      }
    } catch (error) {
      logger.error('建立新筆記失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 儲存當前筆記
   */
  async saveCurrentNote() {
    try {
      if (this.state.modules.noteManager && this.state.modules.markdownEditor) {
        const currentNote = this.state.modules.noteManager.getCurrentNote();
        if (currentNote) {
          const content = this.state.modules.markdownEditor.getContent();
          const updates = {
            content,
            metadata: {
              ...currentNote.metadata,
              wordCount: this.state.modules.markdownEditor.calculateWordCount(content),
              readingTime: this.state.modules.markdownEditor.calculateReadingTime(content)
            }
          };
          
          await this.state.modules.noteManager.saveNote(currentNote.id, updates);
          logger.info(`筆記已儲存: ${currentNote.title}`);
        }
      }
    } catch (error) {
      logger.error('儲存筆記失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 開啟筆記
   */
  openNote(noteId) {
    try {
      if (this.state.modules.noteManager) {
        this.state.modules.noteManager.setCurrentNote(noteId);
        logger.info(`開啟筆記: ${noteId}`);
      }
    } catch (error) {
      logger.error('開啟筆記失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 處理筆記選擇
   */
  async handleNoteSelection(noteId) {
    try {
      if (this.state.modules.noteManager) {
        const note = await this.state.modules.noteManager.getNote(noteId);
        this.state.modules.noteManager.setCurrentNote(noteId);
        logger.info(`選擇筆記: ${note.title}`);
      }
    } catch (error) {
      logger.error('選擇筆記失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 處理筆記建立
   */
  async handleNoteCreation(noteData) {
    return await this.createNewNote(noteData);
  }

  /**
   * 處理筆記刪除
   */
  async handleNoteDeletion(noteId) {
    try {
      if (this.state.modules.noteManager) {
        const note = await this.state.modules.noteManager.getNote(noteId);
        
        // 確認刪除
        if (typeof window !== 'undefined') {
          const confirmed = confirm(`確定要刪除筆記「${note.title}」嗎？`);
          if (!confirmed) return;
        }
        
        await this.state.modules.noteManager.deleteNote(noteId);
        logger.info(`筆記已刪除: ${note.title}`);
      }
    } catch (error) {
      logger.error('刪除筆記失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 處理搜尋請求
   */
  async handleSearchRequest(query) {
    try {
      if (this.state.modules.noteManager) {
        const results = await this.state.modules.noteManager.searchNotes(query);
        this.emit('search-results', { query, results });
        logger.info(`搜尋「${query}」找到 ${results.length} 個結果`);
        return results;
      }
    } catch (error) {
      logger.error('搜尋失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 處理匯出請求
   */
  async handleExportRequest(exportData) {
    try {
      const { noteId, format = 'markdown', filename } = exportData;
      
      if (this.state.modules.noteManager) {
        const content = await this.state.modules.noteManager.exportNote(noteId, format);
        
        // 使用 IPC 呼叫主程序的檔案儲存對話框
        const result = await ipcRenderer.invoke('show-save-dialog', {
          defaultPath: filename || `note.${format}`,
          filters: this.getExportFilters(format)
        });
        
        if (!result.canceled && result.filePath) {
          await ipcRenderer.invoke('write-file', result.filePath, content);
          logger.info(`筆記已匯出: ${result.filePath}`);
          this.emit('export-completed', { filePath: result.filePath, format });
        }
      }
    } catch (error) {
      logger.error('匯出失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 取得匯出檔案篩選器
   */
  getExportFilters(format) {
    const filters = {
      markdown: [{ name: 'Markdown 檔案', extensions: ['md'] }],
      html: [{ name: 'HTML 檔案', extensions: ['html'] }],
      json: [{ name: 'JSON 檔案', extensions: ['json'] }],
      txt: [{ name: '文字檔案', extensions: ['txt'] }]
    };
    
    return filters[format] || [{ name: '所有檔案', extensions: ['*'] }];
  }

  /**
   * 顯示設定面板
   */
  showSettingsPanel() {
    try {
      if (this.state.modules.uiManager) {
        this.state.modules.uiManager.showSettingsPanel();
        logger.info('顯示設定面板');
      }
    } catch (error) {
      logger.error('顯示設定面板失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 切換側邊欄
   */
  toggleSidebar() {
    try {
      if (this.state.modules.uiManager) {
        this.state.modules.uiManager.toggleSidebar();
        logger.info('切換側邊欄');
      }
    } catch (error) {
      logger.error('切換側邊欄失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 切換預覽模式
   */
  togglePreview() {
    try {
      if (this.state.modules.markdownEditor) {
        const currentMode = this.state.modules.markdownEditor.state.viewMode;
        const newMode = currentMode === 'edit' ? 'split' : 
                      currentMode === 'split' ? 'preview' : 'edit';
        this.state.modules.markdownEditor.setViewMode(newMode);
        logger.info(`切換預覽模式: ${newMode}`);
      }
    } catch (error) {
      logger.error('切換預覽模式失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 切換全螢幕
   */
  toggleFullscreen() {
    try {
      if (typeof document !== 'undefined') {
        if (document.fullscreenElement) {
          document.exitFullscreen();
        } else {
          document.documentElement.requestFullscreen();
        }
        logger.info('切換全螢幕');
      }
    } catch (error) {
      logger.error('切換全螢幕失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 處理 Escape 鍵
   */
  handleEscape() {
    try {
      // 關閉開啟的面板
      if (this.state.modules.uiManager) {
        this.state.modules.uiManager.closeAllPanels();
      }
      
      // 關閉搜尋
      if (this.state.modules.markdownEditor) {
        this.state.modules.markdownEditor.closeSearch();
      }
      
      logger.info('處理 Escape 鍵');
    } catch (error) {
      logger.error('處理 Escape 鍵失敗:', error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 處理應用程式錯誤
   */
  handleApplicationError(error) {
    logger.error('應用程式錯誤:', error);
    
    // 發射錯誤事件
    this.emit('application-error', error);
    
    // 報告錯誤到主程序
    this.reportErrorToMain('application-error', error);
    
    // 可以在這裡添加使用者友善的錯誤提示
    if (typeof window !== 'undefined' && this.state.modules.uiManager) {
      this.state.modules.uiManager.showErrorMessage('操作失敗', error.message);
    }
  }

  /**
   * 處理模組錯誤
   */
  handleModuleError(error, context) {
    logger.error('模組錯誤:', error, '上下文:', context);
    
    this.emit('module-error', { error, context });
    this.reportErrorToMain('module-error', error, context);
  }

  /**
   * 處理筆記操作
   */
  async handleNoteOperation(operation, data) {
    try {
      switch (operation) {
        case 'create':
          return await this.createNewNote(data);
        case 'update':
          return await this.state.modules.noteManager?.updateNote(data.id, data.updates);
        case 'delete':
          return await this.handleNoteDeletion(data.id);
        case 'get':
          return await this.state.modules.noteManager?.getNote(data.id);
        case 'search':
          return await this.handleSearchRequest(data.query);
        case 'export':
          return await this.handleExportRequest(data);
        default:
          throw new Error(`未知的筆記操作: ${operation}`);
      }
    } catch (error) {
      logger.error(`筆記操作失敗 ${operation}:`, error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 處理設定操作
   */
  async handleSettingsOperation(operation, data) {
    try {
      switch (operation) {
        case 'get':
          return this.state.modules.settingsManager?.getAll();
        case 'update':
          return this.state.modules.settingsManager?.updateSettings(data);
        case 'reset':
          return this.state.modules.settingsManager?.resetToDefaults();
        default:
          throw new Error(`未知的設定操作: ${operation}`);
      }
    } catch (error) {
      logger.error(`設定操作失敗 ${operation}:`, error);
      this.handleApplicationError(error);
    }
  }

  /**
   * 獲取效能報告
   */
  getPerformanceReport() {
    if (!this.performanceMonitor) {
      return { error: '效能監控器未初始化' };
    }
    
    return this.performanceMonitor.generatePerformanceReport();
  }

  /**
   * 執行大檔案效能測試
   */
  async runLargeFilePerformanceTest(fileSize) {
    if (!this.performanceMonitor) {
      throw new Error('效能監控器未初始化');
    }
    
    logger.info(`開始執行大檔案效能測試 (${fileSize / 1024 / 1024}MB)`);
    return await this.performanceMonitor.testLargeFilePerformance(fileSize);
  }

  /**
   * 執行 UI 響應性測試
   */
  async runUIResponsivenessTest() {
    if (!this.performanceMonitor) {
      throw new Error('效能監控器未初始化');
    }
    
    logger.info('開始執行 UI 響應性測試');
    return await this.performanceMonitor.testUIResponsiveness();
  }

  /**
   * 獲取記憶體使用資訊
   */
  getMemoryInfo() {
    if (!this.performanceMonitor) {
      return { error: '效能監控器未初始化' };
    }
    
    return this.performanceMonitor.getMemoryInfo();
  }

  /**
   * 強制執行垃圾回收
   */
  forceGarbageCollection() {
    if (!this.performanceMonitor) {
      logger.warn('效能監控器未初始化，無法執行垃圾回收');
      return false;
    }
    
    this.performanceMonitor.forceGarbageCollection();
    return true;
  }
}

// 全域應用程式實例
let rendererApp = null;

/**
 * 初始化渲染程序應用程式
 */
async function initializeRendererApp() {
  if (rendererApp) {
    logger.warn('渲染程序應用程式已經初始化');
    return rendererApp;
  }
  
  try {
    rendererApp = new RendererApp();
    await rendererApp.initialize();
    return rendererApp;
  } catch (error) {
    logger.error('初始化渲染程序應用程式失敗:', error);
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
  logger.info('啟動 Markdown 編輯器渲染程序...');
  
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
    
    logger.info('Markdown 編輯器渲染程序啟動完成');
    
  } catch (error) {
    logger.error('啟動渲染程序失敗:', error);
    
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

// 只在非測試環境中立即執行主函式
if (process.env.NODE_ENV !== 'test') {
  main().catch(logger.error);
}