/**
 * 模組整合測試
 * 驗證所有核心模組的整合和完整使用者工作流程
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

// Mock 檔案系統操作
jest.mock('fs', () => ({
  existsSync: jest.fn(),
  readFileSync: jest.fn(),
  writeFileSync: jest.fn(),
  mkdirSync: jest.fn()
}));

const StorageManager = require('../../src/renderer/modules/storage/storage-manager');
const NoteManager = require('../../src/renderer/modules/notes/note-manager');
const MarkdownEditor = require('../../src/renderer/modules/editor/markdown-editor');
const { RendererApp } = require('../../src/renderer/main');

describe('模組整合測試', () => {
  let mockDocument;
  let mockWindow;
  let app;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock DOM 環境
    const createMockElement = (tagName = 'div') => {
      const element = {
        tagName: tagName.toUpperCase(),
        id: '',
        className: '',
        innerHTML: '',
        innerText: '',
        textContent: '',
        value: '',
        style: {
          setProperty: jest.fn(),
          getPropertyValue: jest.fn(() => ''),
          removeProperty: jest.fn()
        },
        dataset: {},
        parentNode: null,
        children: [],
        childNodes: [],
        attributes: {},
        classList: {
          add: jest.fn(),
          remove: jest.fn(),
          contains: jest.fn(() => false),
          toggle: jest.fn()
        },
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
        remove: jest.fn(),
        appendChild: jest.fn((child) => {
          element.children.push(child);
          return child;
        }),
        removeChild: jest.fn((child) => {
          const index = element.children.indexOf(child);
          if (index > -1) {
            element.children.splice(index, 1);
          }
          return child;
        }),
        querySelector: jest.fn(() => null),
        querySelectorAll: jest.fn(() => []),
        getAttribute: jest.fn((name) => element.attributes[name] || null),
        setAttribute: jest.fn((name, value) => {
          element.attributes[name] = value;
          if (name === 'id') element.id = value;
          if (name === 'class') element.className = value;
        }),
        hasAttribute: jest.fn((name) => name in element.attributes),
        removeAttribute: jest.fn((name) => delete element.attributes[name]),
        insertBefore: jest.fn(),
        replaceChild: jest.fn(),
        cloneNode: jest.fn(() => createMockElement(tagName)),
        focus: jest.fn(),
        blur: jest.fn(),
        click: jest.fn(),
        scrollTo: jest.fn(),
        scrollIntoView: jest.fn(),
        getBoundingClientRect: jest.fn(() => ({
          top: 0, left: 0, right: 100, bottom: 100, width: 100, height: 100
        }))
      };
      
      // 特殊元素處理
      if (tagName === 'textarea' || tagName === 'input') {
        element.selectionStart = 0;
        element.selectionEnd = 0;
        element.setSelectionRange = jest.fn((start, end) => {
          element.selectionStart = start;
          element.selectionEnd = end;
        });
      }
      
      return element;
    };
    
    mockDocument = {
      readyState: 'complete',
      documentElement: createMockElement('html'),
      body: createMockElement('body'),
      head: createMockElement('head'),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      createElement: jest.fn((tagName) => createMockElement(tagName)),
      createTextNode: jest.fn((text) => ({ nodeType: 3, textContent: text })),
      getElementById: jest.fn((id) => {
        // 模擬常用的元素
        if (id === 'app') {
          const appElement = createMockElement('div');
          appElement.id = 'app';
          return appElement;
        }
        return null;
      }),
      querySelector: jest.fn((selector) => {
        if (selector === 'body') return mockDocument.body;
        if (selector === 'html') return mockDocument.documentElement;
        return null;
      }),
      querySelectorAll: jest.fn(() => []),
      dispatchEvent: jest.fn(),
      createEvent: jest.fn(() => ({
        initEvent: jest.fn(),
        preventDefault: jest.fn(),
        stopPropagation: jest.fn()
      })),
      fullscreenElement: null,
      exitFullscreen: jest.fn().mockResolvedValue(),
      execCommand: jest.fn(() => true)
    };
    
    mockWindow = {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      location: {
        reload: jest.fn(),
        href: 'http://localhost:3000',
        origin: 'http://localhost:3000'
      },
      confirm: jest.fn(() => true),
      alert: jest.fn(),
      prompt: jest.fn(() => null),
      getComputedStyle: jest.fn(() => ({
        getPropertyValue: jest.fn(() => ''),
        fontSize: '14px',
        lineHeight: '1.5'
      })),
      requestAnimationFrame: jest.fn((callback) => setTimeout(callback, 16)),
      cancelAnimationFrame: jest.fn(),
      getSelection: jest.fn(() => ({
        toString: jest.fn(() => ''),
        rangeCount: 0,
        getRangeAt: jest.fn()
      })),
      open: jest.fn(),
      close: jest.fn(),
      focus: jest.fn(),
      blur: jest.fn(),
      scrollTo: jest.fn(),
      innerWidth: 1024,
      innerHeight: 768
    };
    
    global.document = mockDocument;
    global.window = mockWindow;
    global.EventTarget = jest.fn().mockImplementation(() => ({
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn()
    }));
    global.CustomEvent = jest.fn().mockImplementation((type, options) => {
      const event = {
        type,
        detail: options?.detail,
        preventDefault: jest.fn(),
        stopPropagation: jest.fn(),
        bubbles: options?.bubbles || false,
        cancelable: options?.cancelable || false,
        composed: options?.composed || false,
        eventPhase: 2,
        target: null,
        currentTarget: null,
        timeStamp: Date.now(),
        isTrusted: false,
        defaultPrevented: false,
        cancelBubble: false,
        returnValue: true
      };
      
      // 讓 JSDOM 的 dispatchEvent 可以接受這個物件
      Object.setPrototypeOf(event, Event.prototype);
      return event;
    });
    global.Event = jest.fn().mockImplementation((type) => ({
      type,
      preventDefault: jest.fn(),
      stopPropagation: jest.fn()
    }));
    global.MouseEvent = jest.fn().mockImplementation((type) => ({
      type,
      preventDefault: jest.fn(),
      stopPropagation: jest.fn(),
      clientX: 0,
      clientY: 0
    }));
    global.KeyboardEvent = jest.fn().mockImplementation((type) => ({
      type,
      preventDefault: jest.fn(),
      stopPropagation: jest.fn(),
      key: '',
      code: '',
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
      metaKey: false
    }));
    
    // 模擬 localStorage
    global.localStorage = {
      getItem: jest.fn(() => null),
      setItem: jest.fn(),
      removeItem: jest.fn(),
      clear: jest.fn()
    };
    
    // 模擬 IntersectionObserver
    global.IntersectionObserver = jest.fn().mockImplementation(() => ({
      observe: jest.fn(),
      unobserve: jest.fn(),
      disconnect: jest.fn()
    }));
    
    // 模擬 ResizeObserver
    global.ResizeObserver = jest.fn().mockImplementation(() => ({
      observe: jest.fn(),
      unobserve: jest.fn(),
      disconnect: jest.fn()
    }));
    
    // Mock console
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
        case 'fs-ensure-dir':
          return Promise.resolve();
        case 'fs-exists':
          return Promise.resolve(false);
        case 'fs-read-json':
          return Promise.resolve({});
        case 'fs-write-json':
          return Promise.resolve();
        case 'fs-delete':
          return Promise.resolve();
        case 'fs-list-dir':
          return Promise.resolve([]);
        case 'fs-copy-dir':
          return Promise.resolve();
        case 'fs-delete-dir':
          return Promise.resolve();
        case 'fs-get-dir-size':
          return Promise.resolve(1024);
        case 'check-localstorage-data':
          return Promise.resolve(false);
        case 'show-save-dialog':
          return Promise.resolve({ canceled: false, filePath: '/mock/path/test.md' });
        case 'write-file':
          return Promise.resolve();
        default:
          return Promise.resolve({});
      }
    });
  });

  describe('儲存管理器整合', () => {
    test('應該成功初始化儲存管理器', async () => {
      const storage = new StorageManager({
        userDataPath: '/mock/user/data',
        enableBackup: true
      });

      await storage.initialize();

      expect(storage.isInitialized).toBe(true);
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('fs-ensure-dir', expect.any(String));
    });

    test('應該能夠儲存和載入筆記', async () => {
      const storage = new StorageManager({
        userDataPath: '/mock/user/data'
      });

      await storage.initialize();

      const testNote = {
        id: 'test-note-1',
        title: '測試筆記',
        content: '這是測試內容',
        tags: ['測試'],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        metadata: { wordCount: 5, readingTime: 1 }
      };

      const savedNote = await storage.saveNote(testNote);
      expect(savedNote.id).toBe(testNote.id);
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('fs-write-json', expect.any(String), testNote);
    });
  });

  describe('筆記管理器整合', () => {
    test('應該成功初始化筆記管理器', async () => {
      const storage = new StorageManager({
        userDataPath: '/mock/user/data'
      });
      await storage.initialize();

      const noteManager = new NoteManager(storage, {
        autoSave: true
      });

      await noteManager.initialize();

      expect(noteManager.isInitialized).toBe(true);
    });

    test('應該能夠建立、更新和刪除筆記', async () => {
      const storage = new StorageManager({
        userDataPath: '/mock/user/data'
      });
      await storage.initialize();

      const noteManager = new NoteManager(storage);
      await noteManager.initialize();

      // 建立筆記
      const note = await noteManager.createNote('測試筆記', '測試內容');
      expect(note.title).toBe('測試筆記');
      expect(note.content).toBe('測試內容');

      // 更新筆記
      const updatedNote = await noteManager.updateNote(note.id, {
        content: '更新的內容'
      });
      expect(updatedNote.content).toBe('更新的內容');

      // 刪除筆記
      const deletedNote = await noteManager.deleteNote(note.id);
      expect(deletedNote.id).toBe(note.id);
    });

    test('應該能夠搜尋筆記', async () => {
      const storage = new StorageManager({
        userDataPath: '/mock/user/data'
      });
      await storage.initialize();

      const noteManager = new NoteManager(storage);
      await noteManager.initialize();

      // 建立測試筆記
      await noteManager.createNote('JavaScript 教學', '這是 JavaScript 的基礎教學');
      await noteManager.createNote('Python 入門', '學習 Python 程式語言');

      // 搜尋筆記
      const results = await noteManager.searchNotes('JavaScript');
      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe('Markdown 編輯器整合', () => {
    // 建立完整的 DOM 結構模擬
    const createMarkdownEditorContainer = () => {
      const container = document.createElement('div');
      container.id = 'editor-container';
      
      // 重寫 querySelector 方法以回傳正確的元素
      const originalQuerySelector = container.querySelector;
      container.querySelector = jest.fn((selector) => {
        // 在 innerHTML 設定後，使用實際的 DOM 查詢
        if (container.innerHTML) {
          return originalQuerySelector.call(container, selector);
        }
        
        // 在 innerHTML 設定前，模擬預期的元素
        const mockElement = createMockElement('div');
        mockElement.addEventListener = jest.fn();
        return mockElement;
      });
      
      // 模擬 innerHTML setter
      Object.defineProperty(container, 'innerHTML', {
        get() {
          return this._innerHTML || '';
        },
        set(value) {
          this._innerHTML = value;
          
          // 當設定 innerHTML 時，更新 querySelector 行為
          container.querySelector = (selector) => {
            // 模擬常用的選擇器
            const selectors = {
              '.markdown-editor': mockDocument.createElement('div'),
              '.editor-toolbar': mockDocument.createElement('div'),
              '.search-panel': mockDocument.createElement('div'),
              '.search-input': mockDocument.createElement('input'),
              '.replace-input': mockDocument.createElement('input'),
              '.search-count': mockDocument.createElement('span'),
              '.editor-pane': mockDocument.createElement('div'),
              '.editor-textarea': mockDocument.createElement('textarea'),
              '.preview-pane': mockDocument.createElement('div'),
              '.preview-content': mockDocument.createElement('div'),
              '.editor-status': mockDocument.createElement('div'),
              '.cursor-position': mockDocument.createElement('span'),
              '.word-count': mockDocument.createElement('span'),
              '.reading-time': mockDocument.createElement('span'),
              '.view-mode': mockDocument.createElement('span')
            };
            
            const element = selectors[selector];
            if (element) {
              element.addEventListener = jest.fn();
              if (selector === '.editor-textarea') {
                element.value = '';
                element.selectionStart = 0;
                element.selectionEnd = 0;
                element.setSelectionRange = jest.fn();
              }
              return element;
            }
            
            return null;
          };
        }
      });
      
      return container;
    };
    
    test('應該成功初始化 Markdown 編輯器', async () => {
      const container = createMarkdownEditorContainer();
      
      const editor = new MarkdownEditor(container, {
        theme: 'light',
        viewMode: 'split'
      });

      await editor.initialize();

      expect(editor.isInitialized).toBe(true);
      expect(container.innerHTML).toContain('markdown-editor');
    });

    test('應該能夠載入和編輯筆記', async () => {
      const container = createMarkdownEditorContainer();
      
      const editor = new MarkdownEditor(container);
      await editor.initialize();

      const testNote = {
        id: 'test-note',
        title: '測試筆記',
        content: '# 標題\n\n這是內容',
        metadata: { lastCursorPosition: 0 }
      };

      editor.loadNote(testNote);
      
      // 檢查是否正確載入
      expect(editor.state.currentNote).toBeDefined();
      expect(editor.state.currentNote.id).toBe(testNote.id);
    });

    test('應該能夠計算字數和閱讀時間', async () => {
      const container = createMarkdownEditorContainer();
      
      const editor = new MarkdownEditor(container);
      await editor.initialize();

      const content = '這是一段測試文字，用來計算字數和閱讀時間。This is English text for testing.';
      const wordCount = editor.calculateWordCount(content);
      const readingTime = editor.calculateReadingTime(content);

      expect(wordCount).toBeGreaterThan(0);
      expect(readingTime).toBeGreaterThan(0);
    });
  });

  describe('完整應用程式整合', () => {
    beforeEach(() => {
      // 確保 document.body 有需要的元素
      const appContainer = document.createElement('div');
      appContainer.id = 'app';
      mockDocument.body.appendChild(appContainer);
      
      // 更新 getElementById 模擬
      mockDocument.getElementById = jest.fn((id) => {
        if (id === 'app') return appContainer;
        return null;
      });
    });
    
    test('應該成功初始化完整應用程式', async () => {
      app = new RendererApp();
      console.log('測試: RendererApp 實例已創建');
      console.log('測試: 初始化前的狀態:', app.state);
      
      await app.initialize();
      
      console.log('測試: 初始化後的狀態:', app.state);
      console.log('測試: 錯誤狀態:', app.state.errorState);
      console.log('測試: 模組:', Object.keys(app.state.modules));

      expect(app.state.isInitialized).toBe(true);
      expect(app.state.modules.storageManager).toBeDefined();
      expect(app.state.modules.noteManager).toBeDefined();
      expect(app.state.modules.markdownEditor).toBeDefined();
    });

    test('應該能夠執行完整的筆記工作流程', async () => {
      app = new RendererApp();
      await app.initialize();

      // 建立新筆記
      const note = await app.createNewNote({
        title: '整合測試筆記',
        content: '這是整合測試的內容'
      });

      expect(note).toBeDefined();
      expect(note.title).toBe('整合測試筆記');

      // 取得當前筆記
      const currentNote = app.state.modules.noteManager.getCurrentNote();
      expect(currentNote.id).toBe(note.id);

      // 更新編輯器內容
      app.state.modules.markdownEditor.setContent('更新後的內容');
      const content = app.state.modules.markdownEditor.getContent();
      expect(content).toBe('更新後的內容');

      // 儲存筆記
      await app.saveCurrentNote();
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('筆記已儲存'));

      // 搜尋筆記
      const results = await app.handleSearchRequest('整合測試');
      expect(results).toBeDefined();
    });

    test('應該能夠處理筆記匯出', async () => {
      app = new RendererApp();
      await app.initialize();

      // 建立測試筆記
      const note = await app.createNewNote({
        title: '匯出測試',
        content: '# 標題\n\n這是匯出測試內容'
      });

      // 匯出筆記
      await app.handleExportRequest({
        noteId: note.id,
        format: 'markdown',
        filename: 'test-export.md'
      });

      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('show-save-dialog', expect.any(Object));
      expect(mockIpcRenderer.invoke).toHaveBeenCalledWith('write-file', expect.any(String), expect.any(String));
    });

    test('應該能夠處理設定變更', async () => {
      app = new RendererApp();
      await app.initialize();

      // 清除先前的 mock 調用記錄
      jest.clearAllMocks();

      // 模擬設定變更
      const newSettings = {
        theme: 'dark',
        fontSize: 16,
        autoSave: true
      };

      // 確認 document 物件存在
      expect(global.document).toBeDefined();
      expect(global.document.documentElement).toBeDefined();
      
      // 創建 spy 來監聽方法調用
      const setAttributeSpy = jest.spyOn(global.document.documentElement, 'setAttribute');
      const setPropertySpy = jest.spyOn(global.document.documentElement.style, 'setProperty');

      app.applyGlobalSettings(newSettings);

      expect(setAttributeSpy).toHaveBeenCalledWith('data-theme', 'dark');
      expect(setPropertySpy).toHaveBeenCalledWith('--font-size-base', '16px');
    });

    test('應該能夠處理鍵盤快捷鍵', async () => {
      app = new RendererApp();
      await app.initialize();

      // 模擬建立新筆記快捷鍵
      const createNoteSpy = jest.spyOn(app, 'createNewNote');
      
      const keyEvent = {
        ctrlKey: true,
        key: 'n',
        preventDefault: jest.fn()
      };

      app.handleKeyboardShortcut(keyEvent);

      expect(keyEvent.preventDefault).toHaveBeenCalled();
      expect(createNoteSpy).toHaveBeenCalled();
    });

    test('應該能夠處理錯誤情況', async () => {
      app = new RendererApp();
      
      // 模擬初始化錯誤
      mockIpcRenderer.invoke.mockRejectedValueOnce(new Error('測試錯誤'));
      
      await app.initialize();

      // 應該有錯誤狀態
      expect(app.state.errorState).toBeDefined();
    });

    test('應該能夠正確銷毀應用程式', async () => {
      app = new RendererApp();
      await app.initialize();

      const storageManager = app.state.modules.storageManager;
      const noteManager = app.state.modules.noteManager;
      const markdownEditor = app.state.modules.markdownEditor;

      // 銷毀應用程式
      await app.destroy();

      expect(app.state.isInitialized).toBe(false);
      expect(app.state.modules).toEqual({});
    });
  });

  describe('模組間事件通信', () => {
    test('編輯器內容變更應該觸發自動儲存', async () => {
      app = new RendererApp();
      await app.initialize();

      // 建立測試筆記
      const note = await app.createNewNote({
        title: '自動儲存測試',
        content: '初始內容'
      });

      const noteManager = app.state.modules.noteManager;
      const markdownEditor = app.state.modules.markdownEditor;

      // 模擬編輯器內容變更
      markdownEditor.setContent('變更後的內容');
      
      // 觸發內容變更事件
      markdownEditor.emit('content-changed', {
        content: '變更後的內容',
        hasUnsavedChanges: true
      });

      // 應該有排程自動儲存的調用
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('NoteManager'));
    });

    test('設定變更應該更新所有相關模組', async () => {
      app = new RendererApp();
      await app.initialize();

      const settingsManager = app.state.modules.settingsManager;
      
      // Mock document.dispatchEvent 來避免 JSDOM 問題
      const dispatchEventSpy = jest.spyOn(global.document, 'dispatchEvent').mockImplementation(() => true);
      const setAttributeSpy = jest.spyOn(global.document.documentElement, 'setAttribute');
      
      // 模擬設定變更事件
      if (settingsManager) {
        settingsManager.emit('settings-changed', {
          theme: 'dark',
          fontSize: 18
        });
      }

      // 應該更新全域設定
      expect(setAttributeSpy).toHaveBeenCalledWith('data-theme', 'dark');
      expect(dispatchEventSpy).toHaveBeenCalled();
    });

    test('筆記管理器事件應該更新 UI', async () => {
      app = new RendererApp();
      await app.initialize();

      const noteManager = app.state.modules.noteManager;
      
      // 建立測試筆記
      const testNote = {
        id: 'test-note',
        title: '測試筆記',
        content: '測試內容'
      };

      // 模擬筆記建立事件
      noteManager.emit('note-created', testNote);

      // 應該記錄筆記建立
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('筆記已建立'));
    });
  });

  describe('效能和記憶體管理', () => {
    test('應該能夠處理大量筆記', async () => {
      app = new RendererApp();
      await app.initialize();

      const noteManager = app.state.modules.noteManager;
      const notes = [];

      // 建立大量筆記
      for (let i = 0; i < 100; i++) {
        const note = await noteManager.createNote(`筆記 ${i}`, `內容 ${i}`);
        notes.push(note);
      }

      expect(notes.length).toBe(100);
      expect(noteManager.notes.size).toBe(100);
    });

    test('應該正確清理資源', async () => {
      app = new RendererApp();
      await app.initialize();

      const initialModules = Object.keys(app.state.modules).length;
      expect(initialModules).toBeGreaterThan(0);

      // 銷毀應用程式
      await app.destroy();

      expect(Object.keys(app.state.modules).length).toBe(0);
    });
  });

  afterEach(async () => {
    if (app) {
      await app.destroy();
      app = null;
    }
  });
});