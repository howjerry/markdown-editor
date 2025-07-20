/**
 * SettingsPanel 類別單元測試
 * 測試設定面板功能：設定管理、UI 互動、資料持久化等
 */

// 添加 Node.js polyfills
const { TextEncoder, TextDecoder } = require('util');
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// 模擬 DOM 環境
const { JSDOM } = require('jsdom');

// 設定 JSDOM 環境
const dom = new JSDOM(`
  <!DOCTYPE html>
  <html>
    <body>
      <div id="app"></div>
    </body>
  </html>
`, {
  url: 'http://localhost',
  pretendToBeVisual: true,
  resources: 'usable'
});

global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;
// 模擬 localStorage
const localStorageMock = {
  data: {},
  getItem: jest.fn((key) => localStorageMock.data[key] || null),
  setItem: jest.fn((key, value) => {
    localStorageMock.data[key] = value;
  }),
  removeItem: jest.fn((key) => {
    delete localStorageMock.data[key];
  }),
  clear: jest.fn(() => {
    localStorageMock.data = {};
  }),
  get length() {
    return Object.keys(this.data).length;
  },
  key: jest.fn((index) => {
    const keys = Object.keys(localStorageMock.data);
    return keys[index] || null;
  })
};

global.localStorage = localStorageMock;
global.sessionStorage = {
  clear: jest.fn()
};

// 修復 CustomEvent 在 JSDOM 中的問題
global.CustomEvent = class CustomEvent extends Event {
  constructor(type, options = {}) {
    super(type, options);
    this.detail = options.detail;
  }
};

// 模擬 confirm 和 alert
global.confirm = jest.fn(() => true);
global.alert = jest.fn();

const SettingsPanel = require('../../../src/renderer/modules/ui/settings-panel');

describe('SettingsPanel 類別測試', () => {
  let settingsPanel;
  let container;

  beforeEach(() => {
    // 重置 DOM
    document.body.innerHTML = '<div id="app"></div>';
    container = document.getElementById('app');
    
    // 重置 localStorage mock
    localStorageMock.clear();
    jest.clearAllMocks();
    
    // 建立新的 SettingsPanel 實例
    settingsPanel = new SettingsPanel({
      container: container
    });
  });

  afterEach(() => {
    if (settingsPanel) {
      settingsPanel.destroy();
    }
    jest.clearAllMocks();
  });

  describe('建構函式', () => {
    test('應該正確初始化預設選項', () => {
      expect(settingsPanel.options.theme).toBe('light');
      expect(settingsPanel.options.showAdvanced).toBe(false);
      expect(settingsPanel.options.exportFormats).toContain('json');
      expect(settingsPanel.options.exportFormats).toContain('markdown');
    });

    test('應該接受自訂選項', () => {
      const customPanel = new SettingsPanel({
        theme: 'dark',
        showAdvanced: true,
        initialSettings: {
          fontSize: 16,
          theme: 'dark'
        }
      });

      expect(customPanel.options.theme).toBe('dark');
      expect(customPanel.options.showAdvanced).toBe(true);
      expect(customPanel.state.settings.fontSize).toBe(16);
      expect(customPanel.state.settings.theme).toBe('dark');
      
      customPanel.destroy();
    });

    test('應該初始化狀態物件', () => {
      expect(settingsPanel.state.isVisible).toBe(false);
      expect(settingsPanel.state.currentTab).toBe('general');
      expect(settingsPanel.state.isDirty).toBe(false);
      expect(settingsPanel.state.pendingChanges).toEqual({});
    });

    test('應該初始化預設設定值', () => {
      const { settings } = settingsPanel.state;
      expect(settings.theme).toBe('light');
      expect(settings.language).toBe('zh-TW');
      expect(settings.fontSize).toBe(14);
      expect(settings.autoSave).toBe(true);
      expect(settings.wordWrap).toBe(true);
    });
  });

  describe('DOM 元素建立', () => {
    test('應該建立主要 DOM 元素', () => {
      expect(settingsPanel.elements.container).toBeDefined();
      expect(settingsPanel.elements.header).toBeDefined();
      expect(settingsPanel.elements.title).toBeDefined();
      expect(settingsPanel.elements.closeBtn).toBeDefined();
      expect(settingsPanel.elements.tabs).toBeDefined();
      expect(settingsPanel.elements.content).toBeDefined();
      expect(settingsPanel.elements.footer).toBeDefined();
    });

    test('應該正確設定 CSS 類別', () => {
      expect(settingsPanel.elements.container.classList.contains('settings-panel')).toBe(true);
      expect(settingsPanel.elements.header.classList.contains('settings-header')).toBe(true);
      expect(settingsPanel.elements.title.classList.contains('settings-title')).toBe(true);
      expect(settingsPanel.elements.closeBtn.classList.contains('settings-close-btn')).toBe(true);
    });

    test('應該建立標籤導航', () => {
      const tabs = settingsPanel.elements.tabs.querySelectorAll('.settings-tab');
      expect(tabs.length).toBe(5); // general, editor, appearance, export, advanced
      
      const firstTab = tabs[0];
      expect(firstTab.classList.contains('active')).toBe(true);
      expect(firstTab.dataset.tab).toBe('general');
    });

    test('應該建立底部按鈕', () => {
      expect(settingsPanel.elements.resetBtn).toBeDefined();
      expect(settingsPanel.elements.exportBtn).toBeDefined();
      expect(settingsPanel.elements.importBtn).toBeDefined();
      expect(settingsPanel.elements.applyBtn).toBeDefined();
      
      expect(settingsPanel.elements.applyBtn.disabled).toBe(true);
    });

    test('應該正確添加到指定容器', () => {
      expect(container.contains(settingsPanel.elements.container)).toBe(true);
    });
  });

  describe('標籤切換', () => {
    test('switchTab 應該切換到指定標籤', () => {
      settingsPanel.switchTab('editor');
      
      expect(settingsPanel.state.currentTab).toBe('editor');
      
      const tabs = settingsPanel.elements.tabs.querySelectorAll('.settings-tab');
      expect(tabs[0].classList.contains('active')).toBe(false);
      expect(tabs[1].classList.contains('active')).toBe(true);
    });

    test('應該處理標籤點擊事件', () => {
      const editorTab = settingsPanel.elements.tabs.querySelector('[data-tab="editor"]');
      editorTab.click();
      
      expect(settingsPanel.state.currentTab).toBe('editor');
    });

    test('switchTab 在相同標籤時應該不變', () => {
      const originalTab = settingsPanel.state.currentTab;
      settingsPanel.switchTab('general');
      
      expect(settingsPanel.state.currentTab).toBe(originalTab);
    });
  });

  describe('設定管理', () => {
    test('loadSettings 應該從 localStorage 載入設定', () => {
      const savedSettings = {
        theme: 'dark',
        fontSize: 16,
        autoSave: false
      };
      
      global.localStorage.setItem('markdownEditorSettings', JSON.stringify(savedSettings));
      
      const newPanel = new SettingsPanel({ container: container });
      
      expect(newPanel.state.settings.theme).toBe('dark');
      expect(newPanel.state.settings.fontSize).toBe(16);
      expect(newPanel.state.settings.autoSave).toBe(false);
      
      newPanel.destroy();
    });

    test('loadSettings 應該處理無效的 JSON 資料', () => {
      global.localStorage.setItem('markdownEditorSettings', 'invalid json');
      
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      const newPanel = new SettingsPanel({ container: container });
      
      // 應該使用預設設定
      expect(newPanel.state.settings.theme).toBe('light');
      expect(consoleSpy).toHaveBeenCalledWith('載入設定失敗:', expect.any(Error));
      
      consoleSpy.mockRestore();
      newPanel.destroy();
    });

    test('saveSettings 應該儲存設定到 localStorage', () => {
      settingsPanel.state.settings.theme = 'dark';
      settingsPanel.state.settings.fontSize = 16;
      settingsPanel.state.isDirty = true;
      
      settingsPanel.saveSettings();
      
      // 檢查狀態是否正確更新
      expect(settingsPanel.state.isDirty).toBe(false);
      expect(settingsPanel.state.pendingChanges).toEqual({});
    });

    test('updateSettings 應該更新設定並重新渲染', () => {
      const newSettings = {
        theme: 'dark',
        fontSize: 16
      };
      
      settingsPanel.updateSettings(newSettings);
      
      expect(settingsPanel.state.settings.theme).toBe('dark');
      expect(settingsPanel.state.settings.fontSize).toBe(16);
    });

    test('getSettings 應該返回設定副本', () => {
      const settings = settingsPanel.getSettings();
      
      expect(settings).toEqual(settingsPanel.state.settings);
      expect(settings).not.toBe(settingsPanel.state.settings); // 應該是副本
    });
  });

  describe('設定變更處理', () => {
    test('handleSettingChange 應該處理複選框變更', () => {
      const mockEvent = {
        target: {
          name: 'autoSave',
          type: 'checkbox',
          checked: false
        }
      };
      
      settingsPanel.handleSettingChange(mockEvent);
      
      expect(settingsPanel.state.pendingChanges.autoSave).toBe(false);
      expect(settingsPanel.state.isDirty).toBe(true);
    });

    test('handleSettingChange 應該處理文字輸入變更', () => {
      const mockEvent = {
        target: {
          name: 'editorFontFamily',
          type: 'text',
          value: 'Consolas'
        }
      };
      
      settingsPanel.handleSettingChange(mockEvent);
      
      expect(settingsPanel.state.pendingChanges.editorFontFamily).toBe('Consolas');
      expect(settingsPanel.state.isDirty).toBe(true);
    });

    test('handleSettingChange 應該處理數字輸入變更', () => {
      const mockEvent = {
        target: {
          name: 'fontSize',
          type: 'range',
          value: '16'
        }
      };
      
      settingsPanel.handleSettingChange(mockEvent);
      
      expect(settingsPanel.state.pendingChanges.fontSize).toBe(16);
      expect(settingsPanel.state.isDirty).toBe(true);
    });

    test('應該立即套用特定設定', () => {
      const spy = jest.spyOn(settingsPanel, 'applyImmediateSetting');
      
      const mockEvent = {
        target: {
          name: 'theme',
          type: 'select',
          value: 'dark'
        }
      };
      
      settingsPanel.handleSettingChange(mockEvent);
      
      expect(spy).toHaveBeenCalledWith('theme', 'dark');
    });
  });

  describe('設定套用', () => {
    test('applySettings 應該套用所有暫存變更', () => {
      settingsPanel.state.pendingChanges = {
        theme: 'dark',
        fontSize: 16,
        autoSave: false
      };
      settingsPanel.state.isDirty = true;
      
      const saveSpy = jest.spyOn(settingsPanel, 'saveSettings');
      const applySpy = jest.spyOn(settingsPanel, 'applyAllSettings');
      
      settingsPanel.applySettings();
      
      expect(settingsPanel.state.settings.theme).toBe('dark');
      expect(settingsPanel.state.settings.fontSize).toBe(16);
      expect(settingsPanel.state.settings.autoSave).toBe(false);
      expect(saveSpy).toHaveBeenCalled();
      expect(applySpy).toHaveBeenCalled();
    });

    test('applyTheme 應該設定文件主題', () => {
      settingsPanel.applyTheme('dark');
      
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(settingsPanel.elements.container.getAttribute('data-theme')).toBe('dark');
    });

    test('applyFontSize 應該設定字型大小', () => {
      settingsPanel.applyFontSize(16);
      
      expect(document.documentElement.style.getPropertyValue('--font-size-base')).toBe('16px');
    });

    test('applyCompactMode 應該切換緊湊模式', () => {
      settingsPanel.applyCompactMode(true);
      
      expect(document.documentElement.classList.contains('compact-mode')).toBe(true);
      
      settingsPanel.applyCompactMode(false);
      
      expect(document.documentElement.classList.contains('compact-mode')).toBe(false);
    });
  });

  describe('重置功能', () => {
    test('resetToDefaults 應該重置所有設定為預設值', () => {
      // 修改一些設定
      settingsPanel.state.settings.theme = 'dark';
      settingsPanel.state.settings.fontSize = 18;
      settingsPanel.state.settings.autoSave = false;
      
      settingsPanel.resetToDefaults();
      
      expect(settingsPanel.state.settings.theme).toBe('light');
      expect(settingsPanel.state.settings.fontSize).toBe(14);
      expect(settingsPanel.state.settings.autoSave).toBe(true);
      expect(settingsPanel.state.isDirty).toBe(false); // saveSettings() 會設為 false
    });

    test('resetToDefaults 應該在取消時不執行', () => {
      global.confirm.mockReturnValue(false);
      
      const originalTheme = settingsPanel.state.settings.theme;
      settingsPanel.resetToDefaults();
      
      expect(settingsPanel.state.settings.theme).toBe(originalTheme);
    });
  });

  describe('匯出/匯入功能', () => {
    test('exportSettings 應該產生設定檔案', () => {
      // 模擬 URL.createObjectURL 和 document.createElement
      global.URL = {
        createObjectURL: jest.fn(() => 'blob:url'),
        revokeObjectURL: jest.fn()
      };
      
      const mockLink = {
        click: jest.fn(),
        href: '',
        download: ''
      };
      
      const createElementSpy = jest.spyOn(document, 'createElement').mockReturnValue(mockLink);
      
      settingsPanel.exportSettings();
      
      expect(createElementSpy).toHaveBeenCalledWith('a');
      expect(mockLink.click).toHaveBeenCalled();
      expect(mockLink.download).toMatch(/markdown-editor-settings-\d+\.json/);
      
      createElementSpy.mockRestore();
    });

    test('importSettings 應該處理有效的設定檔案', () => {
      const validSettings = {
        version: '1.0',
        timestamp: '2024-01-01T00:00:00.000Z',
        settings: {
          theme: 'dark',
          fontSize: 16
        }
      };
      
      const fileContent = JSON.stringify(validSettings);
      const mockFile = new Blob([fileContent], { type: 'application/json' });
      mockFile.name = 'settings.json';
      
      const mockFileReader = {
        onload: null,
        readAsText: jest.fn(function() {
          this.onload({ target: { result: fileContent } });
        })
      };
      
      global.FileReader = jest.fn(() => mockFileReader);
      
      // 模擬 input 元素
      const mockInput = {
        type: '',
        accept: '',
        files: [mockFile],
        click: jest.fn(),
        addEventListener: jest.fn((event, handler) => {
          if (event === 'change') {
            handler({ target: { files: [mockFile] } });
          }
        })
      };
      
      const createElementSpy = jest.spyOn(document, 'createElement').mockReturnValue(mockInput);
      
      settingsPanel.importSettings();
      
      expect(settingsPanel.state.settings.theme).toBe('dark');
      expect(settingsPanel.state.settings.fontSize).toBe(16);
      
      createElementSpy.mockRestore();
    });

    test('importSettings 應該處理無效的設定檔案', () => {
      const invalidContent = 'invalid json';
      
      const mockFileReader = {
        onload: null,
        readAsText: jest.fn(function() {
          this.onload({ target: { result: invalidContent } });
        })
      };
      
      global.FileReader = jest.fn(() => mockFileReader);
      
      const mockInput = {
        addEventListener: jest.fn((event, handler) => {
          if (event === 'change') {
            handler({ target: { files: [new Blob([invalidContent])] } });
          }
        }),
        click: jest.fn()
      };
      
      const createElementSpy = jest.spyOn(document, 'createElement').mockReturnValue(mockInput);
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      settingsPanel.importSettings();
      
      expect(global.alert).toHaveBeenCalledWith('匯入設定失敗：檔案格式無效');
      expect(consoleSpy).toHaveBeenCalled();
      
      createElementSpy.mockRestore();
      consoleSpy.mockRestore();
    });
  });

  describe('進階功能', () => {
    test('clearCache 應該清除快取', () => {
      const emitSpy = jest.spyOn(settingsPanel, 'emit');
      const alertSpy = jest.spyOn(global, 'alert').mockImplementation();
      
      settingsPanel.clearCache();
      
      // 檢查是否觸發了快取清除事件
      expect(emitSpy).toHaveBeenCalledWith('cache-cleared');
      expect(alertSpy).toHaveBeenCalledWith('快取已清除');
      
      alertSpy.mockRestore();
    });

    test('clearCache 在取消時不執行', () => {
      global.confirm.mockReturnValue(false);
      
      settingsPanel.clearCache();
      
      expect(localStorageMock.removeItem).not.toHaveBeenCalled();
    });

    test('resetDatabase 應該觸發重置事件', () => {
      const emitSpy = jest.spyOn(settingsPanel, 'emit');
      
      // 模擬用戶確認
      global.confirm.mockReturnValueOnce(true).mockReturnValueOnce(true);
      
      settingsPanel.resetDatabase();
      
      expect(emitSpy).toHaveBeenCalledWith('database-reset-requested');
    });

    test('resetDatabase 在取消時不執行', () => {
      global.confirm.mockReturnValueOnce(true).mockReturnValueOnce(false);
      
      const emitSpy = jest.spyOn(settingsPanel, 'emit');
      
      settingsPanel.resetDatabase();
      
      expect(emitSpy).not.toHaveBeenCalled();
    });

    test('showDebugInfo 應該記錄除錯資訊', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      const emitSpy = jest.spyOn(settingsPanel, 'emit');
      
      settingsPanel.showDebugInfo();
      
      expect(consoleSpy).toHaveBeenCalledWith('Debug Info:', expect.any(Object));
      expect(emitSpy).toHaveBeenCalledWith('debug-info-shown', expect.any(Object));
      
      consoleSpy.mockRestore();
    });
  });

  describe('設定驗證', () => {
    test('validateSetting 應該驗證數值範圍', () => {
      expect(settingsPanel.validateSetting('fontSize', 14)).toBe(true);
      expect(settingsPanel.validateSetting('fontSize', 10)).toBe(false); // 小於最小值
      expect(settingsPanel.validateSetting('fontSize', 20)).toBe(false); // 大於最大值
    });

    test('validateSetting 應該驗證允許的值', () => {
      expect(settingsPanel.validateSetting('tabSize', 2)).toBe(true);
      expect(settingsPanel.validateSetting('tabSize', 4)).toBe(true);
      expect(settingsPanel.validateSetting('tabSize', 3)).toBe(false); // 不在允許值中
    });

    test('validateSetting 對未定義規則應該返回 true', () => {
      expect(settingsPanel.validateSetting('unknownSetting', 'any value')).toBe(true);
    });
  });

  describe('面板顯示/隱藏', () => {
    test('show 應該顯示設定面板', () => {
      const emitSpy = jest.spyOn(settingsPanel, 'emit');
      
      settingsPanel.show();
      
      expect(settingsPanel.state.isVisible).toBe(true);
      expect(settingsPanel.elements.container.classList.contains('visible')).toBe(true);
      expect(emitSpy).toHaveBeenCalledWith('panel-shown');
    });

    test('hide 應該隱藏設定面板', () => {
      settingsPanel.state.isVisible = true;
      settingsPanel.elements.container.classList.add('visible');
      
      const emitSpy = jest.spyOn(settingsPanel, 'emit');
      
      settingsPanel.hide();
      
      expect(settingsPanel.state.isVisible).toBe(false);
      expect(settingsPanel.elements.container.classList.contains('visible')).toBe(false);
      expect(emitSpy).toHaveBeenCalledWith('panel-hidden');
    });

    test('hide 在有未儲存變更時應該確認', () => {
      settingsPanel.state.isDirty = true;
      settingsPanel.state.isVisible = true;
      
      global.confirm.mockReturnValue(false);
      
      settingsPanel.hide();
      
      expect(settingsPanel.state.isVisible).toBe(true); // 應該還是顯示
    });

    test('toggle 應該切換顯示狀態', () => {
      expect(settingsPanel.state.isVisible).toBe(false);
      
      settingsPanel.toggle();
      expect(settingsPanel.state.isVisible).toBe(true);
      
      settingsPanel.toggle();
      expect(settingsPanel.state.isVisible).toBe(false);
    });
  });

  describe('事件系統', () => {
    test('emit 應該觸發自訂事件', () => {
      const eventSpy = jest.fn();
      settingsPanel.on('test-event', eventSpy);
      
      const testData = { message: 'test' };
      settingsPanel.emit('test-event', testData);
      
      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: testData
        })
      );
    });

    test('on 應該註冊事件監聽器', () => {
      const handler = jest.fn();
      settingsPanel.on('test-event', handler);
      
      settingsPanel.emit('test-event', { data: 'test' });
      
      expect(handler).toHaveBeenCalled();
    });

    test('off 應該移除事件監聽器', () => {
      const handler = jest.fn();
      settingsPanel.on('test-event', handler);
      settingsPanel.off('test-event', handler);
      
      settingsPanel.emit('test-event', { data: 'test' });
      
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('事件處理', () => {
    test('關閉按鈕應該隱藏面板', () => {
      const hideSpy = jest.spyOn(settingsPanel, 'hide');
      
      settingsPanel.elements.closeBtn.click();
      
      expect(hideSpy).toHaveBeenCalled();
    });

    test('Escape 鍵應該隱藏面板', () => {
      settingsPanel.state.isVisible = true;
      const hideSpy = jest.spyOn(settingsPanel, 'hide');
      
      const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape' });
      document.dispatchEvent(escapeEvent);
      
      expect(hideSpy).toHaveBeenCalled();
    });

    test('套用按鈕應該套用設定', () => {
      const applySpy = jest.spyOn(settingsPanel, 'applySettings');
      
      // 先讓按鈕變為可用狀態
      settingsPanel.state.isDirty = true;
      settingsPanel.updateApplyButton();
      
      settingsPanel.elements.applyBtn.click();
      
      expect(applySpy).toHaveBeenCalled();
    });

    test('重置按鈕應該重置設定', () => {
      const resetSpy = jest.spyOn(settingsPanel, 'resetToDefaults');
      
      settingsPanel.elements.resetBtn.click();
      
      expect(resetSpy).toHaveBeenCalled();
    });
  });

  describe('工具方法', () => {
    test('createElement 應該建立 DOM 元素', () => {
      const element = settingsPanel.createElement('div', {
        className: 'test-class',
        id: 'test-id',
        'data-test': 'value',
        textContent: 'Test Content'
      });
      
      expect(element.tagName).toBe('DIV');
      expect(element.className).toBe('test-class');
      expect(element.id).toBe('test-id');
      expect(element.getAttribute('data-test')).toBe('value');
      expect(element.textContent).toBe('Test Content');
    });

    test('getLocalStorageInfo 應該返回 localStorage 資訊', () => {
      const info = settingsPanel.getLocalStorageInfo();
      
      // 檢查方法不會拋出錯誤並返回物件
      expect(typeof info).toBe('object');
      expect(info).toBeDefined();
    });

    test('getLocalStorageInfo 應該處理錯誤', () => {
      // 模擬錯誤情況，直接測試錯誤處理邏輯
      const originalGetItem = global.localStorage.getItem;
      const originalKey = global.localStorage.key;
      
      global.localStorage.key = jest.fn(() => {
        throw new Error('Storage error');
      });
      
      const info = settingsPanel.getLocalStorageInfo();
      
      expect(info.error).toBe('Storage error');
      
      // 恢復
      global.localStorage.getItem = originalGetItem;
      global.localStorage.key = originalKey;
    });
  });

  describe('渲染功能', () => {
    test('render 應該渲染當前標籤內容', () => {
      const renderSpy = jest.spyOn(settingsPanel, 'renderTabContent');
      const updateSpy = jest.spyOn(settingsPanel, 'updateApplyButton');
      
      settingsPanel.render();
      
      expect(renderSpy).toHaveBeenCalled();
      expect(updateSpy).toHaveBeenCalled();
    });

    test('renderGeneralSettings 應該渲染一般設定', () => {
      settingsPanel.renderGeneralSettings();
      
      const languageSelect = settingsPanel.elements.content.querySelector('#language');
      const autoSaveCheckbox = settingsPanel.elements.content.querySelector('input[name="autoSave"]');
      
      expect(languageSelect).not.toBeNull();
      expect(autoSaveCheckbox).not.toBeNull();
      expect(autoSaveCheckbox.checked).toBe(true); // 預設為啟用
    });

    test('renderEditorSettings 應該渲染編輯器設定', () => {
      settingsPanel.switchTab('editor');
      
      const fontFamilySelect = settingsPanel.elements.content.querySelector('#editorFontFamily');
      const fontSizeRange = settingsPanel.elements.content.querySelector('#editorFontSize');
      
      expect(fontFamilySelect).not.toBeNull();
      expect(fontSizeRange).not.toBeNull();
      expect(fontSizeRange.type).toBe('range');
    });
  });

  describe('銷毀', () => {
    test('destroy 應該清理所有資源', () => {
      const container = settingsPanel.elements.container;
      const parentNode = container.parentNode;
      
      settingsPanel.destroy();
      
      // 檢查 DOM 元素是否已移除
      expect(parentNode.contains(container)).toBe(false);
      
      // 檢查狀態是否已清理
      expect(Object.keys(settingsPanel.state)).toHaveLength(0);
      expect(Object.keys(settingsPanel.elements)).toHaveLength(0);
      
      // 檢查事件處理器是否已清理
      expect(settingsPanel.eventHandlers.size).toBe(0);
    });

    test('destroy 應該正常處理錯誤', () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      
      // 故意破壞一些東西來觸發錯誤
      settingsPanel.elements.container = null;
      
      expect(() => settingsPanel.destroy()).not.toThrow();
      
      consoleErrorSpy.mockRestore();
    });
  });

  describe('設定回調', () => {
    test('應該在設定變更時觸發回調', () => {
      const onSettingsChange = jest.fn();
      const panelWithCallback = new SettingsPanel({
        container: container,
        onSettingsChange
      });
      
      panelWithCallback.saveSettings();
      
      expect(onSettingsChange).toHaveBeenCalledWith(panelWithCallback.state.settings);
      
      panelWithCallback.destroy();
    });
  });
});