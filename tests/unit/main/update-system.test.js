/*
---
task_id: "update-mechanism"
status: "In Progress"
next_task: "completion"
documentation_status: "In Progress"
documentation_next_task: "completion"
testing_hook: "In Progress"
git_commit_hook: "Pending"
---
*/

/**
 * 更新系統單元測試
 * 測試自動更新機制、設定管理和 IPC 通訊
 */

const AutoUpdater = require('../../../src/main/updater');
const IntelligentUpdater = require('../../../src/main/intelligent-updater');
const UpdateIPCHandlers = require('../../../src/main/ipc/update-handlers');
const { EventEmitter } = require('events');

// Mock electron modules
jest.mock('electron', () => ({
  app: {
    getVersion: () => '1.0.0',
    isReady: () => true,
    on: jest.fn(),
    quit: jest.fn()
  },
  BrowserWindow: {
    getFocusedWindow: () => null,
    getAllWindows: () => []
  },
  dialog: {
    showMessageBox: jest.fn(),
    showMessageBoxSync: jest.fn()
  },
  ipcMain: {
    handle: jest.fn(),
    removeHandler: jest.fn()
  },
  powerMonitor: {
    isSupported: () => true,
    on: jest.fn(),
    isPluggedIn: () => true
  },
  net: {
    isOnline: () => true
  }
}));

jest.mock('electron-updater', () => {
  const { EventEmitter } = require('events');
  const mockAutoUpdater = new EventEmitter();
  mockAutoUpdater.checkForUpdates = jest.fn();
  mockAutoUpdater.checkForUpdatesAndNotify = jest.fn();
  mockAutoUpdater.downloadUpdate = jest.fn();
  mockAutoUpdater.quitAndInstall = jest.fn();
  mockAutoUpdater.autoDownload = false;
  mockAutoUpdater.autoInstallOnAppQuit = true;
  mockAutoUpdater.allowPrerelease = false;
  mockAutoUpdater.allowDowngrade = false;
  mockAutoUpdater.logger = { info: jest.fn(), error: jest.fn() };
  
  return { autoUpdater: mockAutoUpdater };
});

// Mock platform detector
jest.mock('../../../src/shared/platform-detector', () => ({
  platformDetector: {
    isWindows: () => process.platform === 'win32',
    isMacOS: () => process.platform === 'darwin',
    isLinux: () => process.platform === 'linux',
    getSystemInfo: () => ({
      freeMemory: 1024 * 1024 * 1024, // 1GB
      totalMemory: 4 * 1024 * 1024 * 1024, // 4GB
      cpuCount: 4,
      platform: process.platform
    }),
    getDefaultDocumentStorageDirectory: () => '/home/user/Documents'
  }
}));

// Mock logger
jest.mock('../../../src/shared/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    close: jest.fn().mockResolvedValue()
  }
}));

describe('更新系統測試', () => {
  describe('AutoUpdater', () => {
    let updater;

    beforeEach(() => {
      jest.clearAllMocks();
      // 重新載入模組以重設狀態
      delete require.cache[require.resolve('../../../src/main/updater')];
      const AutoUpdaterModule = require('../../../src/main/updater');
      updater = new AutoUpdaterModule.constructor();
    });

    test('應該正確初始化更新器', () => {
      expect(updater).toBeDefined();
      expect(updater.status).toBe('idle');
      expect(updater.downloadProgress).toBe(0);
    });

    test('應該配置 electron-updater 設定', () => {
      const { autoUpdater } = require('electron-updater');
      updater.configureUpdater();
      expect(autoUpdater.autoDownload).toBe(false);
      expect(autoUpdater.autoInstallOnAppQuit).toBe(true);
    });

    test('應該正確判斷是否使用智能更新器', () => {
      // 測試生產環境
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      expect(updater.shouldUseIntelligentUpdater()).toBe(true);

      // 測試開發環境
      process.env.NODE_ENV = 'development';
      expect(updater.shouldUseIntelligentUpdater()).toBe(false);

      // 測試環境變數控制
      process.env.USE_INTELLIGENT_UPDATER = 'true';
      expect(updater.shouldUseIntelligentUpdater()).toBe(true);

      process.env.NODE_ENV = originalEnv;
      delete process.env.USE_INTELLIGENT_UPDATER;
    });

    test('應該能夠檢查更新', async () => {
      const { autoUpdater } = require('electron-updater');
      autoUpdater.checkForUpdatesAndNotify.mockResolvedValue({
        updateInfo: { version: '1.1.0' }
      });

      const result = await updater.checkForUpdates();
      expect(autoUpdater.checkForUpdatesAndNotify).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    test('應該能夠設定檢查間隔', () => {
      const spy = jest.spyOn(updater, 'startPeriodicCheck');
      updater.setCheckInterval(12);
      
      expect(updater.updateCheckInterval).toBe(12 * 60 * 60 * 1000);
      expect(spy).toHaveBeenCalled();
    });

    test('應該能夠獲取更新狀態', () => {
      updater.status = 'checking';
      updater.downloadProgress = 50;
      
      const status = updater.getStatus();
      expect(status.status).toBe('checking');
      expect(status.progress).toBe(50);
    });
  });

  describe('IntelligentUpdater', () => {
    let intelligentUpdater;

    beforeEach(() => {
      jest.clearAllMocks();
      intelligentUpdater = new IntelligentUpdater();
    });

    test('應該正確初始化智能更新器', () => {
      expect(intelligentUpdater).toBeDefined();
      expect(intelligentUpdater.updateSchedule).toBeDefined();
      expect(intelligentUpdater.systemRequirements).toBeDefined();
    });

    test('應該能夠檢查系統狀態', async () => {
      const status = await intelligentUpdater.getSystemStatus();
      
      expect(status).toBeDefined();
      expect(status.freeMemory).toBeDefined();
      expect(status.suitable).toBeDefined();
    });

    test('應該能夠檢查網路條件', async () => {
      const networkInfo = await intelligentUpdater.checkNetworkConditions();
      
      expect(networkInfo).toBeDefined();
      expect(networkInfo.available).toBeDefined();
      expect(networkInfo.suitable).toBeDefined();
    });

    test('應該能夠判斷更新策略', async () => {
      const updateInfo = {
        version: '1.1.0',
        releaseNotes: 'Bug fixes and improvements'
      };
      
      const strategy = await intelligentUpdater.determineUpdateStrategy(updateInfo);
      expect(['immediate', 'scheduled', 'manual', 'postponed']).toContain(strategy);
    });

    test('應該能夠檢測重大更新', () => {
      const { app } = require('electron');
      app.getVersion = jest.fn(() => '1.0.0');
      
      const updateInfo = { version: '2.0.0' };
      const isMajor = intelligentUpdater.isMajorUpdate(updateInfo);
      expect(isMajor).toBe(true);

      const minorUpdate = { version: '1.0.1' };
      const isMinor = intelligentUpdater.isMajorUpdate(minorUpdate);
      expect(isMinor).toBe(false);
    });

    test('應該能夠檢測安全更新', () => {
      const securityUpdate = {
        version: '1.0.1',
        releaseNotes: 'Security fix for vulnerability CVE-2024-1234'
      };
      
      const isSecurity = intelligentUpdater.isSecurityUpdate(securityUpdate);
      expect(isSecurity).toBe(true);

      const normalUpdate = {
        version: '1.0.1',
        releaseNotes: 'New features and improvements'
      };
      
      const isNormal = intelligentUpdater.isSecurityUpdate(normalUpdate);
      expect(isNormal).toBe(false);
    });
  });

  describe('UpdateIPCHandlers', () => {
    let mockUpdater;
    let updateIPCHandlers;

    beforeEach(() => {
      jest.clearAllMocks();
      mockUpdater = {
        getIntelligentUpdater: jest.fn().mockReturnValue({}),
        forceIntelligentUpdater: jest.fn(),
        forceLegacyUpdater: jest.fn(),
        setCheckInterval: jest.fn(),
        stopPeriodicCheck: jest.fn(),
        startPeriodicCheck: jest.fn(),
        checkForUpdates: jest.fn(),
        downloadUpdate: jest.fn(),
        quitAndInstall: jest.fn(),
        skipVersion: jest.fn(),
        getStatus: jest.fn().mockReturnValue({
          status: 'idle',
          progress: 0,
          updateInfo: null
        })
      };
      
      updateIPCHandlers = new UpdateIPCHandlers(mockUpdater);
    });

    test('應該正確註冊 IPC 處理器', () => {
      const { ipcMain } = require('electron');
      expect(ipcMain.handle).toHaveBeenCalledWith(
        'updater-switch-type',
        expect.any(Function)
      );
      expect(ipcMain.handle).toHaveBeenCalledWith(
        'updater-check-now',
        expect.any(Function)
      );
    });

    test('應該能夠處理切換更新器類型', async () => {
      const result = await updateIPCHandlers.handleSwitchUpdaterType('intelligent');
      
      expect(result.success).toBe(true);
      expect(mockUpdater.forceIntelligentUpdater).toHaveBeenCalled();
      expect(updateIPCHandlers.updateHistory).toContainEqual(
        expect.objectContaining({
          action: 'switch_updater_type',
          type: 'intelligent'
        })
      );
    });

    test('應該能夠處理設定變更', async () => {
      const result = await updateIPCHandlers.handleSettingChanged('autoCheck', true);
      expect(result.success).toBe(true);
    });

    test('應該能夠處理立即檢查更新', async () => {
      mockUpdater.checkForUpdates.mockResolvedValue({
        updateInfo: { version: '1.1.0' }
      });
      
      const result = await updateIPCHandlers.handleCheckNow();
      
      expect(result.success).toBe(true);
      expect(result.updateAvailable).toBe(true);
      expect(mockUpdater.checkForUpdates).toHaveBeenCalled();
    });

    test('應該能夠處理獲取狀態', async () => {
      const { app } = require('electron');
      app.getVersion = jest.fn().mockReturnValue('1.0.0');
      
      const result = await updateIPCHandlers.handleGetStatus();
      
      expect(result.success).toBe(true);
      expect(result.currentVersion).toBeDefined();
      expect(result.updateState).toBeDefined();
    });

    test('應該能夠處理錯誤情況', async () => {
      mockUpdater.checkForUpdates.mockRejectedValue(new Error('Network error'));
      
      const result = await updateIPCHandlers.handleCheckNow();
      
      expect(result.success).toBe(false);
      expect(result.error).toBe('Network error');
    });

    test('應該正確轉換間隔設定', () => {
      expect(updateIPCHandlers.intervalToHours('hourly')).toBe(1);
      expect(updateIPCHandlers.intervalToHours('daily')).toBe(24);
      expect(updateIPCHandlers.intervalToHours('weekly')).toBe(168);
      expect(updateIPCHandlers.intervalToHours('manual')).toBe(0);
    });

    test('應該維護更新歷史', () => {
      updateIPCHandlers.addToHistory({ action: 'test', timestamp: new Date().toISOString() });
      
      expect(updateIPCHandlers.updateHistory).toHaveLength(1);
      expect(updateIPCHandlers.updateHistory[0].action).toBe('test');
    });

    test('應該限制歷史記錄數量', () => {
      // 添加超過限制的記錄
      for (let i = 0; i < 150; i++) {
        updateIPCHandlers.addToHistory({
          action: `test-${i}`,
          timestamp: new Date().toISOString()
        });
      }
      
      expect(updateIPCHandlers.updateHistory.length).toBeLessThanOrEqual(100);
    });

    test('應該能夠清理資源', () => {
      const { ipcMain } = require('electron');
      updateIPCHandlers.destroy();
      
      expect(ipcMain.removeHandler).toHaveBeenCalledWith('updater-switch-type');
      expect(ipcMain.removeHandler).toHaveBeenCalledWith('updater-check-now');
    });
  });

  describe('整合測試', () => {
    test('更新器應該與 IPC 處理器正確整合', async () => {
      const updater = new (require('../../../src/main/updater').constructor)();
      const ipcHandlers = new UpdateIPCHandlers(updater);
      
      expect(ipcHandlers.updater).toBe(updater);
      expect(ipcHandlers.intelligentUpdater).toBeDefined();
    });

    test('應該能夠完整執行更新流程', async () => {
      const testUpdater = {
        getIntelligentUpdater: jest.fn().mockReturnValue({}),
        checkForUpdates: jest.fn().mockResolvedValue({
          updateInfo: { version: '1.1.0' }
        }),
        downloadUpdate: jest.fn().mockResolvedValue(),
        getStatus: jest.fn().mockReturnValue({
          status: 'idle',
          progress: 0,
          updateInfo: null
        })
      };
      
      const ipcHandlers = new UpdateIPCHandlers(testUpdater);
      
      const checkResult = await ipcHandlers.handleCheckNow();
      expect(checkResult.success).toBe(true);
      
      const downloadResult = await ipcHandlers.handleDownloadUpdate();
      expect(downloadResult.success).toBe(true);
    });
  });
});