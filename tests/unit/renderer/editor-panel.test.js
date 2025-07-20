/**
 * EditorPanel 類別單元測試
 * 測試編輯器介面：編輯區域、預覽區域、工具列
 */

// 添加 Node.js polyfills
const { TextEncoder, TextDecoder } = require('util');
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// 模擬 DOM 環境
const { JSDOM } = require('jsdom');

// 設定 JSDOM 環境
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
  url: 'http://localhost',
  pretendToBeVisual: true,
  resources: 'usable'
});

global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;

// 修復 CustomEvent 在 JSDOM 中的問題
global.CustomEvent = class CustomEvent extends Event {
  constructor(type, options = {}) {
    super(type, options);
    this.detail = options.detail;
  }
};

// 模擬 localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};
global.localStorage = localStorageMock;

// 模擬 requestFullscreen 和 exitFullscreen
global.document.documentElement.requestFullscreen = jest.fn();
global.document.exitFullscreen = jest.fn();

const EditorPanel = require('../../../src/renderer/modules/ui/editor-panel');

describe('EditorPanel 類別測試', () => {
  let editorPanel;

  beforeEach(() => {
    // 重置 DOM
    document.body.innerHTML = '';
    
    // 重置 localStorage mock
    localStorageMock.getItem.mockClear();
    localStorageMock.setItem.mockClear();
    localStorageMock.removeItem.mockClear();
    localStorageMock.clear.mockClear();
    
    // 建立新的 EditorPanel 實例
    editorPanel = new EditorPanel({
      enablePreview: true,
      enableToolbar: true,
      enableLineNumbers: true
    });
  });

  afterEach(() => {
    if (editorPanel) {
      editorPanel.destroy();
    }
  });

  describe('建構函式', () => {
    test('應該正確初始化預設選項', () => {
      expect(editorPanel.options.enablePreview).toBe(true);
      expect(editorPanel.options.enableToolbar).toBe(true);
      expect(editorPanel.options.enableLineNumbers).toBe(true);
      expect(editorPanel.options.theme).toBe('default');
      expect(editorPanel.options.fontSize).toBe(14);
      expect(editorPanel.options.autoSave).toBe(true);
      expect(editorPanel.options.livePreview).toBe(true);
    });

    test('應該接受自訂選項', () => {
      const customPanel = new EditorPanel({
        enablePreview: false,
        theme: 'dark',
        fontSize: 16,
        autoSave: false,
        previewMode: 'top'
      });

      expect(customPanel.options.enablePreview).toBe(false);
      expect(customPanel.options.theme).toBe('dark');
      expect(customPanel.options.fontSize).toBe(16);
      expect(customPanel.options.autoSave).toBe(false);
      expect(customPanel.options.previewMode).toBe('top');
      
      customPanel.destroy();
    });

    test('應該初始化狀態物件', () => {
      expect(editorPanel.state.content).toBe('');
      expect(editorPanel.state.currentNote).toBe(null);
      expect(editorPanel.state.isModified).toBe(false);
      expect(editorPanel.state.isFullscreen).toBe(false);
      expect(editorPanel.state.previewVisible).toBe(true);
      expect(editorPanel.state.cursorPosition).toEqual({ line: 0, column: 0 });
      expect(editorPanel.state.isLoading).toBe(false);
      expect(editorPanel.state.error).toBe(null);
    });
  });

  describe('DOM 元素建立', () => {
    test('應該建立主要 DOM 元素', () => {
      expect(editorPanel.elements.container).toBeDefined();
      expect(editorPanel.elements.toolbar).toBeDefined();
      expect(editorPanel.elements.editorContainer).toBeDefined();
      expect(editorPanel.elements.editor).toBeDefined();
      expect(editorPanel.elements.previewContainer).toBeDefined();
      expect(editorPanel.elements.preview).toBeDefined();
      expect(editorPanel.elements.statusBar).toBeDefined();
      expect(editorPanel.elements.searchBar).toBeDefined();
    });

    test('應該正確設定 CSS 類別', () => {
      expect(editorPanel.elements.container.className).toContain('editor-panel');
      expect(editorPanel.elements.toolbar.className).toContain('editor-toolbar');
      expect(editorPanel.elements.editorContainer.className).toContain('editor-container');
      expect(editorPanel.elements.editor.className).toContain('editor-textarea');
      expect(editorPanel.elements.previewContainer.className).toContain('preview-container');
      expect(editorPanel.elements.preview.className).toContain('preview-content');
      expect(editorPanel.elements.statusBar.className).toContain('editor-status-bar');
    });

    test('如果啟用行號，應該建立行號元素', () => {
      expect(editorPanel.elements.lineNumbers).toBeDefined();
      expect(editorPanel.elements.lineNumbers.className).toContain('editor-line-numbers');
    });

    test('如果停用行號，不應該建立行號元素', () => {
      const noLineNumbersPanel = new EditorPanel({ enableLineNumbers: false });
      expect(noLineNumbersPanel.elements.lineNumbers).toBe(null);
      noLineNumbersPanel.destroy();
    });

    test('如果停用預覽，不應該建立預覽元素', () => {
      const noPreviewPanel = new EditorPanel({ enablePreview: false });
      expect(noPreviewPanel.elements.previewContainer).toBe(null);
      expect(noPreviewPanel.elements.preview).toBe(null);
      noPreviewPanel.destroy();
    });

    test('如果停用工具列，不應該建立工具列元素', () => {
      const noToolbarPanel = new EditorPanel({ enableToolbar: false });
      expect(noToolbarPanel.elements.toolbar).toBe(null);
      noToolbarPanel.destroy();
    });
  });

  describe('工具列功能', () => {
    test('應該建立工具列按鈕', () => {
      const buttons = editorPanel.elements.toolbar.querySelectorAll('.toolbar-btn');
      expect(buttons.length).toBeGreaterThan(0);
    });

    test('createToolbarButton 應該建立正確的按鈕', () => {
      const button = editorPanel.createToolbarButton('bold');
      expect(button.className).toContain('toolbar-btn');
      expect(button.className).toContain('toolbar-btn-bold');
      expect(button.dataset.action).toBe('bold');
    });

    test('getToolbarButtonTitle 應該返回正確的標題', () => {
      expect(editorPanel.getToolbarButtonTitle('bold')).toBe('粗體 (Ctrl+B)');
      expect(editorPanel.getToolbarButtonTitle('italic')).toBe('斜體 (Ctrl+I)');
      expect(editorPanel.getToolbarButtonTitle('link')).toBe('連結 (Ctrl+K)');
    });

    test('getToolbarButtonIcon 應該返回正確的圖示', () => {
      expect(editorPanel.getToolbarButtonIcon('bold')).toBe('𝐁');
      expect(editorPanel.getToolbarButtonIcon('italic')).toBe('𝐼');
      expect(editorPanel.getToolbarButtonIcon('code')).toBe('</>');
    });
  });

  describe('內容編輯功能', () => {
    test('handleContentChange 應該更新狀態', () => {
      const mockEvent = {
        target: { value: '測試內容' }
      };
      
      editorPanel.handleContentChange(mockEvent);
      
      expect(editorPanel.state.content).toBe('測試內容');
      expect(editorPanel.state.isModified).toBe(true);
    });

    test('insertFormat 應該插入格式化文字', () => {
      const editor = editorPanel.elements.editor;
      editor.value = '選中的文字';
      
      // 模擬 setSelectionRange 方法
      editor.setSelectionRange = jest.fn();
      
      // 直接設定 selection 屬性
      Object.defineProperty(editor, 'selectionStart', {
        value: 0,
        writable: true,
        configurable: true
      });
      Object.defineProperty(editor, 'selectionEnd', {
        value: 4,
        writable: true,
        configurable: true
      });
      
      editorPanel.insertFormat('**', '**', '粗體');
      
      // 改為測試實際的結果 - 在 JSDOM 中會取得前4個字元
      expect(editor.value).toBe('**選中的文**字');
    });

    test('insertFormat 應該處理空選擇', () => {
      editorPanel.elements.editor.value = '';
      editorPanel.elements.editor.selectionStart = 0;
      editorPanel.elements.editor.selectionEnd = 0;
      
      editorPanel.insertFormat('**', '**', '粗體文字');
      
      expect(editorPanel.elements.editor.value).toBe('**粗體文字**');
    });

    test('insertHeading 應該插入標題', () => {
      editorPanel.elements.editor.value = '標題文字';
      editorPanel.elements.editor.selectionStart = 0;
      editorPanel.elements.editor.selectionEnd = 0;
      
      editorPanel.insertHeading(2);
      
      expect(editorPanel.elements.editor.value).toBe('## 標題文字');
    });

    test('insertList 應該插入列表', () => {
      editorPanel.elements.editor.value = '項目';
      editorPanel.elements.editor.selectionStart = 0;
      editorPanel.elements.editor.selectionEnd = 0;
      
      editorPanel.insertList('- ');
      
      expect(editorPanel.elements.editor.value).toBe('- 項目');
    });

    test('replaceSelection 應該替換選中文字', () => {
      editorPanel.elements.editor.value = '前面文字選中文字後面文字';
      editorPanel.elements.editor.selectionStart = 4;
      editorPanel.elements.editor.selectionEnd = 8;
      
      editorPanel.replaceSelection('新文字');
      
      expect(editorPanel.elements.editor.value).toBe('前面文字新文字後面文字');
    });
  });

  describe('動作執行', () => {
    test('executeAction 應該執行粗體動作', () => {
      const spy = jest.spyOn(editorPanel, 'insertFormat');
      editorPanel.executeAction('bold');
      expect(spy).toHaveBeenCalledWith('**', '**', '粗體文字');
    });

    test('executeAction 應該執行斜體動作', () => {
      const spy = jest.spyOn(editorPanel, 'insertFormat');
      editorPanel.executeAction('italic');
      expect(spy).toHaveBeenCalledWith('*', '*', '斜體文字');
    });

    test('executeAction 應該執行標題動作', () => {
      const spy = jest.spyOn(editorPanel, 'insertHeading');
      editorPanel.executeAction('heading1');
      expect(spy).toHaveBeenCalledWith(1);
    });

    test('executeAction 應該執行列表動作', () => {
      const spy = jest.spyOn(editorPanel, 'insertList');
      editorPanel.executeAction('unordered-list');
      expect(spy).toHaveBeenCalledWith('- ');
    });

    test('executeAction 應該執行復原動作', () => {
      const spy = jest.spyOn(editorPanel, 'undo');
      editorPanel.executeAction('undo');
      expect(spy).toHaveBeenCalled();
    });

    test('executeAction 應該執行重做動作', () => {
      const spy = jest.spyOn(editorPanel, 'redo');
      editorPanel.executeAction('redo');
      expect(spy).toHaveBeenCalled();
    });

    test('executeAction 應該執行儲存動作', () => {
      const spy = jest.spyOn(editorPanel, 'save');
      editorPanel.executeAction('save');
      expect(spy).toHaveBeenCalled();
    });

    test('executeAction 應該執行預覽切換動作', () => {
      const spy = jest.spyOn(editorPanel, 'togglePreview');
      editorPanel.executeAction('preview-toggle');
      expect(spy).toHaveBeenCalled();
    });

    test('executeAction 應該執行全螢幕切換動作', () => {
      const spy = jest.spyOn(editorPanel, 'toggleFullscreen');
      editorPanel.executeAction('fullscreen');
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('快捷鍵功能', () => {
    test('getShortcutString 應該正確生成快捷鍵字串', () => {
      const event1 = { ctrlKey: true, key: 'b' };
      expect(editorPanel.getShortcutString(event1)).toBe('Ctrl+b');
      
      const event2 = { ctrlKey: true, shiftKey: true, key: 'T' };
      expect(editorPanel.getShortcutString(event2)).toBe('Ctrl+Shift+T');
      
      const event3 = { altKey: true, key: 'Enter' };
      expect(editorPanel.getShortcutString(event3)).toBe('Alt+Enter');
    });

    test('handleKeyboardShortcut 應該執行對應動作', () => {
      const spy = jest.spyOn(editorPanel, 'executeAction');
      
      // 確保編輯器有正確的類別名稱
      editorPanel.elements.editor.className = 'editor-textarea';
      
      // 模擬編輯器有焦點
      Object.defineProperty(document, 'activeElement', {
        get: () => editorPanel.elements.editor,
        configurable: true
      });
      
      // 確保 shortcuts 配置存在
      editorPanel.options.shortcuts = {
        'Ctrl+b': 'bold',
        'Ctrl+i': 'italic',
        'Ctrl+k': 'link',
        'Ctrl+s': 'save',
        'Ctrl+z': 'undo',
        'Ctrl+y': 'redo'
      };
      
      const event = {
        ctrlKey: true,
        key: 'b',
        preventDefault: jest.fn()
      };
      
      editorPanel.handleKeyboardShortcut(event);
      
      expect(event.preventDefault).toHaveBeenCalled();
      expect(spy).toHaveBeenCalledWith('bold');
    });
  });

  describe('預覽功能', () => {
    test('updatePreview 應該更新預覽內容', () => {
      editorPanel.state.content = '# 測試標題\n\n**粗體文字**';
      editorPanel.updatePreview();
      
      const previewHTML = editorPanel.elements.preview.innerHTML;
      expect(previewHTML).toContain('<h1>測試標題</h1>');
      expect(previewHTML).toContain('<strong>粗體文字</strong>');
    });

    test('renderMarkdown 應該正確渲染Markdown', () => {
      const markdown = '# 標題\n\n**粗體** *斜體* ~~刪除線~~\n\n`程式碼`';
      const html = editorPanel.renderMarkdown(markdown);
      
      expect(html).toContain('<h1>標題</h1>');
      expect(html).toContain('<strong>粗體</strong>');
      expect(html).toContain('<em>斜體</em>');
      expect(html).toContain('<del>刪除線</del>');
      expect(html).toContain('<code>程式碼</code>');
    });

    test('renderMarkdown 應該處理連結', () => {
      const markdown = '[Google](https://google.com)';
      const html = editorPanel.renderMarkdown(markdown);
      expect(html).toContain('<a href="https://google.com" target="_blank">Google</a>');
    });

    test('renderMarkdown 應該處理圖片', () => {
      const markdown = '![圖片](image.jpg)';
      const html = editorPanel.renderMarkdown(markdown);
      expect(html).toContain('<img src="image.jpg" alt="圖片" />');
    });

    test('togglePreview 應該切換預覽可見性', () => {
      const initialVisible = editorPanel.state.previewVisible;
      editorPanel.togglePreview();
      expect(editorPanel.state.previewVisible).toBe(!initialVisible);
    });
  });

  describe('筆記管理', () => {
    test('loadNote 應該載入筆記', () => {
      const note = {
        id: '1',
        title: '測試筆記',
        content: '筆記內容',
        created: new Date(),
        modified: new Date()
      };
      
      editorPanel.loadNote(note);
      
      expect(editorPanel.state.currentNote).toBe(note);
      expect(editorPanel.state.content).toBe('筆記內容');
      expect(editorPanel.elements.editor.value).toBe('筆記內容');
      expect(editorPanel.state.isModified).toBe(false);
    });

    test('save 應該儲存筆記', () => {
      const note = {
        id: '1',
        title: '測試筆記',
        content: '原始內容'
      };
      
      editorPanel.loadNote(note);
      editorPanel.state.content = '新內容';
      editorPanel.state.isModified = true;
      
      editorPanel.save();
      
      expect(editorPanel.state.currentNote.content).toBe('新內容');
      expect(editorPanel.state.isModified).toBe(false);
      expect(editorPanel.lastSaveTime).toBeDefined();
    });

    test('save 沒有當前筆記時應該不執行', () => {
      editorPanel.state.currentNote = null;
      editorPanel.state.content = '內容';
      editorPanel.state.isModified = true;
      
      editorPanel.save();
      
      expect(editorPanel.state.isModified).toBe(true);
    });

    test('clear 應該清空編輯器', () => {
      const note = { id: '1', content: '內容' };
      editorPanel.loadNote(note);
      
      editorPanel.clear();
      
      expect(editorPanel.state.currentNote).toBe(null);
      expect(editorPanel.state.content).toBe('');
      expect(editorPanel.elements.editor.value).toBe('');
      expect(editorPanel.state.isModified).toBe(false);
    });
  });

  describe('歷史記錄功能', () => {
    test('saveToHistory 應該儲存狀態', () => {
      editorPanel.state.content = '測試內容';
      editorPanel.saveToHistory();
      
      expect(editorPanel.history.states.length).toBeGreaterThan(0);
      expect(editorPanel.history.currentIndex).toBeGreaterThanOrEqual(0);
    });

    test('undo 應該復原到上一個狀態', () => {
      // 儲存初始狀態
      editorPanel.state.content = '初始內容';
      editorPanel.saveToHistory();
      
      // 修改內容並儲存
      editorPanel.state.content = '修改後內容';
      editorPanel.elements.editor.value = '修改後內容';
      editorPanel.saveToHistory();
      
      // 復原
      editorPanel.undo();
      
      expect(editorPanel.state.content).toBe('初始內容');
      expect(editorPanel.elements.editor.value).toBe('初始內容');
    });

    test('redo 應該重做到下一個狀態', () => {
      // 設定初始狀態
      editorPanel.state.content = '初始內容';
      editorPanel.saveToHistory();
      
      editorPanel.state.content = '修改後內容';
      editorPanel.elements.editor.value = '修改後內容';
      editorPanel.saveToHistory();
      
      // 復原然後重做
      editorPanel.undo();
      editorPanel.redo();
      
      expect(editorPanel.state.content).toBe('修改後內容');
    });

    test('resetHistory 應該清空歷史記錄', () => {
      editorPanel.saveToHistory();
      editorPanel.resetHistory();
      
      expect(editorPanel.history.states).toHaveLength(0);
      expect(editorPanel.history.currentIndex).toBe(-1);
    });
  });

  describe('狀態列功能', () => {
    test('updateStatusBar 應該更新狀態資訊', () => {
      editorPanel.state.content = '測試 內容\n第二行';
      editorPanel.state.cursorPosition = { line: 2, column: 3 };
      editorPanel.state.isModified = true;
      
      editorPanel.updateStatusBar();
      
      const statusText = editorPanel.elements.statusBar.textContent;
      expect(statusText).toContain('行 2, 列 3');
      expect(statusText).toContain('2 行');
      expect(statusText).toContain('已修改');
    });

    test('formatTimeAgo 應該正確格式化時間', () => {
      const now = new Date();
      const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      
      expect(editorPanel.formatTimeAgo(now)).toBe('剛剛');
      expect(editorPanel.formatTimeAgo(oneMinuteAgo)).toBe('1 分鐘前');
      expect(editorPanel.formatTimeAgo(oneHourAgo)).toBe('1 小時前');
      expect(editorPanel.formatTimeAgo(oneDayAgo)).toMatch(/\d+\/\d+\/\d+/);
    });
  });

  describe('全螢幕功能', () => {
    test('toggleFullscreen 應該切換全螢幕狀態', () => {
      // 重置 mock
      global.document.documentElement.requestFullscreen.mockClear();
      global.document.exitFullscreen.mockClear();
      
      const initialState = editorPanel.state.isFullscreen;
      editorPanel.toggleFullscreen();
      
      expect(editorPanel.state.isFullscreen).toBe(!initialState);
      
      if (editorPanel.state.isFullscreen) {
        expect(document.documentElement.requestFullscreen).toHaveBeenCalled();
      } else {
        expect(document.exitFullscreen).toHaveBeenCalled();
      }
    });
  });

  describe('事件系統', () => {
    test('emit 應該觸發自訂事件', () => {
      const eventSpy = jest.fn();
      editorPanel.on('test-event', eventSpy);
      
      const testData = { message: 'test' };
      editorPanel.emit('test-event', testData);
      
      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: testData
        })
      );
    });

    test('on 應該註冊事件監聽器', () => {
      const handler = jest.fn();
      editorPanel.on('test-event', handler);
      
      editorPanel.emit('test-event', { data: 'test' });
      
      expect(handler).toHaveBeenCalled();
    });

    test('off 應該移除事件監聽器', () => {
      const handler = jest.fn();
      editorPanel.on('test-event', handler);
      editorPanel.off('test-event', handler);
      
      editorPanel.emit('test-event', { data: 'test' });
      
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('工具方法', () => {
    test('createElement 應該建立 DOM 元素', () => {
      const element = editorPanel.createElement('div', {
        className: 'test-class',
        id: 'test-id',
        'data-test': 'value'
      });
      
      expect(element.tagName).toBe('DIV');
      expect(element.className).toBe('test-class');
      expect(element.id).toBe('test-id');
      expect(element.getAttribute('data-test')).toBe('value');
    });

    test('getContainer 應該返回容器元素', () => {
      expect(editorPanel.getContainer()).toBe(editorPanel.elements.container);
    });

    test('getState 應該返回狀態副本', () => {
      const state = editorPanel.getState();
      expect(state).toEqual(editorPanel.state);
      expect(state).not.toBe(editorPanel.state); // 應該是副本，不是引用
    });

    test('setOptions 應該更新選項', () => {
      editorPanel.setOptions({ fontSize: 16, theme: 'dark' });
      
      expect(editorPanel.options.fontSize).toBe(16);
      expect(editorPanel.options.theme).toBe('dark');
    });
  });

  describe('行號功能', () => {
    test('updateLineNumbers 應該更新行號', () => {
      editorPanel.state.content = 'Line 1\nLine 2\nLine 3';
      editorPanel.updateLineNumbers();
      
      const lineNumbers = editorPanel.elements.lineNumbers.innerHTML;
      expect(lineNumbers).toContain('<span class="line-number">1</span>');
      expect(lineNumbers).toContain('<span class="line-number">2</span>');
      expect(lineNumbers).toContain('<span class="line-number">3</span>');
    });
  });

  describe('檔案拖拽功能', () => {
    test('handleFileDrop 應該處理圖片檔案', () => {
      const spy = jest.spyOn(editorPanel, 'insertImageFromFile');
      
      const mockFile = new File(['content'], 'test.jpg', { type: 'image/jpeg' });
      const mockEvent = {
        preventDefault: jest.fn(),
        dataTransfer: {
          files: [mockFile]
        }
      };
      
      editorPanel.handleFileDrop(mockEvent);
      
      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(spy).toHaveBeenCalledWith(mockFile);
    });
  });

  describe('銷毀', () => {
    test('destroy 應該清理所有資源', () => {
      editorPanel.autoSaveTimeout = setTimeout(() => {}, 1000);
      editorPanel.previewTimeout = setTimeout(() => {}, 1000);
      
      editorPanel.destroy();
      
      // 檢查狀態是否已清理
      expect(Object.keys(editorPanel.state)).toHaveLength(0);
      expect(Object.keys(editorPanel.elements)).toHaveLength(0);
      
      // 檢查事件處理器是否已清理
      expect(editorPanel.eventHandlers.size).toBe(0);
    });

    test('destroy 應該正常處理錯誤', () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      
      // 故意破壞一些東西來觸發錯誤
      editorPanel.elements.container = null;
      
      expect(() => editorPanel.destroy()).not.toThrow();
      
      consoleErrorSpy.mockRestore();
    });
  });

  describe('邊界情況', () => {
    test('應該處理空的Markdown內容', () => {
      const html = editorPanel.renderMarkdown('');
      expect(html).toBe('');
    });

    test('應該處理預覽渲染錯誤', () => {
      // 模擬渲染器錯誤
      editorPanel.previewRenderer = {
        render: () => {
          throw new Error('渲染錯誤');
        }
      };
      
      editorPanel.updatePreview();
      
      expect(editorPanel.elements.preview.innerHTML).toContain('預覽渲染錯誤');
    });

    test('應該處理無效的動作', () => {
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      editorPanel.executeAction('invalid-action');
      
      expect(consoleWarnSpy).toHaveBeenCalledWith('未知的動作: invalid-action');
      
      consoleWarnSpy.mockRestore();
    });

    test('應該處理沒有預覽器的情況', () => {
      editorPanel.previewRenderer = null;
      expect(() => editorPanel.updatePreview()).not.toThrow();
    });

    test('undo 在沒有歷史記錄時應該不執行', () => {
      editorPanel.resetHistory();
      const initialContent = editorPanel.state.content;
      
      editorPanel.undo();
      
      expect(editorPanel.state.content).toBe(initialContent);
    });

    test('redo 在沒有後續歷史記錄時應該不執行', () => {
      editorPanel.saveToHistory();
      const initialContent = editorPanel.state.content;
      
      editorPanel.redo();
      
      expect(editorPanel.state.content).toBe(initialContent);
    });
  });
});