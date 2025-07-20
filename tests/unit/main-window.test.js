/**
 * MainWindow 類別單元測試
 * 測試主視窗管理功能
 */

const MainWindow = require('../../src/main/windows/main-window');
const { BrowserWindow, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');

// 模擬 Electron 模組
jest.mock('electron', () => ({
  BrowserWindow: jest.fn(() => ({
    loadURL: jest.fn(),
    loadFile: jest.fn(),
    show: jest.fn(),
    hide: jest.fn(),
    focus: jest.fn(),
    minimize: jest.fn(),
    maximize: jest.fn(),
    unmaximize: jest.fn(),
    close: jest.fn(),
    destroy: jest.fn(),
    on: jest.fn(),
    once: jest.fn(),
    getBounds: jest.fn(() => ({ x: 100, y: 100, width: 1400, height: 900 })),
    isMaximized: jest.fn(() => false),
    isFullScreen: jest.fn(() => false),
    isDestroyed: jest.fn(() => false),
    webContents: {
      openDevTools: jest.fn(),
      setWindowOpenHandler: jest.fn(),
      on: jest.fn()
    }
  })),
  screen: {
    getPrimaryDisplay: jest.fn(() => ({
      workAreaSize: { width: 1920, height: 1080 }
    })),
    getAllDisplays: jest.fn(() => [
      { bounds: { x: 0, y: 0, width: 1920, height: 1080 } }
    ])
  }
}));

// 模擬 fs 模組
jest.mock('fs', () => ({
  existsSync: jest.fn(),
  promises: {
    readFile: jest.fn(),
    writeFile: jest.fn(),
    mkdir: jest.fn()
  }
}));

// 模擬 path 模組
jest.mock('path', () => ({
  join: jest.fn((...args) => args.join('/')),
  dirname: jest.fn((p) => p.split('/').slice(0, -1).join('/'))
}));

// 模擬 os 模組
jest.mock('os', () => ({
  homedir: jest.fn(() => '/home/test')
}));

describe('MainWindow 類別測試', () => {
  let mainWindow;
  let mockBrowserWindow;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // 設定環境變數
    process.env.NODE_ENV = 'test';
    
    // 模擬 BrowserWindow 實例
    mockBrowserWindow = {
      loadURL: jest.fn(),
      loadFile: jest.fn(),
      show: jest.fn(),
      hide: jest.fn(),
      focus: jest.fn(),
      minimize: jest.fn(),
      maximize: jest.fn(),
      unmaximize: jest.fn(),
      close: jest.fn(),
      destroy: jest.fn(),
      on: jest.fn(),
      once: jest.fn((event, callback) => {
        if (event === 'ready-to-show') {
          callback();
        }
      }),
      getBounds: jest.fn(() => ({ x: 100, y: 100, width: 1400, height: 900 })),
      isMaximized: jest.fn(() => false),
      isFullScreen: jest.fn(() => false),
      isDestroyed: jest.fn(() => false),
      webContents: {
        openDevTools: jest.fn(),
        setWindowOpenHandler: jest.fn(),
        on: jest.fn()
      }
    };

    BrowserWindow.mockReturnValue(mockBrowserWindow);
    
    // 建立 MainWindow 實例
    mainWindow = new MainWindow();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('建構函式', () => {
    test('應該使用預設選項建立實例', () => {
      const window = new MainWindow();
      
      expect(window.options).toEqual(
        expect.objectContaining({
          width: 1400,
          height: 900,
          minWidth: 800,
          minHeight: 600,
          show: false
        })
      );
    });

    test('應該合併自訂選項', () => {
      const customOptions = {
        width: 1200,
        height: 800
      };
      
      const window = new MainWindow(customOptions);
      
      expect(window.options.width).toBe(1200);
      expect(window.options.height).toBe(800);
      expect(window.options.minWidth).toBe(800); // 預設值保持
    });

    test('應該設定正確的檔案路徑', () => {
      const window = new MainWindow();
      
      expect(window.stateFilePath).toBe(
        '/home/test/MarkdownEditor/config/window-state.json'
      );
    });
  });

  describe('create 方法', () => {
    test('應該成功建立視窗', async () => {
      // 模擬沒有儲存的視窗狀態
      fs.existsSync.mockReturnValue(false);
      
      const window = await mainWindow.create();
      
      expect(BrowserWindow).toHaveBeenCalledWith(
        expect.objectContaining({
          width: 1400,
          height: 900,
          show: false
        })
      );
      expect(window).toBe(mockBrowserWindow);
    });

    test('應該載入儲存的視窗狀態', async () => {
      const savedState = {
        x: 200,
        y: 200,
        width: 1200,
        height: 800,
        isMaximized: false,
        isFullScreen: false
      };

      fs.existsSync.mockReturnValue(true);
      fs.promises.readFile.mockResolvedValue(JSON.stringify(savedState));
      
      await mainWindow.create();
      
      expect(BrowserWindow).toHaveBeenCalledWith(
        expect.objectContaining({
          x: 200,
          y: 200,
          width: 1200,
          height: 800
        })
      );
    });

    test('開發模式下應該載入開發伺服器', async () => {
      process.env.NODE_ENV = 'development';
      
      await mainWindow.create();
      
      expect(mockBrowserWindow.loadURL).toHaveBeenCalledWith('http://localhost:5173');
      expect(mockBrowserWindow.webContents.openDevTools).toHaveBeenCalled();
    });

    test('生產模式下應該載入本地檔案', async () => {
      process.env.NODE_ENV = 'production';
      
      await mainWindow.create();
      
      expect(mockBrowserWindow.loadFile).toHaveBeenCalledWith(
        expect.stringContaining('renderer/index.html')
      );
      expect(mockBrowserWindow.webContents.openDevTools).not.toHaveBeenCalled();
    });

    test('建立失敗時應該拋出錯誤', async () => {
      BrowserWindow.mockImplementation(() => {
        throw new Error('建立視窗失敗');
      });
      
      await expect(mainWindow.create()).rejects.toThrow('建立視窗失敗');
    });
  });

  describe('setupEventHandlers 方法', () => {
    beforeEach(async () => {
      await mainWindow.create();
    });

    test('應該設定視窗事件處理器', () => {
      expect(mockBrowserWindow.on).toHaveBeenCalledWith('close', expect.any(Function));
      expect(mockBrowserWindow.on).toHaveBeenCalledWith('closed', expect.any(Function));
      expect(mockBrowserWindow.on).toHaveBeenCalledWith('resize', expect.any(Function));
      expect(mockBrowserWindow.on).toHaveBeenCalledWith('move', expect.any(Function));
      expect(mockBrowserWindow.on).toHaveBeenCalledWith('maximize', expect.any(Function));
      expect(mockBrowserWindow.on).toHaveBeenCalledWith('unmaximize', expect.any(Function));
    });

    test('應該設定安全性事件處理器', () => {
      expect(mockBrowserWindow.webContents.setWindowOpenHandler).toHaveBeenCalled();
      expect(mockBrowserWindow.webContents.on).toHaveBeenCalledWith(
        'will-navigate',
        expect.any(Function)
      );
    });
  });

  describe('視窗狀態管理', () => {
    test('應該載入預設視窗狀態', async () => {
      fs.existsSync.mockReturnValue(false);
      
      const state = await mainWindow.loadWindowState();
      
      expect(state).toEqual(
        expect.objectContaining({
          width: 1400,
          height: 900,
          isMaximized: false,
          isFullScreen: false
        })
      );
    });

    test('應該驗證視窗狀態', () => {
      const validState = {
        x: 100,
        y: 100,
        width: 1400,
        height: 900,
        isMaximized: false
      };

      const invalidState = {
        x: 100,
        y: 100,
        width: 'invalid', // 無效的寬度
        height: 900
      };

      expect(mainWindow.isValidWindowState(validState)).toBe(true);
      expect(mainWindow.isValidWindowState(invalidState)).toBe(false);
    });

    test('應該儲存視窗狀態', async () => {
      await mainWindow.create();
      
      await mainWindow.saveWindowState();
      
      expect(fs.promises.mkdir).toHaveBeenCalledWith(
        expect.stringContaining('MarkdownEditor/config'),
        { recursive: true }
      );
      expect(fs.promises.writeFile).toHaveBeenCalledWith(
        expect.stringContaining('window-state.json'),
        expect.stringContaining('"width":1400'),
        expect.any(String)
      );
    });

    test('載入無效狀態時應該使用預設值', async () => {
      fs.existsSync.mockReturnValue(true);
      fs.promises.readFile.mockResolvedValue('invalid json');
      
      const state = await mainWindow.loadWindowState();
      
      expect(state).toEqual(mainWindow.getDefaultWindowState());
    });
  });

  describe('視窗控制方法', () => {
    beforeEach(async () => {
      await mainWindow.create();
    });

    test('show 方法應該顯示視窗', () => {
      mainWindow.show();
      expect(mockBrowserWindow.show).toHaveBeenCalled();
    });

    test('hide 方法應該隱藏視窗', () => {
      mainWindow.hide();
      expect(mockBrowserWindow.hide).toHaveBeenCalled();
    });

    test('focus 方法應該聚焦視窗', () => {
      mainWindow.focus();
      expect(mockBrowserWindow.focus).toHaveBeenCalled();
    });

    test('minimize 方法應該最小化視窗', () => {
      mainWindow.minimize();
      expect(mockBrowserWindow.minimize).toHaveBeenCalled();
    });

    test('maximize 方法應該切換最大化狀態', () => {
      // 測試最大化
      mockBrowserWindow.isMaximized.mockReturnValue(false);
      mainWindow.maximize();
      expect(mockBrowserWindow.maximize).toHaveBeenCalled();

      // 測試取消最大化
      mockBrowserWindow.isMaximized.mockReturnValue(true);
      mainWindow.maximize();
      expect(mockBrowserWindow.unmaximize).toHaveBeenCalled();
    });

    test('close 方法應該關閉視窗', () => {
      mainWindow.close();
      expect(mockBrowserWindow.close).toHaveBeenCalled();
    });
  });

  describe('handleClose 方法', () => {
    beforeEach(async () => {
      await mainWindow.create();
    });

    test('應該在關閉前儲存視窗狀態', async () => {
      const saveStateSpy = jest.spyOn(mainWindow, 'saveWindowState');
      saveStateSpy.mockResolvedValue();
      
      await mainWindow.handleClose();
      
      expect(saveStateSpy).toHaveBeenCalled();
      expect(mockBrowserWindow.destroy).toHaveBeenCalled();
    });

    test('儲存狀態失敗時仍應關閉視窗', async () => {
      const saveStateSpy = jest.spyOn(mainWindow, 'saveWindowState');
      saveStateSpy.mockRejectedValue(new Error('儲存失敗'));
      
      await mainWindow.handleClose();
      
      expect(mockBrowserWindow.destroy).toHaveBeenCalled();
    });
  });

  describe('工具方法', () => {
    test('getAppIcon 應該根據平台返回正確圖示', () => {
      const originalPlatform = process.platform;
      
      // 測試 Windows
      Object.defineProperty(process, 'platform', { value: 'win32' });
      expect(mainWindow.getAppIcon()).toContain('icon.ico');

      // 測試 macOS
      Object.defineProperty(process, 'platform', { value: 'darwin' });
      expect(mainWindow.getAppIcon()).toContain('icon.icns');

      // 測試 Linux
      Object.defineProperty(process, 'platform', { value: 'linux' });
      expect(mainWindow.getAppIcon()).toContain('icon.png');

      // 恢復原始平台
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });

    test('isCreated 應該正確返回視窗狀態', async () => {
      // 視窗未建立
      expect(mainWindow.isCreated()).toBe(false);
      
      // 視窗已建立
      await mainWindow.create();
      expect(mainWindow.isCreated()).toBe(true);
      
      // 視窗已銷毀
      mockBrowserWindow.isDestroyed.mockReturnValue(true);
      expect(mainWindow.isCreated()).toBe(false);
    });

    test('getWindow 應該返回視窗實例', async () => {
      expect(mainWindow.getWindow()).toBeNull();
      
      await mainWindow.create();
      expect(mainWindow.getWindow()).toBe(mockBrowserWindow);
    });
  });

  describe('錯誤處理', () => {
    test('視窗未建立時控制方法應該安全執行', () => {
      expect(() => {
        mainWindow.show();
        mainWindow.hide();
        mainWindow.focus();
        mainWindow.minimize();
        mainWindow.maximize();
        mainWindow.close();
      }).not.toThrow();
    });

    test('視窗已銷毀時應該安全處理', async () => {
      await mainWindow.create();
      mockBrowserWindow.isDestroyed.mockReturnValue(true);
      
      expect(() => {
        mainWindow.show();
        mainWindow.hide();
      }).not.toThrow();
    });
  });
});