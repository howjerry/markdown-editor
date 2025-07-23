/**
 * 自動更新管理模組單元測試
 * 測試更新檢查、下載、安裝等核心功能
 */

// Mock electron-updater
jest.mock('electron-updater', () => ({
  autoUpdater: {
    checkForUpdatesAndNotify: jest.fn(),
    checkForUpdates: jest.fn(),
    downloadUpdate: jest.fn(),
    quitAndInstall: jest.fn(),
    on: jest.fn(),
    autoDownload: false,
    autoInstallOnAppQuit: false,
    updateConfigPath: '',
    forceDevUpdateConfig: false,
    logger: null
  }
}));

// Mock electron
jest.mock('electron', () => ({
  dialog: {
    showMessageBox: jest.fn(),
    showErrorBox: jest.fn()
  },
  BrowserWindow: jest.fn().mockImplementation(() => ({
    loadURL: jest.fn(),
    on: jest.fn(),
    close: jest.fn(),
    webContents: {
      executeJavaScript: jest.fn()
    }
  })),
  app: {
    getVersion: jest.fn(() => '1.0.0'),
    on: jest.fn()
  }
}));

// Mock logger
jest.mock('../../../src/shared/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
    transports: {
      file: {
        level: 'info'
      }
    }
  }
}));

// 設定 setImmediate polyfill
if (typeof setImmediate === 'undefined') {
  global.setImmediate = (fn) => setTimeout(fn, 0);
  global.clearImmediate = (id) => clearTimeout(id);
}

const { autoUpdater } = require('electron-updater');
const { dialog, BrowserWindow, app } = require('electron');
const { logger } = require('../../../src/shared/logger');

// 設定 BrowserWindow static methods
BrowserWindow.getFocusedWindow = jest.fn();
BrowserWindow.getAllWindows = jest.fn(() => []);

describe('AutoUpdater', () => {
  let updater;
  let mockEventHandlers;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // 重置 mockEventHandlers
    mockEventHandlers = {};
    
    // 設置 autoUpdater.on 來捕獲事件處理器
    autoUpdater.on.mockReset();
    autoUpdater.on.mockImplementation((event, handler) => {
      mockEventHandlers[event] = handler;
      return autoUpdater;
    });
    
    // 清除模組快取並重新載入
    jest.resetModules();
    updater = require('../../../src/main/updater');
  });
  
  afterEach(() => {
    // 清理計時器
    if (updater.checkTimer) {
      clearInterval(updater.checkTimer);
    }
  });
  
  describe('初始化', () => {
    test('應該正確配置更新器', () => {
      expect(updater.updateCheckInterval).toBe(24 * 60 * 60 * 1000);
      expect(updater.status).toBe('idle');
      expect(updater.downloadProgress).toBe(0);
      expect(updater.updateInfo).toBeNull();
    });
    
    test('應該在開發環境設定正確的配置', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      
      // 重新建立實例
      jest.resetModules();
      const devUpdater = require('../../../src/main/updater');
      
      expect(autoUpdater.updateConfigPath).toBe('./dev-app-update.yml');
      expect(autoUpdater.forceDevUpdateConfig).toBe(true);
      
      process.env.NODE_ENV = originalEnv;
    });
    
    test('應該設定自動更新選項', () => {
      expect(autoUpdater.autoDownload).toBe(false);
      expect(autoUpdater.autoInstallOnAppQuit).toBe(true);
    });
  });
  
  describe('initialize 方法', () => {
    test('應該設定事件監聽器並開始檢查更新', () => {
      updater.initialize();
      
      // 驗證事件監聽器已設定
      expect(autoUpdater.on).toHaveBeenCalledWith('checking-for-update', expect.any(Function));
      expect(autoUpdater.on).toHaveBeenCalledWith('update-available', expect.any(Function));
      expect(autoUpdater.on).toHaveBeenCalledWith('update-not-available', expect.any(Function));
      expect(autoUpdater.on).toHaveBeenCalledWith('error', expect.any(Function));
      expect(autoUpdater.on).toHaveBeenCalledWith('download-progress', expect.any(Function));
      expect(autoUpdater.on).toHaveBeenCalledWith('update-downloaded', expect.any(Function));
      
      // 驗證檢查更新被調用
      expect(autoUpdater.checkForUpdates).toHaveBeenCalled();
      
      // 驗證定期檢查已開始
      expect(updater.checkTimer).toBeDefined();
    });
  });
  
  describe('事件處理', () => {
    beforeEach(() => {
      updater.initialize();
    });
    
    test('checking-for-update 事件應該更新狀態', () => {
      mockEventHandlers['checking-for-update']();
      
      expect(updater.status).toBe('checking');
      expect(logger.info).toHaveBeenCalledWith('開始檢查更新');
    });
    
    test('update-available 事件應該顯示對話框', () => {
      const updateInfo = { version: '1.2.0', releaseNotes: '新功能' };
      dialog.showMessageBox.mockResolvedValue({ response: 0 });
      
      mockEventHandlers['update-available'](updateInfo);
      
      expect(updater.status).toBe('available');
      expect(updater.updateInfo).toEqual(updateInfo);
      expect(dialog.showMessageBox).toHaveBeenCalled();
    });
    
    test('update-not-available 事件應該重置狀態', () => {
      mockEventHandlers['update-not-available']({ version: '1.0.0' });
      
      expect(updater.status).toBe('idle');
      expect(logger.info).toHaveBeenCalledWith('已是最新版本', expect.any(Object));
    });
    
    test('error 事件應該顯示錯誤對話框', () => {
      const error = new Error('更新失敗');
      
      mockEventHandlers['error'](error);
      
      expect(updater.status).toBe('error');
      expect(dialog.showMessageBox).toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalledWith('更新錯誤', error);
    });
    
    test('download-progress 事件應該更新進度', () => {
      const progressObj = {
        bytesPerSecond: 1024 * 1024,
        percent: 50,
        transferred: 50 * 1024 * 1024,
        total: 100 * 1024 * 1024
      };
      
      mockEventHandlers['download-progress'](progressObj);
      
      expect(updater.downloadProgress).toBe(50);
      expect(updater.status).toBe('downloading');
    });
    
    test('update-downloaded 事件應該顯示安裝對話框', () => {
      const updateInfo = { version: '1.2.0' };
      dialog.showMessageBox.mockResolvedValue({ response: 0 });
      
      mockEventHandlers['update-downloaded'](updateInfo);
      
      expect(updater.status).toBe('downloaded');
      expect(dialog.showMessageBox).toHaveBeenCalled();
    });
  });
  
  describe('checkForUpdates 方法', () => {
    test('應該調用 autoUpdater.checkForUpdatesAndNotify', async () => {
      autoUpdater.checkForUpdatesAndNotify.mockResolvedValue({ updateInfo: {} });
      
      const result = await updater.checkForUpdates();
      
      expect(autoUpdater.checkForUpdatesAndNotify).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
    
    test('應該處理檢查更新錯誤', async () => {
      const error = new Error('網路錯誤');
      autoUpdater.checkForUpdatesAndNotify.mockRejectedValue(error);
      
      await expect(updater.checkForUpdates()).rejects.toThrow('網路錯誤');
      expect(logger.error).toHaveBeenCalledWith('檢查更新失敗', error);
    });
  });
  
  describe('定期檢查', () => {
    test('startPeriodicCheck 應該設定計時器', () => {
      updater.startPeriodicCheck();
      
      expect(updater.checkTimer).toBeDefined();
      expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('設定定期更新檢查'));
    });
    
    test('stopPeriodicCheck 應該清除計時器', () => {
      updater.startPeriodicCheck();
      const timer = updater.checkTimer;
      
      updater.stopPeriodicCheck();
      
      expect(updater.checkTimer).toBeNull();
      expect(logger.info).toHaveBeenCalledWith('停止定期更新檢查');
    });
    
    test('setCheckInterval 應該更新檢查間隔', () => {
      const spy = jest.spyOn(updater, 'startPeriodicCheck');
      
      updater.setCheckInterval(12);
      
      expect(updater.updateCheckInterval).toBe(12 * 60 * 60 * 1000);
      expect(spy).toHaveBeenCalled();
      expect(logger.info).toHaveBeenCalledWith('更新檢查間隔已設定為 12 小時');
    });
  });
  
  describe('對話框互動', () => {
    beforeEach(() => {
      updater.initialize();
      BrowserWindow.getFocusedWindow.mockReturnValue({ id: 1 });
    });
    
    test('使用者選擇立即下載', async () => {
      dialog.showMessageBox.mockResolvedValue({ response: 0 });
      const updateInfo = { version: '1.2.0', releaseNotes: '新功能' };
      
      await updater.showUpdateAvailableDialog(updateInfo);
      
      expect(dialog.showMessageBox).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          type: 'info',
          title: '發現新版本',
          buttons: ['立即下載', '稍後提醒', '跳過此版本']
        })
      );
      expect(autoUpdater.downloadUpdate).toHaveBeenCalled();
    });
    
    test('使用者選擇稍後提醒', async () => {
      dialog.showMessageBox.mockResolvedValue({ response: 1 });
      const updateInfo = { version: '1.2.0' };
      
      await updater.showUpdateAvailableDialog(updateInfo);
      
      expect(logger.info).toHaveBeenCalledWith('使用者選擇稍後更新');
      expect(autoUpdater.downloadUpdate).not.toHaveBeenCalled();
    });
    
    test('使用者選擇跳過版本', async () => {
      dialog.showMessageBox.mockResolvedValue({ response: 2 });
      const updateInfo = { version: '1.2.0' };
      const spy = jest.spyOn(updater, 'skipVersion');
      
      await updater.showUpdateAvailableDialog(updateInfo);
      
      expect(spy).toHaveBeenCalledWith('1.2.0');
    });
  });
  
  describe('下載和安裝', () => {
    test('downloadUpdate 應該顯示進度視窗', async () => {
      const spy = jest.spyOn(updater, 'showProgressWindow');
      autoUpdater.downloadUpdate.mockResolvedValue();
      
      await updater.downloadUpdate();
      
      expect(spy).toHaveBeenCalled();
      expect(autoUpdater.downloadUpdate).toHaveBeenCalled();
    });
    
    test('downloadUpdate 錯誤應該隱藏進度視窗', async () => {
      const spy = jest.spyOn(updater, 'hideProgressWindow');
      const error = new Error('下載失敗');
      autoUpdater.downloadUpdate.mockRejectedValue(error);
      
      await expect(updater.downloadUpdate()).rejects.toThrow('下載失敗');
      
      expect(spy).toHaveBeenCalled();
    });
    
    test('quitAndInstall 應該儲存狀態並退出', () => {
      const spy = jest.spyOn(updater, 'saveAppState');
      BrowserWindow.getAllWindows.mockReturnValue([
        { webContents: { send: jest.fn() } }
      ]);
      
      updater.quitAndInstall();
      
      expect(spy).toHaveBeenCalled();
      expect(autoUpdater.quitAndInstall).toHaveBeenCalledWith(false, true);
    });
  });
  
  describe('進度視窗', () => {
    test('showProgressWindow 應該建立進度視窗', () => {
      updater.showProgressWindow();
      
      expect(BrowserWindow).toHaveBeenCalled();
      expect(updater.progressWindow).toBeDefined();
    });
    
    test('updateProgressWindow 應該更新進度', () => {
      updater.progressWindow = {
        webContents: {
          executeJavaScript: jest.fn()
        }
      };
      
      const progressObj = {
        percent: 75,
        bytesPerSecond: 2 * 1024 * 1024
      };
      
      updater.updateProgressWindow(progressObj);
      
      expect(updater.progressWindow.webContents.executeJavaScript).toHaveBeenCalled();
    });
  });
  
  describe('狀態管理', () => {
    test('getStatus 應該返回當前狀態', () => {
      updater.status = 'downloading';
      updater.downloadProgress = 50;
      updater.updateInfo = { version: '1.2.0' };
      
      const status = updater.getStatus();
      
      expect(status).toEqual({
        status: 'downloading',
        progress: 50,
        updateInfo: { version: '1.2.0' }
      });
    });
  });
});