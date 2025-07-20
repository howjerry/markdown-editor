/**
 * MigrationManager 類別單元測試
 * 測試資料遷移和版本轉換功能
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

const MigrationManager = require('../../../src/main/data/migration-manager');

describe('MigrationManager 類別測試', () => {
  let migrationManager;
  let mockStorageManager;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // 重置所有 mock
    Object.values(mockFs.promises).forEach(mock => mock.mockReset());
    mockFs.existsSync.mockReset();
    
    // 模擬 StorageManager
    mockStorageManager = {
      baseDir: '/home/test/MarkdownEditor',
      notesDir: '/home/test/MarkdownEditor/notes',
      configDir: '/home/test/MarkdownEditor/config',
      backupsDir: '/home/test/MarkdownEditor/backups',
      getAllNotes: jest.fn(),
      saveSettings: jest.fn(),
      loadSettings: jest.fn(),
      createNote: jest.fn(),
      getStorageStats: jest.fn()
    };
    
    migrationManager = new MigrationManager(mockStorageManager);
  });

  describe('建構函式', () => {
    test('應該正確初始化', () => {
      expect(migrationManager.storageManager).toBe(mockStorageManager);
      expect(migrationManager.migrationStatus.isRunning).toBe(false);
      expect(migrationManager.supportedVersions).toContain('0.9.0');
      expect(migrationManager.supportedVersions).toContain('1.0.0');
      expect(migrationManager.migrationSteps).toHaveLength(7);
    });
  });

  describe('checkMigrationNeeded 方法', () => {
    test('新安裝無需遷移', async () => {
      mockFs.existsSync.mockReturnValue(false);
      
      const result = await migrationManager.checkMigrationNeeded();
      
      expect(result.migrationNeeded).toBe(false);
      expect(result.strategy).toBe('none');
      expect(result.currentVersion).toBe('1.0.0');
      expect(result.hasLegacyData).toBe(false);
      expect(result.hasFileSystemData).toBe(false);
    });

    test('存在舊版資料需要完整遷移', async () => {
      // 重置 mock 確保正確的調用次序
      mockFs.existsSync.mockReset();
      mockFs.existsSync
        .mockReturnValueOnce(false) // version.json 不存在 (getCurrentVersion)
        .mockReturnValueOnce(true)  // legacy_data.json 存在 (hasLegacyLocalStorageData)
        .mockReturnValueOnce(false) // notes 目錄不存在 (hasFileSystemData)
        .mockReturnValueOnce(false); // config 目錄不存在 (hasFileSystemData)
      
      const result = await migrationManager.checkMigrationNeeded();
      
      expect(result.migrationNeeded).toBe(true);
      expect(result.strategy).toBe('full_migration');
      expect(result.currentVersion).toBe('0.9.0');
      expect(result.hasLegacyData).toBe(true);
      expect(result.hasFileSystemData).toBe(false);
    });

    test('同時存在新舊資料需要合併遷移', async () => {
      // 重置 mock 確保正確的調用次序
      mockFs.existsSync.mockReset();
      mockFs.existsSync
        .mockReturnValueOnce(false) // version.json 不存在 (getCurrentVersion)
        .mockReturnValueOnce(true)  // legacy_data.json 存在 (hasLegacyLocalStorageData)
        .mockReturnValueOnce(true)  // notes 目錄存在 (hasFileSystemData)
        .mockReturnValueOnce(true); // config 目錄存在 (hasFileSystemData)
      
      const result = await migrationManager.checkMigrationNeeded();
      
      expect(result.migrationNeeded).toBe(true);
      expect(result.strategy).toBe('merge_migration');
      expect(result.hasLegacyData).toBe(true);
      expect(result.hasFileSystemData).toBe(true);
    });

    test('版本過舊需要版本更新', async () => {
      mockFs.existsSync
        .mockReturnValueOnce(true)   // version.json 存在
        .mockReturnValueOnce(false)  // legacy_data.json 不存在
        .mockReturnValueOnce(true)   // notes 目錄存在
        .mockReturnValueOnce(true);  // config 目錄存在
      
      mockFs.promises.readFile.mockResolvedValue('{"version":"0.9.0"}');
      
      const result = await migrationManager.checkMigrationNeeded();
      
      expect(result.migrationNeeded).toBe(true);
      expect(result.strategy).toBe('version_update');
      expect(result.currentVersion).toBe('0.9.0');
    });
  });

  describe('performMigration 方法', () => {
    test('應該成功執行完整遷移', async () => {
      // 模擬需要完整遷移
      mockFs.existsSync
        .mockReturnValueOnce(false) // version.json 不存在
        .mockReturnValueOnce(true)  // legacy_data.json 存在
        .mockReturnValueOnce(false) // notes 目錄不存在
        .mockReturnValueOnce(false) // config 目錄不存在
        .mockReturnValue(true);     // 其他檔案存在檢查

      // 模擬成功的遷移步驟
      mockFs.promises.mkdir.mockResolvedValue();
      mockFs.promises.writeFile.mockResolvedValue();
      mockFs.promises.readFile
        .mockResolvedValueOnce('{"settings":{"theme":"dark"},"notes":[{"id":"1","title":"Test","content":"Content"}]}')
        .mockResolvedValueOnce('{"version":"1.0.0"}');
      
      mockStorageManager.saveSettings.mockResolvedValue();
      mockStorageManager.createNote.mockResolvedValue();
      mockStorageManager.getStorageStats.mockResolvedValue({
        totalNotes: 1,
        cacheSize: 1,
        isReady: true
      });
      mockStorageManager.getAllNotes.mockResolvedValue([
        { id: '1', title: 'Test', content: 'Content', tags: [], createdAt: '2023-01-01', updatedAt: '2023-01-01', metadata: {} }
      ]);
      mockStorageManager.loadSettings.mockResolvedValue({
        theme: 'dark',
        fontSize: 16,
        fontFamily: 'Arial',
        autoSave: true,
        autoSaveInterval: 1000
      });

      const result = await migrationManager.performMigration();

      expect(result.success).toBe(true);
      expect(result.strategy).toBe('full_migration');
      expect(mockStorageManager.saveSettings).toHaveBeenCalled();
      expect(mockStorageManager.createNote).toHaveBeenCalled();
    });

    test('無需遷移時應該返回成功', async () => {
      mockFs.existsSync.mockReturnValue(false);
      
      const result = await migrationManager.performMigration();
      
      expect(result.success).toBe(true);
      expect(result.message).toBe('無需進行資料遷移');
    });

    test('遷移進行中時應該拋出錯誤', async () => {
      migrationManager.migrationStatus.isRunning = true;
      
      await expect(migrationManager.performMigration()).rejects.toThrow('遷移正在進行中');
    });

    test('遷移失敗時應該記錄錯誤', async () => {
      mockFs.existsSync
        .mockReturnValueOnce(false) // version.json 不存在
        .mockReturnValueOnce(true)  // legacy_data.json 存在
        .mockReturnValueOnce(false) // notes 目錄不存在
        .mockReturnValueOnce(false) // config 目錄不存在
        .mockReturnValue(false);    // 其他檔案不存在

      mockFs.promises.mkdir.mockRejectedValue(new Error('建立目錄失敗'));

      await expect(migrationManager.performMigration()).rejects.toThrow();
      
      expect(migrationManager.migrationStatus.errors).toHaveLength(1);
      expect(migrationManager.migrationStatus.isRunning).toBe(false);
    });
  });

  describe('版本相關方法', () => {
    test('getCurrentVersion 應該從檔案讀取版本', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.promises.readFile.mockResolvedValue('{"version":"1.0.0"}');
      
      const version = await migrationManager.getCurrentVersion();
      
      expect(version).toBe('1.0.0');
    });

    test('版本檔案不存在時應該檢查舊版資料', async () => {
      mockFs.existsSync
        .mockReturnValueOnce(false) // version.json 不存在
        .mockReturnValueOnce(true); // legacy_data.json 存在
      
      const version = await migrationManager.getCurrentVersion();
      
      expect(version).toBe('0.9.0');
    });

    test('無任何資料時應該返回預設版本', async () => {
      mockFs.existsSync.mockReturnValue(false);
      
      const version = await migrationManager.getCurrentVersion();
      
      expect(version).toBe('1.0.0');
    });

    test('isVersionCompatible 應該檢查版本相容性', () => {
      expect(migrationManager.isVersionCompatible('1.0.0', '1.0.0')).toBe(true);
      expect(migrationManager.isVersionCompatible('0.9.0', '1.0.0')).toBe(true);
      expect(migrationManager.isVersionCompatible('0.8.0', '1.0.0')).toBe(false);
    });
  });

  describe('資料轉換方法', () => {
    test('convertLegacySettings 應該正確轉換設定', () => {
      const legacySettings = {
        theme: 'dark',
        fontSize: 18,
        customProperty: 'value'
      };
      
      const converted = migrationManager.convertLegacySettings(legacySettings);
      
      expect(converted.theme).toBe('dark');
      expect(converted.fontSize).toBe(18);
      expect(converted.autoSave).toBe(true); // 預設值
      expect(converted).toHaveProperty('fontFamily');
      expect(converted).toHaveProperty('autoSaveInterval');
    });

    test('convertLegacyNote 應該正確轉換筆記', () => {
      const legacyNote = {
        id: 'test-id',
        title: '測試筆記',
        content: '測試內容',
        tags: ['test'],
        metadata: { wordCount: 10 }
      };
      
      const converted = migrationManager.convertLegacyNote(legacyNote);
      
      expect(converted.id).toBe('test-id');
      expect(converted.title).toBe('測試筆記');
      expect(converted.content).toBe('測試內容');
      expect(converted.tags).toEqual(['test']);
      expect(converted.metadata.wordCount).toBe(10);
      expect(converted).toHaveProperty('createdAt');
      expect(converted).toHaveProperty('updatedAt');
    });

    test('convertLegacyNote 應該處理不完整的舊版筆記', () => {
      const incompleteNote = {
        title: '只有標題'
      };
      
      const converted = migrationManager.convertLegacyNote(incompleteNote);
      
      expect(converted.title).toBe('只有標題');
      expect(converted.content).toBe('');
      expect(Array.isArray(converted.tags)).toBe(true);
      expect(converted).toHaveProperty('id');
      expect(converted).toHaveProperty('createdAt');
      expect(converted).toHaveProperty('metadata');
    });
  });

  describe('遷移步驟方法', () => {
    test('checkVersion 應該返回版本資訊', async () => {
      mockFs.existsSync.mockReturnValue(false);
      
      const result = await migrationManager.checkVersion('full_migration', {});
      
      expect(result).toHaveProperty('currentVersion');
      expect(result).toHaveProperty('targetVersion');
      expect(result).toHaveProperty('compatible');
    });

    test('backupExistingData 應該建立備份', async () => {
      mockFs.promises.mkdir.mockResolvedValue();
      mockFs.promises.writeFile.mockResolvedValue();
      mockFs.existsSync.mockReturnValue(false);
      
      const result = await migrationManager.backupExistingData('full_migration', {});
      
      expect(result).toHaveProperty('backupPath');
      expect(result).toHaveProperty('backupSize');
      expect(mockFs.promises.mkdir).toHaveBeenCalled();
      expect(mockFs.promises.writeFile).toHaveBeenCalled();
    });

    test('migrateSettings 應該遷移設定', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.promises.readFile.mockResolvedValue('{"settings":{"theme":"dark"}}');
      mockStorageManager.saveSettings.mockResolvedValue();
      
      const result = await migrationManager.migrateSettings('full_migration', {});
      
      expect(result).toHaveProperty('settingsCount');
      expect(mockStorageManager.saveSettings).toHaveBeenCalled();
    });

    test('migrateNotes 應該遷移筆記', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.promises.readFile.mockResolvedValue('{"notes":[{"id":"1","title":"Test"}]}');
      mockStorageManager.createNote.mockResolvedValue();
      
      const result = await migrationManager.migrateNotes('full_migration', {});
      
      expect(result).toHaveProperty('migratedCount');
      expect(result).toHaveProperty('errorCount');
      expect(mockStorageManager.createNote).toHaveBeenCalled();
    });

    test('verifyMigratedData 應該驗證資料', async () => {
      mockStorageManager.getStorageStats.mockResolvedValue({
        totalNotes: 1,
        cacheSize: 1,
        isReady: true
      });
      mockStorageManager.getAllNotes.mockResolvedValue([
        { id: '1', title: 'Test', content: 'Content', tags: [], createdAt: '2023-01-01', updatedAt: '2023-01-01', metadata: {} }
      ]);
      mockStorageManager.loadSettings.mockResolvedValue({
        theme: 'auto',
        fontSize: 16,
        fontFamily: 'Arial',
        autoSave: true,
        autoSaveInterval: 1000
      });
      
      const result = await migrationManager.verifyMigratedData('full_migration', {});
      
      expect(result).toHaveProperty('totalNotes');
      expect(result).toHaveProperty('validNotes');
      expect(result).toHaveProperty('settingsValid');
      expect(result.settingsValid).toBe(true);
    });

    test('cleanupOldData 應該清理舊資料', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.promises.unlink.mockResolvedValue();
      
      const result = await migrationManager.cleanupOldData('full_migration', {});
      
      expect(result.cleaned).toBe(true);
      expect(result).toHaveProperty('cleanedItems');
      expect(mockFs.promises.unlink).toHaveBeenCalled();
    });

    test('cleanupOldData 保留舊資料選項', async () => {
      const result = await migrationManager.cleanupOldData('full_migration', { keepOldData: true });
      
      expect(result.cleaned).toBe(false);
      expect(result.reason).toBe('user_choice');
    });

    test('updateVersion 應該更新版本資訊', async () => {
      mockFs.existsSync.mockReturnValue(false);
      mockFs.promises.writeFile.mockResolvedValue();
      
      const result = await migrationManager.updateVersion('full_migration', {});
      
      expect(result).toHaveProperty('version');
      expect(result).toHaveProperty('migrationDate');
      expect(result).toHaveProperty('strategy');
      expect(mockFs.promises.writeFile).toHaveBeenCalled();
    });
  });

  describe('工具方法', () => {
    test('getMigrationStatus 應該返回狀態副本', () => {
      const status = migrationManager.getMigrationStatus();
      
      expect(status).toHaveProperty('isRunning');
      expect(status).toHaveProperty('completedSteps');
      expect(status).toHaveProperty('totalSteps');
      expect(status).not.toBe(migrationManager.migrationStatus); // 應該是副本
    });

    test('getMigrationProgress 應該計算正確的百分比', () => {
      migrationManager.migrationStatus.totalSteps = 10;
      migrationManager.migrationStatus.completedSteps = 3;
      
      const progress = migrationManager.getMigrationProgress();
      
      expect(progress).toBe(30);
    });

    test('getMigrationProgress 應該處理零除法', () => {
      migrationManager.migrationStatus.totalSteps = 0;
      migrationManager.migrationStatus.completedSteps = 0;
      
      const progress = migrationManager.getMigrationProgress();
      
      expect(progress).toBe(0);
    });

    test('estimateMigrationTime 應該返回預估時間', () => {
      expect(migrationManager.estimateMigrationTime('none')).toBe(0);
      expect(migrationManager.estimateMigrationTime('version_update')).toBe(5000);
      expect(migrationManager.estimateMigrationTime('full_migration')).toBe(30000);
      expect(migrationManager.estimateMigrationTime('merge_migration')).toBe(45000);
      expect(migrationManager.estimateMigrationTime('unknown')).toBe(30000);
    });

    test('isStepCritical 應該識別關鍵步驟', () => {
      expect(migrationManager.isStepCritical('check_version')).toBe(true);
      expect(migrationManager.isStepCritical('backup_data')).toBe(true);
      expect(migrationManager.isStepCritical('migrate_notes')).toBe(true);
      expect(migrationManager.isStepCritical('cleanup')).toBe(false);
    });
  });

  describe('錯誤處理', () => {
    test('extractLegacyData 應該處理檔案不存在', async () => {
      mockFs.existsSync.mockReturnValue(false);
      
      const result = await migrationManager.extractLegacyData();
      
      expect(result).toBeNull();
    });

    test('extractLegacyData 應該處理 JSON 解析錯誤', async () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.promises.readFile.mockResolvedValue('invalid json');
      
      const result = await migrationManager.extractLegacyData();
      
      expect(result).toBeNull();
    });

    test('extractFileSystemData 應該處理讀取錯誤', async () => {
      mockStorageManager.getAllNotes.mockRejectedValue(new Error('讀取失敗'));
      
      const result = await migrationManager.extractFileSystemData();
      
      expect(result).toBeNull();
    });
  });
});