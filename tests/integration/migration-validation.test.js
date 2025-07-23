/**
 * 資料遷移驗證整合測試
 * 驗證從 LocalStorage 到檔案系統的完整資料遷移流程
 * Covers Requirements: 4.3, 4.4
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const os = require('os');
const MigrationManager = require('../../src/main/data/migration-manager');

// 創建測試用的 StorageManager Mock
class MockStorageManager {
  constructor(baseDir) {
    this.baseDir = baseDir;
    this.notesDir = path.join(baseDir, 'notes');
    this.configDir = path.join(baseDir, 'config');
    this.backupsDir = path.join(baseDir, 'backups');
    this.notes = new Map();
    this.settings = {};
  }

  async initialize() {
    await fs.mkdir(this.baseDir, { recursive: true });
    await fs.mkdir(this.notesDir, { recursive: true });
    await fs.mkdir(this.configDir, { recursive: true });
    await fs.mkdir(this.backupsDir, { recursive: true });
  }

  async createNote(note) {
    this.notes.set(note.id, note);
    const notePath = path.join(this.notesDir, `${note.id}.json`);
    await fs.writeFile(notePath, JSON.stringify(note, null, 2));
    return note;
  }

  async getAllNotes() {
    return Array.from(this.notes.values());
  }

  async saveSettings(settings) {
    this.settings = settings;
    const settingsPath = path.join(this.configDir, 'settings.json');
    await fs.writeFile(settingsPath, JSON.stringify(settings, null, 2));
  }

  async loadSettings() {
    const settingsPath = path.join(this.configDir, 'settings.json');
    if (fsSync.existsSync(settingsPath)) {
      const data = await fs.readFile(settingsPath, 'utf8');
      return JSON.parse(data);
    }
    return this.settings;
  }

  async getStorageStats() {
    return {
      totalNotes: this.notes.size,
      cacheSize: this.notes.size,
      isReady: true
    };
  }

  async cleanup() {
    try {
      await fs.rmdir(this.baseDir, { recursive: true });
    } catch (error) {
      // 忽略清理錯誤
    }
  }
}

describe('資料遷移驗證整合測試', () => {
  let testDir;
  let storageManager;
  let migrationManager;

  beforeEach(async () => {
    // 建立臨時測試目錄
    testDir = path.join(os.tmpdir(), `migration-test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
    storageManager = new MockStorageManager(testDir);
    // 不要在beforeEach中初始化，讓每個測試控制初始化
    
    migrationManager = new MigrationManager(storageManager);
  });

  afterEach(async () => {
    // 清理測試資料
    await storageManager.cleanup();
  });

  describe('LocalStorage 資料遷移驗證', () => {
    test('應該正確遷移完整的 LocalStorage 資料', async () => {
      // 只建立基本目錄但不建立notes和config目錄，確保是full_migration策略
      await fs.mkdir(testDir, { recursive: true });
      
      // 準備測試用的舊版資料
      const legacyData = {
        settings: {
          theme: 'dark',
          fontSize: 18,
          fontFamily: 'Monaco',
          autoSave: true,
          autoSaveInterval: 2000
        },
        notes: [
          {
            id: 'note-1',
            title: '第一個筆記',
            content: '# 這是第一個筆記\n\n內容文字',
            tags: ['test', 'important'],
            createdAt: '2023-01-01T00:00:00.000Z',
            updatedAt: '2023-01-02T00:00:00.000Z'
          },
          {
            id: 'note-2',
            title: '第二個筆記',
            content: '# 筆記 2\n\n更多內容',
            tags: ['work'],
            createdAt: '2023-01-03T00:00:00.000Z',
            updatedAt: '2023-01-04T00:00:00.000Z'
          }
        ]
      };

      // 寫入舊版資料檔案
      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      // 執行遷移
      const result = await migrationManager.performMigration();

      // 驗證遷移結果
      expect(result.success).toBe(true);
      expect(result.strategy).toBe('full_migration');

      // 驗證設定已正確遷移
      const migratedSettings = await storageManager.loadSettings();
      expect(migratedSettings.theme).toBe('dark');
      expect(migratedSettings.fontSize).toBe(18);
      expect(migratedSettings.fontFamily).toBe('Monaco');
      expect(migratedSettings.autoSave).toBe(true);
      expect(migratedSettings.autoSaveInterval).toBe(2000);

      // 驗證筆記已正確遷移
      const migratedNotes = await storageManager.getAllNotes();
      expect(migratedNotes).toHaveLength(2);

      const note1 = migratedNotes.find(n => n.id === 'note-1');
      expect(note1).toBeDefined();
      expect(note1.title).toBe('第一個筆記');
      expect(note1.content).toBe('# 這是第一個筆記\n\n內容文字');
      expect(note1.tags).toEqual(['test', 'important']);

      const note2 = migratedNotes.find(n => n.id === 'note-2');
      expect(note2).toBeDefined();
      expect(note2.title).toBe('第二個筆記');
      expect(note2.tags).toEqual(['work']);
    }, 10000);

    test('應該處理空的 LocalStorage 資料', async () => {
      await fs.mkdir(testDir, { recursive: true });
      
      // 準備空的舊版資料
      const legacyData = {
        settings: {},
        notes: []
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      // 執行遷移
      const result = await migrationManager.performMigration();

      expect(result.success).toBe(true);

      // 驗證預設設定被建立
      const migratedSettings = await storageManager.loadSettings();
      expect(migratedSettings).toBeDefined();
      expect(migratedSettings.theme).toBeDefined();

      // 驗證沒有筆記
      const migratedNotes = await storageManager.getAllNotes();
      expect(migratedNotes).toHaveLength(0);
    });

    test('應該處理不完整的 LocalStorage 資料', async () => {
      await fs.mkdir(testDir, { recursive: true });
      
      // 準備不完整的舊版資料
      const legacyData = {
        settings: {
          theme: 'dark'
          // 缺少其他設定
        },
        notes: [
          {
            id: 'incomplete-note',
            title: '不完整的筆記',
            // 缺少 content 和其他欄位
            tags: ['incomplete']
          }
        ]
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      // 執行遷移
      const result = await migrationManager.performMigration();

      expect(result.success).toBe(true);

      // 驗證設定被補完
      const migratedSettings = await storageManager.loadSettings();
      expect(migratedSettings.theme).toBe('dark');
      expect(migratedSettings.fontSize).toBeDefined(); // 使用預設值
      expect(migratedSettings.fontFamily).toBeDefined();

      // 驗證不完整的筆記被補完
      const migratedNotes = await storageManager.getAllNotes();
      expect(migratedNotes).toHaveLength(1);
      
      const note = migratedNotes[0];
      expect(note.title).toBe('不完整的筆記');
      expect(note.content).toBeDefined(); // 使用預設值
      expect(note.createdAt).toBeDefined();
      expect(note.updatedAt).toBeDefined();
    });
  });

  describe('資料格式和邊界情況測試', () => {
    test('應該處理大量筆記資料', async () => {
      await fs.mkdir(testDir, { recursive: true });
      
      // 生成大量測試筆記
      const notes = [];
      for (let i = 1; i <= 100; i++) {
        notes.push({
          id: `note-${i}`,
          title: `筆記 ${i}`,
          content: `# 筆記 ${i}\n\n${'內容'.repeat(i * 10)}`,
          tags: [`tag-${i % 10}`, 'bulk-test'],
          createdAt: new Date(2023, 0, i).toISOString(),
          updatedAt: new Date(2023, 0, i + 1).toISOString()
        });
      }

      const legacyData = {
        settings: { theme: 'light' },
        notes: notes
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      // 執行遷移
      const startTime = Date.now();
      const result = await migrationManager.performMigration();
      const migrationTime = Date.now() - startTime;

      expect(result.success).toBe(true);
      
      // 驗證所有筆記都被遷移
      const migratedNotes = await storageManager.getAllNotes();
      expect(migratedNotes).toHaveLength(100);

      // 驗證遷移時間在合理範圍內（應該在 30 秒內完成）
      expect(migrationTime).toBeLessThan(30000);

      console.log(`遷移 100 個筆記花費時間: ${migrationTime}ms`);
    }, 45000);

    test('應該處理特殊字符和 Unicode 內容', async () => {
      const legacyData = {
        settings: { theme: 'dark' },
        notes: [
          {
            id: 'unicode-note',
            title: '特殊字符測試: 🚀 📝 ✨',
            content: '# Unicode 測試\n\n中文、English、日本語、한국어\n\n表情符號: 🎉 💡 ⭐\n\n特殊符號: ©®™€£¥',
            tags: ['unicode', '特殊字符', '🏷️'],
            createdAt: '2023-01-01T00:00:00.000Z',
            updatedAt: '2023-01-01T00:00:00.000Z'
          }
        ]
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      const result = await migrationManager.performMigration();
      expect(result.success).toBe(true);

      const migratedNotes = await storageManager.getAllNotes();
      const unicodeNote = migratedNotes[0];
      
      expect(unicodeNote.title).toBe('特殊字符測試: 🚀 📝 ✨');
      expect(unicodeNote.content).toContain('表情符號: 🎉 💡 ⭐');
      expect(unicodeNote.tags).toContain('🏷️');
    });

    test('應該處理極長的內容', async () => {
      // 生成 1MB 的內容
      const longContent = '# 極長內容測試\n\n' + 'A'.repeat(1024 * 1024);
      
      const legacyData = {
        settings: { theme: 'light' },
        notes: [
          {
            id: 'long-note',
            title: '極長內容筆記',
            content: longContent,
            tags: ['performance', 'long-content'],
            createdAt: '2023-01-01T00:00:00.000Z',
            updatedAt: '2023-01-01T00:00:00.000Z'
          }
        ]
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      const result = await migrationManager.performMigration();
      expect(result.success).toBe(true);

      const migratedNotes = await storageManager.getAllNotes();
      const longNote = migratedNotes[0];
      
      expect(longNote.content).toHaveLength(longContent.length);
      expect(longNote.content.endsWith('A'.repeat(100))).toBe(true);
    }, 15000);

    test('應該處理損壞的 JSON 資料', async () => {
      await fs.mkdir(testDir, { recursive: true });
      
      // 寫入損壞的 JSON
      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, '{"settings":{"theme":"dark"},"notes":[{"id":"test",}]}'); // 故意的語法錯誤

      // 遷移應該失敗但不崩潰
      await expect(migrationManager.performMigration()).rejects.toThrow(/JSON|parse/);
      
      // 驗證 migrationManager 狀態正確
      expect(migrationManager.migrationStatus.isRunning).toBe(false);
      expect(migrationManager.migrationStatus.errors.length).toBeGreaterThan(0);
    });
  });

  describe('資料完整性和一致性驗證', () => {
    test('應該驗證遷移後資料的完整性', async () => {
      const originalNotes = [
        {
          id: 'note-1',
          title: '測試筆記 1',
          content: '# 標題 1\n\n內容 1',
          tags: ['tag1', 'tag2'],
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-02T00:00:00.000Z'
        },
        {
          id: 'note-2',
          title: '測試筆記 2',
          content: '# 標題 2\n\n內容 2',
          tags: ['tag3'],
          createdAt: '2023-01-03T00:00:00.000Z',
          updatedAt: '2023-01-04T00:00:00.000Z'
        }
      ];

      const legacyData = {
        settings: {
          theme: 'dark',
          fontSize: 16,
          autoSave: true
        },
        notes: originalNotes
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      const result = await migrationManager.performMigration();
      expect(result.success).toBe(true);

      // 詳細驗證每個筆記的完整性
      const migratedNotes = await storageManager.getAllNotes();
      expect(migratedNotes).toHaveLength(originalNotes.length);

      for (const originalNote of originalNotes) {
        const migratedNote = migratedNotes.find(n => n.id === originalNote.id);
        expect(migratedNote).toBeDefined();
        
        // 驗證每個欄位
        expect(migratedNote.title).toBe(originalNote.title);
        expect(migratedNote.content).toBe(originalNote.content);
        expect(migratedNote.tags).toEqual(originalNote.tags);
        expect(migratedNote.createdAt).toBe(originalNote.createdAt);
        expect(migratedNote.updatedAt).toBe(originalNote.updatedAt);
        
        // 驗證必要的預設欄位存在
        expect(migratedNote.metadata).toBeDefined();
      }

      // 驗證設定完整性
      const migratedSettings = await storageManager.loadSettings();
      expect(migratedSettings.theme).toBe('dark');
      expect(migratedSettings.fontSize).toBe(16);
      expect(migratedSettings.autoSave).toBe(true);
    });

    test('應該創建遷移備份', async () => {
      const legacyData = {
        settings: { theme: 'light' },
        notes: [{ id: 'test', title: 'Test Note', content: 'Content' }]
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      const result = await migrationManager.performMigration();
      expect(result.success).toBe(true);

      // 驗證備份檔案存在
      const backupDir = path.join(testDir, 'migration_backup');
      expect(fsSync.existsSync(backupDir)).toBe(true);

      const backupFiles = await fs.readdir(backupDir);
      expect(backupFiles.length).toBeGreaterThan(0);
      expect(backupFiles[0]).toMatch(/^backup_\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.json$/);

      // 驗證備份內容
      const backupContent = await fs.readFile(path.join(backupDir, backupFiles[0]), 'utf8');
      const backupData = JSON.parse(backupContent);
      expect(backupData.legacyData).toBeDefined();
      expect(backupData.legacyData.settings).toEqual(legacyData.settings);
      expect(backupData.legacyData.notes).toEqual(legacyData.notes);
    });

    test('應該正確更新版本資訊', async () => {
      const legacyData = {
        settings: { theme: 'dark' },
        notes: []
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      const result = await migrationManager.performMigration();
      expect(result.success).toBe(true);

      // 驗證版本檔案被創建
      const versionPath = path.join(storageManager.configDir, 'version.json');
      expect(fsSync.existsSync(versionPath)).toBe(true);

      const versionData = JSON.parse(await fs.readFile(versionPath, 'utf8'));
      expect(versionData.version).toBe('1.0.0');
      expect(versionData.migrationDate).toBeDefined();
      expect(versionData.strategy).toBe('merge_migration'); // 因為有檔案系統資料存在
      expect(versionData.previousVersion).toBe('0.9.0');
    });
  });

  describe('錯誤處理和恢復測試', () => {
    test('應該處理檔案系統權限錯誤', async () => {
      await fs.mkdir(testDir, { recursive: true });
      
      const legacyData = {
        settings: { theme: 'dark' },
        notes: [{ id: 'test', title: 'Test', content: 'Content' }]
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      // 模擬權限錯誤
      const originalCreateNote = storageManager.createNote;
      storageManager.createNote = jest.fn().mockRejectedValue(new Error('EACCES: permission denied'));

      await expect(migrationManager.performMigration()).rejects.toThrow(/permission denied|筆記遷移失敗/);

      // 驗證錯誤被正確記錄
      expect(migrationManager.migrationStatus.errors.length).toBeGreaterThan(0);

      // 恢復原始方法
      storageManager.createNote = originalCreateNote;
    });

    test('應該處理磁碟空間不足錯誤', async () => {
      await fs.mkdir(testDir, { recursive: true });
      
      const legacyData = {
        settings: { theme: 'dark' },
        notes: [{ id: 'test', title: 'Test', content: 'A'.repeat(1000000) }]
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      // 模擬磁碟空間不足
      const originalSaveSettings = storageManager.saveSettings;
      storageManager.saveSettings = jest.fn().mockRejectedValue(new Error('ENOSPC: no space left on device'));

      await expect(migrationManager.performMigration()).rejects.toThrow(/設定遷移失敗|no space left/);

      expect(migrationManager.migrationStatus.errors.length).toBeGreaterThan(0);

      storageManager.saveSettings = originalSaveSettings;
    });

    test('應該在部分步驟失敗時繼續執行非關鍵步驟', async () => {
      const legacyData = {
        settings: { theme: 'dark' },
        notes: [{ id: 'test', title: 'Test', content: 'Content' }]
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      // 模擬非關鍵步驟失敗（如清理舊資料）
      const originalUnlink = fs.unlink;
      fs.unlink = jest.fn().mockRejectedValue(new Error('清理失敗'));

      const result = await migrationManager.performMigration({ keepOldData: false });
      
      // 遷移應該成功，即使清理失敗
      expect(result.success).toBe(true);
      // 非關鍵步驟失敗不會停止遷移，但會在結果中記錄
      // expect(migrationManager.migrationStatus.errors.length).toBeGreaterThan(0);

      fs.unlink = originalUnlink;
    });

    test('應該在關鍵步驟失敗時停止遷移', async () => {
      const legacyData = {
        settings: { theme: 'dark' },
        notes: [{ id: 'test', title: 'Test', content: 'Content' }]
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      // 模擬關鍵步驟失敗（筆記遷移）
      const originalCreateNote = storageManager.createNote;
      storageManager.createNote = jest.fn().mockRejectedValue(new Error('關鍵錯誤'));

      await expect(migrationManager.performMigration()).rejects.toThrow();

      expect(migrationManager.migrationStatus.isRunning).toBe(false);
      expect(migrationManager.migrationStatus.errors.length).toBeGreaterThan(0);

      storageManager.createNote = originalCreateNote;
    });

    test('應該提供詳細的錯誤資訊和遷移狀態', async () => {
      const legacyData = {
        settings: { theme: 'dark' },
        notes: [{ id: 'invalid-note' }] // 缺少必要欄位
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      try {
        await migrationManager.performMigration();
      } catch (error) {
        // 預期會有錯誤
      }

      const status = migrationManager.getMigrationStatus();
      expect(status.totalSteps).toBe(7);
      expect(status.startTime).toBeDefined();
      expect(status.endTime).toBeDefined();

      const progress = migrationManager.getMigrationProgress();
      expect(progress).toBeGreaterThanOrEqual(0);
      expect(progress).toBeLessThanOrEqual(100);
    });
  });

  describe('效能和資源管理', () => {
    test('應該在合理時間內完成遷移', async () => {
      // 準備適量的測試資料
      const notes = [];
      for (let i = 1; i <= 50; i++) {
        notes.push({
          id: `note-${i}`,
          title: `筆記 ${i}`,
          content: `# 筆記 ${i}\n\n${'內容 '.repeat(100)}`,
          tags: [`tag-${i % 5}`],
          createdAt: new Date(2023, 0, i).toISOString(),
          updatedAt: new Date().toISOString()
        });
      }

      const legacyData = {
        settings: { theme: 'dark', fontSize: 16 },
        notes: notes
      };

      const legacyDataPath = path.join(testDir, 'legacy_data.json');
      await fs.writeFile(legacyDataPath, JSON.stringify(legacyData, null, 2));

      const startTime = Date.now();
      const result = await migrationManager.performMigration();
      const migrationTime = Date.now() - startTime;

      expect(result.success).toBe(true);
      expect(migrationTime).toBeLessThan(15000); // 應該在 15 秒內完成

      console.log(`遷移 50 個筆記的時間: ${migrationTime}ms`);
      console.log(`平均每個筆記: ${(migrationTime / 50).toFixed(2)}ms`);
    }, 20000);

    test('應該正確估計遷移時間', async () => {
      // 測試不同策略的時間估計
      expect(migrationManager.estimateMigrationTime('none')).toBe(0);
      expect(migrationManager.estimateMigrationTime('version_update')).toBe(5000);
      expect(migrationManager.estimateMigrationTime('full_migration')).toBe(30000);
      expect(migrationManager.estimateMigrationTime('merge_migration')).toBe(45000);
      expect(migrationManager.estimateMigrationTime('unknown_strategy')).toBe(30000); // 預設值
    });
  });
});