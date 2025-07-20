/**
 * 主程序單元測試
 * 測試 Electron 主程序的核心功能
 */

const { app, BrowserWindow } = require('electron');

// 模擬 Electron 模組
jest.mock('electron', () => ({
  app: {
    whenReady: jest.fn(),
    on: jest.fn(),
    quit: jest.fn(),
    isReady: jest.fn(() => true)
  },
  BrowserWindow: jest.fn(() => ({
    loadURL: jest.fn(),
    loadFile: jest.fn(),
    show: jest.fn(),
    focus: jest.fn(),
    on: jest.fn(),
    once: jest.fn(),
    webContents: {
      openDevTools: jest.fn(),
      setWindowOpenHandler: jest.fn(),
      on: jest.fn(),
      executeJavaScript: jest.fn()
    }
  })),
  ipcMain: {
    handle: jest.fn(),
    on: jest.fn()
  }
}));

// 模擬 path 模組
jest.mock('path', () => ({
  join: jest.fn((...args) => args.join('/'))
}));

describe('主程序測試', () => {
  let mainProcess;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // 設定環境變數
    process.env.NODE_ENV = 'test';
    
    // 重新載入主程序模組
    jest.resetModules();
    mainProcess = require('../../src/main/index');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createMainWindow', () => {
    test('應該建立具有正確設定的主視窗', () => {
      mainProcess.createMainWindow();

      expect(BrowserWindow).toHaveBeenCalledWith({
        width: 1400,
        height: 900,
        minWidth: 800,
        minHeight: 600,
        show: false,
        icon: expect.any(String),
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          enableRemoteModule: false,
          preload: expect.stringContaining('preload.js'),
          webSecurity: true
        },
        titleBarStyle: expect.any(String)
      });
    });

    test('在開發模式下應該載入開發伺服器 URL', () => {
      process.env.NODE_ENV = 'development';
      
      const mockWindow = {
        loadURL: jest.fn(),
        loadFile: jest.fn(),
        show: jest.fn(),
        focus: jest.fn(),
        on: jest.fn(),
        once: jest.fn((event, callback) => {
          if (event === 'ready-to-show') {
            callback();
          }
        }),
        webContents: {
          openDevTools: jest.fn(),
          setWindowOpenHandler: jest.fn(),
          on: jest.fn(),
          executeJavaScript: jest.fn()
        }
      };

      BrowserWindow.mockReturnValue(mockWindow);
      
      mainProcess.createMainWindow();

      expect(mockWindow.loadURL).toHaveBeenCalledWith('http://localhost:5173');
      expect(mockWindow.webContents.openDevTools).toHaveBeenCalled();
    });

    test('在生產模式下應該載入本地檔案', () => {
      process.env.NODE_ENV = 'production';
      
      const mockWindow = {
        loadURL: jest.fn(),
        loadFile: jest.fn(),
        show: jest.fn(),
        focus: jest.fn(),
        on: jest.fn(),
        once: jest.fn((event, callback) => {
          if (event === 'ready-to-show') {
            callback();
          }
        }),
        webContents: {
          openDevTools: jest.fn(),
          setWindowOpenHandler: jest.fn(),
          on: jest.fn(),
          executeJavaScript: jest.fn()
        }
      };

      BrowserWindow.mockReturnValue(mockWindow);
      
      mainProcess.createMainWindow();

      expect(mockWindow.loadFile).toHaveBeenCalledWith(
        expect.stringContaining('renderer/index.html')
      );
      expect(mockWindow.webContents.openDevTools).not.toHaveBeenCalled();
    });

    test('應該在 ready-to-show 事件時顯示視窗', () => {
      const mockWindow = {
        loadURL: jest.fn(),
        loadFile: jest.fn(),
        show: jest.fn(),
        focus: jest.fn(),
        on: jest.fn(),
        once: jest.fn((event, callback) => {
          if (event === 'ready-to-show') {
            callback();
          }
        }),
        webContents: {
          openDevTools: jest.fn(),
          setWindowOpenHandler: jest.fn(),
          on: jest.fn(),
          executeJavaScript: jest.fn()
        }
      };

      BrowserWindow.mockReturnValue(mockWindow);
      
      mainProcess.createMainWindow();

      expect(mockWindow.show).toHaveBeenCalled();
    });
  });

  describe('getMainWindow', () => {
    test('應該返回主視窗實例', () => {
      const mockWindow = {
        loadURL: jest.fn(),
        loadFile: jest.fn(),
        show: jest.fn(),
        focus: jest.fn(),
        on: jest.fn(),
        once: jest.fn(),
        webContents: {
          openDevTools: jest.fn(),
          setWindowOpenHandler: jest.fn(),
          on: jest.fn(),
          executeJavaScript: jest.fn()
        }
      };

      BrowserWindow.mockReturnValue(mockWindow);
      
      mainProcess.createMainWindow();
      const window = mainProcess.getMainWindow();

      expect(window).toBe(mockWindow);
    });

    test('當沒有建立視窗時應該返回 null', () => {
      const window = mainProcess.getMainWindow();
      expect(window).toBeNull();
    });
  });

  describe('isAppReady', () => {
    test('應該返回應用程式準備狀態', () => {
      app.isReady.mockReturnValue(true);
      
      const ready = mainProcess.isAppReady();
      
      expect(ready).toBe(true);
      expect(app.isReady).toHaveBeenCalled();
    });
  });

  describe('setupAppSecurity', () => {
    test('應該設定應用程式安全性', () => {
      mainProcess.setupAppSecurity();

      expect(app.on).toHaveBeenCalledWith('web-contents-created', expect.any(Function));
    });
  });

  describe('視窗事件處理', () => {
    test('應該設定視窗安全性事件處理', () => {
      const mockWindow = {
        loadURL: jest.fn(),
        loadFile: jest.fn(),
        show: jest.fn(),
        focus: jest.fn(),
        on: jest.fn(),
        once: jest.fn(),
        webContents: {
          openDevTools: jest.fn(),
          setWindowOpenHandler: jest.fn(),
          on: jest.fn(),
          executeJavaScript: jest.fn()
        }
      };

      BrowserWindow.mockReturnValue(mockWindow);
      
      mainProcess.createMainWindow();

      expect(mockWindow.webContents.setWindowOpenHandler).toHaveBeenCalledWith(
        expect.any(Function)
      );
      expect(mockWindow.webContents.on).toHaveBeenCalledWith(
        'will-navigate',
        expect.any(Function)
      );
    });

    test('應該處理視窗關閉事件', () => {
      const mockWindow = {
        loadURL: jest.fn(),
        loadFile: jest.fn(),
        show: jest.fn(),
        focus: jest.fn(),
        on: jest.fn(),
        once: jest.fn(),
        webContents: {
          openDevTools: jest.fn(),
          setWindowOpenHandler: jest.fn(),
          on: jest.fn(),
          executeJavaScript: jest.fn()
        }
      };

      BrowserWindow.mockReturnValue(mockWindow);
      
      mainProcess.createMainWindow();

      expect(mockWindow.on).toHaveBeenCalledWith('closed', expect.any(Function));
    });
  });

  describe('平台特定設定', () => {
    test('應該根據平台設定不同的圖示格式', () => {
      const originalPlatform = process.platform;
      
      // 測試 Windows
      Object.defineProperty(process, 'platform', { value: 'win32' });
      mainProcess.createMainWindow();
      expect(BrowserWindow).toHaveBeenCalledWith(
        expect.objectContaining({
          icon: expect.stringContaining('icon.ico')
        })
      );

      // 測試 macOS
      Object.defineProperty(process, 'platform', { value: 'darwin' });
      mainProcess.createMainWindow();
      expect(BrowserWindow).toHaveBeenCalledWith(
        expect.objectContaining({
          icon: expect.stringContaining('icon.icns')
        })
      );

      // 測試 Linux
      Object.defineProperty(process, 'platform', { value: 'linux' });
      mainProcess.createMainWindow();
      expect(BrowserWindow).toHaveBeenCalledWith(
        expect.objectContaining({
          icon: expect.stringContaining('icon.png')
        })
      );

      // 恢復原始平台
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });
  });
});