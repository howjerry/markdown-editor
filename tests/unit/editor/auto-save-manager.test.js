/**
 * AutoSaveManager 類別單元測試
 * 測試自動儲存和版本控制功能
 */

const fs = require('fs').promises;
const path = require('path');

// 模擬依賴模組
const mockStorageManager = {
  getNote: jest.fn(),
  updateNote: jest.fn(),
  createNote: jest.fn(),
  deleteNote: jest.fn()
};

// 模擬檔案系統
jest.mock('fs', () => ({
  promises: {
    access: jest.fn(),
    mkdir: jest.fn(),
    readdir: jest.fn(),
    readFile: jest.fn(),
    writeFile: jest.fn(),
    unlink: jest.fn()
  }
}));

const AutoSaveManager = require('../../../src/main/editor/auto-save-manager');

describe('AutoSaveManager 類別測試', () => {
  let autoSaveManager;
  let mockEmit;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    
    // 模擬檔案系統操作
    fs.access.mockResolvedValue();
    fs.mkdir.mockResolvedValue();
    fs.readdir.mockResolvedValue([]);
    fs.readFile.mockResolvedValue('{}');
    fs.writeFile.mockResolvedValue();
    fs.unlink.mockResolvedValue();
    
    // 模擬 performance.now
    global.performance = {
      now: jest.fn(() => Date.now())
    };
    
    autoSaveManager = new AutoSaveManager(mockStorageManager, {
      enabled: false, // 預設停用以避免自動觸發
      interval: 1000,
      delay: 100
    });
    
    // 模擬 emit 方法
    mockEmit = jest.fn();
    autoSaveManager.emit = mockEmit;
  });

  afterEach(() => {
    if (autoSaveManager) {
      autoSaveManager.destroy();
    }
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  describe('建構函式', () => {
    test('應該正確初始化預設選項', () => {
      expect(autoSaveManager.options.enabled).toBe(false);
      expect(autoSaveManager.options.interval).toBe(1000);
      expect(autoSaveManager.options.enableVersioning).toBe(true);
      expect(autoSaveManager.options.maxVersions).toBe(50);
    });

    test('應該接受自訂選項', () => {
      const customManager = new AutoSaveManager(mockStorageManager, {
        interval: 5000,
        maxVersions: 100,
        conflictResolution: 'auto'
      });

      expect(customManager.options.interval).toBe(5000);
      expect(customManager.options.maxVersions).toBe(100);
      expect(customManager.options.conflictResolution).toBe('auto');
      
      customManager.destroy();
    });

    test('沒有 StorageManager 應該拋出錯誤', () => {
      expect(() => {
        new AutoSaveManager(null);
      }).toThrow('StorageManager 是必要的依賴');
    });

    test('應該初始化狀態變數', () => {
      expect(autoSaveManager.currentNoteId).toBeNull();
      expect(autoSaveManager.isDirty).toBe(false);
      expect(autoSaveManager.isAutoSaving).toBe(false);
      expect(autoSaveManager.contentCache).toBeInstanceOf(Map);
      expect(autoSaveManager.versionHistory).toBeInstanceOf(Map);
    });
  });

  describe('setCurrentNote 方法', () => {
    test('應該設定當前筆記', async () => {
      const noteId = 'test-note-1';
      const content = '# 測試筆記';

      await autoSaveManager.setCurrentNote(noteId, content);

      expect(autoSaveManager.currentNoteId).toBe(noteId);
      expect(autoSaveManager.contentCache.get(noteId)).toBe(content);
      expect(autoSaveManager.isDirty).toBe(false);
    });

    test('切換筆記前應該儲存當前筆記', async () => {
      // 設定第一個筆記
      await autoSaveManager.setCurrentNote('note-1', 'content-1');
      autoSaveManager.isDirty = true;

      // 模擬自動儲存
      const performAutoSaveSpy = jest.spyOn(autoSaveManager, '_performAutoSave')
        .mockResolvedValue();

      // 切換到第二個筆記
      await autoSaveManager.setCurrentNote('note-2', 'content-2');

      expect(performAutoSaveSpy).toHaveBeenCalled();
      expect(autoSaveManager.currentNoteId).toBe('note-2');
    });
  });

  describe('updateContent 方法', () => {
    beforeEach(async () => {
      await autoSaveManager.setCurrentNote('test-note', '原始內容');
    });

    test('應該更新內容並標記為髒狀態', () => {
      const newContent = '更新的內容';
      
      autoSaveManager.updateContent(newContent);
      
      expect(autoSaveManager.contentCache.get('test-note')).toBe(newContent);
      expect(autoSaveManager.isDirty).toBe(true);
      expect(mockEmit).toHaveBeenCalledWith('content-changed', expect.objectContaining({
        noteId: 'test-note',
        content: newContent
      }));
    });

    test('相同內容不應該觸發更新', () => {
      const originalContent = '原始內容';
      
      autoSaveManager.updateContent(originalContent);
      
      expect(autoSaveManager.isDirty).toBe(false);
      expect(mockEmit).not.toHaveBeenCalledWith('content-changed', expect.any(Object));
    });

    test('沒有當前筆記時應該發出警告', () => {
      autoSaveManager.currentNoteId = null;
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      autoSaveManager.updateContent('新內容');
      
      expect(consoleSpy).toHaveBeenCalledWith('沒有設定當前筆記，無法更新內容');
      consoleSpy.mockRestore();
    });

    test('immediate 選項應該立即觸發儲存', () => {
      const performAutoSaveSpy = jest.spyOn(autoSaveManager, '_performAutoSave')
        .mockResolvedValue();
      
      autoSaveManager.updateContent('新內容', { immediate: true });
      
      expect(performAutoSaveSpy).toHaveBeenCalled();
    });
  });

  describe('save 方法', () => {
    beforeEach(async () => {
      await autoSaveManager.setCurrentNote('test-note', '測試內容');
      autoSaveManager.updateContent('修改後的內容');
    });

    test('應該執行手動儲存', async () => {
      mockStorageManager.getNote.mockResolvedValue({
        id: 'test-note',
        content: '測試內容',
        updatedAt: '2023-01-01T00:00:00Z'
      });

      const result = await autoSaveManager.save();

      expect(result).toBe(true);
      expect(autoSaveManager.isDirty).toBe(false);
      expect(autoSaveManager.stats.manualSaveCount).toBe(1);
      expect(mockStorageManager.updateNote).toHaveBeenCalled();
    });

    test('沒有當前筆記時應該返回 false', async () => {
      autoSaveManager.currentNoteId = null;
      
      const result = await autoSaveManager.save();
      
      expect(result).toBe(false);
    });

    test('儲存失敗時應該處理錯誤', async () => {
      mockStorageManager.getNote.mockRejectedValue(new Error('儲存失敗'));
      
      const result = await autoSaveManager.save();
      
      expect(result).toBe(false);
      expect(autoSaveManager.stats.lastSaveError).toBeDefined();
    });
  });

  describe('自動儲存功能', () => {
    beforeEach(async () => {
      await autoSaveManager.setCurrentNote('test-note', '測試內容');
    });

    test('啟用自動儲存應該設定計時器', () => {
      autoSaveManager.enable();
      
      expect(autoSaveManager.options.enabled).toBe(true);
      expect(autoSaveManager.autoSaveTimer).toBeDefined();
    });

    test('停用自動儲存應該清除計時器', () => {
      autoSaveManager.enable();
      autoSaveManager.disable();
      
      expect(autoSaveManager.options.enabled).toBe(false);
      expect(autoSaveManager.autoSaveTimer).toBeNull();
    });

    test('自動儲存間隔應該觸發儲存', async () => {
      await autoSaveManager.setCurrentNote('test-note', '原始內容');
      autoSaveManager.enable();
      autoSaveManager.updateContent('新內容');
      
      const debouncedSaveSpy = jest.spyOn(autoSaveManager, 'debouncedSave')
        .mockImplementation();

      // 快進時間
      jest.advanceTimersByTime(1000);

      expect(debouncedSaveSpy).toHaveBeenCalled();
    });

    test('沒有變更時不應該觸發自動儲存', async () => {
      autoSaveManager.enable();
      
      const performAutoSaveSpy = jest.spyOn(autoSaveManager, '_performAutoSave')
        .mockResolvedValue();

      jest.advanceTimersByTime(1000);

      expect(performAutoSaveSpy).not.toHaveBeenCalled();
    });
  });

  describe('版本控制功能', () => {
    beforeEach(async () => {
      await autoSaveManager.setCurrentNote('test-note', '測試內容');
    });

    test('應該檢查是否需要建立版本', () => {
      // 沒有版本時間，應該建立版本
      expect(autoSaveManager._shouldCreateVersion()).toBe(true);
      
      // 設定最近的版本時間
      autoSaveManager.lastVersionTime = Date.now();
      expect(autoSaveManager._shouldCreateVersion()).toBe(false);
      
      // 超過間隔時間後，應該建立版本
      autoSaveManager.lastVersionTime = Date.now() - 400000; // 超過 5 分鐘
      expect(autoSaveManager._shouldCreateVersion()).toBe(true);
    });

    test('應該建立版本', async () => {
      const noteId = 'test-note';
      const content = '版本測試內容';
      
      const result = await autoSaveManager._createVersion(noteId, content);
      
      expect(result).toBe(true);
      expect(autoSaveManager.stats.versionCount).toBe(1);
      expect(autoSaveManager.versionHistory.get(noteId)).toHaveLength(1);
      expect(fs.writeFile).toHaveBeenCalled();
    });

    test('停用版本控制時不應該建立版本', async () => {
      autoSaveManager.options.enableVersioning = false;
      
      const result = await autoSaveManager._createVersion('test-note', '內容');
      
      expect(result).toBe(false);
    });

    test('應該限制版本數量', async () => {
      autoSaveManager.options.maxVersions = 2;
      const noteId = 'test-note';
      
      // 建立 3 個版本
      await autoSaveManager._createVersion(noteId, '內容 1');
      await autoSaveManager._createVersion(noteId, '內容 2');
      await autoSaveManager._createVersion(noteId, '內容 3');
      
      const versions = autoSaveManager.versionHistory.get(noteId);
      expect(versions).toHaveLength(2);
    });

    test('應該取得版本歷史', () => {
      const noteId = 'test-note';
      const versions = [
        { id: 'v1', content: '版本 1' },
        { id: 'v2', content: '版本 2' }
      ];
      
      autoSaveManager.versionHistory.set(noteId, versions);
      
      const history = autoSaveManager.getVersionHistory(noteId);
      expect(history).toEqual(versions);
    });

    test('應該取得特定版本', async () => {
      const versionData = {
        id: 'v1',
        content: '版本內容',
        timestamp: '2023-01-01T00:00:00Z'
      };
      
      fs.readFile.mockResolvedValue(JSON.stringify(versionData));
      
      const version = await autoSaveManager.getVersion('test-note', 'v1');
      
      expect(version).toEqual(versionData);
    });

    test('應該恢復版本', async () => {
      const versionData = {
        id: 'v1',
        content: '舊版本內容',
        timestamp: '2023-01-01T00:00:00Z'
      };
      
      fs.readFile.mockResolvedValue(JSON.stringify(versionData));
      const updateContentSpy = jest.spyOn(autoSaveManager, 'updateContent')
        .mockImplementation();
      
      const result = await autoSaveManager.restoreVersion('test-note', 'v1');
      
      expect(result).toBe(true);
      expect(updateContentSpy).toHaveBeenCalledWith('舊版本內容', { immediate: true });
    });

    test('應該刪除版本', async () => {
      const noteId = 'test-note';
      const versions = [
        { id: 'v1', content: '版本 1' },
        { id: 'v2', content: '版本 2' }
      ];
      
      autoSaveManager.versionHistory.set(noteId, [...versions]);
      
      const result = await autoSaveManager.deleteVersion(noteId, 'v1');
      
      expect(result).toBe(true);
      expect(autoSaveManager.versionHistory.get(noteId)).toHaveLength(1);
      expect(fs.unlink).toHaveBeenCalled();
    });
  });

  describe('衝突檢測和解決', () => {
    beforeEach(async () => {
      await autoSaveManager.setCurrentNote('test-note', '原始內容');
    });

    test('應該檢測衝突', async () => {
      const noteId = 'test-note';
      const content = '修改後內容';
      
      mockStorageManager.getNote.mockResolvedValue({
        id: noteId,
        content: '其他修改',
        updatedAt: new Date(Date.now() - 1000).toISOString() // 1 秒前
      });
      
      const result = await autoSaveManager._checkConflict(noteId, content);
      
      expect(result.hasConflict).toBe(true);
      expect(result.savedContent).toBe('其他修改');
      expect(result.currentContent).toBe(content);
    });

    test('沒有衝突時應該返回正常', async () => {
      const noteId = 'test-note';
      const content = '相同內容';
      
      mockStorageManager.getNote.mockResolvedValue({
        id: noteId,
        content: '相同內容',
        updatedAt: new Date().toISOString()
      });
      
      const result = await autoSaveManager._checkConflict(noteId, content);
      
      expect(result.hasConflict).toBe(false);
    });

    test('自動解決衝突應該使用當前內容', () => {
      const conflictData = {
        savedContent: '儲存的內容',
        currentContent: '當前內容'
      };
      
      const result = autoSaveManager._autoResolveConflict(conflictData);
      
      expect(result.resolved).toBe(true);
      expect(result.strategy).toBe('use_current');
    });

    test('手動解決衝突應該要求手動處理', () => {
      const conflictData = {
        savedContent: '儲存的內容',
        currentContent: '當前內容'
      };
      
      const result = autoSaveManager._manualResolveConflict(conflictData);
      
      expect(result.resolved).toBe(false);
      expect(result.requiresManualResolution).toBe(true);
    });
  });

  describe('輔助方法', () => {
    test('應該生成版本 ID', () => {
      const versionId = autoSaveManager._generateVersionId();
      
      expect(versionId).toMatch(/^v_\d+_[a-z0-9]+$/);
    });

    test('應該生成內容雜湊', () => {
      const content = '測試內容';
      const hash = autoSaveManager._generateContentHash(content);
      
      expect(typeof hash).toBe('string');
      expect(hash).toHaveLength(32); // MD5 雜湊長度
    });

    test('相同內容應該生成相同雜湊', () => {
      const content = '測試內容';
      const hash1 = autoSaveManager._generateContentHash(content);
      const hash2 = autoSaveManager._generateContentHash(content);
      
      expect(hash1).toBe(hash2);
    });

    test('不同內容應該生成不同雜湊', () => {
      const hash1 = autoSaveManager._generateContentHash('內容 1');
      const hash2 = autoSaveManager._generateContentHash('內容 2');
      
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('選項和配置', () => {
    test('updateOptions 應該更新選項', () => {
      const newOptions = {
        interval: 5000,
        maxVersions: 100,
        conflictResolution: 'auto'
      };
      
      autoSaveManager.updateOptions(newOptions);
      
      expect(autoSaveManager.options.interval).toBe(5000);
      expect(autoSaveManager.options.maxVersions).toBe(100);
      expect(autoSaveManager.options.conflictResolution).toBe('auto');
    });

    test('更新延遲選項應該重新建立防抖函式', () => {
      const originalDebounced = autoSaveManager.debouncedSave;
      
      autoSaveManager.updateOptions({ delay: 500 });
      
      expect(autoSaveManager.debouncedSave).not.toBe(originalDebounced);
    });

    test('更新間隔選項應該重新啟動自動儲存', () => {
      autoSaveManager.enable();
      const originalTimer = autoSaveManager.autoSaveTimer;
      
      autoSaveManager.updateOptions({ interval: 2000 });
      
      expect(autoSaveManager.autoSaveTimer).not.toBe(originalTimer);
    });
  });

  describe('統計和狀態', () => {
    test('getStats 應該返回正確的統計資訊', async () => {
      await autoSaveManager.setCurrentNote('test-note', '內容');
      autoSaveManager.updateContent('新內容');
      autoSaveManager.stats.autoSaveCount = 5;
      autoSaveManager.stats.manualSaveCount = 2;
      
      const stats = autoSaveManager.getStats();
      
      expect(stats.isDirty).toBe(true);
      expect(stats.currentNoteId).toBe('test-note');
      expect(stats.autoSaveCount).toBe(5);
      expect(stats.manualSaveCount).toBe(2);
      expect(stats.cacheSize).toBe(1);
    });

    test('forceSync 應該強制儲存變更', async () => {
      await autoSaveManager.setCurrentNote('test-note', '內容');
      autoSaveManager.updateContent('新內容');
      
      const performAutoSaveSpy = jest.spyOn(autoSaveManager, '_performAutoSave')
        .mockResolvedValue();
      
      const result = await autoSaveManager.forceSync();
      
      expect(result).toBe(true);
      expect(performAutoSaveSpy).toHaveBeenCalled();
    });
  });

  describe('載入和初始化', () => {
    test('應該載入版本歷史', async () => {
      fs.readdir.mockResolvedValue(['note1', 'note2']);
      
      const loadNoteVersionsSpy = jest.spyOn(autoSaveManager, '_loadNoteVersions')
        .mockResolvedValue();
      
      await autoSaveManager._loadVersionHistory();
      
      expect(loadNoteVersionsSpy).toHaveBeenCalledTimes(2);
      expect(loadNoteVersionsSpy).toHaveBeenCalledWith('note1');
      expect(loadNoteVersionsSpy).toHaveBeenCalledWith('note2');
    });

    test('應該載入特定筆記的版本', async () => {
      const versionData = {
        id: 'v1',
        content: '內容',
        timestamp: '2023-01-01T00:00:00Z'
      };
      
      fs.readdir.mockResolvedValue(['v1.json']);
      fs.readFile.mockResolvedValue(JSON.stringify(versionData));
      
      await autoSaveManager._loadNoteVersions('test-note');
      
      const versions = autoSaveManager.versionHistory.get('test-note');
      expect(versions).toHaveLength(1);
      expect(versions[0]).toEqual(versionData);
    });
  });

  describe('事件處理', () => {
    test('內容變化應該觸發版本檢查', () => {
      const throttledVersionSaveSpy = jest.spyOn(autoSaveManager, 'throttledVersionSave')
        .mockImplementation();
      
      autoSaveManager.lastVersionTime = Date.now() - 400000; // 超過間隔
      
      autoSaveManager._handleContentChange({
        noteId: 'test-note',
        content: '新內容'
      });
      
      expect(throttledVersionSaveSpy).toHaveBeenCalled();
    });

    test('筆記切換應該儲存當前筆記', async () => {
      await autoSaveManager.setCurrentNote('note-1', '內容 1');
      autoSaveManager.isDirty = true;
      
      const performAutoSaveSpy = jest.spyOn(autoSaveManager, '_performAutoSave')
        .mockResolvedValue();
      
      await autoSaveManager._handleNoteChange({ noteId: 'note-2' });
      
      expect(performAutoSaveSpy).toHaveBeenCalled();
    });
  });

  describe('銷毀和清理', () => {
    test('destroy 應該清理所有資源', () => {
      autoSaveManager.enable();
      autoSaveManager.contentCache.set('test', 'content');
      autoSaveManager.versionHistory.set('test', []);
      
      const removeAllListenersSpy = jest.spyOn(autoSaveManager, 'removeAllListeners');
      
      autoSaveManager.destroy();
      
      expect(autoSaveManager.autoSaveTimer).toBeNull();
      expect(autoSaveManager.contentCache.size).toBe(0);
      expect(autoSaveManager.versionHistory.size).toBe(0);
      expect(removeAllListenersSpy).toHaveBeenCalled();
    });
  });
});