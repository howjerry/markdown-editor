/**
 * Sidebar 類別單元測試
 * 測試側邊欄功能：筆記列表、搜尋、分類管理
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

const Sidebar = require('../../../src/renderer/modules/ui/sidebar');

describe('Sidebar 類別測試', () => {
  let sidebar;

  beforeEach(() => {
    // 重置 DOM
    document.body.innerHTML = '';
    
    // 重置 localStorage mock
    localStorageMock.getItem.mockClear();
    localStorageMock.setItem.mockClear();
    localStorageMock.removeItem.mockClear();
    localStorageMock.clear.mockClear();
    
    // 建立新的 Sidebar 實例
    sidebar = new Sidebar({
      showSearch: true,
      showCategories: true,
      showTags: true,
      showRecent: true
    });
  });

  afterEach(() => {
    if (sidebar) {
      sidebar.destroy();
    }
  });

  describe('建構函式', () => {
    test('應該正確初始化預設選項', () => {
      expect(sidebar.options.showSearch).toBe(true);
      expect(sidebar.options.showCategories).toBe(true);
      expect(sidebar.options.showTags).toBe(true);
      expect(sidebar.options.searchPlaceholder).toBe('搜尋筆記...');
      expect(sidebar.options.maxRecentNotes).toBe(10);
      expect(sidebar.options.sortBy).toBe('modified');
      expect(sidebar.options.sortOrder).toBe('desc');
    });

    test('應該接受自訂選項', () => {
      const customSidebar = new Sidebar({
        showSearch: false,
        searchPlaceholder: '自訂搜尋...',
        maxRecentNotes: 5,
        sortBy: 'title',
        sortOrder: 'asc'
      });

      expect(customSidebar.options.showSearch).toBe(false);
      expect(customSidebar.options.searchPlaceholder).toBe('自訂搜尋...');
      expect(customSidebar.options.maxRecentNotes).toBe(5);
      expect(customSidebar.options.sortBy).toBe('title');
      expect(customSidebar.options.sortOrder).toBe('asc');
      
      customSidebar.destroy();
    });

    test('應該初始化狀態物件', () => {
      expect(sidebar.state.notes).toEqual([]);
      expect(sidebar.state.filteredNotes).toEqual([]);
      expect(sidebar.state.selectedNote).toBe(null);
      expect(sidebar.state.searchQuery).toBe('');
      expect(sidebar.state.activeCategory).toBe(null);
      expect(sidebar.state.activeTags).toEqual([]);
      expect(sidebar.state.isLoading).toBe(true); // 初始狀態為載入中
      expect(sidebar.state.error).toBe(null);
    });
  });

  describe('DOM 元素建立', () => {
    test('應該建立主要 DOM 元素', () => {
      expect(sidebar.elements.container).toBeDefined();
      expect(sidebar.elements.header).toBeDefined();
      expect(sidebar.elements.searchContainer).toBeDefined();
      expect(sidebar.elements.categoriesContainer).toBeDefined();
      expect(sidebar.elements.tagsContainer).toBeDefined();
      expect(sidebar.elements.notesContainer).toBeDefined();
      expect(sidebar.elements.statusBar).toBeDefined();
    });

    test('應該正確設定 CSS 類別', () => {
      expect(sidebar.elements.container.className).toContain('sidebar-container');
      expect(sidebar.elements.header.className).toContain('sidebar-header');
      expect(sidebar.elements.searchContainer.className).toContain('sidebar-search');
      expect(sidebar.elements.categoriesContainer.className).toContain('sidebar-categories');
      expect(sidebar.elements.tagsContainer.className).toContain('sidebar-tags');
      expect(sidebar.elements.notesContainer.className).toContain('sidebar-notes');
      expect(sidebar.elements.statusBar.className).toContain('sidebar-status');
    });

    test('如果啟用搜尋功能，應該建立搜尋元素', () => {
      expect(sidebar.elements.searchInput).toBeDefined();
      expect(sidebar.elements.clearSearchBtn).toBeDefined();
      expect(sidebar.elements.searchInput.placeholder).toBe('搜尋筆記...');
    });

    test('如果停用搜尋功能，不應該建立搜尋元素', () => {
      const noSearchSidebar = new Sidebar({ showSearch: false });
      expect(noSearchSidebar.elements.searchContainer).toBe(null);
      noSearchSidebar.destroy();
    });

    test('如果啟用右鍵選單，應該建立選單元素', () => {
      expect(sidebar.elements.contextMenu).toBeDefined();
      expect(sidebar.elements.contextMenu.className).toContain('context-menu');
    });
  });

  describe('搜尋功能', () => {
    beforeEach(async () => {
      // 設定測試資料
      sidebar.state.notes = [
        {
          id: '1',
          title: 'JavaScript 學習筆記',
          content: '今天學習了 ES6 的特性',
          tags: ['程式設計', 'JavaScript'],
          category: 'study',
          modified: new Date('2024-01-15')
        },
        {
          id: '2',
          title: '會議記錄',
          content: '討論了新專案的進度',
          tags: ['工作', '會議'],
          category: 'work',
          modified: new Date('2024-01-16')
        }
      ];
      sidebar.applyFiltersAndSort();
    });

    test('performSearch 應該正確篩選筆記', () => {
      sidebar.performSearch('JavaScript');
      expect(sidebar.state.filteredNotes).toHaveLength(1);
      expect(sidebar.state.filteredNotes[0].id).toBe('1');
    });

    test('搜尋應該支援標題和內容匹配', () => {
      sidebar.performSearch('ES6');
      expect(sidebar.state.filteredNotes).toHaveLength(1);
      expect(sidebar.state.filteredNotes[0].id).toBe('1');
    });

    test('搜尋應該支援標籤匹配', () => {
      sidebar.performSearch('程式設計');
      expect(sidebar.state.filteredNotes).toHaveLength(1);
      expect(sidebar.state.filteredNotes[0].id).toBe('1');
    });

    test('clearSearch 應該清除搜尋結果', () => {
      sidebar.performSearch('JavaScript');
      expect(sidebar.state.filteredNotes).toHaveLength(1);
      
      sidebar.clearSearch();
      expect(sidebar.state.searchQuery).toBe('');
      expect(sidebar.state.filteredNotes).toHaveLength(2);
    });

    test('大小寫不敏感搜尋', () => {
      sidebar.performSearch('javascript');
      expect(sidebar.state.filteredNotes).toHaveLength(1);
      expect(sidebar.state.filteredNotes[0].id).toBe('1');
    });
  });

  describe('排序功能', () => {
    beforeEach(() => {
      sidebar.state.notes = [
        {
          id: '1',
          title: 'B 筆記',
          created: new Date('2024-01-01'),
          modified: new Date('2024-01-15')
        },
        {
          id: '2',
          title: 'A 筆記',
          created: new Date('2024-01-02'),
          modified: new Date('2024-01-16')
        }
      ];
    });

    test('應該支援按標題排序', () => {
      sidebar.state.sortBy = 'title';
      sidebar.state.sortOrder = 'asc';
      sidebar.applyFiltersAndSort();
      
      expect(sidebar.state.filteredNotes[0].title).toBe('A 筆記');
      expect(sidebar.state.filteredNotes[1].title).toBe('B 筆記');
    });

    test('應該支援按修改時間排序', () => {
      sidebar.state.sortBy = 'modified';
      sidebar.state.sortOrder = 'desc';
      sidebar.applyFiltersAndSort();
      
      expect(sidebar.state.filteredNotes[0].id).toBe('2');
      expect(sidebar.state.filteredNotes[1].id).toBe('1');
    });

    test('應該支援按建立時間排序', () => {
      sidebar.state.sortBy = 'created';
      sidebar.state.sortOrder = 'asc';
      sidebar.applyFiltersAndSort();
      
      expect(sidebar.state.filteredNotes[0].id).toBe('1');
      expect(sidebar.state.filteredNotes[1].id).toBe('2');
    });

    test('toggleSortOrder 應該切換排序順序', () => {
      // 設定測試資料
      sidebar.state.notes = [
        { id: '1', title: '筆記1', tags: [], modified: new Date() }
      ];
      
      const initialOrder = sidebar.state.sortOrder;
      sidebar.toggleSortOrder();
      expect(sidebar.state.sortOrder).not.toBe(initialOrder);
    });
  });

  describe('篩選功能', () => {
    beforeEach(() => {
      sidebar.state.notes = [
        {
          id: '1',
          title: '工作筆記',
          category: 'work',
          tags: ['重要', '專案'],
          modified: new Date('2024-01-15')
        },
        {
          id: '2',
          title: '學習筆記',
          category: 'study',
          tags: ['學習', '技術'],
          modified: new Date('2024-01-16')
        }
      ];
    });

    test('應該支援按分類篩選', () => {
      sidebar.state.activeCategory = 'work';
      sidebar.applyFiltersAndSort();
      
      expect(sidebar.state.filteredNotes).toHaveLength(1);
      expect(sidebar.state.filteredNotes[0].id).toBe('1');
    });

    test('應該支援按標籤篩選', () => {
      sidebar.state.activeTags = ['重要'];
      sidebar.applyFiltersAndSort();
      
      expect(sidebar.state.filteredNotes).toHaveLength(1);
      expect(sidebar.state.filteredNotes[0].id).toBe('1');
    });

    test('應該支援多個標籤同時篩選', () => {
      sidebar.state.activeTags = ['重要', '專案'];
      sidebar.applyFiltersAndSort();
      
      expect(sidebar.state.filteredNotes).toHaveLength(1);
      expect(sidebar.state.filteredNotes[0].id).toBe('1');
    });

    test('應該支援搜尋和分類同時篩選', () => {
      // 修正測試資料，加入 content 屬性
      sidebar.state.notes = [
        {
          id: '1',
          title: '工作筆記',
          content: '工作相關內容',
          category: 'work',
          tags: ['重要', '專案'],
          modified: new Date('2024-01-15')
        },
        {
          id: '2',
          title: '學習筆記',
          content: '學習相關內容',
          category: 'study',
          tags: ['學習', '技術'],
          modified: new Date('2024-01-16')
        }
      ];
      
      sidebar.state.searchQuery = '工作';
      sidebar.state.activeCategory = 'work';
      sidebar.applyFiltersAndSort();
      
      expect(sidebar.state.filteredNotes).toHaveLength(1);
      expect(sidebar.state.filteredNotes[0].id).toBe('1');
    });
  });

  describe('筆記管理', () => {
    test('selectNote 應該選中筆記', () => {
      const note = { id: '1', title: '測試筆記' };
      sidebar.selectNote(note);
      
      expect(sidebar.state.selectedNote).toBe(note);
    });

    test('addNote 應該新增筆記到列表', () => {
      const note = { id: '1', title: '新筆記', content: '新內容', tags: [], modified: new Date() };
      sidebar.addNote(note);
      
      expect(sidebar.state.notes).toContain(note);
      expect(sidebar.state.notes[0]).toBe(note); // 應該加在最前面
    });

    test('updateNote 應該更新筆記', () => {
      const note = { 
        id: '1', 
        title: '原標題', 
        content: '原內容', 
        tags: [],
        modified: new Date('2024-01-15')
      };
      sidebar.state.notes = [note];
      
      sidebar.updateNote('1', { title: '新標題' });
      
      expect(sidebar.state.notes[0].title).toBe('新標題');
      expect(sidebar.state.notes[0].content).toBe('原內容');
    });

    test('removeNote 應該移除筆記', () => {
      const note1 = { 
        id: '1', 
        title: '筆記1', 
        tags: [],
        modified: new Date('2024-01-15')
      };
      const note2 = { 
        id: '2', 
        title: '筆記2', 
        tags: [],
        modified: new Date('2024-01-16')
      };
      sidebar.state.notes = [note1, note2];
      sidebar.state.selectedNote = note1;
      
      sidebar.removeNote('1');
      
      expect(sidebar.state.notes).toHaveLength(1);
      expect(sidebar.state.notes[0]).toBe(note2);
      expect(sidebar.state.selectedNote).toBe(null); // 選中筆記應該被清除
    });
  });

  describe('右鍵選單', () => {
    test('showContextMenu 應該顯示選單', () => {
      const note = { id: '1', title: '測試筆記' };
      sidebar.showContextMenu(100, 200, note);
      
      expect(sidebar.elements.contextMenu.style.display).toBe('block');
      expect(sidebar.elements.contextMenu.style.left).toBe('100px');
      expect(sidebar.elements.contextMenu.style.top).toBe('200px');
      expect(sidebar.elements.contextMenu.dataset.noteId).toBe('1');
    });

    test('hideContextMenu 應該隱藏選單', () => {
      sidebar.elements.contextMenu.style.display = 'block';
      sidebar.elements.contextMenu.dataset.noteId = '1';
      
      sidebar.hideContextMenu();
      
      expect(sidebar.elements.contextMenu.style.display).toBe('none');
      expect(sidebar.elements.contextMenu.dataset.noteId).toBeUndefined();
    });
  });

  describe('事件系統', () => {
    test('emit 應該觸發自訂事件', () => {
      const eventSpy = jest.fn();
      sidebar.on('test-event', eventSpy);
      
      const testData = { message: 'test' };
      sidebar.emit('test-event', testData);
      
      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: testData
        })
      );
    });

    test('on 應該註冊事件監聽器', () => {
      const handler = jest.fn();
      sidebar.on('test-event', handler);
      
      sidebar.emit('test-event', { data: 'test' });
      
      expect(handler).toHaveBeenCalled();
    });

    test('off 應該移除事件監聽器', () => {
      const handler = jest.fn();
      sidebar.on('test-event', handler);
      sidebar.off('test-event', handler);
      
      sidebar.emit('test-event', { data: 'test' });
      
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('工具方法', () => {
    test('createElement 應該建立 DOM 元素', () => {
      const element = sidebar.createElement('div', {
        className: 'test-class',
        id: 'test-id',
        'data-test': 'value'
      });
      
      expect(element.tagName).toBe('DIV');
      expect(element.className).toBe('test-class');
      expect(element.id).toBe('test-id');
      expect(element.getAttribute('data-test')).toBe('value');
    });

    test('formatDate 應該正確格式化日期', () => {
      const today = new Date();
      const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
      const lastWeek = new Date(today.getTime() - 8 * 24 * 60 * 60 * 1000);
      
      expect(sidebar.formatDate(today)).toBe('今天');
      expect(sidebar.formatDate(yesterday)).toBe('昨天');
      expect(sidebar.formatDate(lastWeek)).toMatch(/\d+\/\d+\/\d+/);
    });

    test('getState 應該返回狀態副本', () => {
      const state = sidebar.getState();
      expect(state).toEqual(sidebar.state);
      expect(state).not.toBe(sidebar.state); // 應該是副本，不是引用
    });

    test('getContainer 應該返回容器元素', () => {
      expect(sidebar.getContainer()).toBe(sidebar.elements.container);
    });
  });

  describe('渲染功能', () => {
    test('renderNotesList 應該渲染筆記列表', () => {
      sidebar.state.filteredNotes = [
        { id: '1', title: '筆記1', content: '內容1', tags: [], modified: new Date() }
      ];
      
      sidebar.renderNotesList();
      
      const noteItems = sidebar.elements.notesList.querySelectorAll('.note-item');
      expect(noteItems).toHaveLength(1);
      expect(noteItems[0].dataset.noteId).toBe('1');
    });

    test('應該渲染空狀態', () => {
      sidebar.state.filteredNotes = [];
      sidebar.renderNotesList();
      
      const emptyState = sidebar.elements.notesList.querySelector('.empty-state');
      expect(emptyState).toBeDefined();
    });

    test('createNoteElement 應該建立筆記元素', () => {
      const note = {
        id: '1',
        title: '測試筆記',
        content: '測試內容',
        tags: ['測試'],
        modified: new Date()
      };
      
      const element = sidebar.createNoteElement(note);
      
      expect(element.className).toContain('note-item');
      expect(element.dataset.noteId).toBe('1');
      expect(element.querySelector('.note-title').textContent).toBe('測試筆記');
    });
  });

  describe('更新狀態列', () => {
    test('updateStatusBar 應該更新筆記數量', () => {
      sidebar.state.notes = [{ id: '1' }, { id: '2' }];
      sidebar.state.filteredNotes = [{ id: '1' }];
      sidebar.state.searchQuery = 'test';
      
      sidebar.updateStatusBar();
      
      const notesCount = sidebar.elements.statusBar.querySelector('.notes-count');
      expect(notesCount.textContent).toBe('1 / 2 篇筆記');
    });

    test('updateStatusBar 應該顯示選中筆記資訊', () => {
      sidebar.state.selectedNote = { id: '1', title: '選中的筆記' };
      
      sidebar.updateStatusBar();
      
      const selectedInfo = sidebar.elements.statusBar.querySelector('.selected-info');
      expect(selectedInfo.textContent).toBe('已選擇: 選中的筆記');
    });
  });

  describe('載入功能', () => {
    test('應該有載入資料的方法', () => {
      expect(typeof sidebar.loadInitialData).toBe('function');
      expect(typeof sidebar.loadNotes).toBe('function');
      expect(typeof sidebar.loadCategories).toBe('function');
      expect(typeof sidebar.loadTags).toBe('function');
    });

    test('updateLoadingState 應該更新載入狀態', () => {
      sidebar.state.isLoading = true;
      sidebar.updateLoadingState();
      
      expect(sidebar.elements.container.classList.contains('loading')).toBe(true);
      
      sidebar.state.isLoading = false;
      sidebar.updateLoadingState();
      
      expect(sidebar.elements.container.classList.contains('loading')).toBe(false);
    });
  });

  describe('拖放功能', () => {
    test('handleDragStart 應該初始化拖放', () => {
      const mockElement = { 
        dataset: { noteId: '1' },
        classList: { add: jest.fn() }
      };
      const mockEvent = {
        target: { closest: jest.fn().mockReturnValue(mockElement) },
        dataTransfer: { 
          effectAllowed: '',
          setData: jest.fn()
        }
      };
      
      sidebar.handleDragStart(mockEvent);
      
      expect(sidebar.dragData.isDragging).toBe(true);
      expect(mockEvent.dataTransfer.effectAllowed).toBe('move');
      expect(mockEvent.dataTransfer.setData).toHaveBeenCalledWith('text/plain', '1');
      expect(mockElement.classList.add).toHaveBeenCalledWith('dragging');
    });

    test('cleanupDragState 應該清理拖放狀態', () => {
      // 設定拖放狀態
      sidebar.dragData.isDragging = true;
      sidebar.dragData.dragElement = { classList: { remove: jest.fn() } };
      sidebar.dragData.dropTarget = { classList: { remove: jest.fn() } };
      
      sidebar.cleanupDragState();
      
      expect(sidebar.dragData.isDragging).toBe(false);
      expect(sidebar.dragData.dragElement).toBe(null);
      expect(sidebar.dragData.dropTarget).toBe(null);
    });
  });

  describe('銷毀', () => {
    test('destroy 應該清理所有資源', () => {
      const originalContainer = sidebar.elements.container;
      const originalContextMenu = sidebar.elements.contextMenu;
      
      sidebar.destroy();
      
      // 檢查狀態是否已清理
      expect(Object.keys(sidebar.state)).toHaveLength(0);
      expect(Object.keys(sidebar.elements)).toHaveLength(0);
      
      // 檢查事件處理器是否已清理
      expect(sidebar.eventHandlers.size).toBe(0);
    });

    test('destroy 應該正常處理錯誤', () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      
      // 故意破壞一些東西來觸發錯誤
      sidebar.elements.container = null;
      
      expect(() => sidebar.destroy()).not.toThrow();
      
      consoleErrorSpy.mockRestore();
    });
  });

  describe('邊界情況', () => {
    test('應該處理空的筆記列表', () => {
      sidebar.state.notes = [];
      sidebar.applyFiltersAndSort();
      sidebar.renderNotesList();
      
      const emptyState = sidebar.elements.notesList.querySelector('.empty-state');
      expect(emptyState).toBeDefined();
    });

    test('應該處理無效的筆記ID', () => {
      sidebar.state.notes = [{ id: '1', title: '筆記1' }];
      
      sidebar.updateNote('invalid-id', { title: '新標題' });
      sidebar.removeNote('invalid-id');
      
      expect(sidebar.state.notes).toHaveLength(1);
      expect(sidebar.state.notes[0].title).toBe('筆記1');
    });

    test('搜尋空字串應該顯示所有筆記', () => {
      sidebar.state.notes = [
        { 
          id: '1', 
          title: '筆記1', 
          content: '內容1', 
          tags: [],
          modified: new Date('2024-01-15')
        }, 
        { 
          id: '2', 
          title: '筆記2', 
          content: '內容2', 
          tags: [],
          modified: new Date('2024-01-16')
        }
      ];
      
      sidebar.performSearch('');
      
      expect(sidebar.state.filteredNotes).toHaveLength(2);
    });

    test('應該處理沒有標籤的筆記', () => {
      const note = {
        id: '1',
        title: '無標籤筆記',
        content: '內容',
        tags: [],
        modified: new Date()
      };
      
      const element = sidebar.createNoteElement(note);
      expect(element.querySelector('.note-tags').children).toHaveLength(0);
    });
  });
});