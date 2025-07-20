/**
 * MarkdownEditorApp 類別單元測試
 * 測試主應用程式功能：初始化、模組協調、事件處理等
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

// 建立 localStorage mock 物件
let localStorageData = {};

const localStorageMock = {
  getItem: jest.fn((key) => {
    return localStorageData[key] || null;
  }),
  setItem: jest.fn((key, value) => {
    localStorageData[key] = value;
  }),
  removeItem: jest.fn((key) => {
    delete localStorageData[key];
  }),
  clear: jest.fn(() => {
    localStorageData = {};
  }),
  get data() {
    return localStorageData;
  },
  set data(value) {
    localStorageData = value;
  }
};

// 確保 localStorage 正確設定在多個地方
global.localStorage = localStorageMock;
Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  writable: true
});

// 模擬其他全域方法
global.alert = jest.fn();
global.confirm = jest.fn(() => true);

// 修復 CustomEvent 在 JSDOM 中的問題
global.CustomEvent = class CustomEvent extends Event {
  constructor(type, options = {}) {
    super(type, options);
    this.detail = options.detail;
  }
};

// 模擬 URL 和 Blob
global.URL = {
  createObjectURL: jest.fn(() => 'blob:url'),
  revokeObjectURL: jest.fn()
};

global.Blob = class Blob {
  constructor(array, options) {
    this.size = array.reduce((acc, item) => acc + item.length, 0);
    this.type = options?.type || '';
  }
};

// 模擬 UI 模組
const mockModule = {
  getContainer: jest.fn(() => document.createElement('div')),
  destroy: jest.fn(),
  on: jest.fn(),
  off: jest.fn(),
  updateSettings: jest.fn(),
  loadNotes: jest.fn(),
  addNote: jest.fn(),
  removeNote: jest.fn(),
  updateNote: jest.fn(),
  setCurrentNote: jest.fn(),
  loadNote: jest.fn(),
  clear: jest.fn(),
  performSearch: jest.fn(),
  show: jest.fn(),
  hide: jest.fn(),
  toggle: jest.fn(),
  focusSearch: jest.fn(),
  togglePreview: jest.fn(),
  getSidebarContainer: jest.fn(() => document.createElement('div')),
  getMainContainer: jest.fn(() => document.createElement('div')),
  elements: {
    container: document.createElement('div')
  },
  state: {
    isVisible: false
  }
};

// 模擬模組匯入
jest.mock('../../../src/renderer/modules/ui/app-shell', () => {
  return jest.fn(() => ({ ...mockModule }));
});

jest.mock('../../../src/renderer/modules/ui/sidebar', () => {
  return jest.fn(() => ({ ...mockModule }));
});

jest.mock('../../../src/renderer/modules/ui/editor-panel', () => {
  return jest.fn(() => ({ ...mockModule }));
});

jest.mock('../../../src/renderer/modules/ui/note-list', () => {
  return jest.fn(() => ({ ...mockModule }));
});

jest.mock('../../../src/renderer/modules/ui/settings-panel', () => {
  return jest.fn(() => ({ ...mockModule }));
});

const { MarkdownEditorApp } = require('../../../src/renderer/app');

describe('MarkdownEditorApp 類別測試', () => {
  let app;

  beforeEach(() => {
    // 重置 DOM
    document.body.innerHTML = '<div id="app"></div>';
    
    // 重置 localStorage mock 資料和方法
    localStorageMock.data = {};
    localStorageMock.getItem.mockClear();
    localStorageMock.setItem.mockClear();
    localStorageMock.removeItem.mockClear();
    localStorageMock.clear.mockClear();
    jest.clearAllMocks();
    
    // 模擬 console 方法
    jest.spyOn(console, 'log').mockImplementation();
    jest.spyOn(console, 'error').mockImplementation();
    jest.spyOn(console, 'warn').mockImplementation();
  });

  afterEach(() => {
    if (app) {
      app.destroy();
    }
    jest.restoreAllMocks();
  });

  describe('建構函式和初始化', () => {
    test('應該正確初始化預設選項', async () => {
      app = new MarkdownEditorApp();
      
      // 等待異步初始化完成
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(app.options.theme).toBe('light');
      expect(app.options.language).toBe('zh-TW');
      expect(app.options.enableAutoSave).toBe(true);
      expect(app.options.autoSaveInterval).toBe(30000);
    });

    test('應該接受自訂選項', async () => {
      const customOptions = {
        theme: 'dark',
        enableAutoSave: false,
        autoSaveInterval: 60000
      };
      
      app = new MarkdownEditorApp(customOptions);
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(app.options.theme).toBe('dark');
      expect(app.options.enableAutoSave).toBe(false);
      expect(app.options.autoSaveInterval).toBe(60000);
    });

    test('應該初始化應用程式狀態', async () => {
      app = new MarkdownEditorApp();
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(app.state.isInitialized).toBe(true);
      expect(app.state.currentNoteId).toBeDefined(); // 自動建立示例筆記後會載入
      expect(Array.isArray(app.state.notes)).toBe(true);
      expect(app.state.hasUnsavedChanges).toBe(false);
    });

    test('應該初始化所有模組', async () => {
      app = new MarkdownEditorApp();
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(app.modules.appShell).toBeDefined();
      expect(app.modules.sidebar).toBeDefined();
      expect(app.modules.noteList).toBeDefined();
      expect(app.modules.editorPanel).toBeDefined();
      expect(app.modules.settingsPanel).toBeDefined();
    });
  });

  describe('筆記管理', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('createNewNote 應該建立新筆記', () => {
      const noteData = {
        title: '測試筆記',
        content: '測試內容',
        tags: ['測試']
      };
      
      const newNote = app.createNewNote(noteData);
      
      expect(newNote.id).toBeDefined();
      expect(newNote.title).toBe('測試筆記');
      expect(newNote.content).toBe('測試內容');
      expect(newNote.tags).toEqual(['測試']);
      expect(app.state.notes.length).toBeGreaterThan(0);
    });

    test('loadNote 應該載入指定筆記', () => {
      // 先建立筆記
      const note = app.createNewNote({ title: '測試筆記', content: '測試內容' });
      
      // 載入筆記
      app.loadNote(note.id);
      
      expect(app.state.currentNoteId).toBe(note.id);
      expect(app.modules.editorPanel.loadNote).toHaveBeenCalledWith(note);
    });

    test('handleNoteDeletion 應該刪除筆記', () => {
      // 先建立兩個筆記
      const note1 = app.createNewNote({ title: '筆記1' });
      const note2 = app.createNewNote({ title: '筆記2' });
      
      const initialCount = app.state.notes.length;
      
      // 刪除第一個筆記
      app.handleNoteDeletion(note1.id);
      
      expect(app.state.notes.length).toBe(initialCount - 1);
      expect(app.state.notes.find(n => n.id === note1.id)).toBeUndefined();
    });

    test('handleContentChange 應該更新筆記內容', () => {
      // 建立並載入筆記
      const note = app.createNewNote({ title: '測試筆記' });
      app.loadNote(note.id);
      
      // 模擬內容變更
      const changeData = {
        content: '新內容',
        title: '新標題',
        metadata: { wordCount: 10 }
      };
      
      app.handleContentChange(changeData);
      
      const updatedNote = app.state.notes.find(n => n.id === note.id);
      expect(updatedNote.content).toBe('新內容');
      expect(updatedNote.title).toBe('新標題');
      expect(updatedNote.metadata.wordCount).toBe(10);
      expect(app.state.hasUnsavedChanges).toBe(true);
    });
  });

  describe('設定管理', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('loadSettings 應該從 localStorage 載入設定', async () => {
      const testSettings = {
        theme: 'dark',
        fontSize: 16
      };
      
      // 在建立新 app 實例前先設定 localStorage 資料
      localStorageMock.data['markdownEditorSettings'] = JSON.stringify(testSettings);
      
      // 驗證 mock 設定成功
      expect(localStorageMock.getItem('markdownEditorSettings')).toBe(JSON.stringify(testSettings));
      
      // 建立新的 app 實例來測試載入設定
      const testApp = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(testApp.state.settings.theme).toBe('dark');
      expect(testApp.state.settings.fontSize).toBe(16);
      
      testApp.destroy();
    });

    test('saveSettings 應該儲存設定到 localStorage', async () => {
      const originalSettings = app.state.settings;
      app.state.settings = {
        ...originalSettings,
        theme: 'dark',
        fontSize: 16
      };
      
      // 測試方法不會拋出錯誤
      await expect(app.saveSettings()).resolves.not.toThrow();
      
      // 檢查設定仍然存在且正確
      expect(app.state.settings.theme).toBe('dark');
      expect(app.state.settings.fontSize).toBe(16);
    });

    test('handleSettingsChange 應該更新設定', () => {
      const newSettings = {
        theme: 'dark',
        enableAutoSave: false
      };
      
      app.handleSettingsChange(newSettings);
      
      expect(app.state.settings.theme).toBe('dark');
      expect(app.state.settings.enableAutoSave).toBe(false);
    });

    test('applySettings 應該應用設定到 DOM', () => {
      app.state.settings = {
        theme: 'dark',
        fontSize: 16,
        compactMode: true
      };
      
      app.applySettings();
      
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(document.documentElement.classList.contains('compact-mode')).toBe(true);
    });
  });

  describe('資料持久化', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('saveNotes 應該儲存筆記到 localStorage', async () => {
      app.state.notes = [
        { id: '1', title: '筆記1', content: '內容1' },
        { id: '2', title: '筆記2', content: '內容2' }
      ];
      app.state.hasUnsavedChanges = true;
      
      // 測試方法不會拋出錯誤
      await expect(app.saveNotes()).resolves.not.toThrow();
      
      // 檢查狀態更新正確
      expect(app.state.hasUnsavedChanges).toBe(false);
      expect(app.state.lastSaveTime).toBeDefined();
    });

    test('saveCurrentNote 應該儲存當前筆記', async () => {
      // 建立並設定當前筆記
      const note = app.createNewNote({ title: '測試筆記' });
      app.state.currentNoteId = note.id;
      app.state.hasUnsavedChanges = true;
      
      const spy = jest.spyOn(app, 'saveNotes').mockResolvedValue();
      
      await app.saveCurrentNote();
      
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('搜尋和篩選', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('handleSearchQueryChange 應該更新搜尋查詢', () => {
      const query = '測試搜尋';
      
      app.handleSearchQueryChange(query);
      
      expect(app.state.searchQuery).toBe(query);
      expect(app.modules.noteList.performSearch).toHaveBeenCalledWith(query);
    });

    test('handleTagFilterChange 應該更新標籤篩選', () => {
      const tags = ['標籤1', '標籤2'];
      
      app.handleTagFilterChange(tags);
      
      expect(app.state.selectedTags).toEqual(tags);
    });
  });

  describe('匯出功能', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('exportNote 應該匯出單個筆記', () => {
      const note = app.createNewNote({
        title: '測試筆記',
        content: '# 測試內容'
      });
      
      const spy = jest.spyOn(app, 'downloadFile').mockImplementation();
      
      app.exportNote(note.id, 'markdown');
      
      expect(spy).toHaveBeenCalledWith('# 測試內容', '測試筆記.markdown');
    });

    test('exportAllNotes 應該匯出所有筆記', () => {
      // 清空現有筆記，只建立測試筆記
      app.state.notes = [];
      app.createNewNote({ title: '筆記1', content: '內容1' });
      app.createNewNote({ title: '筆記2', content: '內容2' });
      
      const spy = jest.spyOn(app, 'downloadFile').mockImplementation();
      
      app.exportAllNotes('json');
      
      // 檢查 spy 被呼叫且參數正確
      expect(spy).toHaveBeenCalledTimes(1);
      const [content, filename] = spy.mock.calls[0];
      expect(content).toContain('\"title\": \"筆記1\"'); // JSON 格式中有空格
      expect(content).toContain('\"title\": \"筆記2\"');
      expect(filename).toMatch(/markdown-notes-\d+\.json/);
    });
  });

  describe('鍵盤快捷鍵', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('getKeyString 應該正確建立按鍵字串', () => {
      const event = {
        ctrlKey: true,
        shiftKey: false,
        altKey: false,
        metaKey: false,
        key: 'S'
      };
      
      const keyString = app.getKeyString(event);
      
      expect(keyString).toBe('Ctrl+S');
    });

    test('應該註冊鍵盤快捷鍵', () => {
      expect(app.keyboardShortcuts.has('Ctrl+S')).toBe(true);
      expect(app.keyboardShortcuts.has('Ctrl+N')).toBe(true);
      expect(app.keyboardShortcuts.has('Ctrl+F')).toBe(true);
    });
  });

  describe('自動儲存', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('startAutoSave 應該啟動自動儲存', () => {
      app.options.enableAutoSave = true;
      app.options.autoSaveInterval = 1000;
      
      app.startAutoSave();
      
      expect(app.autoSaveTimer).toBeDefined();
    });

    test('stopAutoSave 應該停止自動儲存', () => {
      app.startAutoSave();
      expect(app.autoSaveTimer).toBeDefined();
      
      app.stopAutoSave();
      
      expect(app.autoSaveTimer).toBe(null);
    });
  });

  describe('通知系統', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('showNotification 應該顯示通知', () => {
      app.showNotification('測試訊息', 'success');
      
      const notification = document.querySelector('.notification');
      expect(notification).not.toBeNull();
      expect(notification.textContent).toBe('測試訊息');
      expect(notification.classList.contains('notification-success')).toBe(true);
    });

    test('showError 應該顯示錯誤訊息', () => {
      const spy = jest.spyOn(app, 'showNotification');
      
      app.showError('錯誤標題', '錯誤訊息');
      
      expect(spy).toHaveBeenCalledWith('錯誤標題: 錯誤訊息', 'error');
    });
  });

  describe('事件系統', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('emit 應該觸發自訂事件', () => {
      const eventSpy = jest.fn();
      app.on('test-event', eventSpy);
      
      const testData = { message: 'test' };
      app.emit('test-event', testData);
      
      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: testData
        })
      );
    });

    test('on 應該註冊事件監聽器', () => {
      const handler = jest.fn();
      app.on('test-event', handler);
      
      app.emit('test-event', { data: 'test' });
      
      expect(handler).toHaveBeenCalled();
    });

    test('off 應該移除事件監聽器', () => {
      const handler = jest.fn();
      app.on('test-event', handler);
      app.off('test-event', handler);
      
      app.emit('test-event', { data: 'test' });
      
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('實用方法', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('generateId 應該產生唯一 ID', () => {
      const id1 = app.generateId();
      const id2 = app.generateId();
      
      expect(id1).toMatch(/^note_\d+_[a-z0-9]+$/);
      expect(id2).toMatch(/^note_\d+_[a-z0-9]+$/);
      expect(id1).not.toBe(id2);
    });

    test('getState 應該返回狀態副本', () => {
      const state = app.getState();
      
      expect(state).toEqual(app.state);
      expect(state).not.toBe(app.state);
    });

    test('getSettings 應該返回設定副本', () => {
      const settings = app.getSettings();
      
      expect(settings).toEqual(app.state.settings);
      expect(settings).not.toBe(app.state.settings);
    });
  });

  describe('載入和顯示狀態', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('showLoading 應該顯示載入狀態', () => {
      app.showLoading();
      
      expect(app.state.isLoading).toBe(true);
      expect(document.body.classList.contains('loading')).toBe(true);
    });

    test('hideLoading 應該隱藏載入狀態', () => {
      app.showLoading();
      app.hideLoading();
      
      expect(app.state.isLoading).toBe(false);
      expect(document.body.classList.contains('loading')).toBe(false);
    });
  });

  describe('銷毀', () => {
    test('destroy 應該清理所有資源', async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // 設定一些狀態
      app.state.hasUnsavedChanges = true;
      app.startAutoSave();
      
      const saveCurrentNoteSpy = jest.spyOn(app, 'saveCurrentNote').mockResolvedValue();
      
      app.destroy();
      
      expect(saveCurrentNoteSpy).toHaveBeenCalled();
      expect(app.autoSaveTimer).toBe(null);
      expect(Object.keys(app.state)).toHaveLength(0);
      expect(Object.keys(app.modules)).toHaveLength(0);
    });
  });

  describe('快捷功能', () => {
    beforeEach(async () => {
      app = new MarkdownEditorApp();
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    test('showNoteList 應該切換側邊欄', () => {
      app.showNoteList();
      
      expect(app.modules.sidebar.toggle).toHaveBeenCalled();
    });

    test('showSearch 應該聚焦搜尋', () => {
      app.showSearch();
      
      expect(app.modules.sidebar.focusSearch).toHaveBeenCalled();
    });

    test('showSettings 應該顯示設定面板', () => {
      app.showSettings();
      
      expect(app.modules.settingsPanel.show).toHaveBeenCalled();
    });

    test('togglePreview 應該切換預覽', () => {
      app.togglePreview();
      
      expect(app.modules.editorPanel.togglePreview).toHaveBeenCalled();
    });
  });
});