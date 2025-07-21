/**
 * 渲染程序主入口點整合測試
 * 驗證應用程式啟動流程和模組整合
 */

// Mock Electron 模組
const mockIpcRenderer = {
  invoke: jest.fn(),
  on: jest.fn(),
  send: jest.fn(),
  removeAllListeners: jest.fn()
};

jest.mock('electron', () => ({
  ipcRenderer: mockIpcRenderer
}));

// Mock 模組
jest.mock('../../src/renderer/modules/ui/ui-manager', () => {
  return jest.fn().mockImplementation(() => ({
    initialize: jest.fn().mockResolvedValue(undefined),
    updateSettings: jest.fn(),
    on: jest.fn(),
    getState: jest.fn().mockReturnValue({}),
    restoreState: jest.fn(),
    destroy: jest.fn().mockResolvedValue(undefined)
  }));
});

jest.mock('../../src/renderer/modules/settings/settings-manager', () => {
  return jest.fn().mockImplementation(() => ({
    loadSettings: jest.fn().mockResolvedValue(undefined),
    getSettings: jest.fn().mockReturnValue({
      theme: 'light',
      fontSize: 14,
      autoSave: true
    }),
    getSetting: jest.fn(),
    updateSetting: jest.fn(),
    saveSettings: jest.fn().mockResolvedValue(undefined),
    on: jest.fn(),
    destroy: jest.fn().mockResolvedValue(undefined)
  }));
});

const { RendererApp, initializeRendererApp, getRendererApp, main } = require('../../src/renderer/main');

describe('渲染程序主入口點整合測試', () => {
  let app;
  let mockDocument;
  let mockWindow;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // 重置全域變數
    global.rendererApp = null;
    
    // Mock DOM 環境
    mockDocument = {
      readyState: 'complete',
      body: {
        classList: {
          add: jest.fn(),
          remove: jest.fn()
        },
        appendChild: jest.fn()
      },
      documentElement: {
        setAttribute: jest.fn(),
        style: {
          setProperty: jest.fn()
        },
        classList: {
          add: jest.fn(),
          remove: jest.fn()
        }
      },
      addEventListener: jest.fn(),
      createElement: jest.fn(() => ({
        id: '',
        className: '',
        innerHTML: '',
        style: {},
        addEventListener: jest.fn(),
        remove: jest.fn()
      })),
      getElementById: jest.fn(),
      dispatchEvent: jest.fn()
    };
    
    mockWindow = {
      addEventListener: jest.fn(),
      location: {
        reload: jest.fn()
      }
    };
    
    global.document = mockDocument;
    global.window = mockWindow;
    global.EventTarget = jest.fn().mockImplementation(() => ({
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn()
    }));
    global.CustomEvent = jest.fn();
    
    // Mock console 方法
    global.console = {
      log: jest.fn(),
      error: jest.fn(),
      warn: jest.fn()
    };
    
    // 設定 IPC 模擬回應
    mockIpcRenderer.invoke.mockImplementation((channel, ...args) => {
      switch (channel) {
        case 'app-get-info':
          return Promise.resolve({ name: 'Markdown Editor', version: '1.0.0' });
        case 'app-get-user-data-path':
          return Promise.resolve({ path: '/mock/user/data' });
        case 'app-get-version':
          return Promise.resolve({ version: '1.0.0' });
        case 'window-get-state':
          return Promise.resolve({ width: 800, height: 600, x: 100, y: 100 });
        case 'renderer-ready':
          return Promise.resolve(true);
        case 'check-for-updates':
          return Promise.resolve({ hasUpdate: false });
        case 'error-report':
          return Promise.resolve(true);
        default:
          return Promise.resolve({});
      }
    });
  });
  
  afterEach(() => {
    if (app) {
      app.destroy?.();
    }
  });

  describe('RendererApp 類別', () => {
    test('應該正確建立 RendererApp 實例', () => {
      app = new RendererApp();
      
      expect(app).toBeInstanceOf(RendererApp);
      expect(app.state).toBeDefined();
      expect(app.state.isInitialized).toBe(false);
      expect(app.state.isLoading).toBe(true);
      expect(app.state.modules).toEqual({});
    });

    test('初始狀態應該正確設定', () => {
      app = new RendererApp();
      
      expect(app.state.isInitialized).toBe(false);
      expect(app.state.isLoading).toBe(true);
      expect(app.state.currentView).toBe('editor');
      expect(app.state.errorState).toBe(null);
      expect(app.state.ipcReady).toBe(false);
    });
  });

  describe('應用程式初始化', () => {
    test('應該成功完成完整的初始化流程', async () => {
      app = new RendererApp();
      
      await app.initialize();
      
      // 驗證初始化步驟
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('app-get-info');
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('app-get-user-data-path');
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('renderer-ready', expect.any(Object));
      
      // 驗證狀態
      expect(app.state.isInitialized).toBe(true);
      expect(app.state.isLoading).toBe(false);
      expect(app.state.ipcReady).toBe(true);
      
      // 驗證模組初始化
      expect(app.state.modules.settingsManager).toBeDefined();
      expect(app.state.modules.uiManager).toBeDefined();
    });

    test('IPC 初始化失敗時應該設定錯誤狀態', async () => {
      mockIpcRenderer.invoke.mockRejectedValueOnce(new Error('IPC connection failed'));
      
      app = new RendererApp();
      
      await app.initialize();
      
      // 驗證錯誤狀態
      expect(app.state.errorState).toBeDefined();
      expect(app.state.errorState.type).toBe('initialization-error');
      expect(app.state.isInitialized).toBe(false);
    });

    test('應該正確設定 IPC 事件監聽器', async () => {
      app = new RendererApp();
      await app.initialize();
      
      expect(mockIpcRenderer.on).toHaveBeenCalledWith('theme-changed', expect.any(Function));
      expect(mockIpcRenderer.on).toHaveBeenCalledWith('window-focus', expect.any(Function));
      expect(mockIpcRenderer.on).toHaveBeenCalledWith('window-blur', expect.any(Function));
      expect(mockIpcRenderer.on).toHaveBeenCalledWith('menu-action', expect.any(Function));
    });

    test('載入失敗時應該顯示錯誤狀態', async () => {
      const mockError = new Error('Module initialization failed');
      
      // Mock UIManager 初始化失敗
      const UIManager = require('../../src/renderer/modules/ui/ui-manager');
      UIManager.mockImplementationOnce(() => ({
        initialize: jest.fn().mockRejectedValue(mockError)
      }));
      
      app = new RendererApp();
      
      // 捕獲 console.error 來確認錯誤處理
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      await app.initialize();
      
      expect(consoleSpy).toHaveBeenCalledWith('應用程式初始化失敗:', expect.any(Error));
      expect(app.state.errorState).toBeDefined();
      expect(app.state.errorState.type).toBe('initialization-error');
      
      consoleSpy.mockRestore();
    });
  });

  describe('模組管理', () => {
    test('應該正確初始化設定管理器', async () => {
      app = new RendererApp();
      await app.initialize();
      
      const settingsManager = app.state.modules.settingsManager;
      expect(settingsManager).toBeDefined();
      expect(settingsManager.loadSettings).toHaveBeenCalled();
    });

    test('應該正確初始化 UI 管理器', async () => {
      app = new RendererApp();
      await app.initialize();
      
      const uiManager = app.state.modules.uiManager;
      expect(uiManager).toBeDefined();
      expect(uiManager.initialize).toHaveBeenCalled();
    });

    test('應該建立模組間的連接', async () => {
      app = new RendererApp();
      await app.initialize();
      
      const { settingsManager, uiManager } = app.state.modules;
      
      // 驗證事件監聽器設定
      expect(settingsManager.on).toHaveBeenCalledWith('settings-changed', expect.any(Function));
      expect(uiManager.on).toHaveBeenCalledWith('note-selected', expect.any(Function));
      expect(uiManager.on).toHaveBeenCalledWith('note-created', expect.any(Function));
    });
  });

  describe('錯誤處理', () => {
    test('應該設定全域錯誤處理器', async () => {
      app = new RendererApp();
      await app.initialize();
      
      expect(mockWindow.addEventListener).toHaveBeenCalledWith('error', expect.any(Function));
      expect(mockWindow.addEventListener).toHaveBeenCalledWith('unhandledrejection', expect.any(Function));
    });

    test('應該處理全域錯誤', async () => {
      app = new RendererApp();
      await app.initialize();
      
      const testError = new Error('Test error');
      app.handleGlobalError('test-error', testError);
      
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('error-report', expect.objectContaining({
        type: 'test-error',
        message: 'Test error'
      }));
    });

    test('錯誤報告失敗時不應該拋出錯誤', async () => {
      mockIpcRenderer.invoke.mockRejectedValueOnce(new Error('IPC error'));
      
      app = new RendererApp();
      await app.initialize();
      
      // 這應該不會拋出錯誤
      expect(() => {
        app.handleGlobalError('test-error', new Error('Test error'));
      }).not.toThrow();
    });
  });

  describe('IPC 通信', () => {
    test('應該處理主題變更事件', async () => {
      app = new RendererApp();
      await app.initialize();
      
      app.handleThemeChange('dark');
      
      expect(mockDocument.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark');
    });

    test('應該處理視窗焦點事件', async () => {
      app = new RendererApp();
      await app.initialize();
      
      app.handleWindowFocus();
      
      expect(mockDocument.body.classList.add).toHaveBeenCalledWith('window-focused');
    });

    test('應該處理選單動作', async () => {
      app = new RendererApp();
      await app.initialize();
      
      // Mock 方法
      app.createNewNote = jest.fn();
      app.saveCurrentNote = jest.fn();
      
      app.handleMenuAction('new-note');
      expect(app.createNewNote).toHaveBeenCalled();
      
      app.handleMenuAction('save-note');
      expect(app.saveCurrentNote).toHaveBeenCalled();
    });
  });

  describe('設定管理', () => {
    test('應該應用全域設定', async () => {
      app = new RendererApp();
      await app.initialize();
      
      const settings = {
        theme: 'dark',
        fontSize: 16,
        fontFamily: 'Arial',
        sidebarWidth: 300
      };
      
      app.applyGlobalSettings(settings);
      
      expect(mockDocument.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark');
      expect(mockDocument.documentElement.style.setProperty).toHaveBeenCalledWith('--font-size-base', '16px');
      expect(mockDocument.documentElement.style.setProperty).toHaveBeenCalledWith('--font-family-base', 'Arial');
      expect(mockDocument.documentElement.style.setProperty).toHaveBeenCalledWith('--sidebar-width', '300px');
    });
  });

  describe('工作區狀態管理', () => {
    test('應該儲存工作區狀態', async () => {
      app = new RendererApp();
      await app.initialize();
      
      await app.saveWorkspaceState();
      
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('window-get-state');
      expect(app.state.modules.settingsManager.updateSetting).toHaveBeenCalledWith('workspaceState', expect.any(Object));
      expect(app.state.modules.settingsManager.saveSettings).toHaveBeenCalled();
    });

    test('應該恢復工作區狀態', async () => {
      const mockWorkspaceState = {
        windowBounds: { width: 800, height: 600 },
        uiState: { sidebarVisible: true }
      };
      
      // Mock SettingsManager 建構函式
      const SettingsManager = require('../../src/renderer/modules/settings/settings-manager');
      SettingsManager.mockImplementationOnce(() => ({
        loadSettings: jest.fn().mockResolvedValue(undefined),
        getSettings: jest.fn().mockReturnValue({}),
        getSetting: jest.fn().mockImplementation((key) => {
          if (key === 'workspaceState') return mockWorkspaceState;
          return undefined;
        }),
        updateSetting: jest.fn(),
        saveSettings: jest.fn().mockResolvedValue(undefined),
        on: jest.fn(),
        destroy: jest.fn().mockResolvedValue(undefined)
      }));
      
      app = new RendererApp();
      await app.initialize();
      
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('window-set-bounds', mockWorkspaceState.windowBounds);
    });
  });

  describe('載入狀態管理', () => {
    test('應該顯示和隱藏載入狀態', () => {
      app = new RendererApp();
      
      app.showLoadingState();
      expect(mockDocument.body.classList.add).toHaveBeenCalledWith('app-loading');
      expect(mockDocument.body.appendChild).toHaveBeenCalled();
      
      // Mock getElementById 回傳載入器元素
      const mockLoader = { remove: jest.fn() };
      mockDocument.getElementById.mockReturnValue(mockLoader);
      
      app.hideLoadingState();
      expect(mockDocument.body.classList.remove).toHaveBeenCalledWith('app-loading');
      expect(mockLoader.remove).toHaveBeenCalled();
    });
  });

  describe('應用程式狀態', () => {
    test('應該返回正確的應用程式狀態', async () => {
      app = new RendererApp();
      await app.initialize();
      
      const state = app.getApplicationState();
      
      expect(state.isInitialized).toBe(true);
      expect(state.modules).toContain('settingsManager');
      expect(state.modules).toContain('uiManager');
      expect(state.timestamp).toBeDefined();
    });

    test('應該檢查未儲存的變更', async () => {
      app = new RendererApp();
      
      // Mock 模組有未儲存的變更
      app.state.modules.testModule = {
        hasUnsavedChanges: jest.fn().mockReturnValue(true)
      };
      
      expect(app.hasUnsavedChanges()).toBe(true);
      
      app.state.modules.testModule.hasUnsavedChanges.mockReturnValue(false);
      expect(app.hasUnsavedChanges()).toBe(false);
    });
  });

  describe('應用程式銷毀', () => {
    test('應該正確銷毀應用程式', async () => {
      app = new RendererApp();
      await app.initialize();
      
      const settingsManager = app.state.modules.settingsManager;
      const uiManager = app.state.modules.uiManager;
      
      await app.destroy();
      
      expect(settingsManager.updateSetting).toHaveBeenCalled();
      expect(settingsManager.saveSettings).toHaveBeenCalled();
      expect(uiManager.destroy).toHaveBeenCalled();
      
      expect(app.state.isInitialized).toBe(false);
      expect(app.state.modules).toEqual({});
    });
  });
});

describe('全域函式', () => {
  let originalRendererApp;
  
  beforeEach(() => {
    // 儲存並重置模組全域變數
    const mainModule = require('../../src/renderer/main');
    originalRendererApp = mainModule.rendererApp;
    
    // 使用 delete 重置模組級別的 rendererApp 變數
    delete require.cache[require.resolve('../../src/renderer/main')];
    
    // 重新設定 IPC mock 為成功狀態
    mockIpcRenderer.invoke.mockImplementation((channel, ...args) => {
      switch (channel) {
        case 'app-get-info':
          return Promise.resolve({ name: 'Markdown Editor', version: '1.0.0' });
        case 'app-get-user-data-path':
          return Promise.resolve({ path: '/mock/user/data' });
        case 'app-get-version':
          return Promise.resolve({ version: '1.0.0' });
        case 'window-get-state':
          return Promise.resolve({ width: 800, height: 600, x: 100, y: 100 });
        case 'renderer-ready':
          return Promise.resolve(true);
        case 'check-for-updates':
          return Promise.resolve({ hasUpdate: false });
        case 'error-report':
          return Promise.resolve(true);
        default:
          return Promise.resolve({});
      }
    });
  });
  
  afterEach(() => {
    // 恢復原始狀態
    const mainModule = require('../../src/renderer/main');
    if (originalRendererApp !== undefined) {
      mainModule.rendererApp = originalRendererApp;
    }
  });

  test('initializeRendererApp 應該建立並初始化應用程式', async () => {
    const { initializeRendererApp } = require('../../src/renderer/main');
    const app = await initializeRendererApp();
    
    expect(app).toBeInstanceOf(RendererApp);
    expect(app.state.isInitialized).toBe(true);
  });

  test('重複初始化應該返回相同實例', async () => {
    const { initializeRendererApp } = require('../../src/renderer/main');
    const app1 = await initializeRendererApp();
    const app2 = await initializeRendererApp();
    
    expect(app1).toBe(app2);
  });

  test('getRendererApp 應該返回應用程式實例', async () => {
    const { initializeRendererApp, getRendererApp } = require('../../src/renderer/main');
    const app1 = await initializeRendererApp();
    const app2 = getRendererApp();
    
    expect(app1).toBe(app2);
  });

  test('main 函式應該成功啟動應用程式', async () => {
    // Mock DOM 已載入
    global.document.readyState = 'complete';
    
    const { main } = require('../../src/renderer/main');
    
    // 這不應該拋出錯誤
    await expect(main()).resolves.not.toThrow();
  });

  test('main 函式應該等待 DOM 載入', async () => {
    global.document.readyState = 'loading';
    
    // Mock addEventListener 來模擬 DOMContentLoaded
    const addEventListenerSpy = jest.spyOn(document, 'addEventListener')
      .mockImplementation((event, callback) => {
        if (event === 'DOMContentLoaded') {
          setTimeout(callback, 0);
        }
      });
    
    const { main } = require('../../src/renderer/main');
    
    await expect(main()).resolves.not.toThrow();
    
    addEventListenerSpy.mockRestore();
  });

  test('main 函式應該優雅處理初始化問題', async () => {
    // 設定一些 IPC 調用失敗，但應用程式應該能夠繼續運行
    mockIpcRenderer.invoke.mockImplementation((channel) => {
      if (channel === 'check-for-updates') {
        return Promise.reject(new Error('Update check failed'));
      }
      // 其他調用正常
      switch (channel) {
        case 'app-get-info':
          return Promise.resolve({ name: 'Markdown Editor', version: '1.0.0' });
        case 'app-get-user-data-path':
          return Promise.resolve({ path: '/mock/user/data' });
        default:
          return Promise.resolve({});
      }
    });
    
    global.document.readyState = 'complete';
    global.document.body = {
      innerHTML: '',
      classList: { add: jest.fn(), remove: jest.fn() },
      appendChild: jest.fn()
    };
    
    const { main } = require('../../src/renderer/main');
    
    // 應該成功完成而不拋出錯誤
    await expect(main()).resolves.not.toThrow();
    
    // 應該沒有設定錯誤 HTML（因為應用程式能夠優雅處理錯誤）
    expect(global.document.body.innerHTML).not.toContain('啟動失敗');
  });
});