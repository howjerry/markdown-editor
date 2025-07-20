/**
 * EditorManager 類別單元測試
 * 測試編輯器管理功能
 */

// 模擬依賴模組
const mockFs = {
  promises: {
    mkdir: jest.fn(),
    readFile: jest.fn(),
    writeFile: jest.fn(),
    unlink: jest.fn(),
    access: jest.fn(),
    rename: jest.fn(),
    readdir: jest.fn(),
    stat: jest.fn()
  },
  existsSync: jest.fn()
};

jest.mock('fs', () => mockFs);

jest.mock('path', () => ({
  join: jest.fn((...args) => args.join('/')),
  extname: jest.fn((p) => {
    const parts = p.split('.');
    return parts.length > 1 ? `.${parts[parts.length - 1]}` : '';
  }),
  basename: jest.fn((p, ext) => {
    const name = p.split('/').pop();
    return ext && name.endsWith(ext) ? name.slice(0, -ext.length) : name;
  }),
  dirname: jest.fn((p) => p.split('/').slice(0, -1).join('/'))
}));

const EditorManager = require('../../../src/main/editor/editor-manager');

describe('EditorManager 類別測試', () => {
  let editorManager;
  let mockStorageManager;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // 重置所有 mock
    Object.values(mockFs.promises).forEach(mock => mock.mockReset());
    mockFs.existsSync.mockReset();
    
    // 模擬 StorageManager
    mockStorageManager = {
      isReady: true,
      configDir: '/home/test/MarkdownEditor/config',
      notesDir: '/home/test/MarkdownEditor/notes',
      getNote: jest.fn(),
      createNote: jest.fn(),
      updateNote: jest.fn(),
      deleteNote: jest.fn(),
      getAllNotes: jest.fn(),
      loadSettings: jest.fn(),
      saveSettings: jest.fn(),
      on: jest.fn()
    };
    
    editorManager = new EditorManager(mockStorageManager);
  });

  describe('建構函式', () => {
    test('應該正確初始化', () => {
      expect(editorManager.storageManager).toBe(mockStorageManager);
      expect(editorManager.currentNote).toBeNull();
      expect(editorManager.isModified).toBe(false);
      expect(editorManager.autoSaveEnabled).toBe(true);
      expect(editorManager.editHistory).toEqual([]);
      expect(editorManager.historyIndex).toBe(-1);
    });
  });

  describe('initialize 方法', () => {
    test('應該成功初始化', async () => {
      mockStorageManager.loadSettings.mockResolvedValue({
        editor: {
          fontSize: 14,
          fontFamily: 'Arial'
        }
      });

      const result = await editorManager.initialize();

      expect(result).toBe(true);
      expect(mockStorageManager.loadSettings).toHaveBeenCalled();
      expect(editorManager.settings.fontSize).toBe(14);
      expect(editorManager.settings.fontFamily).toBe('Arial');
    });

    test('StorageManager 未準備時應該拋出錯誤', async () => {
      mockStorageManager.isReady = false;

      await expect(editorManager.initialize()).rejects.toThrow('StorageManager 尚未準備就緒');
    });
  });

  describe('筆記管理', () => {
    beforeEach(async () => {
      mockStorageManager.loadSettings.mockResolvedValue({});
      await editorManager.initialize();
    });

    test('應該能開啟筆記', async () => {
      const mockNote = {
        id: '1',
        title: '測試筆記',
        content: '這是測試內容',
        tags: ['測試'],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        metadata: {
          wordCount: 5,
          readingTime: 1,
          lastCursorPosition: 0
        }
      };

      mockStorageManager.getNote.mockResolvedValue(mockNote);

      const result = await editorManager.openNote('1');

      expect(result).toEqual(mockNote);
      expect(editorManager.currentNote).toEqual(mockNote);
      expect(editorManager.isModified).toBe(false);
      expect(mockStorageManager.getNote).toHaveBeenCalledWith('1');
    });

    test('開啟不存在的筆記應該拋出錯誤', async () => {
      mockStorageManager.getNote.mockResolvedValue(null);

      await expect(editorManager.openNote('nonexistent')).rejects.toThrow('筆記不存在: nonexistent');
    });

    test('應該能建立新筆記', async () => {
      const mockNote = {
        id: 'new-id',
        title: '新筆記',
        content: '',
        tags: [],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        metadata: {
          wordCount: 0,
          readingTime: 1,
          lastCursorPosition: 0
        }
      };

      mockStorageManager.createNote.mockResolvedValue(mockNote);

      const result = await editorManager.createNewNote({ title: '新筆記' });

      expect(result).toEqual(mockNote);
      expect(editorManager.currentNote).toEqual(mockNote);
      expect(editorManager.isModified).toBe(false);
    });

    test('應該能更新筆記內容', () => {
      const mockNote = {
        id: '1',
        title: '測試筆記',
        content: '原始內容',
        tags: [],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        metadata: { wordCount: 2, readingTime: 1, lastCursorPosition: 0 }
      };

      editorManager.currentNote = mockNote;
      editorManager.updateContent('新內容');

      expect(editorManager.currentNote.content).toBe('新內容');
      expect(editorManager.isModified).toBe(true);
      expect(editorManager.statistics.wordCount).toBeGreaterThan(0);
    });

    test('應該能儲存當前筆記', async () => {
      const mockNote = {
        id: '1',
        title: '測試筆記',
        content: '測試內容',
        tags: [],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        metadata: { wordCount: 2, readingTime: 1, lastCursorPosition: 0 }
      };

      editorManager.currentNote = mockNote;
      editorManager.isModified = true;
      editorManager.statistics = { wordCount: 2, readingTime: 1 };

      mockStorageManager.updateNote.mockResolvedValue(mockNote);

      const result = await editorManager.saveCurrentNote();

      expect(result).toEqual(mockNote);
      expect(editorManager.isModified).toBe(false);
      expect(mockStorageManager.updateNote).toHaveBeenCalledWith('1', mockNote);
    });

    test('沒有開啟筆記時儲存應該拋出錯誤', async () => {
      await expect(editorManager.saveCurrentNote()).rejects.toThrow('沒有開啟的筆記可以儲存');
    });

    test('應該能關閉當前筆記', async () => {
      const mockNote = {
        id: '1',
        title: '測試筆記',
        content: '測試內容',
        metadata: { wordCount: 2, readingTime: 1, lastCursorPosition: 0 }
      };

      editorManager.currentNote = mockNote;
      editorManager.isModified = true;

      mockStorageManager.updateNote.mockResolvedValue(mockNote);

      const result = await editorManager.closeCurrentNote();

      expect(result).toBe(true);
      expect(editorManager.currentNote).toBeNull();
      expect(editorManager.isModified).toBe(false);
    });
  });

  describe('編輯歷史管理', () => {
    test('應該能儲存編輯歷史', () => {
      editorManager.saveToHistory('內容1');
      editorManager.saveToHistory('內容2');

      expect(editorManager.editHistory).toHaveLength(2);
      expect(editorManager.historyIndex).toBe(1);
      expect(editorManager.editHistory[0].content).toBe('內容1');
      expect(editorManager.editHistory[1].content).toBe('內容2');
    });

    test('應該能撤銷操作', () => {
      const mockNote = {
        id: '1',
        content: '內容2',
        updatedAt: '2023-01-01T00:00:00.000Z'
      };

      editorManager.currentNote = mockNote;
      editorManager.saveToHistory('內容1');
      editorManager.saveToHistory('內容2');

      const result = editorManager.undo();

      expect(result).toBeTruthy();
      expect(editorManager.currentNote.content).toBe('內容1');
      expect(editorManager.historyIndex).toBe(0); // 撤銷後應該指向內容1的位置
    });

    test('應該能重做操作', () => {
      const mockNote = {
        id: '1',
        content: '內容2',
        updatedAt: '2023-01-01T00:00:00.000Z'
      };

      editorManager.currentNote = mockNote;
      editorManager.saveToHistory('內容1');
      editorManager.saveToHistory('內容2');
      editorManager.undo(); // 撤銷到內容1

      const result = editorManager.redo();

      expect(result).toBeTruthy();
      expect(editorManager.currentNote.content).toBe('內容2');
      expect(editorManager.historyIndex).toBe(1); // 重做後指向內容2的位置
    });

    test('應該正確檢查撤銷/重做狀態', () => {
      expect(editorManager.canUndo()).toBe(false);
      expect(editorManager.canRedo()).toBe(false);

      // 設置一個模擬筆記先
      const mockNote = {
        id: '1',
        content: '測試內容',
        updatedAt: '2023-01-01T00:00:00.000Z'
      };
      editorManager.currentNote = mockNote;

      editorManager.saveToHistory('內容1');
      expect(editorManager.canUndo()).toBe(true);
      expect(editorManager.canRedo()).toBe(false);

      editorManager.undo();
      expect(editorManager.canUndo()).toBe(false); // 撤銷後沒有更早的歷史
      expect(editorManager.canRedo()).toBe(true);
    });

    test('應該限制歷史大小', () => {
      editorManager.maxHistorySize = 3;

      for (let i = 0; i < 5; i++) {
        editorManager.saveToHistory(`內容${i}`);
      }

      expect(editorManager.editHistory).toHaveLength(3);
      expect(editorManager.editHistory[0].content).toBe('內容2');
      expect(editorManager.editHistory[2].content).toBe('內容4');
    });

    test('應該能重置歷史', () => {
      editorManager.saveToHistory('內容1');
      editorManager.saveToHistory('內容2');

      editorManager.resetHistory();

      expect(editorManager.editHistory).toHaveLength(0);
      expect(editorManager.historyIndex).toBe(-1);
    });
  });

  describe('搜尋功能', () => {
    beforeEach(() => {
      const mockNote = {
        id: '1',
        content: '這是測試內容，包含重要的測試資訊。Testing content with important test data.',
        updatedAt: '2023-01-01T00:00:00.000Z'
      };

      editorManager.currentNote = mockNote;
    });

    test('應該能搜尋文字', () => {
      const results = editorManager.search('測試');

      expect(results.length).toBeGreaterThan(0);
      expect(editorManager.searchState.query).toBe('測試');
      expect(editorManager.searchState.matches.length).toBeGreaterThan(0);
    });

    test('應該能進行大小寫敏感搜尋', () => {
      const results1 = editorManager.search('testing', { caseSensitive: false });
      const results2 = editorManager.search('testing', { caseSensitive: true });

      expect(results1.length).toBeGreaterThanOrEqual(results2.length);
    });

    test('應該能進行全字匹配搜尋', () => {
      const results1 = editorManager.search('test', { wholeWord: false });
      const results2 = editorManager.search('test', { wholeWord: true });

      expect(results1.length).toBeGreaterThanOrEqual(results2.length);
    });

    test('應該能使用正則表達式搜尋', () => {
      const results = editorManager.search('測試|test', { regex: true });

      expect(results.length).toBeGreaterThan(0);
    });

    test('應該能跳到下一個搜尋結果', () => {
      editorManager.search('測試');

      const result1 = editorManager.findNext();
      const result2 = editorManager.findNext();

      expect(result1).toBeTruthy();
      expect(editorManager.searchState.currentMatch).toBeGreaterThanOrEqual(0);
    });

    test('應該能跳到上一個搜尋結果', () => {
      editorManager.search('測試');
      editorManager.findNext();
      editorManager.findNext();

      const result = editorManager.findPrevious();

      expect(result).toBeTruthy();
    });

    test('應該能取代文字', () => {
      // 先進行搜尋以建立狀態
      editorManager.search('測試');
      const replacedCount = editorManager.replace('測試', '檢測');

      expect(replacedCount).toBeGreaterThan(0);
      expect(editorManager.currentNote.content).toContain('檢測');
    });

    test('應該能取代所有匹配的文字', () => {
      const replacedCount = editorManager.replace('測試', '檢測', { replaceAll: true });

      expect(replacedCount).toBeGreaterThan(0);
      expect(editorManager.currentNote.content).not.toContain('測試');
      expect(editorManager.currentNote.content).toContain('檢測');
    });

    test('沒有搜尋結果時取代應該返回 0', () => {
      const replacedCount = editorManager.replace('不存在的文字', '替換文字');

      expect(replacedCount).toBe(0);
    });

    test('應該能重置搜尋狀態', () => {
      editorManager.search('測試');

      editorManager.resetSearchState();

      expect(editorManager.searchState.query).toBe('');
      expect(editorManager.searchState.matches).toHaveLength(0);
      expect(editorManager.searchState.currentMatch).toBe(-1);
    });
  });

  describe('編輯器設定', () => {
    test('應該能更新設定', () => {
      const newSettings = {
        fontSize: 18,
        fontFamily: 'Consolas',
        tabSize: 4
      };

      editorManager.updateSettings(newSettings);

      expect(editorManager.settings.fontSize).toBe(18);
      expect(editorManager.settings.fontFamily).toBe('Consolas');
      expect(editorManager.settings.tabSize).toBe(4);
    });

    test('應該驗證設定值範圍', () => {
      editorManager.updateSettings({
        fontSize: 5, // 小於最小值
        tabSize: 20  // 大於最大值
      });

      expect(editorManager.settings.fontSize).toBe(10); // 最小值
      expect(editorManager.settings.tabSize).toBe(8);   // 最大值
    });

    test('應該能載入編輯器設定', async () => {
      mockStorageManager.loadSettings.mockResolvedValue({
        editor: {
          fontSize: 16,
          fontFamily: 'Monaco'
        }
      });

      await editorManager.loadEditorSettings();

      expect(editorManager.settings.fontSize).toBe(16);
      expect(editorManager.settings.fontFamily).toBe('Monaco');
    });

    test('應該能儲存編輯器設定', async () => {
      const mockSettings = { editor: {} };
      mockStorageManager.loadSettings.mockResolvedValue(mockSettings);

      await editorManager.saveEditorSettings();

      expect(mockStorageManager.saveSettings).toHaveBeenCalledWith({
        editor: editorManager.settings
      });
    });
  });

  describe('統計功能', () => {
    test('應該能更新統計資訊', () => {
      const content = '這是一個測試文件\n包含多行內容\n和一些數字 123';

      editorManager.updateStatistics(content);

      expect(editorManager.statistics.characterCount).toBe(content.length);
      expect(editorManager.statistics.lineCount).toBe(3);
      expect(editorManager.statistics.wordCount).toBeGreaterThan(0);
      expect(editorManager.statistics.readingTime).toBeGreaterThan(0);
    });

    test('空內容的統計應該為零', () => {
      editorManager.updateStatistics('');

      expect(editorManager.statistics.characterCount).toBe(0);
      expect(editorManager.statistics.lineCount).toBe(0);
      expect(editorManager.statistics.wordCount).toBe(0);
      expect(editorManager.statistics.readingTime).toBe(0);
    });

    test('null 或 undefined 內容應該重置統計', () => {
      editorManager.updateStatistics(null);

      expect(editorManager.statistics.characterCount).toBe(0);
      expect(editorManager.statistics.wordCount).toBe(0);
    });
  });

  describe('自動儲存', () => {
    test('應該排程自動儲存', (done) => {
      const mockNote = {
        id: '1',
        title: '測試筆記',
        content: '測試內容',
        tags: [],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        metadata: { wordCount: 2, readingTime: 1, lastCursorPosition: 0 }
      };

      editorManager.currentNote = mockNote;
      editorManager.isModified = true;
      editorManager.autoSaveInterval = 100; // 設定短間隔進行測試

      mockStorageManager.updateNote.mockResolvedValue(mockNote);

      editorManager.scheduleAutoSave();

      setTimeout(() => {
        expect(mockStorageManager.updateNote).toHaveBeenCalled();
        done();
      }, 150);
    });

    test('應該能設定自動儲存間隔', () => {
      editorManager.setAutoSaveInterval(2000);

      expect(editorManager.autoSaveInterval).toBe(2000);
    });

    test('應該限制自動儲存間隔範圍', () => {
      editorManager.setAutoSaveInterval(100); // 小於最小值
      expect(editorManager.autoSaveInterval).toBe(500); // 最小值

      editorManager.setAutoSaveInterval(50000); // 大於最大值
      expect(editorManager.autoSaveInterval).toBe(30000); // 最大值
    });

    test('應該能啟用/停用自動儲存', () => {
      editorManager.setAutoSaveEnabled(false);
      expect(editorManager.autoSaveEnabled).toBe(false);

      editorManager.setAutoSaveEnabled(true);
      expect(editorManager.autoSaveEnabled).toBe(true);
    });
  });

  describe('游標和選取', () => {
    test('應該能設定游標位置', () => {
      editorManager.setCursorPosition(10);

      expect(editorManager.cursorPosition).toBe(10);
    });

    test('游標位置不能小於 0', () => {
      editorManager.setCursorPosition(-5);

      expect(editorManager.cursorPosition).toBe(0);
    });

    test('應該能設定選取範圍', () => {
      editorManager.setSelection(5, 15);

      expect(editorManager.selectionStart).toBe(5);
      expect(editorManager.selectionEnd).toBe(15);
    });

    test('選取範圍應該正確處理', () => {
      editorManager.setSelection(15, 5); // 開始位置大於結束位置

      expect(editorManager.selectionStart).toBe(15);
      expect(editorManager.selectionEnd).toBe(15); // 結束位置被調整
    });
  });

  describe('編輯器狀態', () => {
    test('應該能取得編輯器狀態', () => {
      const state = editorManager.getEditorState();

      expect(state).toHaveProperty('currentNote');
      expect(state).toHaveProperty('isModified');
      expect(state).toHaveProperty('settings');
      expect(state).toHaveProperty('statistics');
      expect(state).toHaveProperty('searchState');
      expect(state).toHaveProperty('canUndo');
      expect(state).toHaveProperty('canRedo');
    });
  });

  describe('關閉管理器', () => {
    test('應該能正確關閉', async () => {
      const mockNote = {
        id: '1',
        content: '測試內容',
        metadata: { wordCount: 2, readingTime: 1, lastCursorPosition: 0 }
      };

      editorManager.currentNote = mockNote;
      editorManager.isModified = true;

      mockStorageManager.updateNote.mockResolvedValue(mockNote);
      mockStorageManager.loadSettings.mockResolvedValue({});
      mockStorageManager.saveSettings.mockResolvedValue();

      const result = await editorManager.shutdown();

      expect(result).toBe(true);
      expect(editorManager.currentNote).toBeNull();
      expect(editorManager.isModified).toBe(false);
      expect(mockStorageManager.updateNote).toHaveBeenCalled();
      expect(mockStorageManager.saveSettings).toHaveBeenCalled();
    });
  });

  describe('事件處理', () => {
    test('應該觸發內容變更事件', (done) => {
      const mockNote = {
        id: '1',
        content: '原始內容',
        updatedAt: '2023-01-01T00:00:00.000Z'
      };

      editorManager.currentNote = mockNote;

      editorManager.on('editor:content-changed', (data) => {
        expect(data.content).toBe('新內容');
        expect(data.note).toBe(mockNote);
        expect(data.statistics).toBeDefined();
        done();
      });

      editorManager.updateContent('新內容');
    });

    test('應該觸發搜尋結果事件', (done) => {
      const mockNote = {
        id: '1',
        content: '這是測試內容',
        updatedAt: '2023-01-01T00:00:00.000Z'
      };

      editorManager.currentNote = mockNote;

      editorManager.on('editor:search-results', (data) => {
        try {
          expect(data.query).toBe('測試');
          expect(data.matches).toBeDefined();
          done();
        } catch (error) {
          done(error);
        }
      });

      // 給事件一些時間註冊
      setTimeout(() => {
        editorManager.search('測試');
      }, 10);
    });
  });
});