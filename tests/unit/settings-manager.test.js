/**
 * SettingsManager 單元測試
 * 驗證設定管理的各項功能
 */

const SettingsManager = require('../../src/renderer/modules/settings/settings-manager');
const { EVENTS, EDITOR_CONFIG, THEME_CONFIG } = require('../../src/shared/constants');
const fs = require('fs').promises;

// Mock fs module
jest.mock('fs', () => ({
  promises: {
    access: jest.fn(),
    mkdir: jest.fn(),
    readFile: jest.fn(),
    writeFile: jest.fn()
  }
}));

// Mock 路徑工具
jest.mock('../../src/shared/utils', () => ({
  PathUtils: {
    getUserDataPath: jest.fn((...paths) => `/mock/user/data/${paths.join('/')}`)
  },
  ValidationUtils: {
    isEmpty: jest.fn()
  }
}));

// Mock document for event dispatching
global.document = {
  dispatchEvent: jest.fn()
};

describe('SettingsManager', () => {
  let settingsManager;
  
  beforeEach(() => {
    jest.clearAllMocks();
    settingsManager = new SettingsManager();
  });
  
  afterEach(async () => {
    if (settingsManager) {
      await settingsManager.destroy();
    }
  });
  
  describe('建構函式', () => {
    test('應該正確初始化預設設定', () => {
      expect(settingsManager.defaultSettings.theme).toBe(THEME_CONFIG.DEFAULT_THEME);
      expect(settingsManager.defaultSettings.fontSize).toBe(EDITOR_CONFIG.DEFAULT_FONT_SIZE);
      expect(settingsManager.defaultSettings.autoSave).toBe(true);
      expect(settingsManager.defaultSettings.shortcuts).toBeDefined();
      expect(settingsManager.defaultSettings.windowState).toBeDefined();
    });
    
    test('應該設定正確的檔案路徑', () => {
      expect(settingsManager.settingsPath).toMatch(/settings\.json$/);
      expect(settingsManager.windowStatePath).toMatch(/window-state\.json$/);
    });
    
    test('應該初始化驗證規則', () => {
      expect(settingsManager.validationRules.theme).toBeDefined();
      expect(settingsManager.validationRules.fontSize).toBeDefined();
      expect(settingsManager.validationRules.autoSave).toBeDefined();
    });
  });
  
  describe('初始化', () => {
    test('應該成功初始化', async () => {
      // Mock 成功的檔案操作
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      
      const result = await settingsManager.initialize();
      
      expect(result).toBe(true);
      expect(settingsManager.isInitialized).toBe(true);
    });
    
    test('初始化失敗時應該拋出錯誤', async () => {
      fs.access.mockRejectedValue(new Error('Permission denied'));
      fs.mkdir.mockRejectedValue(new Error('Cannot create directory'));
      
      await expect(settingsManager.initialize()).rejects.toThrow();
    });
  });
  
  describe('設定讀取和儲存', () => {
    beforeEach(async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      await settingsManager.initialize();
    });
    
    test('應該載入儲存的設定', async () => {
      const mockSettings = {
        theme: 'dark',
        fontSize: 18,
        autoSave: false
      };
      
      fs.readFile.mockResolvedValueOnce(JSON.stringify(mockSettings));
      
      await settingsManager.loadSettings();
      
      expect(settingsManager.settings.theme).toBe('dark');
      expect(settingsManager.settings.fontSize).toBe(18);
      expect(settingsManager.settings.autoSave).toBe(false);
    });
    
    test('檔案不存在時應該使用預設設定', async () => {
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      
      await settingsManager.loadSettings();
      
      expect(settingsManager.settings.theme).toBe(settingsManager.defaultSettings.theme);
    });
    
    test('應該正確儲存設定', async () => {
      await settingsManager.saveSettings();
      
      expect(fs.writeFile).toHaveBeenCalledWith(
        expect.stringMatching(/settings\.json$/),
        expect.any(String),
        'utf8'
      );
      expect(fs.writeFile).toHaveBeenCalledWith(
        expect.stringMatching(/window-state\.json$/),
        expect.any(String),
        'utf8'
      );
    });
  });
  
  describe('設定操作', () => {
    beforeEach(async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      await settingsManager.initialize();
    });
    
    test('get 方法應該返回正確的設定值', () => {
      expect(settingsManager.get('theme')).toBe(settingsManager.defaultSettings.theme);
      expect(settingsManager.get('fontSize')).toBe(settingsManager.defaultSettings.fontSize);
      expect(settingsManager.get('windowState.width')).toBe(settingsManager.defaultSettings.windowState.width);
    });
    
    test('get 方法對不存在的鍵應該返回預設值', () => {
      expect(settingsManager.get('nonexistent')).toBe(null);
      expect(settingsManager.get('nonexistent', 'default')).toBe('default');
    });
    
    test('set 方法應該正確設定值', async () => {
      await settingsManager.set('theme', 'dark');
      expect(settingsManager.get('theme')).toBe('dark');
      
      await settingsManager.set('windowState.width', 1200);
      expect(settingsManager.get('windowState.width')).toBe(1200);
    });
    
    test('set 方法應該觸發變更事件', async () => {
      const mockCallback = jest.fn();
      settingsManager.on(EVENTS.SETTINGS.CHANGED, mockCallback);
      
      await settingsManager.set('theme', 'dark');
      
      expect(mockCallback).toHaveBeenCalledWith({
        key: 'theme',
        value: 'dark',
        oldValue: expect.any(String)
      });
    });
    
    test('set 方法應該驗證設定值', async () => {
      await expect(settingsManager.set('fontSize', 5)).rejects.toThrow();
      await expect(settingsManager.set('fontSize', 100)).rejects.toThrow();
      await expect(settingsManager.set('theme', 'invalid')).rejects.toThrow();
    });
  });
  
  describe('批量操作', () => {
    beforeEach(async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      await settingsManager.initialize();
    });
    
    test('setMultiple 應該批量設定值', async () => {
      const settings = {
        theme: 'dark',
        fontSize: 18,
        autoSave: false
      };
      
      await settingsManager.setMultiple(settings);
      
      expect(settingsManager.get('theme')).toBe('dark');
      expect(settingsManager.get('fontSize')).toBe(18);
      expect(settingsManager.get('autoSave')).toBe(false);
    });
    
    test('getAll 應該返回所有設定的副本', () => {
      const allSettings = settingsManager.getAll();
      
      expect(allSettings).toEqual(settingsManager.settings);
      expect(allSettings).not.toBe(settingsManager.settings);
    });
  });
  
  describe('重設功能', () => {
    beforeEach(async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      await settingsManager.initialize();
    });
    
    test('reset 應該重設所有設定為預設值', async () => {
      await settingsManager.set('theme', 'dark');
      await settingsManager.set('fontSize', 20);
      
      await settingsManager.reset();
      
      expect(settingsManager.get('theme')).toBe(settingsManager.defaultSettings.theme);
      expect(settingsManager.get('fontSize')).toBe(settingsManager.defaultSettings.fontSize);
    });
    
    test('reset 應該重設特定設定', async () => {
      await settingsManager.set('theme', 'dark');
      await settingsManager.set('fontSize', 20);
      
      await settingsManager.reset(['theme']);
      
      expect(settingsManager.get('theme')).toBe(settingsManager.defaultSettings.theme);
      expect(settingsManager.get('fontSize')).toBe(20);
    });
  });
  
  describe('視窗狀態管理', () => {
    beforeEach(async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      await settingsManager.initialize();
    });
    
    test('應該驗證視窗狀態', () => {
      const validState = { width: 1200, height: 800, x: 100, y: 100, maximized: false };
      const invalidState = { width: 0, height: 0 };
      
      expect(settingsManager.isValidWindowState(validState)).toBe(true);
      expect(settingsManager.isValidWindowState(invalidState)).toBe(false);
    });
    
    test('updateWindowState 應該更新有效的視窗狀態', async () => {
      const newState = { width: 1400, height: 900, x: 200, y: 150, maximized: true };
      
      await settingsManager.updateWindowState(newState);
      
      expect(settingsManager.getWindowState()).toEqual(newState);
    });
    
    test('updateWindowState 應該拒絕無效的視窗狀態', async () => {
      const originalState = settingsManager.getWindowState();
      const invalidState = { width: 0, height: 0 };
      
      await settingsManager.updateWindowState(invalidState);
      
      expect(settingsManager.getWindowState()).toEqual(originalState);
    });
  });
  
  describe('匯入匯出功能', () => {
    beforeEach(async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      await settingsManager.initialize();
    });
    
    test('exportSettings 應該匯出設定到檔案', async () => {
      const filePath = '/test/export.json';
      
      await settingsManager.exportSettings(filePath);
      
      expect(fs.writeFile).toHaveBeenCalledWith(
        filePath,
        expect.stringContaining('"settings"'),
        'utf8'
      );
    });
    
    test('importSettings 應該從檔案匯入設定', async () => {
      const mockData = {
        version: '1.0.0',
        settings: {
          theme: 'dark',
          fontSize: 18
        }
      };
      
      fs.readFile.mockResolvedValueOnce(JSON.stringify(mockData));
      
      await settingsManager.importSettings('/test/import.json');
      
      expect(settingsManager.get('theme')).toBe('dark');
      expect(settingsManager.get('fontSize')).toBe(18);
    });
    
    test('importSettings 應該拒絕無效的檔案格式', async () => {
      fs.readFile.mockResolvedValueOnce('invalid json');
      
      await expect(settingsManager.importSettings('/test/invalid.json')).rejects.toThrow();
    });
  });
  
  describe('事件系統', () => {
    beforeEach(async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      await settingsManager.initialize();
    });
    
    test('on 和 off 應該正確管理事件監聽器', () => {
      const callback = jest.fn();
      
      settingsManager.on('test-event', callback);
      settingsManager.emit('test-event', { data: 'test' });
      
      expect(callback).toHaveBeenCalledWith({ data: 'test' });
      
      settingsManager.off('test-event', callback);
      settingsManager.emit('test-event', { data: 'test2' });
      
      expect(callback).toHaveBeenCalledTimes(1);
    });
    
    test('emit 應該觸發 DOM 事件', () => {
      settingsManager.emit('test-event', { data: 'test' });
      
      expect(global.document.dispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'test-event',
          detail: { data: 'test' }
        })
      );
    });
  });
  
  describe('工具方法', () => {
    beforeEach(async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      await settingsManager.initialize();
    });
    
    test('hasChanges 應該檢測設定變更', async () => {
      expect(settingsManager.hasChanges()).toBe(false);
      
      await settingsManager.set('theme', 'dark');
      
      expect(settingsManager.hasChanges()).toBe(true);
    });
    
    test('getSummary 應該返回設定摘要', () => {
      const summary = settingsManager.getSummary();
      
      expect(summary.initialized).toBe(true);
      expect(summary.settingsPath).toBeDefined();
      expect(summary.settingsKeys).toContain('theme');
    });
  });
  
  describe('設定驗證', () => {
    beforeEach(async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      await settingsManager.initialize();
    });
    
    test('應該驗證主題設定', () => {
      expect(settingsManager.validationRules.theme('light')).toBe(true);
      expect(settingsManager.validationRules.theme('dark')).toBe(true);
      expect(settingsManager.validationRules.theme('auto')).toBe(true);
      expect(settingsManager.validationRules.theme('invalid')).toBe(false);
    });
    
    test('應該驗證字體大小', () => {
      expect(settingsManager.validationRules.fontSize(16)).toBe(true);
      expect(settingsManager.validationRules.fontSize(5)).toBe(false);
      expect(settingsManager.validationRules.fontSize(100)).toBe(false);
    });
    
    test('應該驗證自動儲存間隔', () => {
      expect(settingsManager.validationRules.autoSaveInterval(1000)).toBe(true);
      expect(settingsManager.validationRules.autoSaveInterval(100)).toBe(false);
      expect(settingsManager.validationRules.autoSaveInterval(50000)).toBe(false);
    });
  });
  
  describe('銷毀', () => {
    test('destroy 應該清理資源', async () => {
      fs.access.mockResolvedValue();
      fs.readFile.mockRejectedValue({ code: 'ENOENT' });
      fs.writeFile.mockResolvedValue();
      
      await settingsManager.initialize();
      
      // 設定一些監聽器和定時器
      settingsManager.on('test', () => {});
      settingsManager.autoSaveTimer = setTimeout(() => {}, 1000);
      
      await settingsManager.destroy();
      
      expect(settingsManager.listeners.size).toBe(0);
      expect(settingsManager.autoSaveTimer).toBe(null);
    });
  });
});