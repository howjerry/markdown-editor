/*
---
task_id: "7.2"
status: "In Progress"
next_task: "7.3"
documentation_status: "In Progress"  
documentation_next_task: "7.3"
testing_hook: "Pending"
git_commit_hook: "Pending"
---
*/

/**
 * 檔案系統儲存管理器
 * 負責筆記的本地檔案儲存、讀取和管理
 * 支援從 LocalStorage 遷移和備份功能
 */

const { ipcRenderer } = require('electron');
const path = require('path');

/**
 * 儲存管理器類別
 * 管理筆記的檔案系統儲存和資料遷移
 */
class StorageManager {
  constructor(options = {}) {
    this.options = {
      userDataPath: options.userDataPath || '',
      notesDir: 'notes',
      backupDir: 'backups',
      configDir: 'config',
      enableBackup: options.enableBackup !== false,
      backupInterval: options.backupInterval || 5 * 60 * 1000, // 5分鐘
      maxBackups: options.maxBackups || 50,
      ...options
    };

    // 初始化路徑
    this.dataDir = this.options.userDataPath;
    this.notesPath = path.join(this.dataDir, this.options.notesDir);
    this.backupPath = path.join(this.dataDir, this.options.backupDir);
    this.configPath = path.join(this.dataDir, this.options.configDir);

    // 內存快取
    this.notesCache = new Map();
    this.metadataCache = new Map();
    
    // 事件發射器
    this.eventListeners = new Map();
    
    // 備份計時器
    this.backupTimer = null;
    
    // 初始化狀態
    this.isInitialized = false;
    
    console.log('StorageManager 已建立');
  }

  /**
   * 初始化儲存系統
   */
  async initialize() {
    try {
      console.log('正在初始化儲存系統...');
      
      // 確保目錄存在
      await this.ensureDirectories();
      
      // 檢查是否需要從 LocalStorage 遷移
      if (await this.shouldMigrateFromLocalStorage()) {
        console.log('檢測到 LocalStorage 資料，開始遷移...');
        await this.migrateFromLocalStorage();
      }
      
      // 載入筆記索引
      await this.loadNotesIndex();
      
      // 啟動自動備份
      if (this.options.enableBackup) {
        this.startAutoBackup();
      }
      
      this.isInitialized = true;
      console.log('儲存系統初始化完成');
      
      this.emit('storage-initialized');
      
    } catch (error) {
      console.error('儲存系統初始化失敗:', error);
      throw error;
    }
  }

  /**
   * 確保必要的目錄存在
   */
  async ensureDirectories() {
    const directories = [
      this.dataDir,
      this.notesPath,
      this.backupPath,
      this.configPath
    ];

    for (const dir of directories) {
      try {
        await ipcRenderer.invoke('fs-ensure-dir', dir);
      } catch (error) {
        console.error(`建立目錄失敗: ${dir}`, error);
        throw error;
      }
    }
  }

  /**
   * 檢查是否應該從 LocalStorage 遷移
   */
  async shouldMigrateFromLocalStorage() {
    // 檢查是否有現有的筆記檔案
    const hasExistingNotes = await this.hasExistingNotes();
    if (hasExistingNotes) {
      return false;
    }

    // 檢查 LocalStorage 是否有資料（透過主程序檢查）
    try {
      const hasLocalStorageData = await ipcRenderer.invoke('check-localstorage-data');
      return hasLocalStorageData;
    } catch (error) {
      console.error('檢查 LocalStorage 資料失敗:', error);
      return false;
    }
  }

  /**
   * 檢查是否有現有的筆記檔案
   */
  async hasExistingNotes() {
    try {
      const indexPath = path.join(this.notesPath, 'index.json');
      const exists = await ipcRenderer.invoke('fs-exists', indexPath);
      return exists;
    } catch (error) {
      return false;
    }
  }

  /**
   * 從 LocalStorage 遷移資料
   */
  async migrateFromLocalStorage() {
    try {
      console.log('開始從 LocalStorage 遷移資料...');
      
      // 從主程序獲取 LocalStorage 資料
      const localStorageData = await ipcRenderer.invoke('get-localstorage-data');
      
      if (localStorageData.notes && localStorageData.notes.length > 0) {
        console.log(`發現 ${localStorageData.notes.length} 個筆記，開始遷移...`);
        
        // 遷移筆記
        for (const note of localStorageData.notes) {
          await this.saveNote(note);
        }
        
        console.log('筆記遷移完成');
      }
      
      // 遷移設定
      if (localStorageData.settings) {
        await this.saveConfig('settings.json', localStorageData.settings);
        console.log('設定遷移完成');
      }
      
      // 建立遷移完成標記
      await this.saveConfig('migration.json', {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        migratedFrom: 'localStorage'
      });
      
      this.emit('migration-completed', { notesCount: localStorageData.notes?.length || 0 });
      
    } catch (error) {
      console.error('LocalStorage 遷移失敗:', error);
      throw error;
    }
  }

  /**
   * 載入筆記索引
   */
  async loadNotesIndex() {
    try {
      const indexPath = path.join(this.notesPath, 'index.json');
      const exists = await ipcRenderer.invoke('fs-exists', indexPath);
      
      if (exists) {
        const indexData = await ipcRenderer.invoke('fs-read-json', indexPath);
        
        // 載入到快取
        for (const noteId of Object.keys(indexData.notes || {})) {
          this.metadataCache.set(noteId, indexData.notes[noteId]);
        }
        
        console.log(`載入了 ${this.metadataCache.size} 個筆記的索引`);
      } else {
        // 建立空的索引檔案
        await this.saveNotesIndex();
      }
      
    } catch (error) {
      console.error('載入筆記索引失敗:', error);
      // 建立新的索引檔案
      await this.saveNotesIndex();
    }
  }

  /**
   * 儲存筆記索引
   */
  async saveNotesIndex() {
    try {
      const indexData = {
        version: '1.0.0',
        lastUpdated: new Date().toISOString(),
        notes: Object.fromEntries(this.metadataCache)
      };
      
      const indexPath = path.join(this.notesPath, 'index.json');
      await ipcRenderer.invoke('fs-write-json', indexPath, indexData);
      
    } catch (error) {
      console.error('儲存筆記索引失敗:', error);
      throw error;
    }
  }

  /**
   * 儲存筆記
   */
  async saveNote(note) {
    try {
      if (!note.id) {
        throw new Error('筆記必須有 ID');
      }
      
      // 更新筆記時間戳
      note.updatedAt = new Date().toISOString();
      
      // 儲存筆記檔案
      const notePath = path.join(this.notesPath, `${note.id}.json`);
      await ipcRenderer.invoke('fs-write-json', notePath, note);
      
      // 更新快取
      this.notesCache.set(note.id, note);
      this.metadataCache.set(note.id, {
        id: note.id,
        title: note.title,
        createdAt: note.createdAt,
        updatedAt: note.updatedAt,
        tags: note.tags || [],
        wordCount: note.metadata?.wordCount || 0
      });
      
      // 更新索引
      await this.saveNotesIndex();
      
      console.log(`筆記已儲存: ${note.title}`);
      this.emit('note-saved', note);
      
      return note;
      
    } catch (error) {
      console.error('儲存筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 載入筆記
   */
  async loadNote(noteId) {
    try {
      // 檢查快取
      if (this.notesCache.has(noteId)) {
        return this.notesCache.get(noteId);
      }
      
      // 從檔案載入
      const notePath = path.join(this.notesPath, `${noteId}.json`);
      const exists = await ipcRenderer.invoke('fs-exists', notePath);
      
      if (!exists) {
        throw new Error(`筆記不存在: ${noteId}`);
      }
      
      const note = await ipcRenderer.invoke('fs-read-json', notePath);
      
      // 快取筆記
      this.notesCache.set(noteId, note);
      
      return note;
      
    } catch (error) {
      console.error('載入筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 載入所有筆記
   */
  async loadAllNotes() {
    try {
      const notes = [];
      
      for (const noteId of this.metadataCache.keys()) {
        try {
          const note = await this.loadNote(noteId);
          notes.push(note);
        } catch (error) {
          console.error(`載入筆記失敗 ${noteId}:`, error);
        }
      }
      
      // 按更新時間排序
      notes.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      
      return notes;
      
    } catch (error) {
      console.error('載入所有筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 刪除筆記
   */
  async deleteNote(noteId) {
    try {
      // 刪除檔案
      const notePath = path.join(this.notesPath, `${noteId}.json`);
      const exists = await ipcRenderer.invoke('fs-exists', notePath);
      
      if (exists) {
        await ipcRenderer.invoke('fs-delete', notePath);
      }
      
      // 從快取移除
      this.notesCache.delete(noteId);
      this.metadataCache.delete(noteId);
      
      // 更新索引
      await this.saveNotesIndex();
      
      console.log(`筆記已刪除: ${noteId}`);
      this.emit('note-deleted', noteId);
      
    } catch (error) {
      console.error('刪除筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 搜尋筆記
   */
  async searchNotes(query, options = {}) {
    try {
      const {
        fields = ['title', 'content'],
        caseSensitive = false,
        exactMatch = false,
        tags = [],
        limit = 100
      } = options;
      
      const results = [];
      const searchQuery = caseSensitive ? query : query.toLowerCase();
      
      for (const [noteId, metadata] of this.metadataCache) {
        try {
          const note = await this.loadNote(noteId);
          let matches = false;
          
          // 標籤過濾
          if (tags.length > 0) {
            const noteTags = note.tags || [];
            const hasMatchingTag = tags.some(tag => noteTags.includes(tag));
            if (!hasMatchingTag) continue;
          }
          
          // 文字搜尋
          for (const field of fields) {
            const fieldValue = note[field] || '';
            const searchValue = caseSensitive ? fieldValue : fieldValue.toLowerCase();
            
            if (exactMatch) {
              matches = searchValue === searchQuery;
            } else {
              matches = searchValue.includes(searchQuery);
            }
            
            if (matches) break;
          }
          
          if (matches) {
            results.push({
              note,
              score: this.calculateRelevanceScore(note, query, fields)
            });
          }
          
        } catch (error) {
          console.error(`搜尋筆記失敗 ${noteId}:`, error);
        }
      }
      
      // 按相關性排序
      results.sort((a, b) => b.score - a.score);
      
      // 限制結果數量
      return results.slice(0, limit).map(result => result.note);
      
    } catch (error) {
      console.error('搜尋筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 計算相關性分數
   */
  calculateRelevanceScore(note, query, fields) {
    let score = 0;
    const queryLower = query.toLowerCase();
    
    for (const field of fields) {
      const fieldValue = (note[field] || '').toLowerCase();
      
      // 完全匹配加分更多
      if (fieldValue === queryLower) {
        score += 100;
      } else if (fieldValue.includes(queryLower)) {
        // 在標題中匹配加分更多
        const multiplier = field === 'title' ? 10 : 1;
        score += (queryLower.length / fieldValue.length) * 50 * multiplier;
      }
    }
    
    return score;
  }

  /**
   * 儲存設定檔案
   */
  async saveConfig(filename, data) {
    try {
      const configPath = path.join(this.configPath, filename);
      await ipcRenderer.invoke('fs-write-json', configPath, data);
    } catch (error) {
      console.error(`儲存設定檔案失敗 ${filename}:`, error);
      throw error;
    }
  }

  /**
   * 載入設定檔案
   */
  async loadConfig(filename, defaultValue = null) {
    try {
      const configPath = path.join(this.configPath, filename);
      const exists = await ipcRenderer.invoke('fs-exists', configPath);
      
      if (exists) {
        return await ipcRenderer.invoke('fs-read-json', configPath);
      } else {
        return defaultValue;
      }
    } catch (error) {
      console.error(`載入設定檔案失敗 ${filename}:`, error);
      return defaultValue;
    }
  }

  /**
   * 建立備份
   */
  async createBackup() {
    try {
      if (!this.options.enableBackup) return;
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupDir = path.join(this.backupPath, timestamp);
      
      // 建立備份目錄
      await ipcRenderer.invoke('fs-ensure-dir', backupDir);
      
      // 複製筆記檔案
      const notesBackupDir = path.join(backupDir, 'notes');
      await ipcRenderer.invoke('fs-copy-dir', this.notesPath, notesBackupDir);
      
      // 複製設定檔案
      const configBackupDir = path.join(backupDir, 'config');
      await ipcRenderer.invoke('fs-copy-dir', this.configPath, configBackupDir);
      
      console.log(`備份已建立: ${timestamp}`);
      this.emit('backup-created', { timestamp, path: backupDir });
      
      // 清理舊備份
      await this.cleanOldBackups();
      
    } catch (error) {
      console.error('建立備份失敗:', error);
      this.emit('backup-failed', error);
    }
  }

  /**
   * 清理舊備份
   */
  async cleanOldBackups() {
    try {
      const backups = await ipcRenderer.invoke('fs-list-dir', this.backupPath);
      
      if (backups.length > this.options.maxBackups) {
        // 按時間排序，刪除最舊的備份
        backups.sort();
        const toDelete = backups.slice(0, backups.length - this.options.maxBackups);
        
        for (const backup of toDelete) {
          const backupPath = path.join(this.backupPath, backup);
          await ipcRenderer.invoke('fs-delete-dir', backupPath);
          console.log(`已刪除舊備份: ${backup}`);
        }
      }
    } catch (error) {
      console.error('清理舊備份失敗:', error);
    }
  }

  /**
   * 啟動自動備份
   */
  startAutoBackup() {
    if (this.backupTimer) {
      clearInterval(this.backupTimer);
    }
    
    this.backupTimer = setInterval(async () => {
      await this.createBackup();
    }, this.options.backupInterval);
    
    console.log(`自動備份已啟動，間隔: ${this.options.backupInterval / 1000}秒`);
  }

  /**
   * 停止自動備份
   */
  stopAutoBackup() {
    if (this.backupTimer) {
      clearInterval(this.backupTimer);
      this.backupTimer = null;
      console.log('自動備份已停止');
    }
  }

  /**
   * 取得儲存統計資訊
   */
  async getStorageStats() {
    try {
      const stats = {
        notesCount: this.metadataCache.size,
        totalSize: 0,
        lastBackup: null,
        backupCount: 0
      };
      
      // 計算筆記檔案大小
      try {
        const notesSize = await ipcRenderer.invoke('fs-get-dir-size', this.notesPath);
        stats.totalSize = notesSize;
      } catch (error) {
        console.error('計算筆記大小失敗:', error);
      }
      
      // 取得備份資訊
      try {
        const backups = await ipcRenderer.invoke('fs-list-dir', this.backupPath);
        stats.backupCount = backups.length;
        if (backups.length > 0) {
          stats.lastBackup = backups.sort().pop();
        }
      } catch (error) {
        console.error('取得備份資訊失敗:', error);
      }
      
      return stats;
    } catch (error) {
      console.error('取得儲存統計失敗:', error);
      throw error;
    }
  }

  /**
   * 事件發射器方法
   */
  emit(eventName, data) {
    const handlers = this.eventListeners.get(eventName) || [];
    handlers.forEach(handler => {
      try {
        handler(data);
      } catch (error) {
        console.error(`事件處理器錯誤 ${eventName}:`, error);
      }
    });
  }

  on(eventName, handler) {
    if (!this.eventListeners.has(eventName)) {
      this.eventListeners.set(eventName, []);
    }
    this.eventListeners.get(eventName).push(handler);
  }

  off(eventName, handler) {
    const handlers = this.eventListeners.get(eventName);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  /**
   * 銷毀儲存管理器
   */
  async destroy() {
    try {
      // 停止自動備份
      this.stopAutoBackup();
      
      // 儲存最終索引
      await this.saveNotesIndex();
      
      // 清理快取
      this.notesCache.clear();
      this.metadataCache.clear();
      this.eventListeners.clear();
      
      this.isInitialized = false;
      
      console.log('StorageManager 已銷毀');
    } catch (error) {
      console.error('銷毀 StorageManager 時發生錯誤:', error);
    }
  }
}

module.exports = StorageManager;