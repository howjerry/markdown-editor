/**
 * SearchEngine 類別單元測試
 * 測試搜尋引擎功能和索引管理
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

const SearchEngine = require('../../../src/main/search/search-engine');

describe('SearchEngine 類別測試', () => {
  let searchEngine;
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
      getAllNotes: jest.fn(),
      getNote: jest.fn()
    };
    
    searchEngine = new SearchEngine(mockStorageManager);
  });

  describe('建構函式', () => {
    test('應該正確初始化', () => {
      expect(searchEngine.storageManager).toBe(mockStorageManager);
      expect(searchEngine.searchIndex).toBeInstanceOf(Map);
      expect(searchEngine.tagIndex).toBeInstanceOf(Map);
      expect(searchEngine.titleIndex).toBeInstanceOf(Map);
      expect(searchEngine.contentIndex).toBeInstanceOf(Map);
      expect(searchEngine.searchCache).toBeInstanceOf(Map);
      expect(searchEngine.isIndexReady).toBe(false);
      expect(searchEngine.isIndexing).toBe(false);
    });
  });

  describe('initialize 方法', () => {
    test('應該成功初始化', async () => {
      mockFs.existsSync.mockReturnValue(false); // 索引檔案不存在
      mockStorageManager.getAllNotes.mockResolvedValue([
        {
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
        }
      ]);
      mockFs.promises.writeFile.mockResolvedValue();

      const result = await searchEngine.initialize();

      expect(result).toBe(true);
      expect(searchEngine.isIndexReady).toBe(true);
      expect(mockStorageManager.getAllNotes).toHaveBeenCalled();
    });

    test('StorageManager 未準備時應該拋出錯誤', async () => {
      mockStorageManager.isReady = false;

      await expect(searchEngine.initialize()).rejects.toThrow('StorageManager 尚未準備就緒');
    });
  });

  describe('search 方法', () => {
    beforeEach(async () => {
      // 模擬初始化成功
      mockFs.existsSync.mockReturnValue(false);
      mockStorageManager.getAllNotes.mockResolvedValue([
        {
          id: '1',
          title: '測試筆記',
          content: '這是測試內容，包含重要資訊',
          tags: ['測試', '重要'],
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z',
          metadata: { 
            wordCount: 10,
            readingTime: 2,
            lastCursorPosition: 0
          }
        },
        {
          id: '2',
          title: '工作記錄',
          content: '今天完成了重要任務',
          tags: ['工作'],
          createdAt: '2023-01-02T00:00:00.000Z',
          updatedAt: '2023-01-02T00:00:00.000Z',
          metadata: { 
            wordCount: 8,
            readingTime: 1,
            lastCursorPosition: 0
          }
        }
      ]);
      mockStorageManager.getNote.mockImplementation(id => {
        const notes = {
          '1': {
            id: '1',
            title: '測試筆記',
            content: '這是測試內容，包含重要資訊',
            tags: ['測試', '重要'],
            createdAt: '2023-01-01T00:00:00.000Z',
            updatedAt: '2023-01-01T00:00:00.000Z',
            metadata: { 
            wordCount: 10,
            readingTime: 2,
            lastCursorPosition: 0
          }
          },
          '2': {
            id: '2',
            title: '工作記錄',
            content: '今天完成了重要任務',
            tags: ['工作'],
            createdAt: '2023-01-02T00:00:00.000Z',
            updatedAt: '2023-01-02T00:00:00.000Z',
            metadata: { 
            wordCount: 8,
            readingTime: 1,
            lastCursorPosition: 0
          }
          }
        };
        return Promise.resolve(notes[id]);
      });
      mockFs.promises.writeFile.mockResolvedValue();

      await searchEngine.initialize();
    });

    test('應該能搜尋到相關筆記', async () => {
      const results = await searchEngine.search('測試');

      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('1');
      expect(results[0].title).toBe('測試筆記');
      expect(results[0]).toHaveProperty('relevanceScore');
      expect(results[0]).toHaveProperty('highlights');
    });

    test('應該能搜尋內容', async () => {
      const results = await searchEngine.search('重要');

      expect(results.length).toBeGreaterThan(0);
      expect(results.some(r => r.id === '1')).toBe(true);
      expect(results.some(r => r.id === '2')).toBe(true);
    });

    test('空查詢應該返回空結果', async () => {
      const results = await searchEngine.search('');
      expect(results).toHaveLength(0);
    });

    test('無效查詢應該返回空結果', async () => {
      const results = await searchEngine.search(null);
      expect(results).toHaveLength(0);
    });

    test('應該使用搜尋快取', async () => {
      const query = '測試';
      
      // 第一次搜尋
      const results1 = await searchEngine.search(query);
      
      // 第二次搜尋應該使用快取
      const results2 = await searchEngine.search(query);
      
      expect(results1).toEqual(results2);
      expect(searchEngine.searchStats.cacheHits).toBe(1);
    });

    test('應該支援搜尋選項', async () => {
      const options = {
        searchIn: ['title'],
        matchMode: 'fuzzy',
        sortBy: 'relevance',
        limit: 2
      };

      const results = await searchEngine.search('測試', options);

      expect(results.length).toBeGreaterThan(0);
      // 找到包含「測試」的筆記
      const hasTargetNote = results.some(r => r.title === '測試筆記');
      expect(hasTargetNote).toBe(true);
    });
  });

  describe('searchByTags 方法', () => {
    beforeEach(async () => {
      mockFs.existsSync.mockReturnValue(false);
      mockStorageManager.getAllNotes.mockResolvedValue([
        {
          id: '1',
          title: '測試筆記',
          content: '內容',
          tags: ['測試', '重要'],
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z',
          metadata: { 
            wordCount: 5,
            readingTime: 1,
            lastCursorPosition: 0
          }
        }
      ]);
      mockStorageManager.getNote.mockResolvedValue({
        id: '1',
        title: '測試筆記',
        content: '內容',
        tags: ['測試', '重要'],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        metadata: { 
          wordCount: 5,
          readingTime: 1,
          lastCursorPosition: 0
        }
      });
      mockFs.promises.writeFile.mockResolvedValue();

      await searchEngine.initialize();
    });

    test('應該能按標籤搜尋', async () => {
      const results = await searchEngine.searchByTags('測試');

      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('1');
      expect(results[0].matchType).toBe('tag');
    });

    test('應該支援多標籤搜尋', async () => {
      const results = await searchEngine.searchByTags(['測試', '重要']);

      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('1');
    });
  });

  describe('getSearchSuggestions 方法', () => {
    beforeEach(async () => {
      mockFs.existsSync.mockReturnValue(false);
      mockStorageManager.getAllNotes.mockResolvedValue([
        {
          id: '1',
          title: '測試筆記管理',
          content: '內容',
          tags: ['測試', '管理'],
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z',
          metadata: { 
            wordCount: 5,
            readingTime: 1,
            lastCursorPosition: 0
          }
        }
      ]);
      mockFs.promises.writeFile.mockResolvedValue();

      await searchEngine.initialize();
    });

    test('應該提供搜尋建議', async () => {
      const suggestions = await searchEngine.getSearchSuggestions('測試');

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions.some(s => s.includes('測試'))).toBe(true);
    });

    test('短查詢應該返回空建議', async () => {
      const suggestions = await searchEngine.getSearchSuggestions('a');

      expect(suggestions).toHaveLength(0);
    });

    test('應該限制建議數量', async () => {
      const suggestions = await searchEngine.getSearchSuggestions('測試', 1);

      expect(suggestions.length).toBeLessThanOrEqual(1);
    });
  });

  describe('索引管理', () => {
    beforeEach(async () => {
      mockFs.existsSync.mockReturnValue(false);
      mockStorageManager.getAllNotes.mockResolvedValue([]);
      mockFs.promises.writeFile.mockResolvedValue();
    });

    test('updateNoteIndex 應該更新筆記索引', async () => {
      await searchEngine.initialize();

      const note = {
        id: 'new-note',
        title: '新筆記',
        content: '新內容',
        tags: ['新'],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        metadata: { 
          wordCount: 3,
          readingTime: 1,
          lastCursorPosition: 0
        }
      };

      await searchEngine.updateNoteIndex(note);

      expect(searchEngine.searchIndex.has('新筆記')).toBe(true);
      expect(searchEngine.tagIndex.has('新')).toBe(true);
    });

    test('removeNoteFromIndex 應該移除筆記索引', async () => {
      await searchEngine.initialize();

      const note = {
        id: 'test-note',
        title: '測試筆記',
        content: '測試內容',
        tags: ['測試'],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        metadata: { 
          wordCount: 4,
          readingTime: 1,
          lastCursorPosition: 0
        }
      };

      await searchEngine.updateNoteIndex(note);
      await searchEngine.removeNoteFromIndex('test-note');

      // 檢查索引中是否還有該筆記的記錄
      let hasNoteInIndex = false;
      for (const [term, noteIds] of searchEngine.searchIndex) {
        if (noteIds.has('test-note')) {
          hasNoteInIndex = true;
          break;
        }
      }
      expect(hasNoteInIndex).toBe(false);
    });

    test('rebuildSearchIndex 應該重建索引', async () => {
      mockFs.existsSync.mockReturnValue(false);
      mockStorageManager.getAllNotes.mockResolvedValue([
        {
          id: '1',
          title: '筆記一',
          content: '內容一',
          tags: ['標籤一'],
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z',
          metadata: { 
            wordCount: 3,
            readingTime: 1,
            lastCursorPosition: 0
          }
        },
        {
          id: '2',
          title: '筆記二',
          content: '內容二',
          tags: ['標籤二'],
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z',
          metadata: { 
            wordCount: 3,
            readingTime: 1,
            lastCursorPosition: 0
          }
        }
      ]);
      mockFs.promises.writeFile.mockResolvedValue();

      await searchEngine.rebuildSearchIndex();

      expect(searchEngine.isIndexReady).toBe(true);
      expect(searchEngine.searchIndex.size).toBeGreaterThan(0);
      expect(mockFs.promises.writeFile).toHaveBeenCalled();
    });
  });

  describe('索引持久化', () => {
    test('saveSearchIndex 應該儲存索引', async () => {
      mockFs.promises.writeFile.mockResolvedValue();

      await searchEngine.saveSearchIndex();

      expect(mockFs.promises.writeFile).toHaveBeenCalledWith(
        '/home/test/MarkdownEditor/config/search-index.json',
        expect.any(String)
      );
    });

    test('loadSearchIndex 應該載入索引', async () => {
      const mockIndexData = {
        version: '1.0.0',
        timestamp: '2023-01-01T00:00:00.000Z',
        stats: { totalSearches: 0, cacheHits: 0, indexSize: 0 },
        searchIndex: { '測試': ['1'] },
        titleIndex: { '測試筆記': ['1'] },
        contentIndex: { '內容': ['1'] },
        tagIndex: { '測試': ['1'] }
      };

      mockFs.existsSync.mockReturnValue(true);
      mockFs.promises.readFile.mockResolvedValue(JSON.stringify(mockIndexData));

      const result = await searchEngine.loadSearchIndex();

      expect(result).toBe(true);
      expect(searchEngine.isIndexReady).toBe(true);
      expect(searchEngine.searchIndex.has('測試')).toBe(true);
    });

    test('索引檔案不存在時應該返回 false', async () => {
      mockFs.existsSync.mockReturnValue(false);

      const result = await searchEngine.loadSearchIndex();

      expect(result).toBe(false);
    });

    test('索引版本不符時應該返回 false', async () => {
      const mockIndexData = {
        version: '0.9.0', // 不同版本
        searchIndex: {}
      };

      mockFs.existsSync.mockReturnValue(true);
      mockFs.promises.readFile.mockResolvedValue(JSON.stringify(mockIndexData));

      const result = await searchEngine.loadSearchIndex();

      expect(result).toBe(false);
    });
  });

  describe('搜尋統計', () => {
    beforeEach(async () => {
      mockFs.existsSync.mockReturnValue(false);
      mockStorageManager.getAllNotes.mockResolvedValue([
        {
          id: '1',
          title: '測試筆記',
          content: '內容',
          tags: ['測試'],
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z',
          metadata: { 
            wordCount: 2,
            readingTime: 1,
            lastCursorPosition: 0
          }
        }
      ]);
      mockFs.promises.writeFile.mockResolvedValue();
    });

    test('getSearchStats 應該返回統計資訊', () => {
      const stats = searchEngine.getSearchStats();

      expect(stats).toHaveProperty('totalSearches');
      expect(stats).toHaveProperty('cacheHits');
      expect(stats).toHaveProperty('indexSize');
      expect(stats).toHaveProperty('cacheHitRate');
      expect(stats).toHaveProperty('isIndexReady');
      expect(stats).toHaveProperty('isIndexing');
    });

    test('應該正確計算快取命中率', async () => {
      await searchEngine.initialize();
      
      // 執行一些搜尋
      await searchEngine.search('測試');
      await searchEngine.search('測試'); // 快取命中
      
      const stats = searchEngine.getSearchStats();
      expect(stats.cacheHitRate).toBe(50); // 1/2 = 50%
    });
  });

  describe('工具方法', () => {
    test('clearSearchCache 應該清除快取', () => {
      searchEngine.searchCache.set('test', []);
      
      searchEngine.clearSearchCache();
      
      expect(searchEngine.searchCache.size).toBe(0);
    });

    test('isIndexOutdated 應該檢查索引是否過期', async () => {
      mockStorageManager.getAllNotes.mockResolvedValue([
        {
          id: '1',
          updatedAt: '2023-01-02T00:00:00.000Z'
        }
      ]);

      searchEngine.searchStats.lastIndexUpdate = '2023-01-01T00:00:00.000Z';

      const isOutdated = await searchEngine.isIndexOutdated();
      expect(isOutdated).toBe(true);
    });

    test('無索引更新時間應該視為過期', async () => {
      searchEngine.searchStats.lastIndexUpdate = null;

      const isOutdated = await searchEngine.isIndexOutdated();
      expect(isOutdated).toBe(true);
    });
  });

  describe('shutdown 方法', () => {
    test('應該正確關閉搜尋引擎', async () => {
      searchEngine.isIndexReady = true;
      mockFs.promises.writeFile.mockResolvedValue();

      await searchEngine.shutdown();

      expect(searchEngine.isIndexReady).toBe(false);
      expect(searchEngine.searchCache.size).toBe(0);
      expect(searchEngine.searchIndex.size).toBe(0);
    });
  });

  describe('錯誤處理', () => {
    test('初始化失敗時應該拋出錯誤', async () => {
      mockStorageManager.getAllNotes.mockRejectedValue(new Error('讀取失敗'));

      await expect(searchEngine.initialize()).rejects.toThrow('SEARCH_INDEX_ERROR');
    });

    test('搜尋失敗時應該拋出錯誤', async () => {
      // 設定正確的 mock 資料讓初始化成功
      mockFs.existsSync.mockReturnValue(false);
      mockStorageManager.getAllNotes.mockResolvedValue([
        {
          id: 'test-id',
          title: '測試筆記',
          content: '測試內容',
          tags: ['測試'],
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z',
          metadata: { 
            wordCount: 4,
            readingTime: 1,
            lastCursorPosition: 0
          }
        }
      ]);
      mockFs.promises.writeFile.mockResolvedValue();
      
      // 先建立索引
      await searchEngine.initialize();
      
      // 模擬 getNote 失敗
      mockStorageManager.getNote.mockRejectedValue(new Error('讀取筆記失敗'));

      await expect(searchEngine.search('測試')).rejects.toThrow('SEARCH_FAILED');
    });

    test('載入索引時 JSON 解析錯誤應該返回 false', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.promises.readFile.mockResolvedValue('invalid json');

      const result = await searchEngine.loadSearchIndex();

      expect(result).toBe(false);
    });
  });
});