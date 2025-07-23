/*
---
task_id: "2.5.4"
status: "Completed"
next_task: "2.5.5"
documentation_status: "Completed"
documentation_next_task: "2.5.5"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * AutoSaveManager 類別
 * 負責自動儲存和版本控制功能
 * 提供自動儲存、版本歷史管理和衝突解決機制
 */

const EventEmitter = require('events');
const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

// 導入共享模組
const { 
  EDITOR_CONFIG,
  PERFORMANCE_CONFIG,
  EVENTS,
  FILE_CONFIG,
  BACKUP_CONFIG
} = require(path.join(__dirname, '../../shared/constants'));
const { 
  StringUtils,
  DateUtils,
  PerformanceUtils,
  PathUtils
} = require(path.join(__dirname, '../../shared/utils'));

class AutoSaveManager extends EventEmitter {
  constructor(storageManager, options = {}) {
    super();
    
    if (!storageManager) {
      throw new Error('StorageManager 是必要的依賴');
    }
    
    this.storageManager = storageManager;
    
    this.options = {
      // 自動儲存設定
      enabled: true,                    // 啟用自動儲存
      interval: 3000,                   // 自動儲存間隔（毫秒）
      delay: 1000,                      // 延遲時間（毫秒）
      saveOnBlur: true,                 // 失去焦點時儲存
      saveOnClose: true,                // 關閉時儲存
      
      // 版本控制設定
      enableVersioning: true,           // 啟用版本控制
      maxVersions: 50,                  // 最大版本數量
      versionInterval: 300000,          // 版本間隔（5分鐘）
      compressVersions: true,           // 壓縮舊版本
      
      // 衝突解決設定
      conflictResolution: 'prompt',     // 'prompt', 'auto', 'manual'
      backupOnConflict: true,           // 衝突時建立備份
      
      // 效能設定
      batchSize: 10,                    // 批次處理大小
      throttleInterval: 500,            // 節流間隔
      enableCompression: false,         // 啟用壓縮
      
      ...options
    };
    
    // 狀態管理
    this.currentNoteId = null;
    this.isAutoSaving = false;
    this.isDirty = false;
    this.lastSaveTime = null;
    this.lastVersionTime = null;
    this.saveQueue = new Map();
    this.versionHistory = new Map();
    
    // 計時器
    this.autoSaveTimer = null;
    this.versionTimer = null;
    this.saveTimeoutId = null;
    
    // 快取和狀態
    this.contentCache = new Map();
    this.saveInProgress = new Set();
    this.pendingVersions = new Map();
    
    // 統計資訊
    this.stats = {
      autoSaveCount: 0,
      manualSaveCount: 0,
      versionCount: 0,
      conflictCount: 0,
      totalSaveTime: 0,
      averageSaveTime: 0,
      lastSaveSuccess: null,
      lastSaveError: null
    };
    
    // 設定防抖和節流函式
    this.debouncedSave = PerformanceUtils.debounce(
      this._performAutoSave.bind(this),
      this.options.delay
    );
    
    this.throttledVersionSave = PerformanceUtils.throttle(
      this._createVersion.bind(this),
      this.options.throttleInterval
    );
    
    // 初始化
    this._initialize();
    
    console.log('AutoSaveManager 初始化完成');
  }

  /**
   * 初始化自動儲存管理器
   */
  async _initialize() {
    try {
      // 設定事件監聽器
      this._setupEventListeners();
      
      // 載入版本歷史
      await this._loadVersionHistory();
      
      // 啟動自動儲存
      if (this.options.enabled) {
        this._startAutoSave();
      }
      
      this.emit(EVENTS.EDITOR.READY);
      
    } catch (error) {
      console.error('AutoSaveManager 初始化失敗:', error);
      this.emit(EVENTS.EDITOR.ERROR, error);
    }
  }

  /**
   * 設定事件監聽器
   */
  _setupEventListeners() {
    // 監聽編輯器內容變化
    this.on('content-changed', this._handleContentChange.bind(this));
    
    // 監聽筆記切換
    this.on('note-changed', this._handleNoteChange.bind(this));
    
    // 監聽視窗事件
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', this._handleBeforeUnload.bind(this));
      window.addEventListener('blur', this._handleBlur.bind(this));
      window.addEventListener('focus', this._handleFocus.bind(this));
    }
  }

  /**
   * 開始自動儲存
   */
  _startAutoSave() {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
    }
    
    this.autoSaveTimer = setInterval(() => {
      if (this.isDirty && this.currentNoteId) {
        this.debouncedSave();
      }
    }, this.options.interval);
    
    console.log(`自動儲存已啟動，間隔 ${this.options.interval}ms`);
  }

  /**
   * 停止自動儲存
   */
  _stopAutoSave() {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
    
    if (this.saveTimeoutId) {
      clearTimeout(this.saveTimeoutId);
      this.saveTimeoutId = null;
    }
    
    console.log('自動儲存已停止');
  }

  /**
   * 設定當前筆記
   * @param {string} noteId - 筆記 ID
   * @param {string} content - 筆記內容
   */
  async setCurrentNote(noteId, content = '') {
    try {
      // 儲存當前筆記（如果需要）
      if (this.currentNoteId && this.isDirty) {
        await this._performAutoSave();
      }
      
      this.currentNoteId = noteId;
      this.isDirty = false;
      this.lastSaveTime = Date.now();
      
      // 快取內容
      this.contentCache.set(noteId, content);
      
      // 載入版本歷史
      await this._loadNoteVersions(noteId);
      
      this.emit('note-changed', { noteId, content });
      
      console.log(`已設定當前筆記: ${noteId}`);
      
    } catch (error) {
      console.error('設定當前筆記失敗:', error);
      this.emit(EVENTS.EDITOR.ERROR, error);
    }
  }

  /**
   * 更新內容
   * @param {string} content - 新內容
   * @param {Object} options - 選項
   */
  updateContent(content, options = {}) {
    if (!this.currentNoteId) {
      console.warn('沒有設定當前筆記，無法更新內容');
      return;
    }
    
    const cachedContent = this.contentCache.get(this.currentNoteId);
    
    // 檢查內容是否真的變化
    if (content === cachedContent) {
      return;
    }
    
    // 更新快取
    this.contentCache.set(this.currentNoteId, content);
    this.isDirty = true;
    
    // 觸發內容變化事件
    this.emit('content-changed', {
      noteId: this.currentNoteId,
      content,
      length: content.length,
      timestamp: Date.now(),
      ...options
    });
    
    // 檢查是否需要立即儲存
    if (options.immediate) {
      this._performAutoSave();
    }
  }

  /**
   * 手動儲存
   * @param {Object} options - 儲存選項
   * @returns {Promise<boolean>} 儲存是否成功
   */
  async save(options = {}) {
    if (!this.currentNoteId) {
      console.warn('沒有設定當前筆記，無法儲存');
      return false;
    }
    
    try {
      this.stats.manualSaveCount++;
      
      const result = await this._performSave({
        noteId: this.currentNoteId,
        content: this.contentCache.get(this.currentNoteId),
        isManual: true,
        createVersion: options.createVersion !== false,
        ...options
      });
      
      if (result.success) {
        this.isDirty = false;
        this.lastSaveTime = Date.now();
        this.stats.lastSaveSuccess = this.lastSaveTime;
        
        this.emit(EVENTS.EDITOR.CONTENT_SAVED, {
          noteId: this.currentNoteId,
          timestamp: this.lastSaveTime,
          isManual: true,
          versionCreated: result.versionCreated
        });
        
        console.log(`手動儲存成功: ${this.currentNoteId}`);
      }
      
      return result.success;
      
    } catch (error) {
      console.error('手動儲存失敗:', error);
      this.stats.lastSaveError = error;
      this.emit(EVENTS.EDITOR.ERROR, error);
      return false;
    }
  }

  /**
   * 執行自動儲存
   */
  async _performAutoSave() {
    if (!this.currentNoteId || !this.isDirty || this.isAutoSaving) {
      return;
    }
    
    this.isAutoSaving = true;
    
    try {
      this.stats.autoSaveCount++;
      
      const result = await this._performSave({
        noteId: this.currentNoteId,
        content: this.contentCache.get(this.currentNoteId),
        isManual: false,
        createVersion: this._shouldCreateVersion()
      });
      
      if (result.success) {
        this.isDirty = false;
        this.lastSaveTime = Date.now();
        this.stats.lastSaveSuccess = this.lastSaveTime;
        
        this.emit(EVENTS.EDITOR.CONTENT_SAVED, {
          noteId: this.currentNoteId,
          timestamp: this.lastSaveTime,
          isManual: false,
          versionCreated: result.versionCreated
        });
        
        console.log(`自動儲存成功: ${this.currentNoteId}`);
      }
      
    } catch (error) {
      console.error('自動儲存失敗:', error);
      this.stats.lastSaveError = error;
      this.emit(EVENTS.EDITOR.ERROR, error);
    } finally {
      this.isAutoSaving = false;
    }
  }

  /**
   * 執行實際儲存操作
   * @param {Object} saveData - 儲存資料
   * @returns {Promise<Object>} 儲存結果
   */
  async _performSave(saveData) {
    const startTime = performance.now();
    
    try {
      const { noteId, content, isManual, createVersion } = saveData;
      
      // 檢查是否正在儲存
      if (this.saveInProgress.has(noteId)) {
        console.log(`筆記 ${noteId} 正在儲存中，跳過此次儲存`);
        return { success: false, reason: 'save_in_progress' };
      }
      
      this.saveInProgress.add(noteId);
      
      // 檢查衝突
      const conflictResult = await this._checkConflict(noteId, content);
      if (conflictResult.hasConflict) {
        const resolution = await this._resolveConflict(conflictResult);
        if (!resolution.resolved) {
          return { success: false, reason: 'conflict_unresolved' };
        }
      }
      
      // 建立版本（如果需要）
      let versionCreated = false;
      if (createVersion && this.options.enableVersioning) {
        versionCreated = await this._createVersion(noteId, content);
      }
      
      // 儲存筆記
      const note = await this.storageManager.getNote(noteId);
      if (note) {
        note.content = content;
        note.updatedAt = new Date().toISOString();
        note.wordCount = StringUtils.countWords(content);
        note.characterCount = StringUtils.countCharacters(content);
        
        await this.storageManager.updateNote(noteId, note);
      }
      
      // 更新統計
      const endTime = performance.now();
      const saveTime = endTime - startTime;
      this.stats.totalSaveTime += saveTime;
      this.stats.averageSaveTime = this.stats.totalSaveTime / 
        (this.stats.autoSaveCount + this.stats.manualSaveCount);
      
      return { 
        success: true, 
        versionCreated,
        saveTime,
        timestamp: Date.now()
      };
      
    } catch (error) {
      console.error('儲存操作失敗:', error);
      throw error;
    } finally {
      this.saveInProgress.delete(saveData.noteId);
    }
  }

  /**
   * 檢查是否應該建立版本
   * @returns {boolean} 是否應該建立版本
   */
  _shouldCreateVersion() {
    if (!this.options.enableVersioning) {
      return false;
    }
    
    const now = Date.now();
    const timeSinceLastVersion = now - (this.lastVersionTime || 0);
    
    return timeSinceLastVersion >= this.options.versionInterval;
  }

  /**
   * 建立版本
   * @param {string} noteId - 筆記 ID
   * @param {string} content - 筆記內容
   * @returns {Promise<boolean>} 是否成功建立版本
   */
  async _createVersion(noteId, content) {
    try {
      if (!this.options.enableVersioning) {
        return false;
      }
      
      const versionId = this._generateVersionId();
      const timestamp = new Date().toISOString();
      
      const version = {
        id: versionId,
        noteId,
        content,
        timestamp,
        size: content.length,
        hash: this._generateContentHash(content),
        compressed: false
      };
      
      // 壓縮內容（如果啟用）
      if (this.options.compressVersions && content.length > 1024) {
        // TODO: 實作壓縮邏輯
        version.compressed = true;
      }
      
      // 儲存版本
      await this._saveVersion(noteId, version);
      
      // 更新版本歷史
      if (!this.versionHistory.has(noteId)) {
        this.versionHistory.set(noteId, []);
      }
      
      const versions = this.versionHistory.get(noteId);
      versions.unshift(version);
      
      // 限制版本數量
      if (versions.length > this.options.maxVersions) {
        const removedVersions = versions.splice(this.options.maxVersions);
        // 刪除多餘的版本檔案
        for (const removedVersion of removedVersions) {
          await this._deleteVersion(noteId, removedVersion.id);
        }
      }
      
      this.lastVersionTime = Date.now();
      this.stats.versionCount++;
      
      this.emit(EVENTS.EDITOR.VERSION_CREATED, {
        noteId,
        versionId,
        timestamp: this.lastVersionTime
      });
      
      console.log(`已建立版本: ${noteId}/${versionId}`);
      return true;
      
    } catch (error) {
      console.error('建立版本失敗:', error);
      return false;
    }
  }

  /**
   * 儲存版本檔案
   * @param {string} noteId - 筆記 ID
   * @param {Object} version - 版本資料
   */
  async _saveVersion(noteId, version) {
    const versionsDir = PathUtils.getUserDataPath('versions', noteId);
    
    // 確保目錄存在
    await fs.mkdir(versionsDir, { recursive: true });
    
    const versionFile = path.join(versionsDir, `${version.id}.json`);
    await fs.writeFile(versionFile, JSON.stringify(version, null, 2), 'utf8');
  }

  /**
   * 刪除版本檔案
   * @param {string} noteId - 筆記 ID
   * @param {string} versionId - 版本 ID
   */
  async _deleteVersion(noteId, versionId) {
    try {
      const versionFile = PathUtils.getUserDataPath('versions', noteId, `${versionId}.json`);
      await fs.unlink(versionFile);
    } catch (error) {
      console.warn(`刪除版本檔案失敗: ${noteId}/${versionId}`, error);
    }
  }

  /**
   * 載入版本歷史
   */
  async _loadVersionHistory() {
    try {
      const versionsDir = PathUtils.getUserDataPath('versions');
      
      try {
        await fs.access(versionsDir);
      } catch {
        // 目錄不存在，建立它
        await fs.mkdir(versionsDir, { recursive: true });
        return;
      }
      
      const noteIds = await fs.readdir(versionsDir);
      
      for (const noteId of noteIds) {
        await this._loadNoteVersions(noteId);
      }
      
      console.log(`已載入 ${noteIds.length} 個筆記的版本歷史`);
      
    } catch (error) {
      console.error('載入版本歷史失敗:', error);
    }
  }

  /**
   * 載入特定筆記的版本歷史
   * @param {string} noteId - 筆記 ID
   */
  async _loadNoteVersions(noteId) {
    try {
      const noteVersionsDir = PathUtils.getUserDataPath('versions', noteId);
      
      try {
        await fs.access(noteVersionsDir);
      } catch {
        // 目錄不存在，初始化空的版本歷史
        this.versionHistory.set(noteId, []);
        return;
      }
      
      const versionFiles = await fs.readdir(noteVersionsDir);
      const versions = [];
      
      for (const file of versionFiles) {
        if (file.endsWith('.json')) {
          try {
            const versionFile = path.join(noteVersionsDir, file);
            const versionData = await fs.readFile(versionFile, 'utf8');
            const version = JSON.parse(versionData);
            versions.push(version);
          } catch (error) {
            console.warn(`載入版本檔案失敗: ${file}`, error);
          }
        }
      }
      
      // 按時間戳排序（最新的在前面）
      versions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      
      this.versionHistory.set(noteId, versions);
      
      console.log(`已載入筆記 ${noteId} 的 ${versions.length} 個版本`);
      
    } catch (error) {
      console.error(`載入筆記版本失敗: ${noteId}`, error);
      this.versionHistory.set(noteId, []);
    }
  }

  /**
   * 檢查衝突
   * @param {string} noteId - 筆記 ID
   * @param {string} content - 內容
   * @returns {Promise<Object>} 衝突檢查結果
   */
  async _checkConflict(noteId, content) {
    try {
      // 取得儲存的筆記
      const savedNote = await this.storageManager.getNote(noteId);
      if (!savedNote) {
        return { hasConflict: false };
      }
      
      // 檢查內容雜湊
      const currentHash = this._generateContentHash(content);
      const savedHash = this._generateContentHash(savedNote.content);
      
      if (currentHash !== savedHash) {
        // 檢查是否為同一時間的修改
        const savedTime = new Date(savedNote.updatedAt).getTime();
        const timeDiff = Date.now() - savedTime;
        
        // 如果在短時間內修改，視為潛在衝突
        if (timeDiff < 5000) {
          return {
            hasConflict: true,
            savedContent: savedNote.content,
            currentContent: content,
            savedTime,
            timeDiff
          };
        }
      }
      
      return { hasConflict: false };
      
    } catch (error) {
      console.error('檢查衝突失敗:', error);
      return { hasConflict: false };
    }
  }

  /**
   * 解決衝突
   * @param {Object} conflictData - 衝突資料
   * @returns {Promise<Object>} 解決結果
   */
  async _resolveConflict(conflictData) {
    this.stats.conflictCount++;
    
    this.emit(EVENTS.EDITOR.CONFLICT_DETECTED, conflictData);
    
    try {
      // 建立衝突備份
      if (this.options.backupOnConflict) {
        await this._createConflictBackup(conflictData);
      }
      
      switch (this.options.conflictResolution) {
        case 'auto':
          return this._autoResolveConflict(conflictData);
        
        case 'manual':
          return this._manualResolveConflict(conflictData);
        
        case 'prompt':
        default:
          return this._promptResolveConflict(conflictData);
      }
      
    } catch (error) {
      console.error('解決衝突失敗:', error);
      return { resolved: false, error };
    }
  }

  /**
   * 自動解決衝突
   * @param {Object} conflictData - 衝突資料
   * @returns {Object} 解決結果
   */
  _autoResolveConflict(conflictData) {
    // 簡單策略：使用最新的內容
    console.log('自動解決衝突：使用當前內容');
    return { resolved: true, strategy: 'use_current' };
  }

  /**
   * 提示解決衝突
   * @param {Object} conflictData - 衝突資料
   * @returns {Promise<Object>} 解決結果
   */
  async _promptResolveConflict(conflictData) {
    // 觸發事件讓 UI 處理
    return new Promise((resolve) => {
      this.emit(EVENTS.EDITOR.CONFLICT_RESOLUTION_NEEDED, {
        ...conflictData,
        resolve
      });
    });
  }

  /**
   * 手動解決衝突
   * @param {Object} conflictData - 衝突資料
   * @returns {Object} 解決結果
   */
  _manualResolveConflict(conflictData) {
    // 返回未解決，需要手動處理
    return { resolved: false, requiresManualResolution: true };
  }

  /**
   * 建立衝突備份
   * @param {Object} conflictData - 衝突資料
   */
  async _createConflictBackup(conflictData) {
    try {
      const backupId = `conflict_${Date.now()}`;
      const backupData = {
        id: backupId,
        timestamp: new Date().toISOString(),
        savedContent: conflictData.savedContent,
        currentContent: conflictData.currentContent,
        conflictTime: conflictData.savedTime
      };
      
      const backupDir = PathUtils.getUserDataPath('conflicts');
      await fs.mkdir(backupDir, { recursive: true });
      
      const backupFile = path.join(backupDir, `${backupId}.json`);
      await fs.writeFile(backupFile, JSON.stringify(backupData, null, 2), 'utf8');
      
      console.log(`已建立衝突備份: ${backupId}`);
      
    } catch (error) {
      console.error('建立衝突備份失敗:', error);
    }
  }

  // ================ 版本管理方法 ================

  /**
   * 取得版本歷史
   * @param {string} noteId - 筆記 ID
   * @returns {Array} 版本列表
   */
  getVersionHistory(noteId) {
    return this.versionHistory.get(noteId) || [];
  }

  /**
   * 取得特定版本內容
   * @param {string} noteId - 筆記 ID
   * @param {string} versionId - 版本 ID
   * @returns {Promise<Object>} 版本內容
   */
  async getVersion(noteId, versionId) {
    try {
      const versionFile = PathUtils.getUserDataPath('versions', noteId, `${versionId}.json`);
      const versionData = await fs.readFile(versionFile, 'utf8');
      return JSON.parse(versionData);
    } catch (error) {
      console.error(`取得版本失敗: ${noteId}/${versionId}`, error);
      return null;
    }
  }

  /**
   * 恢復到指定版本
   * @param {string} noteId - 筆記 ID
   * @param {string} versionId - 版本 ID
   * @returns {Promise<boolean>} 是否恢復成功
   */
  async restoreVersion(noteId, versionId) {
    try {
      const version = await this.getVersion(noteId, versionId);
      if (!version) {
        throw new Error(`版本不存在: ${versionId}`);
      }
      
      // 在恢復前建立當前內容的版本
      const currentContent = this.contentCache.get(noteId);
      if (currentContent) {
        await this._createVersion(noteId, currentContent);
      }
      
      // 恢復內容
      this.updateContent(version.content, { immediate: true });
      
      this.emit(EVENTS.EDITOR.VERSION_RESTORED, {
        noteId,
        versionId,
        timestamp: Date.now()
      });
      
      console.log(`已恢復到版本: ${noteId}/${versionId}`);
      return true;
      
    } catch (error) {
      console.error('恢復版本失敗:', error);
      this.emit(EVENTS.EDITOR.ERROR, error);
      return false;
    }
  }

  /**
   * 刪除版本
   * @param {string} noteId - 筆記 ID
   * @param {string} versionId - 版本 ID
   * @returns {Promise<boolean>} 是否刪除成功
   */
  async deleteVersion(noteId, versionId) {
    try {
      // 從歷史記錄中移除
      const versions = this.versionHistory.get(noteId) || [];
      const index = versions.findIndex(v => v.id === versionId);
      if (index !== -1) {
        versions.splice(index, 1);
      }
      
      // 刪除檔案
      await this._deleteVersion(noteId, versionId);
      
      this.emit(EVENTS.EDITOR.VERSION_DELETED, {
        noteId,
        versionId,
        timestamp: Date.now()
      });
      
      console.log(`已刪除版本: ${noteId}/${versionId}`);
      return true;
      
    } catch (error) {
      console.error('刪除版本失敗:', error);
      return false;
    }
  }

  // ================ 事件處理方法 ================

  /**
   * 處理內容變化
   * @param {Object} data - 變化資料
   */
  _handleContentChange(data) {
    // 檢查是否需要建立版本
    if (this._shouldCreateVersion()) {
      this.throttledVersionSave(data.noteId, data.content);
    }
  }

  /**
   * 處理筆記切換
   * @param {Object} data - 切換資料
   */
  async _handleNoteChange(data) {
    if (this.currentNoteId && this.isDirty) {
      await this._performAutoSave();
    }
  }

  /**
   * 處理視窗關閉前事件
   * @param {Event} event - 事件物件
   */
  async _handleBeforeUnload(event) {
    if (this.isDirty && this.options.saveOnClose) {
      // 嘗試同步儲存
      try {
        await this._performAutoSave();
      } catch (error) {
        console.error('關閉前儲存失敗:', error);
        event.preventDefault();
        event.returnValue = '有未儲存的變更，確定要離開嗎？';
      }
    }
  }

  /**
   * 處理視窗失去焦點
   */
  async _handleBlur() {
    if (this.isDirty && this.options.saveOnBlur) {
      await this._performAutoSave();
    }
  }

  /**
   * 處理視窗獲得焦點
   */
  _handleFocus() {
    // 檢查是否有外部變更
    if (this.currentNoteId) {
      this._checkExternalChanges();
    }
  }

  /**
   * 檢查外部變更
   */
  async _checkExternalChanges() {
    try {
      if (!this.currentNoteId) return;
      
      const note = await this.storageManager.getNote(this.currentNoteId);
      if (!note) return;
      
      const cachedContent = this.contentCache.get(this.currentNoteId);
      if (note.content !== cachedContent && !this.isDirty) {
        this.emit(EVENTS.EDITOR.EXTERNAL_CHANGE_DETECTED, {
          noteId: this.currentNoteId,
          newContent: note.content,
          cachedContent
        });
      }
      
    } catch (error) {
      console.error('檢查外部變更失敗:', error);
    }
  }

  // ================ 輔助方法 ================

  /**
   * 生成版本 ID
   * @returns {string} 版本 ID
   */
  _generateVersionId() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `v_${timestamp}_${random}`;
  }

  /**
   * 生成內容雜湊
   * @param {string} content - 內容
   * @returns {string} 雜湊值
   */
  _generateContentHash(content) {
    return crypto.createHash('md5').update(content, 'utf8').digest('hex');
  }

  // ================ 公用方法 ================

  /**
   * 啟用自動儲存
   */
  enable() {
    this.options.enabled = true;
    this._startAutoSave();
    console.log('自動儲存已啟用');
  }

  /**
   * 停用自動儲存
   */
  disable() {
    this.options.enabled = false;
    this._stopAutoSave();
    console.log('自動儲存已停用');
  }

  /**
   * 更新設定
   * @param {Object} newOptions - 新設定
   */
  updateOptions(newOptions) {
    const oldOptions = { ...this.options };
    this.options = { ...this.options, ...newOptions };
    
    // 重新設定防抖和節流函式
    if (newOptions.delay !== undefined) {
      this.debouncedSave = PerformanceUtils.debounce(
        this._performAutoSave.bind(this),
        this.options.delay
      );
    }
    
    if (newOptions.throttleInterval !== undefined) {
      this.throttledVersionSave = PerformanceUtils.throttle(
        this._createVersion.bind(this),
        this.options.throttleInterval
      );
    }
    
    // 重新啟動自動儲存（如果間隔有變）
    if (newOptions.interval !== undefined && this.options.enabled) {
      this._stopAutoSave();
      this._startAutoSave();
    }
    
    console.log('AutoSaveManager 選項已更新');
  }

  /**
   * 強制儲存所有待處理的變更
   * @returns {Promise<boolean>} 是否成功
   */
  async forceSync() {
    try {
      if (this.isDirty && this.currentNoteId) {
        await this._performAutoSave();
      }
      
      // 等待所有儲存操作完成
      while (this.saveInProgress.size > 0) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      console.log('強制同步完成');
      return true;
      
    } catch (error) {
      console.error('強制同步失敗:', error);
      return false;
    }
  }

  /**
   * 取得統計資訊
   * @returns {Object} 統計資訊
   */
  getStats() {
    return {
      ...this.stats,
      isDirty: this.isDirty,
      currentNoteId: this.currentNoteId,
      cacheSize: this.contentCache.size,
      saveInProgressCount: this.saveInProgress.size,
      versionHistorySize: Array.from(this.versionHistory.values())
        .reduce((total, versions) => total + versions.length, 0),
      lastSaveTime: this.lastSaveTime,
      lastVersionTime: this.lastVersionTime
    };
  }

  /**
   * 清理資源
   */
  destroy() {
    // 停止自動儲存
    this._stopAutoSave();
    
    // 移除事件監聽器
    this.removeAllListeners();
    
    // 清理視窗事件監聽器
    if (typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this._handleBeforeUnload);
      window.removeEventListener('blur', this._handleBlur);
      window.removeEventListener('focus', this._handleFocus);
    }
    
    // 清理快取
    this.contentCache.clear();
    this.versionHistory.clear();
    this.saveQueue.clear();
    this.saveInProgress.clear();
    this.pendingVersions.clear();
    
    console.log('AutoSaveManager 已銷毀');
  }
}

module.exports = AutoSaveManager;