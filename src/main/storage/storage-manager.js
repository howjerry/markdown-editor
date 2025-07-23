/*
---
task_id: "2.2"
status: "Completed"
next_task: "2.3"
documentation_status: "Completed"
documentation_next_task: "2.3"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * StorageManager 類別
 * 負責管理筆記和設定的檔案系統儲存
 * 提供統一的 CRUD 介面和錯誤處理
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

// 導入共享模組
const { 
  isValidNote, 
  isValidAppSettings, 
  createDefaultNote, 
  createDefaultAppSettings,
  generateId 
} = require(path.join(__dirname, '../../shared/types'));
const { 
  PATHS, 
  FILE_CONFIG, 
  ERROR_CODES, 
  BACKUP_CONFIG 
} = require(path.join(__dirname, '../../shared/constants'));
const { 
  PathUtils, 
  StringUtils, 
  DateUtils, 
  ValidationUtils 
} = require(path.join(__dirname, '../../shared/utils'));

class StorageManager {
  constructor() {
    // 初始化路徑
    this.baseDir = PathUtils.getUserDataPath();
    this.notesDir = path.join(this.baseDir, PATHS.NOTES_DIR);
    this.configDir = path.join(this.baseDir, PATHS.CONFIG_DIR);
    this.backupsDir = path.join(this.baseDir, PATHS.BACKUPS_DIR);
    this.exportsDir = path.join(this.baseDir, PATHS.EXPORTS_DIR);
    this.tempDir = path.join(this.baseDir, PATHS.TEMP_DIR);
    
    // 檔案路徑
    this.settingsPath = path.join(this.configDir, PATHS.SETTINGS_FILE);
    this.indexPath = path.join(this.notesDir, PATHS.NOTES_INDEX_FILE);
    
    // 記憶體快取
    this.notesCache = new Map();
    this.settingsCache = null;
    this.indexCache = null;
    
    // 初始化狀態
    this.isInitialized = false;
    this.isReady = false;
  }

  /**
   * 初始化儲存管理器
   * 建立必要的目錄結構和檔案
   */
  async initialize() {
    try {
      console.log('初始化 StorageManager...');
      
      // 建立目錄結構
      await this.createDirectoryStructure();
      
      // 初始化設定檔案
      await this.initializeSettings();
      
      // 初始化筆記索引
      await this.initializeNotesIndex();
      
      // 載入現有筆記到快取
      await this.loadNotesToCache();
      
      this.isInitialized = true;
      this.isReady = true;
      
      console.log('StorageManager 初始化完成');
      return true;
    } catch (error) {
      console.error('StorageManager 初始化失敗:', error);
      throw new Error(`${ERROR_CODES.DATA.CORRUPTED_DATA}: ${error.message}`);
    }
  }

  /**
   * 建立目錄結構
   */
  async createDirectoryStructure() {
    const directories = [
      this.baseDir,
      this.notesDir,
      this.configDir,
      this.backupsDir,
      this.exportsDir,
      this.tempDir
    ];

    for (const dir of directories) {
      try {
        await fs.mkdir(dir, { recursive: true });
        console.log(`建立目錄: ${dir}`);
      } catch (error) {
        if (error.code !== 'EEXIST') {
          throw new Error(`${ERROR_CODES.FILE_SYSTEM.FILE_WRITE_ERROR}: 無法建立目錄 ${dir}`);
        }
      }
    }
  }

  /**
   * 初始化設定檔案
   */
  async initializeSettings() {
    try {
      if (!fsSync.existsSync(this.settingsPath)) {
        const defaultSettings = createDefaultAppSettings();
        await this.writeFileAtomic(this.settingsPath, JSON.stringify(defaultSettings, null, 2));
        console.log('建立預設設定檔案');
      }
      
      // 驗證設定檔案（不使用 ensureInitialized 檢查）
      const settings = await this._loadSettingsFile();
      if (!isValidAppSettings(settings)) {
        console.warn('設定檔案格式無效，重建預設設定');
        const defaultSettings = createDefaultAppSettings();
        await this.writeFileAtomic(this.settingsPath, JSON.stringify(defaultSettings, null, 2));
      }
    } catch (error) {
      console.error('初始化設定檔案失敗:', error);
      throw error;
    }
  }

  /**
   * 初始化筆記索引
   */
  async initializeNotesIndex() {
    try {
      if (!fsSync.existsSync(this.indexPath)) {
        const emptyIndex = {
          version: '1.0.0',
          lastUpdated: new Date().toISOString(),
          totalNotes: 0,
          notes: {}
        };
        await this.writeFileAtomic(this.indexPath, JSON.stringify(emptyIndex, null, 2));
        console.log('建立筆記索引檔案');
      }
      
      // 驗證索引檔案
      const index = await this.loadNotesIndex();
      if (!index || typeof index !== 'object') {
        console.warn('筆記索引檔案損壞，重建索引');
        await this.rebuildNotesIndex();
      }
    } catch (error) {
      console.error('初始化筆記索引失敗:', error);
      throw error;
    }
  }

  /**
   * 載入現有筆記到快取
   */
  async loadNotesToCache() {
    try {
      const index = await this.loadNotesIndex();
      if (!index || !index.notes) return;

      let loadedCount = 0;
      const noteIds = Object.keys(index.notes);
      
      for (const noteId of noteIds) {
        try {
          const note = await this.loadNoteFromFile(noteId);
          if (note && isValidNote(note)) {
            this.notesCache.set(noteId, note);
            loadedCount++;
          } else {
            console.warn(`跳過無效筆記: ${noteId}`);
          }
        } catch (error) {
          console.warn(`載入筆記失敗: ${noteId}`, error.message);
        }
      }
      
      console.log(`載入 ${loadedCount} 筆記到快取`);
    } catch (error) {
      console.error('載入筆記到快取失敗:', error);
    }
  }

  /**
   * 確保儲存管理器已初始化
   */
  ensureInitialized() {
    if (!this.isInitialized) {
      throw new Error('StorageManager 尚未初始化，請先呼叫 initialize()');
    }
  }

  // ================== 筆記 CRUD 操作 ==================

  /**
   * 建立新筆記
   * @param {Partial<Note>} noteData - 筆記資料
   * @returns {Promise<Note>} 建立的筆記物件
   */
  async createNote(noteData = {}) {
    this.ensureInitialized();
    
    try {
      // 建立新筆記物件
      const note = createDefaultNote({
        ...noteData,
        id: noteData.id || generateId(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      // 更新筆記元資料
      this.updateNoteMetadata(note);

      // 驗證筆記資料
      if (!isValidNote(note)) {
        throw new Error(`${ERROR_CODES.DATA.INVALID_FORMAT}: 筆記資料格式無效`);
      }

      // 確保筆記 ID 唯一
      if (this.notesCache.has(note.id) || await this.noteExists(note.id)) {
        note.id = generateId();
      }

      // 儲存到檔案
      await this.saveNoteToFile(note);
      
      // 更新快取
      this.notesCache.set(note.id, note);
      
      // 更新索引
      await this.updateNotesIndex(note);
      
      console.log(`建立筆記: ${note.id} - ${note.title}`);
      return note;
    } catch (error) {
      console.error('建立筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 讀取筆記
   * @param {string} noteId - 筆記 ID
   * @returns {Promise<Note|null>} 筆記物件
   */
  async getNote(noteId) {
    this.ensureInitialized();
    
    if (!noteId || typeof noteId !== 'string') {
      throw new Error(`${ERROR_CODES.GENERAL.INVALID_INPUT}: 無效的筆記 ID`);
    }

    try {
      // 先檢查快取
      if (this.notesCache.has(noteId)) {
        return this.notesCache.get(noteId);
      }

      // 從檔案載入
      const note = await this.loadNoteFromFile(noteId);
      if (note) {
        this.notesCache.set(noteId, note);
        return note;
      }

      return null;
    } catch (error) {
      console.error(`讀取筆記失敗: ${noteId}`, error);
      throw error;
    }
  }

  /**
   * 更新筆記
   * @param {string} noteId - 筆記 ID
   * @param {Partial<Note>} updates - 更新資料
   * @returns {Promise<Note>} 更新後的筆記物件
   */
  async updateNote(noteId, updates) {
    this.ensureInitialized();
    
    if (!noteId || typeof noteId !== 'string') {
      throw new Error(`${ERROR_CODES.GENERAL.INVALID_INPUT}: 無效的筆記 ID`);
    }

    try {
      // 取得現有筆記
      const existingNote = await this.getNote(noteId);
      if (!existingNote) {
        throw new Error(`${ERROR_CODES.FILE_SYSTEM.FILE_NOT_FOUND}: 找不到筆記 ${noteId}`);
      }

      // 合併更新資料
      const updatedNote = {
        ...existingNote,
        ...updates,
        id: noteId, // 確保 ID 不被更改
        updatedAt: new Date().toISOString()
      };

      // 更新筆記元資料
      this.updateNoteMetadata(updatedNote);

      // 驗證更新後的筆記
      if (!isValidNote(updatedNote)) {
        throw new Error(`${ERROR_CODES.DATA.INVALID_FORMAT}: 更新後的筆記資料格式無效`);
      }

      // 儲存到檔案
      await this.saveNoteToFile(updatedNote);
      
      // 更新快取
      this.notesCache.set(noteId, updatedNote);
      
      // 更新索引
      await this.updateNotesIndex(updatedNote);
      
      console.log(`更新筆記: ${noteId} - ${updatedNote.title}`);
      return updatedNote;
    } catch (error) {
      console.error(`更新筆記失敗: ${noteId}`, error);
      throw error;
    }
  }

  /**
   * 刪除筆記
   * @param {string} noteId - 筆記 ID
   * @returns {Promise<boolean>} 是否成功刪除
   */
  async deleteNote(noteId) {
    this.ensureInitialized();
    
    if (!noteId || typeof noteId !== 'string') {
      throw new Error(`${ERROR_CODES.GENERAL.INVALID_INPUT}: 無效的筆記 ID`);
    }

    try {
      // 檢查筆記是否存在
      const note = await this.getNote(noteId);
      if (!note) {
        console.warn(`嘗試刪除不存在的筆記: ${noteId}`);
        return false;
      }

      // 建立備份
      await this.createNoteBackup(note);

      // 刪除檔案
      const notePath = this.getNoteFilePath(noteId);
      try {
        await fs.unlink(notePath);
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error;
        }
      }

      // 從快取移除
      this.notesCache.delete(noteId);
      
      // 從索引移除
      await this.removeFromNotesIndex(noteId);
      
      console.log(`刪除筆記: ${noteId} - ${note.title}`);
      return true;
    } catch (error) {
      console.error(`刪除筆記失敗: ${noteId}`, error);
      throw error;
    }
  }

  /**
   * 取得所有筆記
   * @returns {Promise<Note[]>} 所有筆記陣列
   */
  async getAllNotes() {
    this.ensureInitialized();
    
    try {
      // 如果快取為空，重新載入
      if (this.notesCache.size === 0) {
        await this.loadNotesToCache();
      }

      return Array.from(this.notesCache.values())
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    } catch (error) {
      console.error('取得所有筆記失敗:', error);
      throw error;
    }
  }

  // ================== 設定檔案操作 ==================

  /**
   * 載入應用程式設定
   * @returns {Promise<AppSettings>} 設定物件
   */
  async loadSettings() {
    this.ensureInitialized();
    
    try {
      // 檢查快取
      if (this.settingsCache) {
        return this.settingsCache;
      }

      const settings = await this._loadSettingsFile();
      
      // 驗證設定
      if (!isValidAppSettings(settings)) {
        console.warn('設定檔案格式無效，使用預設設定');
        const defaultSettings = createDefaultAppSettings();
        await this.saveSettings(defaultSettings);
        return defaultSettings;
      }

      this.settingsCache = settings;
      return settings;
    } catch (error) {
      console.error('載入設定失敗:', error);
      
      // 如果檔案不存在或損壞，建立預設設定
      const defaultSettings = createDefaultAppSettings();
      await this.saveSettings(defaultSettings);
      return defaultSettings;
    }
  }

  /**
   * 私有方法：從檔案載入設定（不檢查初始化狀態）
   * @returns {Promise<Object>} 設定物件
   */
  async _loadSettingsFile() {
    const settingsData = await fs.readFile(this.settingsPath, 'utf8');
    return JSON.parse(settingsData);
  }

  /**
   * 儲存應用程式設定
   * @param {AppSettings} settings - 設定物件
   * @returns {Promise<void>}
   */
  async saveSettings(settings) {
    this.ensureInitialized();
    
    if (!isValidAppSettings(settings)) {
      throw new Error(`${ERROR_CODES.DATA.INVALID_FORMAT}: 設定資料格式無效`);
    }

    try {
      await this.writeFileAtomic(this.settingsPath, JSON.stringify(settings, null, 2));
      this.settingsCache = settings;
      console.log('儲存設定成功');
    } catch (error) {
      console.error('儲存設定失敗:', error);
      throw error;
    }
  }

  // ================== 輔助方法 ==================

  /**
   * 更新筆記元資料
   * @param {Note} note - 筆記物件
   */
  updateNoteMetadata(note) {
    if (!note.content) note.content = '';
    
    note.metadata = {
      ...note.metadata,
      wordCount: StringUtils.countWords(note.content),
      readingTime: StringUtils.calculateReadingTime(note.content),
      characterCount: StringUtils.countCharacters(note.content),
      lineCount: StringUtils.countLines(note.content),
      extractedTags: StringUtils.extractTags(note.content)
    };

    // 如果標題為空，從內容提取
    if (!note.title || note.title === '無標題筆記') {
      const firstLine = note.content.split('\n')[0].trim();
      if (firstLine) {
        note.title = StringUtils.truncate(
          firstLine.replace(/^#+\s*/, ''), // 移除 Markdown 標題標記
          50
        );
      }
    }
  }

  /**
   * 取得筆記檔案路徑
   * @param {string} noteId - 筆記 ID
   * @returns {string} 檔案路徑
   */
  getNoteFilePath(noteId) {
    return path.join(this.notesDir, `${noteId}.json`);
  }

  /**
   * 檢查筆記是否存在
   * @param {string} noteId - 筆記 ID
   * @returns {Promise<boolean>} 是否存在
   */
  async noteExists(noteId) {
    try {
      const notePath = this.getNoteFilePath(noteId);
      await fs.access(notePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 從檔案載入筆記
   * @param {string} noteId - 筆記 ID
   * @returns {Promise<Note|null>} 筆記物件
   */
  async loadNoteFromFile(noteId) {
    try {
      const notePath = this.getNoteFilePath(noteId);
      const noteData = await fs.readFile(notePath, 'utf8');
      const note = JSON.parse(noteData);
      
      if (!isValidNote(note)) {
        console.warn(`筆記格式無效: ${noteId}`);
        return null;
      }

      return note;
    } catch (error) {
      if (error.code === 'ENOENT') {
        return null;
      }
      console.error(`載入筆記檔案失敗: ${noteId}`, error);
      throw error;
    }
  }

  /**
   * 儲存筆記到檔案
   * @param {Note} note - 筆記物件
   * @returns {Promise<void>}
   */
  async saveNoteToFile(note) {
    const notePath = this.getNoteFilePath(note.id);
    await this.writeFileAtomic(notePath, JSON.stringify(note, null, 2));
  }

  /**
   * 原子性寫入檔案
   * @param {string} filePath - 檔案路徑
   * @param {string} data - 資料內容
   * @returns {Promise<void>}
   */
  async writeFileAtomic(filePath, data) {
    const tempPath = `${filePath}.tmp`;
    
    try {
      await fs.writeFile(tempPath, data, 'utf8');
      await fs.rename(tempPath, filePath);
    } catch (error) {
      // 清理暫存檔案
      try {
        await fs.unlink(tempPath);
      } catch {}
      throw error;
    }
  }

  /**
   * 載入筆記索引
   * @returns {Promise<Object>} 索引物件
   */
  async loadNotesIndex() {
    try {
      if (this.indexCache) {
        return this.indexCache;
      }

      const indexData = await fs.readFile(this.indexPath, 'utf8');
      const index = JSON.parse(indexData);
      this.indexCache = index;
      return index;
    } catch (error) {
      console.error('載入筆記索引失敗:', error);
      return null;
    }
  }

  /**
   * 更新筆記索引
   * @param {Note} note - 筆記物件
   * @returns {Promise<void>}
   */
  async updateNotesIndex(note) {
    try {
      const index = await this.loadNotesIndex() || {
        version: '1.0.0',
        notes: {}
      };

      index.notes[note.id] = {
        title: note.title,
        updatedAt: note.updatedAt,
        tags: note.tags,
        wordCount: note.metadata.wordCount
      };

      index.lastUpdated = new Date().toISOString();
      index.totalNotes = Object.keys(index.notes).length;

      await this.writeFileAtomic(this.indexPath, JSON.stringify(index, null, 2));
      this.indexCache = index;
    } catch (error) {
      console.error('更新筆記索引失敗:', error);
      throw error;
    }
  }

  /**
   * 從索引移除筆記
   * @param {string} noteId - 筆記 ID
   * @returns {Promise<void>}
   */
  async removeFromNotesIndex(noteId) {
    try {
      const index = await this.loadNotesIndex();
      if (!index || !index.notes) return;

      delete index.notes[noteId];
      index.lastUpdated = new Date().toISOString();
      index.totalNotes = Object.keys(index.notes).length;

      await this.writeFileAtomic(this.indexPath, JSON.stringify(index, null, 2));
      this.indexCache = index;
    } catch (error) {
      console.error('從索引移除筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 重建筆記索引
   * @returns {Promise<void>}
   */
  async rebuildNotesIndex() {
    try {
      console.log('重建筆記索引...');
      
      const noteFiles = await fs.readdir(this.notesDir);
      const notes = {};

      for (const file of noteFiles) {
        if (path.extname(file) === '.json' && file !== PATHS.NOTES_INDEX_FILE) {
          const noteId = path.basename(file, '.json');
          
          try {
            const note = await this.loadNoteFromFile(noteId);
            if (note && isValidNote(note)) {
              notes[noteId] = {
                title: note.title,
                updatedAt: note.updatedAt,
                tags: note.tags,
                wordCount: note.metadata.wordCount
              };
            }
          } catch (error) {
            console.warn(`跳過損壞的筆記檔案: ${file}`);
          }
        }
      }

      const index = {
        version: '1.0.0',
        lastUpdated: new Date().toISOString(),
        totalNotes: Object.keys(notes).length,
        notes
      };

      await this.writeFileAtomic(this.indexPath, JSON.stringify(index, null, 2));
      this.indexCache = index;
      
      console.log(`重建索引完成，共 ${index.totalNotes} 筆記`);
    } catch (error) {
      console.error('重建筆記索引失敗:', error);
      throw error;
    }
  }

  /**
   * 建立筆記備份
   * @param {Note} note - 筆記物件
   * @returns {Promise<void>}
   */
  async createNoteBackup(note) {
    try {
      const timestamp = DateUtils.formatDate(new Date(), 'YYYY-MM-DD-HH-mm-ss');
      const backupFileName = `${note.id}-${timestamp}.json`;
      const backupPath = path.join(this.backupsDir, backupFileName);
      
      await this.writeFileAtomic(backupPath, JSON.stringify(note, null, 2));
      console.log(`建立筆記備份: ${backupFileName}`);
    } catch (error) {
      console.warn('建立筆記備份失敗:', error);
      // 備份失敗不應阻止主要操作
    }
  }

  /**
   * 清理舊備份檔案
   * @returns {Promise<void>}
   */
  async cleanupOldBackups() {
    try {
      const backupFiles = await fs.readdir(this.backupsDir);
      const now = new Date();
      const maxAge = 30 * 24 * 60 * 60 * 1000; // 30 天

      for (const file of backupFiles) {
        const filePath = path.join(this.backupsDir, file);
        const stats = await fs.stat(filePath);
        
        if (now - stats.mtime > maxAge) {
          await fs.unlink(filePath);
          console.log(`清理舊備份: ${file}`);
        }
      }
    } catch (error) {
      console.warn('清理舊備份失敗:', error);
    }
  }

  /**
   * 取得儲存統計資訊
   * @returns {Promise<Object>} 統計資訊
   */
  async getStorageStats() {
    try {
      const index = await this.loadNotesIndex();
      const stats = {
        totalNotes: index ? index.totalNotes : 0,
        cacheSize: this.notesCache.size,
        lastUpdated: index && index.lastUpdated ? index.lastUpdated : null,
        isReady: this.isReady
      };

      return stats;
    } catch (error) {
      console.error('取得儲存統計失敗:', error);
      return {
        totalNotes: 0,
        cacheSize: 0,
        lastUpdated: null,
        isReady: false
      };
    }
  }

  /**
   * 關閉儲存管理器
   * 清理資源和快取
   */
  async shutdown() {
    try {
      console.log('關閉 StorageManager...');
      
      // 清理快取
      this.notesCache.clear();
      this.settingsCache = null;
      this.indexCache = null;
      
      // 清理舊備份
      await this.cleanupOldBackups();
      
      this.isReady = false;
      console.log('StorageManager 已關閉');
    } catch (error) {
      console.error('關閉 StorageManager 失敗:', error);
    }
  }
}

module.exports = StorageManager;