/**
 * NoteList 類別單元測試
 * 測試筆記清單功能：顯示、搜尋、排序、選擇等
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

const NoteList = require('../../../src/renderer/modules/ui/note-list');

describe('NoteList 類別測試', () => {
  let noteList;

  // 測試資料
  const sampleNotes = [
    {
      id: 'note1',
      title: '第一個筆記',
      content: '這是第一個筆記的內容，包含一些測試文字。',
      tags: ['工作', '重要'],
      createdAt: '2024-01-01T10:00:00.000Z',
      updatedAt: '2024-01-02T15:30:00.000Z',
      metadata: {
        wordCount: 15,
        readingTime: 1,
        lastCursorPosition: 0,
        characterCount: 30,
        lineCount: 1,
        extractedTags: []
      }
    },
    {
      id: 'note2',
      title: '第二個筆記',
      content: '這是第二個筆記，內容比較短。',
      tags: ['個人'],
      createdAt: '2024-01-02T10:00:00.000Z',
      updatedAt: '2024-01-03T09:00:00.000Z',
      metadata: {
        wordCount: 10,
        readingTime: 1,
        lastCursorPosition: 0,
        characterCount: 20,
        lineCount: 1,
        extractedTags: []
      }
    },
    {
      id: 'note3',
      title: '第三個筆記',
      content: '這是第三個筆記的內容，比較長一些，包含更多的文字和說明。測試搜尋功能。',
      tags: ['學習', '筆記'],
      createdAt: '2024-01-03T10:00:00.000Z',
      updatedAt: '2024-01-01T08:00:00.000Z',
      metadata: {
        wordCount: 25,
        readingTime: 2,
        lastCursorPosition: 0,
        characterCount: 45,
        lineCount: 1,
        extractedTags: []
      }
    }
  ];

  beforeEach(() => {
    // 重置 DOM
    document.body.innerHTML = '';
    
    // 建立新的 NoteList 實例
    noteList = new NoteList({
      enableVirtualization: false // 簡化測試，停用虛擬滾動
    });
  });

  afterEach(() => {
    if (noteList) {
      noteList.destroy();
    }
  });

  describe('建構函式', () => {
    test('應該正確初始化預設選項', () => {
      expect(noteList.options.enableVirtualization).toBe(false);
      expect(noteList.options.showPreview).toBe(true);
      expect(noteList.options.showMetadata).toBe(true);
      expect(noteList.options.showTags).toBe(true);
      expect(noteList.options.sortBy).toBe('updatedAt');
      expect(noteList.options.sortOrder).toBe('desc');
    });

    test('應該接受自訂選項', () => {
      const customList = new NoteList({
        showPreview: false,
        sortBy: 'title',
        theme: 'compact'
      });

      expect(customList.options.showPreview).toBe(false);
      expect(customList.options.sortBy).toBe('title');
      expect(customList.options.theme).toBe('compact');
      
      customList.destroy();
    });

    test('應該初始化狀態物件', () => {
      expect(noteList.state.notes).toEqual([]);
      expect(noteList.state.filteredNotes).toEqual([]);
      expect(noteList.state.selectedNotes).toBeInstanceOf(Set);
      expect(noteList.state.currentNoteId).toBe(null);
      expect(noteList.state.searchQuery).toBe('');
      expect(noteList.state.isLoading).toBe(false);
    });
  });

  describe('DOM 元素建立', () => {
    test('應該建立主要 DOM 元素', () => {
      expect(noteList.elements.container).toBeDefined();
      expect(noteList.elements.header).toBeDefined();
      expect(noteList.elements.toolbar).toBeDefined();
      expect(noteList.elements.listContainer).toBeDefined();
      expect(noteList.elements.list).toBeDefined();
      expect(noteList.elements.emptyState).toBeDefined();
    });

    test('應該正確設定 CSS 類別', () => {
      expect(noteList.elements.container.classList.contains('note-list')).toBe(true);
      expect(noteList.elements.header.classList.contains('note-list-header')).toBe(true);
      expect(noteList.elements.toolbar.classList.contains('note-list-toolbar')).toBe(true);
      expect(noteList.elements.list.classList.contains('note-list-items')).toBe(true);
    });

    test('應該建立搜尋功能元素', () => {
      expect(noteList.elements.searchInput).toBeDefined();
      expect(noteList.elements.searchClearBtn).toBeDefined();
      expect(noteList.elements.searchInput.type).toBe('text');
      expect(noteList.elements.searchInput.placeholder).toBe('搜尋筆記...');
    });

    test('應該建立排序控制元素', () => {
      expect(noteList.elements.sortSelect).toBeDefined();
      expect(noteList.elements.sortOrderBtn).toBeDefined();
      
      const options = noteList.elements.sortSelect.querySelectorAll('option');
      expect(options.length).toBeGreaterThan(0);
    });

    test('應該建立新增筆記按鈕', () => {
      expect(noteList.elements.addNoteBtn).toBeDefined();
      expect(noteList.elements.addNoteBtn.textContent).toBe('+ 新增筆記');
    });
  });

  describe('筆記管理', () => {
    test('loadNotes 應該載入筆記清單', () => {
      noteList.loadNotes(sampleNotes);
      
      expect(noteList.state.notes).toHaveLength(3);
      expect(noteList.state.filteredNotes).toHaveLength(3);
      expect(noteList.state.notes[0].id).toBe('note1');
    });

    test('addNote 應該新增筆記', () => {
      const newNote = {
        id: 'new-note',
        title: '新筆記',
        content: '新筆記內容',
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        metadata: { wordCount: 5, readingTime: 1, lastCursorPosition: 0 }
      };

      noteList.addNote(newNote);
      
      expect(noteList.state.notes).toHaveLength(1);
      expect(noteList.state.notes[0]).toBe(newNote);
    });

    test('updateNote 應該更新筆記', () => {
      noteList.loadNotes(sampleNotes);
      
      const updatedNote = {
        ...sampleNotes[0],
        title: '更新的標題',
        content: '更新的內容'
      };
      
      noteList.updateNote(updatedNote);
      
      expect(noteList.state.notes[0].title).toBe('更新的標題');
      expect(noteList.state.notes[0].content).toBe('更新的內容');
    });

    test('removeNote 應該移除筆記', () => {
      noteList.loadNotes(sampleNotes);
      
      noteList.removeNote('note2');
      
      expect(noteList.state.notes).toHaveLength(2);
      expect(noteList.state.notes.find(n => n.id === 'note2')).toBeUndefined();
    });

    test('setCurrentNote 應該設定當前筆記', () => {
      noteList.loadNotes(sampleNotes);
      
      noteList.setCurrentNote('note2');
      
      expect(noteList.state.currentNoteId).toBe('note2');
    });
  });

  describe('搜尋功能', () => {
    beforeEach(() => {
      noteList.loadNotes(sampleNotes);
    });

    test('performSearch 應該根據標題搜尋', () => {
      noteList.performSearch('第一');
      
      expect(noteList.state.filteredNotes).toHaveLength(1);
      expect(noteList.state.filteredNotes[0].id).toBe('note1');
    });

    test('performSearch 應該根據內容搜尋', () => {
      noteList.performSearch('測試搜尋');
      
      expect(noteList.state.filteredNotes).toHaveLength(1);
      expect(noteList.state.filteredNotes[0].id).toBe('note3');
    });

    test('performSearch 應該根據標籤搜尋', () => {
      noteList.performSearch('工作');
      
      expect(noteList.state.filteredNotes).toHaveLength(1);
      expect(noteList.state.filteredNotes[0].id).toBe('note1');
    });

    test('performSearch 應該不區分大小寫', () => {
      noteList.performSearch('第一');
      expect(noteList.state.filteredNotes).toHaveLength(1);
      
      noteList.performSearch('第一');
      expect(noteList.state.filteredNotes).toHaveLength(1);
    });

    test('clearSearch 應該清除搜尋結果', () => {
      noteList.performSearch('第一');
      expect(noteList.state.filteredNotes).toHaveLength(1);
      
      noteList.clearSearch();
      expect(noteList.state.filteredNotes).toHaveLength(3);
      expect(noteList.state.searchQuery).toBe('');
    });

    test('handleSearchInput 應該處理搜尋輸入', () => {
      const mockEvent = {
        target: { value: '第一個' }
      };
      
      // 模擬搜尋輸入
      noteList.handleSearchInput(mockEvent);
      
      // 檢查清除按鈕顯示
      expect(noteList.elements.searchClearBtn.style.display).toBe('block');
    });
  });

  describe('排序功能', () => {
    beforeEach(() => {
      noteList.loadNotes(sampleNotes);
    });

    test('應該根據更新時間排序（預設）', () => {
      // 預設是按更新時間降序
      expect(noteList.state.filteredNotes[0].id).toBe('note2'); // 最新更新
      expect(noteList.state.filteredNotes[1].id).toBe('note1');
      expect(noteList.state.filteredNotes[2].id).toBe('note3'); // 最舊更新
    });

    test('changeSortBy 應該變更排序方式', () => {
      noteList.changeSortBy('title');
      
      expect(noteList.state.sortBy).toBe('title');
      // 按標題排序（降序）：第二個筆記、第三個筆記、第一個筆記
      expect(noteList.state.filteredNotes[0].id).toBe('note2'); // 第二個筆記
      expect(noteList.state.filteredNotes[1].id).toBe('note3'); // 第三個筆記 
      expect(noteList.state.filteredNotes[2].id).toBe('note1'); // 第一個筆記
    });

    test('toggleSortOrder 應該切換排序順序', () => {
      noteList.toggleSortOrder();
      
      expect(noteList.state.sortOrder).toBe('asc');
      expect(noteList.state.filteredNotes[0].id).toBe('note3'); // 最舊更新
      expect(noteList.state.filteredNotes[2].id).toBe('note2'); // 最新更新
    });

    test('應該根據字數排序', () => {
      noteList.changeSortBy('wordCount');
      
      expect(noteList.state.filteredNotes[0].id).toBe('note3'); // 25 字
      expect(noteList.state.filteredNotes[1].id).toBe('note1'); // 15 字
      expect(noteList.state.filteredNotes[2].id).toBe('note2'); // 10 字
    });
  });

  describe('筆記項目建立', () => {
    test('createNoteItem 應該建立筆記項目', () => {
      const note = sampleNotes[0];
      const item = noteList.createNoteItem(note);
      
      expect(item.classList.contains('note-item')).toBe(true);
      expect(item.dataset.noteId).toBe(note.id);
      
      const title = item.querySelector('.note-item-title');
      expect(title).toBeDefined();
      expect(title.textContent).toBe(note.title);
    });

    test('應該顯示筆記預覽', () => {
      const note = sampleNotes[0];
      const item = noteList.createNoteItem(note);
      
      const preview = item.querySelector('.note-item-preview');
      expect(preview).not.toBeNull();
      expect(preview.textContent).toContain('這是第一個筆記');
    });

    test('應該顯示筆記元資料', () => {
      const note = sampleNotes[0];
      const item = noteList.createNoteItem(note);
      
      const metadata = item.querySelector('.note-item-metadata');
      expect(metadata).not.toBeNull();
      
      const wordCount = item.querySelector('.note-item-word-count');
      expect(wordCount).not.toBeNull();
      expect(wordCount.textContent).toBe('15 字');
    });

    test('應該顯示筆記標籤', () => {
      const note = sampleNotes[0];
      const item = noteList.createNoteItem(note);
      
      const tags = item.querySelector('.note-item-tags');
      expect(tags).not.toBeNull();
      
      const tagElements = tags.querySelectorAll('.note-item-tag');
      expect(tagElements).toHaveLength(2);
      expect(tagElements[0].textContent).toBe('工作');
      expect(tagElements[1].textContent).toBe('重要');
    });

    test('應該顯示操作按鈕', () => {
      const note = sampleNotes[0];
      const item = noteList.createNoteItem(note);
      
      const actions = item.querySelector('.note-item-actions');
      expect(actions).not.toBeNull();
      
      const editBtn = actions.querySelector('[data-action="edit"]');
      const duplicateBtn = actions.querySelector('[data-action="duplicate"]');
      const deleteBtn = actions.querySelector('[data-action="delete"]');
      
      expect(editBtn).not.toBeNull();
      expect(duplicateBtn).not.toBeNull();
      expect(deleteBtn).not.toBeNull();
    });

    test('應該處理無標題筆記', () => {
      const note = { ...sampleNotes[0], title: '' };
      const item = noteList.createNoteItem(note);
      
      const title = item.querySelector('.note-item-title');
      expect(title.textContent).toBe('無標題');
    });

    test('應該處理超長標籤', () => {
      const note = {
        ...sampleNotes[0],
        tags: ['標籤1', '標籤2', '標籤3', '標籤4', '標籤5']
      };
      const item = noteList.createNoteItem(note);
      
      const tags = item.querySelector('.note-item-tags');
      const tagElements = tags.querySelectorAll('.note-item-tag');
      
      expect(tagElements).toHaveLength(4); // 3 個標籤 + 1 個 "更多" 標籤
      expect(tagElements[3].textContent).toBe('+2');
    });
  });

  describe('事件處理', () => {
    beforeEach(() => {
      noteList.loadNotes(sampleNotes);
    });

    test('handleItemClick 應該選擇筆記', () => {
      const item = noteList.elements.list.querySelector('.note-item');
      const mockEvent = {
        target: item,
        closest: jest.fn(() => item)
      };
      
      noteList.handleItemClick(mockEvent);
      
      expect(noteList.state.selectedNotes.has('note2')).toBe(true); // 按更新時間排序，第一個是 note2
      expect(noteList.state.currentNoteId).toBe('note2');
    });

    test('handleActionClick 應該觸發對應動作', () => {
      const editSpy = jest.spyOn(noteList, 'editNote');
      const duplicateSpy = jest.spyOn(noteList, 'duplicateNote');
      const deleteSpy = jest.spyOn(noteList, 'deleteNote');
      
      // 模擬編輯按鈕點擊
      const editBtn = document.createElement('button');
      editBtn.dataset.action = 'edit';
      
      const mockEvent = {
        target: editBtn,
        closest: jest.fn(() => editBtn),
        stopPropagation: jest.fn()
      };
      
      noteList.handleActionClick(mockEvent, 'note1');
      
      expect(editSpy).toHaveBeenCalledWith('note1');
      expect(mockEvent.stopPropagation).toHaveBeenCalled();
    });

    test('createNewNote 應該觸發建立筆記事件', () => {
      const eventSpy = jest.spyOn(noteList, 'emit');
      
      noteList.createNewNote();
      
      expect(eventSpy).toHaveBeenCalledWith('create-note-requested');
    });

    test('deleteNote 應該確認後觸發刪除事件', () => {
      // 模擬 confirm 對話框
      global.confirm = jest.fn(() => true);
      const eventSpy = jest.spyOn(noteList, 'emit');
      
      noteList.deleteNote('note1');
      
      expect(global.confirm).toHaveBeenCalledWith('確定要刪除這個筆記嗎？');
      expect(eventSpy).toHaveBeenCalledWith('delete-note-requested', { noteId: 'note1' });
      
      // 清理
      delete global.confirm;
    });
  });

  describe('鍵盤導航', () => {
    beforeEach(() => {
      noteList.loadNotes(sampleNotes);
      noteList.setCurrentNote('note2'); // 設定第一個筆記為當前
    });

    test('navigateDown 應該選擇下一個筆記', () => {
      noteList.navigateDown();
      
      expect(noteList.state.currentNoteId).toBe('note1'); // 下一個筆記
    });

    test('navigateUp 應該選擇上一個筆記', () => {
      noteList.setCurrentNote('note1'); // 設定第二個筆記為當前
      noteList.navigateUp();
      
      expect(noteList.state.currentNoteId).toBe('note2'); // 上一個筆記
    });

    test('navigateDown 在沒有當前筆記時應該選擇第一個', () => {
      noteList.setCurrentNote(null);
      noteList.navigateDown();
      
      expect(noteList.state.currentNoteId).toBe('note2'); // 第一個筆記（按排序）
    });

    test('activateCurrentNote 應該觸發編輯事件', () => {
      const editSpy = jest.spyOn(noteList, 'editNote');
      
      noteList.activateCurrentNote();
      
      expect(editSpy).toHaveBeenCalledWith('note2');
    });
  });

  describe('渲染功能', () => {
    test('render 應該顯示載入狀態', () => {
      noteList.showLoading();
      
      expect(noteList.state.isLoading).toBe(true);
      expect(noteList.elements.loadingIndicator.style.display).toBe('block');
    });

    test('render 應該顯示空狀態', () => {
      noteList.render(); // 沒有筆記時
      
      expect(noteList.elements.emptyState.style.display).toBe('block');
      expect(noteList.elements.list.style.display).toBe('none');
    });

    test('render 應該顯示筆記清單', () => {
      noteList.loadNotes(sampleNotes);
      
      const items = noteList.elements.list.querySelectorAll('.note-item');
      expect(items).toHaveLength(3);
    });

    test('updateItemStates 應該更新項目狀態', () => {
      noteList.loadNotes(sampleNotes);
      noteList.setCurrentNote('note1');
      noteList.state.selectedNotes.add('note1');
      
      noteList.updateItemStates();
      
      const currentItem = noteList.elements.list.querySelector('[data-note-id="note1"]');
      expect(currentItem.classList.contains('current')).toBe(true);
      expect(currentItem.classList.contains('selected')).toBe(true);
    });
  });

  describe('日期格式化', () => {
    test('formatDate 應該正確格式化日期', () => {
      const now = new Date();
      const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      
      expect(noteList.formatDate(now)).toBe('剛剛');
      expect(noteList.formatDate(oneMinuteAgo)).toBe('1 分鐘前');
      expect(noteList.formatDate(oneHourAgo)).toBe('1 小時前');
      expect(noteList.formatDate(oneDayAgo)).toBe('1 天前');
      expect(noteList.formatDate(oneWeekAgo)).toMatch(/\d+\/\d+\/\d+/);
    });
  });

  describe('事件系統', () => {
    test('emit 應該觸發自訂事件', () => {
      const eventSpy = jest.fn();
      noteList.on('test-event', eventSpy);
      
      const testData = { message: 'test' };
      noteList.emit('test-event', testData);
      
      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: testData
        })
      );
    });

    test('on 應該註冊事件監聽器', () => {
      const handler = jest.fn();
      noteList.on('test-event', handler);
      
      noteList.emit('test-event', { data: 'test' });
      
      expect(handler).toHaveBeenCalled();
    });

    test('off 應該移除事件監聽器', () => {
      const handler = jest.fn();
      noteList.on('test-event', handler);
      noteList.off('test-event', handler);
      
      noteList.emit('test-event', { data: 'test' });
      
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('工具方法', () => {
    test('createElement 應該建立 DOM 元素', () => {
      const element = noteList.createElement('div', {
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
      expect(noteList.getContainer()).toBe(noteList.elements.container);
    });

    test('getState 應該返回狀態副本', () => {
      const state = noteList.getState();
      expect(state).toEqual(noteList.state);
      expect(state).not.toBe(noteList.state); // 應該是副本，不是引用
    });

    test('setOptions 應該更新選項', () => {
      noteList.setOptions({ 
        showPreview: false, 
        theme: 'compact' 
      });
      
      expect(noteList.options.showPreview).toBe(false);
      expect(noteList.options.theme).toBe('compact');
    });
  });

  describe('過濾器功能', () => {
    beforeEach(() => {
      noteList.loadNotes(sampleNotes);
    });

    test('applyFilter 應該根據標籤過濾', () => {
      const filtered = noteList.applyFilter(sampleNotes, 'tag', '工作');
      
      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe('note1');
    });

    test('applyFilter 應該根據日期範圍過濾', () => {
      const dateRange = {
        start: new Date('2024-01-03T08:00:00.000Z'),
        end: new Date('2024-01-03T10:00:00.000Z')
      };
      
      const filtered = noteList.applyFilter(sampleNotes, 'dateRange', dateRange);
      
      expect(filtered).toHaveLength(1); // 只有 note2 在這個範圍內  
      expect(filtered[0].id).toBe('note2');
    });
  });

  describe('邊界情況', () => {
    test('應該處理空筆記清單', () => {
      noteList.loadNotes([]);
      
      expect(noteList.state.notes).toHaveLength(0);
      expect(noteList.state.filteredNotes).toHaveLength(0);
    });

    test('應該處理無效的筆記更新', () => {
      noteList.loadNotes(sampleNotes);
      
      const originalLength = noteList.state.notes.length;
      noteList.updateNote({ id: 'non-existent', title: 'Test' });
      
      expect(noteList.state.notes).toHaveLength(originalLength);
    });

    test('應該處理無效的筆記刪除', () => {
      noteList.loadNotes(sampleNotes);
      
      const originalLength = noteList.state.notes.length;
      noteList.removeNote('non-existent');
      
      expect(noteList.state.notes).toHaveLength(originalLength);
    });

    test('navigateUp 在第一個筆記時應該不變', () => {
      noteList.loadNotes(sampleNotes);
      noteList.setCurrentNote('note2'); // 第一個筆記（按排序）
      
      noteList.navigateUp();
      
      expect(noteList.state.currentNoteId).toBe('note2'); // 應該保持不變
    });

    test('navigateDown 在最後一個筆記時應該不變', () => {
      noteList.loadNotes(sampleNotes);
      noteList.setCurrentNote('note3'); // 最後一個筆記（按排序）
      
      noteList.navigateDown();
      
      expect(noteList.state.currentNoteId).toBe('note3'); // 應該保持不變
    });

    test('應該處理搜尋防抖', (done) => {
      const spy = jest.spyOn(noteList, 'performSearch');
      
      // 快速輸入多次
      noteList.handleSearchInput({ target: { value: 'test1' } });
      noteList.handleSearchInput({ target: { value: 'test2' } });
      noteList.handleSearchInput({ target: { value: 'test3' } });
      
      // 檢查是否只執行了最後一次
      setTimeout(() => {
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith('test3');
        done();
      }, 350); // 超過防抖延遲
    });
  });

  describe('銷毀', () => {
    test('destroy 應該清理所有資源', () => {
      noteList.searchTimeout = setTimeout(() => {}, 1000);
      
      noteList.destroy();
      
      // 檢查狀態是否已清理
      expect(Object.keys(noteList.state)).toHaveLength(0);
      expect(Object.keys(noteList.elements)).toHaveLength(0);
      
      // 檢查事件處理器是否已清理
      expect(noteList.eventHandlers.size).toBe(0);
    });

    test('destroy 應該正常處理錯誤', () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      
      // 故意破壞一些東西來觸發錯誤
      noteList.elements.container = null;
      
      expect(() => noteList.destroy()).not.toThrow();
      
      consoleErrorSpy.mockRestore();
    });
  });
});