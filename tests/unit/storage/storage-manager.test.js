/**
 * StorageManager 類別單元測試
 * 測試檔案系統儲存管理功能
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

jest.mock('os', () => ({
  homedir: jest.fn(() => '/home/test')
}));

jest.mock('uuid', () => ({
  v4: jest.fn(() => 'test-uuid-1234')
}));

const StorageManager = require('../../../src/main/storage/storage-manager');

describe('StorageManager 類別測試', () => {
  let storageManager;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // 重置所有 mock
    Object.values(mockFs.promises).forEach(mock => mock.mockReset());
    mockFs.existsSync.mockReset();
    
    // 設定預設行為
    mockFs.existsSync.mockReturnValue(false);
    
    storageManager = new StorageManager();
  });

  describe('建構函式', () => {
    test('應該正確初始化路徑和狀態', () => {
      expect(storageManager.baseDir).toBe('/home/test/MarkdownEditor');
      expect(storageManager.notesDir).toBe('/home/test/MarkdownEditor/notes');
      expect(storageManager.configDir).toBe('/home/test/MarkdownEditor/config');
      expect(storageManager.isInitialized).toBe(false);
      expect(storageManager.isReady).toBe(false);
      expect(storageManager.notesCache).toBeInstanceOf(Map);
      expect(storageManager.notesCache.size).toBe(0);
    });
  });

  describe('initialize 方法', () => {
    test('應該成功初始化', async () => {
      // 模擬成功的初始化流程
      mockFs.promises.mkdir.mockResolvedValue();
      mockFs.promises.writeFile.mockResolvedValue();
      mockFs.promises.rename.mockResolvedValue();
      mockFs.promises.readFile
        .mockResolvedValueOnce('{"theme":"auto","fontSize":16,"fontFamily":"Arial","autoSave":true,"autoSaveInterval":1000}')
        .mockResolvedValueOnce('{"version":"1.0.0","notes":{}}');
      mockFs.promises.readdir.mockResolvedValue([]);

      const result = await storageManager.initialize();

      expect(result).toBe(true);
      expect(storageManager.isInitialized).toBe(true);
      expect(storageManager.isReady).toBe(true);
      expect(mockFs.promises.mkdir).toHaveBeenCalledTimes(6);
    });

    test('初始化失敗時應該拋出錯誤', async () => {
      mockFs.promises.mkdir.mockRejectedValue(new Error('權限不足'));

      await expect(storageManager.initialize()).rejects.toThrow();
      expect(storageManager.isInitialized).toBe(false);
    });
  });

  describe('筆記 CRUD 操作', () => {
    beforeEach(async () => {
      // 模擬成功初始化
      mockFs.promises.mkdir.mockResolvedValue();
      mockFs.promises.writeFile.mockResolvedValue();
      mockFs.promises.rename.mockResolvedValue();
      mockFs.promises.readFile
        .mockResolvedValueOnce('{"theme":"auto","fontSize":16,"fontFamily":"Arial","autoSave":true,"autoSaveInterval":1000}')
        .mockResolvedValueOnce('{"version":"1.0.0","notes":{}}');
      mockFs.promises.readdir.mockResolvedValue([]);

      await storageManager.initialize();
    });

    describe('createNote 方法', () => {
      test('應該成功建立筆記', async () => {
        const noteData = {
          title: '測試筆記',
          content: '這是測試內容',
          tags: ['測試']
        };

        const note = await storageManager.createNote(noteData);

        expect(note).toEqual(
          expect.objectContaining({
            id: expect.any(String),
            title: '測試筆記',
            content: '這是測試內容',
            tags: ['測試'],
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
            metadata: expect.objectContaining({
              wordCount: expect.any(Number),
              readingTime: expect.any(Number),
              characterCount: expect.any(Number),
              lineCount: expect.any(Number)
            })
          })
        );

        expect(storageManager.notesCache.has(note.id)).toBe(true);
        expect(mockFs.promises.writeFile).toHaveBeenCalled();
      });

      test('應該處理空的筆記資料', async () => {
        const note = await storageManager.createNote();

        expect(note.title).toBe('無標題筆記');
        expect(note.content).toBe('');
        expect(note.tags).toEqual([]);
        expect(note.metadata.wordCount).toBe(0);
      });

      test('未初始化時應該拋出錯誤', async () => {
        const uninitializedStorage = new StorageManager();

        await expect(uninitializedStorage.createNote()).rejects.toThrow('尚未初始化');
      });
    });

    describe('getNote 方法', () => {
      test('應該從快取中取得筆記', async () => {
        const noteData = { title: '快取筆記', content: '內容' };
        const createdNote = await storageManager.createNote(noteData);

        const retrievedNote = await storageManager.getNote(createdNote.id);

        expect(retrievedNote).toEqual(createdNote);
      });

      test('應該從檔案中載入筆記', async () => {
        const noteId = 'test-note-id';
        const noteData = {
          id: noteId,
          title: '檔案筆記',
          content: '內容',
          tags: [],
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z',
          metadata: {
            wordCount: 1,
            readingTime: 1,
            lastCursorPosition: 0,
            characterCount: 2,
            lineCount: 1,
            extractedTags: []
          }
        };

        mockFs.promises.readFile.mockResolvedValueOnce(JSON.stringify(noteData));

        const note = await storageManager.getNote(noteId);

        expect(note).toEqual(noteData);
        expect(storageManager.notesCache.has(noteId)).toBe(true);
      });

      test('筆記不存在時應該返回 null', async () => {
        const notFoundError = new Error('檔案不存在');
        notFoundError.code = 'ENOENT';
        mockFs.promises.readFile.mockRejectedValue(notFoundError);

        const note = await storageManager.getNote('non-existent-id');

        expect(note).toBeNull();
      });

      test('無效的筆記 ID 應該拋出錯誤', async () => {
        await expect(storageManager.getNote('')).rejects.toThrow('無效的筆記 ID');
        await expect(storageManager.getNote(null)).rejects.toThrow('無效的筆記 ID');
      });
    });

    describe('updateNote 方法', () => {
      test('應該成功更新筆記', async () => {
        const originalNote = await storageManager.createNote({
          title: '原始標題',
          content: '原始內容'
        });

        // 等待 1 毫秒確保時間戳不同
        await new Promise(resolve => setTimeout(resolve, 1));

        const updates = {
          title: '更新標題',
          content: '更新內容'
        };

        const updatedNote = await storageManager.updateNote(originalNote.id, updates);

        expect(updatedNote.title).toBe('更新標題');
        expect(updatedNote.content).toBe('更新內容');
        expect(updatedNote.id).toBe(originalNote.id);
        expect(new Date(updatedNote.updatedAt).getTime()).toBeGreaterThan(
          new Date(originalNote.updatedAt).getTime()
        );
      });

      test('更新不存在的筆記應該拋出錯誤', async () => {
        const notFoundError = new Error('檔案不存在');
        notFoundError.code = 'ENOENT';
        mockFs.promises.readFile.mockRejectedValue(notFoundError);

        await expect(
          storageManager.updateNote('non-existent-id', { title: '新標題' })
        ).rejects.toThrow('找不到筆記');
      });
    });

    describe('deleteNote 方法', () => {
      test('應該成功刪除筆記', async () => {
        const note = await storageManager.createNote({
          title: '要刪除的筆記',
          content: '內容'
        });

        mockFs.promises.unlink.mockResolvedValue();

        const result = await storageManager.deleteNote(note.id);

        expect(result).toBe(true);
        expect(storageManager.notesCache.has(note.id)).toBe(false);
        expect(mockFs.promises.unlink).toHaveBeenCalled();
      });

      test('刪除不存在的筆記應該返回 false', async () => {
        const notFoundError = new Error('檔案不存在');
        notFoundError.code = 'ENOENT';
        mockFs.promises.readFile.mockRejectedValue(notFoundError);

        const result = await storageManager.deleteNote('non-existent-id');

        expect(result).toBe(false);
      });
    });

    describe('getAllNotes 方法', () => {
      test('應該返回所有筆記', async () => {
        await storageManager.createNote({ title: '筆記1', content: '內容1' });
        await storageManager.createNote({ title: '筆記2', content: '內容2' });
        await storageManager.createNote({ title: '筆記3', content: '內容3' });

        const allNotes = await storageManager.getAllNotes();

        expect(allNotes).toHaveLength(3);
        expect(allNotes.every(note => note.id && note.title)).toBe(true);
      });

      test('沒有筆記時應該返回空陣列', async () => {
        const allNotes = await storageManager.getAllNotes();

        expect(allNotes).toEqual([]);
      });
    });
  });

  describe('設定檔案操作', () => {
    beforeEach(async () => {
      // 模擬成功初始化
      mockFs.promises.mkdir.mockResolvedValue();
      mockFs.promises.writeFile.mockResolvedValue();
      mockFs.promises.rename.mockResolvedValue();
      mockFs.promises.readFile
        .mockResolvedValueOnce('{"theme":"auto","fontSize":16,"fontFamily":"Arial","autoSave":true,"autoSaveInterval":1000}')
        .mockResolvedValueOnce('{"version":"1.0.0","notes":{}}');
      mockFs.promises.readdir.mockResolvedValue([]);

      await storageManager.initialize();
    });

    describe('loadSettings 方法', () => {
      test('應該載入有效的設定', async () => {
        const validSettings = {
          theme: 'dark',
          fontSize: 18,
          fontFamily: 'Arial',
          autoSave: true,
          autoSaveInterval: 2000
        };

        mockFs.promises.readFile.mockResolvedValueOnce(JSON.stringify(validSettings));

        const settings = await storageManager.loadSettings();

        expect(settings).toEqual(expect.objectContaining(validSettings));
      });

      test('設定檔案不存在時應該建立預設設定', async () => {
        const fileNotFoundError = new Error('檔案不存在');
        fileNotFoundError.code = 'ENOENT';
        mockFs.promises.readFile.mockRejectedValue(fileNotFoundError);

        const settings = await storageManager.loadSettings();

        expect(settings).toEqual(
          expect.objectContaining({
            theme: 'auto',
            fontSize: 16,
            autoSave: true
          })
        );
      });
    });

    describe('saveSettings 方法', () => {
      test('應該儲存有效的設定', async () => {
        const settings = {
          theme: 'dark',
          fontSize: 18,
          fontFamily: 'Arial',
          autoSave: true,
          autoSaveInterval: 2000
        };

        await storageManager.saveSettings(settings);

        expect(mockFs.promises.writeFile).toHaveBeenCalled();
      });

      test('無效的設定應該拋出錯誤', async () => {
        const invalidSettings = {
          theme: 'invalid-theme',
          fontSize: 'not-a-number'
        };

        await expect(storageManager.saveSettings(invalidSettings)).rejects.toThrow('設定資料格式無效');
      });
    });
  });

  describe('輔助方法', () => {
    test('updateNoteMetadata 應該正確更新筆記元資料', () => {
      const note = {
        title: '',
        content: '這是一個測試筆記\n包含多行內容\n總共三行',
        metadata: {}
      };

      storageManager.updateNoteMetadata(note);

      expect(note.metadata.wordCount).toBeGreaterThan(0);
      expect(note.metadata.readingTime).toBeGreaterThan(0);
      expect(note.metadata.characterCount).toBeGreaterThan(0);
      expect(note.metadata.lineCount).toBe(3);
      expect(Array.isArray(note.metadata.extractedTags)).toBe(true);
    });

    test('updateNoteMetadata 應該從內容提取標題', () => {
      const note = {
        title: '無標題筆記',
        content: '# 這是標題\n這是內容',
        metadata: {}
      };

      storageManager.updateNoteMetadata(note);

      expect(note.title).toBe('這是標題');
    });

    test('getNoteFilePath 應該返回正確的檔案路徑', () => {
      const noteId = 'test-note-123';
      const filePath = storageManager.getNoteFilePath(noteId);

      expect(filePath).toBe(`${storageManager.notesDir}/${noteId}.json`);
    });

    test('writeFileAtomic 應該原子性寫入檔案', async () => {
      const filePath = '/test/file.json';
      const data = '{"test": "data"}';

      await storageManager.writeFileAtomic(filePath, data);

      expect(mockFs.promises.writeFile).toHaveBeenCalledWith('/test/file.json.tmp', data, 'utf8');
      expect(mockFs.promises.rename).toHaveBeenCalledWith('/test/file.json.tmp', filePath);
    });

    test('writeFileAtomic 寫入失敗時應該清理暫存檔案', async () => {
      const filePath = '/test/file.json';
      const data = '{"test": "data"}';

      mockFs.promises.writeFile.mockRejectedValue(new Error('寫入失敗'));

      await expect(storageManager.writeFileAtomic(filePath, data)).rejects.toThrow('寫入失敗');
      expect(mockFs.promises.unlink).toHaveBeenCalledWith('/test/file.json.tmp');
    });
  });

  describe('統計和狀態', () => {
    beforeEach(async () => {
      // 模擬成功初始化
      mockFs.promises.mkdir.mockResolvedValue();
      mockFs.promises.writeFile.mockResolvedValue();
      mockFs.promises.rename.mockResolvedValue();
      mockFs.promises.readFile
        .mockResolvedValueOnce('{"theme":"auto","fontSize":16,"fontFamily":"Arial","autoSave":true,"autoSaveInterval":1000}')
        .mockResolvedValueOnce('{"version":"1.0.0","totalNotes":5,"notes":{}}');
      mockFs.promises.readdir.mockResolvedValue([]);

      await storageManager.initialize();
    });

    test('getStorageStats 應該返回正確的統計資訊', async () => {
      const stats = await storageManager.getStorageStats();

      expect(stats).toEqual({
        totalNotes: 5,
        cacheSize: 0,
        lastUpdated: null,
        isReady: true
      });
    });

    test('shutdown 應該正確關閉並清理資源', async () => {
      // 添加一些資料到快取
      await storageManager.createNote({ title: '測試' });

      mockFs.promises.readdir.mockResolvedValue(['old-backup.json']);
      mockFs.promises.stat.mockResolvedValue({
        mtime: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000) // 40 天前
      });
      mockFs.promises.unlink.mockResolvedValue();

      await storageManager.shutdown();

      expect(storageManager.notesCache.size).toBe(0);
      expect(storageManager.settingsCache).toBeNull();
      expect(storageManager.indexCache).toBeNull();
      expect(storageManager.isReady).toBe(false);
    });
  });

  describe('錯誤處理', () => {
    test('ensureInitialized 應該檢查初始化狀態', () => {
      expect(() => storageManager.ensureInitialized()).toThrow('尚未初始化');
    });

    test('檔案系統錯誤應該被正確處理', async () => {
      // 模擬初始化成功但後續操作失敗
      mockFs.promises.mkdir.mockResolvedValue();
      mockFs.promises.writeFile.mockResolvedValue();
      mockFs.promises.rename.mockResolvedValue();
      mockFs.promises.readFile
        .mockResolvedValueOnce('{"theme":"auto","fontSize":16,"fontFamily":"Arial","autoSave":true,"autoSaveInterval":1000}')
        .mockResolvedValueOnce('{"version":"1.0.0","notes":{}}');
      mockFs.promises.readdir.mockResolvedValue([]);

      await storageManager.initialize();

      // 模擬檔案寫入失敗
      mockFs.promises.writeFile.mockRejectedValue(new Error('磁碟空間不足'));

      await expect(
        storageManager.createNote({ title: '測試' })
      ).rejects.toThrow('磁碟空間不足');
    });
  });
});