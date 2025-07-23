/*
---
task_id: "2.5"
status: "Completed"
next_task: "2.6"
documentation_status: "Completed"
documentation_next_task: "2.6"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * EditorManager 類別
 * 負責核心編輯器管理功能
 * 提供 Markdown 語法高亮、即時預覽、自動儲存等功能
 */

const path = require('path');
const { EventEmitter } = require('events');

// 導入共享模組
const { 
  isValidNote,
  createDefaultNote
} = require(path.join(__dirname, '../../shared/types'));
const { 
  EDITOR_CONFIG,
  EVENTS,
  ERROR_CODES
} = require(path.join(__dirname, '../../shared/constants'));
const { 
  StringUtils,
  PerformanceUtils,
  DateUtils
} = require(path.join(__dirname, '../../shared/utils'));

class EditorManager extends EventEmitter {
  constructor(storageManager) {
    super();
    
    this.storageManager = storageManager;
    
    // 編輯器狀態
    this.currentNote = null;
    this.isModified = false;
    this.isPreviewMode = false;
    this.isSplitMode = false;
    this.autoSaveEnabled = true;
    
    // 編輯歷史 (Undo/Redo)
    this.editHistory = [];
    this.historyIndex = -1;
    this.maxHistorySize = 100;
    
    // 自動儲存
    this.autoSaveTimeout = null;
    this.autoSaveInterval = EDITOR_CONFIG.AUTO_SAVE_INTERVAL;
    
    // 編輯器設定
    this.settings = {
      fontSize: EDITOR_CONFIG.DEFAULT_FONT_SIZE,
      fontFamily: EDITOR_CONFIG.DEFAULT_FONT_FAMILY,
      tabSize: EDITOR_CONFIG.DEFAULT_TAB_SIZE,
      wordWrap: true,
      lineNumbers: true,
      autoIndent: true,
      highlightActiveLine: true
    };
    
    // 搜尋狀態
    this.searchState = {
      query: '',
      caseSensitive: false,
      wholeWord: false,
      regex: false,
      currentMatch: -1,
      matches: []
    };
    
    // 游標和選取狀態
    this.cursorPosition = 0;
    this.selectionStart = 0;
    this.selectionEnd = 0;
    
    // 統計資訊
    this.statistics = {
      wordCount: 0,
      characterCount: 0,
      lineCount: 0,
      readingTime: 0
    };
  }

  /**
   * 初始化編輯器管理器
   */
  async initialize() {
    try {
      console.log('初始化編輯器管理器...');
      
      // 確保 StorageManager 已初始化
      if (!this.storageManager.isReady) {
        throw new Error('StorageManager 尚未準備就緒');
      }
      
      // 載入編輯器設定
      await this.loadEditorSettings();
      
      // 初始化事件監聽器
      this.setupEventListeners();
      
      console.log('編輯器管理器初始化完成');
      this.emit(EVENTS.EDITOR.READY);
      
      return true;
    } catch (error) {
      console.error('編輯器管理器初始化失敗:', error);
      throw new Error(`${ERROR_CODES.GENERAL.INITIALIZATION_FAILED}: ${error.message}`);
    }
  }

  /**
   * 開啟筆記進行編輯
   * @param {string} noteId - 筆記 ID
   * @returns {Promise<Object>} 開啟的筆記
   */
  async openNote(noteId) {
    try {
      // 如果目前有修改未儲存的筆記，詢問是否儲存
      if (this.isModified && this.currentNote) {
        await this.saveCurrentNote();
      }
      
      // 載入筆記
      const note = await this.storageManager.getNote(noteId);
      if (!note) {
        throw new Error(`筆記不存在: ${noteId}`);
      }
      
      // 設定當前筆記
      this.currentNote = note;
      this.isModified = false;
      
      // 重置編輯歷史
      this.resetHistory();
      
      // 更新統計資訊
      this.updateStatistics(note.content);
      
      // 觸發事件
      this.emit(EVENTS.NOTE.OPENED, note);
      
      console.log(`開啟筆記: ${note.title}`);
      return note;
    } catch (error) {
      console.error('開啟筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 建立新筆記
   * @param {Object} noteData - 新筆記資料
   * @returns {Promise<Object>} 建立的筆記
   */
  async createNewNote(noteData = {}) {
    try {
      // 如果目前有修改未儲存的筆記，詢問是否儲存
      if (this.isModified && this.currentNote) {
        await this.saveCurrentNote();
      }
      
      // 建立新筆記
      const newNote = {
        ...createDefaultNote(),
        ...noteData
      };
      
      // 儲存筆記
      const savedNote = await this.storageManager.createNote(newNote);
      
      // 設定當前筆記
      this.currentNote = savedNote;
      this.isModified = false;
      
      // 重置編輯歷史
      this.resetHistory();
      
      // 更新統計資訊
      this.updateStatistics(savedNote.content);
      
      // 觸發事件
      this.emit(EVENTS.NOTE.CREATED, savedNote);
      
      console.log(`建立新筆記: ${savedNote.title}`);
      return savedNote;
    } catch (error) {
      console.error('建立新筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 更新筆記內容
   * @param {string} content - 新內容
   * @param {Object} options - 更新選項
   */
  updateContent(content, options = {}) {
    if (!this.currentNote) {
      console.warn('沒有開啟的筆記可以更新');
      return;
    }
    
    const {
      saveToHistory = true,
      triggerAutoSave = true
    } = options;
    
    // 保存到編輯歷史
    if (saveToHistory && content !== this.currentNote.content) {
      this.saveToHistory(this.currentNote.content);
    }
    
    // 更新內容
    this.currentNote.content = content;
    this.currentNote.updatedAt = new Date().toISOString();
    this.isModified = true;
    
    // 更新統計資訊
    this.updateStatistics(content);
    
    // 觸發事件
    this.emit(EVENTS.EDITOR.CONTENT_CHANGED, {
      content,
      note: this.currentNote,
      statistics: this.statistics
    });
    
    // 自動儲存
    if (triggerAutoSave && this.autoSaveEnabled) {
      this.scheduleAutoSave();
    }
  }

  /**
   * 儲存當前筆記
   * @returns {Promise<Object>} 儲存的筆記
   */
  async saveCurrentNote() {
    if (!this.currentNote) {
      throw new Error('沒有開啟的筆記可以儲存');
    }
    
    if (!this.isModified) {
      return this.currentNote;
    }
    
    try {
      // 確保 metadata 物件存在
      if (!this.currentNote.metadata) {
        this.currentNote.metadata = {};
      }
      
      // 更新 metadata
      this.currentNote.metadata.wordCount = this.statistics.wordCount;
      this.currentNote.metadata.readingTime = this.statistics.readingTime;
      this.currentNote.metadata.lastCursorPosition = this.cursorPosition;
      
      // 儲存筆記
      const savedNote = await this.storageManager.updateNote(
        this.currentNote.id, 
        this.currentNote
      );
      
      this.currentNote = savedNote;
      this.isModified = false;
      
      // 觸發事件
      this.emit(EVENTS.NOTE.UPDATED, savedNote);
      
      console.log(`儲存筆記: ${savedNote.title}`);
      return savedNote;
    } catch (error) {
      console.error('儲存筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 關閉當前筆記
   * @param {boolean} saveChanges - 是否儲存變更
   * @returns {Promise<boolean>}
   */
  async closeCurrentNote(saveChanges = true) {
    if (!this.currentNote) {
      return true;
    }
    
    try {
      // 儲存變更
      if (saveChanges && this.isModified) {
        await this.saveCurrentNote();
      }
      
      // 清除自動儲存計時器
      if (this.autoSaveTimeout) {
        clearTimeout(this.autoSaveTimeout);
        this.autoSaveTimeout = null;
      }
      
      // 觸發事件
      this.emit(EVENTS.NOTE.CLOSED, this.currentNote);
      
      // 重置狀態
      this.currentNote = null;
      this.isModified = false;
      this.resetHistory();
      this.resetSearchState();
      
      console.log('關閉筆記');
      return true;
    } catch (error) {
      console.error('關閉筆記失敗:', error);
      throw error;
    }
  }

  // ==================== 編輯歷史管理 ====================

  /**
   * 儲存編輯狀態到歷史
   * @param {string} content - 內容
   */
  saveToHistory(content) {
    // 移除當前位置之後的歷史
    this.editHistory = this.editHistory.slice(0, this.historyIndex + 1);
    
    // 添加新的歷史項目
    this.editHistory.push({
      content,
      timestamp: Date.now(),
      cursorPosition: this.cursorPosition
    });
    
    // 限制歷史大小
    if (this.editHistory.length > this.maxHistorySize) {
      this.editHistory.shift();
    } else {
      this.historyIndex++;
    }
  }

  /**
   * 撤銷操作
   * @returns {Object|null} 撤銷後的狀態
   */
  undo() {
    if (!this.canUndo() || !this.currentNote) {
      return null;
    }
    
    // 如果目前位置是最新的內容且歷史中沒有當前內容，先儲存到歷史
    if (this.historyIndex === this.editHistory.length - 1 && 
        this.editHistory[this.historyIndex].content !== this.currentNote.content) {
      this.saveToHistory(this.currentNote.content);
      this.historyIndex--; // 回到前一個位置
    }
    
    // 移到上一個歷史項目
    this.historyIndex--;
    const previousState = this.editHistory[this.historyIndex];
    
    if (previousState) {
      // 直接設定內容，避免觸發 updateContent 的副作用
      this.currentNote.content = previousState.content;
      this.currentNote.updatedAt = new Date().toISOString();
      this.isModified = true;
      
      // 更新統計資訊
      this.updateStatistics(previousState.content);
      
      this.cursorPosition = previousState.cursorPosition;
      
      this.emit('editor:undo', {
        content: previousState.content,
        cursorPosition: previousState.cursorPosition
      });
      
      return previousState;
    }
    
    return null;
  }

  /**
   * 重做操作
   * @returns {Object|null} 重做後的狀態
   */
  redo() {
    if (!this.canRedo() || !this.currentNote) {
      return null;
    }
    
    this.historyIndex++;
    const nextState = this.editHistory[this.historyIndex];
    
    if (nextState) {
      // 直接設定內容，避免觸發 updateContent 的副作用
      this.currentNote.content = nextState.content;
      this.currentNote.updatedAt = new Date().toISOString();
      this.isModified = true;
      
      // 更新統計資訊
      this.updateStatistics(nextState.content);
      
      this.cursorPosition = nextState.cursorPosition;
      
      this.emit('editor:redo', {
        content: nextState.content,
        cursorPosition: nextState.cursorPosition
      });
      
      return nextState;
    }
    
    return null;
  }

  /**
   * 檢查是否可以撤銷
   * @returns {boolean}
   */
  canUndo() {
    return this.historyIndex >= 0 && this.editHistory.length > 0;
  }

  /**
   * 檢查是否可以重做
   * @returns {boolean}
   */
  canRedo() {
    return this.historyIndex < this.editHistory.length - 1;
  }

  /**
   * 重置編輯歷史
   */
  resetHistory() {
    this.editHistory = [];
    this.historyIndex = -1;
  }

  // ==================== 搜尋功能 ====================

  /**
   * 在編輯器中搜尋文字
   * @param {string} query - 搜尋查詢
   * @param {Object} options - 搜尋選項
   * @returns {Array} 搜尋結果
   */
  search(query, options = {}) {
    if (!this.currentNote || !query) {
      return [];
    }
    
    const {
      caseSensitive = false,
      wholeWord = false,
      regex = false
    } = options;
    
    this.searchState.query = query;
    this.searchState.caseSensitive = caseSensitive;
    this.searchState.wholeWord = wholeWord;
    this.searchState.regex = regex;
    this.searchState.matches = [];
    this.searchState.currentMatch = -1;
    
    try {
      const content = this.currentNote.content;
      let searchRegex;
      
      if (regex) {
        searchRegex = new RegExp(query, caseSensitive ? 'g' : 'gi');
      } else {
        const escapedQuery = StringUtils.escapeRegExp(query);
        const pattern = wholeWord ? `\\b${escapedQuery}\\b` : escapedQuery;
        searchRegex = new RegExp(pattern, caseSensitive ? 'g' : 'gi');
      }
      
      let match;
      while ((match = searchRegex.exec(content)) !== null) {
        this.searchState.matches.push({
          start: match.index,
          end: match.index + match[0].length,
          text: match[0]
        });
        
        // 防止無限迴圈
        if (!searchRegex.global) break;
      }
      
      console.log(`搜尋 "${query}" 找到 ${this.searchState.matches.length} 個結果`);
      
      // 觸發事件
      this.emit('editor:search-results', {
        query,
        matches: this.searchState.matches,
        options
      });
      
      return this.searchState.matches;
    } catch (error) {
      console.error('搜尋失敗:', error);
      return [];
    }
  }

  /**
   * 跳到下一個搜尋結果
   * @returns {Object|null} 下一個匹配項
   */
  findNext() {
    if (this.searchState.matches.length === 0) {
      return null;
    }
    
    this.searchState.currentMatch = (this.searchState.currentMatch + 1) % this.searchState.matches.length;
    const match = this.searchState.matches[this.searchState.currentMatch];
    
    this.emit(EVENTS.EDITOR.SEARCH_NAVIGATE, {
      match,
      index: this.searchState.currentMatch,
      total: this.searchState.matches.length
    });
    
    return match;
  }

  /**
   * 跳到上一個搜尋結果
   * @returns {Object|null} 上一個匹配項
   */
  findPrevious() {
    if (this.searchState.matches.length === 0) {
      return null;
    }
    
    this.searchState.currentMatch = this.searchState.currentMatch <= 0 
      ? this.searchState.matches.length - 1 
      : this.searchState.currentMatch - 1;
    
    const match = this.searchState.matches[this.searchState.currentMatch];
    
    this.emit(EVENTS.EDITOR.SEARCH_NAVIGATE, {
      match,
      index: this.searchState.currentMatch,
      total: this.searchState.matches.length
    });
    
    return match;
  }

  /**
   * 取代文字
   * @param {string} searchText - 要取代的文字
   * @param {string} replaceText - 取代成的文字
   * @param {Object} options - 取代選項
   * @returns {number} 取代的數量
   */
  replace(searchText, replaceText, options = {}) {
    if (!this.currentNote || !searchText) {
      return 0;
    }
    
    const { replaceAll = false } = options;
    
    // 先搜尋以建立匹配狀態
    this.search(searchText, options);
    
    if (this.searchState.matches.length === 0) {
      return 0;
    }
    
    let content = this.currentNote.content;
    let replacedCount = 0;
    
    if (replaceAll) {
      // 取代所有匹配項（從後往前以避免位置偏移）
      for (let i = this.searchState.matches.length - 1; i >= 0; i--) {
        const match = this.searchState.matches[i];
        content = content.substring(0, match.start) + 
                 replaceText + 
                 content.substring(match.end);
        replacedCount++;
      }
    } else {
      // 取代第一個匹配項，如果沒有當前匹配項
      if (this.searchState.currentMatch < 0) {
        this.searchState.currentMatch = 0;
      }
      
      if (this.searchState.currentMatch < this.searchState.matches.length) {
        const match = this.searchState.matches[this.searchState.currentMatch];
        content = content.substring(0, match.start) + 
                 replaceText + 
                 content.substring(match.end);
        replacedCount = 1;
      }
    }
    
    if (replacedCount > 0) {
      this.updateContent(content);
      console.log(`取代了 ${replacedCount} 個 "${searchText}"`);
    }
    
    return replacedCount;
  }

  /**
   * 重置搜尋狀態
   */
  resetSearchState() {
    this.searchState = {
      query: '',
      caseSensitive: false,
      wholeWord: false,
      regex: false,
      currentMatch: -1,
      matches: []
    };
  }

  // ==================== 編輯器設定 ====================

  /**
   * 更新編輯器設定
   * @param {Object} newSettings - 新設定
   */
  updateSettings(newSettings) {
    this.settings = {
      ...this.settings,
      ...newSettings
    };
    
    // 驗證設定值
    if (this.settings.fontSize < EDITOR_CONFIG.MIN_FONT_SIZE) {
      this.settings.fontSize = EDITOR_CONFIG.MIN_FONT_SIZE;
    }
    if (this.settings.fontSize > EDITOR_CONFIG.MAX_FONT_SIZE) {
      this.settings.fontSize = EDITOR_CONFIG.MAX_FONT_SIZE;
    }
    
    if (this.settings.tabSize < EDITOR_CONFIG.MIN_TAB_SIZE) {
      this.settings.tabSize = EDITOR_CONFIG.MIN_TAB_SIZE;
    }
    if (this.settings.tabSize > EDITOR_CONFIG.MAX_TAB_SIZE) {
      this.settings.tabSize = EDITOR_CONFIG.MAX_TAB_SIZE;
    }
    
    // 觸發事件
    this.emit(EVENTS.SETTINGS.CHANGED, this.settings);
    
    console.log('編輯器設定已更新');
  }

  /**
   * 載入編輯器設定
   */
  async loadEditorSettings() {
    try {
      const appSettings = await this.storageManager.loadSettings();
      if (appSettings && appSettings.editor) {
        this.updateSettings(appSettings.editor);
      }
    } catch (error) {
      console.warn('載入編輯器設定失敗，使用預設設定:', error);
    }
  }

  /**
   * 儲存編輯器設定
   */
  async saveEditorSettings() {
    try {
      const appSettings = await this.storageManager.loadSettings();
      appSettings.editor = this.settings;
      await this.storageManager.saveSettings(appSettings);
      console.log('編輯器設定已儲存');
    } catch (error) {
      console.error('儲存編輯器設定失敗:', error);
    }
  }

  // ==================== 統計功能 ====================

  /**
   * 更新文件統計資訊
   * @param {string} content - 文件內容
   */
  updateStatistics(content) {
    if (!content || typeof content !== 'string') {
      this.statistics = {
        wordCount: 0,
        characterCount: 0,
        lineCount: 0,
        readingTime: 0
      };
      return;
    }
    
    // 字符數
    this.statistics.characterCount = content.length;
    
    // 行數
    this.statistics.lineCount = content.split('\n').length;
    
    // 字數（中英文混合計算）
    this.statistics.wordCount = StringUtils.countWords(content);
    
    // 閱讀時間（每分鐘 200 字）
    this.statistics.readingTime = Math.ceil(this.statistics.wordCount / 200);
    
    // 觸發事件
    this.emit(EVENTS.EDITOR.STATISTICS_UPDATED, this.statistics);
  }

  // ==================== 自動儲存 ====================

  /**
   * 排程自動儲存
   */
  scheduleAutoSave() {
    if (!this.autoSaveEnabled) {
      return;
    }
    
    // 清除現有的計時器
    if (this.autoSaveTimeout) {
      clearTimeout(this.autoSaveTimeout);
    }
    
    // 設定新的計時器
    this.autoSaveTimeout = setTimeout(async () => {
      try {
        await this.saveCurrentNote();
        console.log('自動儲存完成');
      } catch (error) {
        console.error('自動儲存失敗:', error);
      }
    }, this.autoSaveInterval);
  }

  /**
   * 設定自動儲存間隔
   * @param {number} interval - 間隔時間（毫秒）
   */
  setAutoSaveInterval(interval) {
    if (interval < EDITOR_CONFIG.MIN_AUTO_SAVE_INTERVAL) {
      interval = EDITOR_CONFIG.MIN_AUTO_SAVE_INTERVAL;
    }
    if (interval > EDITOR_CONFIG.MAX_AUTO_SAVE_INTERVAL) {
      interval = EDITOR_CONFIG.MAX_AUTO_SAVE_INTERVAL;
    }
    
    this.autoSaveInterval = interval;
    console.log(`自動儲存間隔設定為 ${interval}ms`);
  }

  /**
   * 啟用/停用自動儲存
   * @param {boolean} enabled - 是否啟用
   */
  setAutoSaveEnabled(enabled) {
    this.autoSaveEnabled = enabled;
    
    if (!enabled && this.autoSaveTimeout) {
      clearTimeout(this.autoSaveTimeout);
      this.autoSaveTimeout = null;
    }
    
    console.log(`自動儲存已${enabled ? '啟用' : '停用'}`);
  }

  // ==================== 工具方法 ====================

  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    // 監聽儲存管理器事件
    if (this.storageManager && this.storageManager.on) {
      this.storageManager.on('noteDeleted', (noteId) => {
        if (this.currentNote && this.currentNote.id === noteId) {
          this.closeCurrentNote(false);
        }
      });
    }
  }

  /**
   * 取得當前編輯器狀態
   * @returns {Object} 編輯器狀態
   */
  getEditorState() {
    return {
      currentNote: this.currentNote,
      isModified: this.isModified,
      isPreviewMode: this.isPreviewMode,
      isSplitMode: this.isSplitMode,
      autoSaveEnabled: this.autoSaveEnabled,
      settings: { ...this.settings },
      statistics: { ...this.statistics },
      searchState: { ...this.searchState },
      canUndo: this.canUndo(),
      canRedo: this.canRedo()
    };
  }

  /**
   * 設定游標位置
   * @param {number} position - 游標位置
   */
  setCursorPosition(position) {
    this.cursorPosition = Math.max(0, position);
    this.emit(EVENTS.EDITOR.CURSOR_MOVED, { position: this.cursorPosition });
  }

  /**
   * 設定選取範圍
   * @param {number} start - 開始位置
   * @param {number} end - 結束位置
   */
  setSelection(start, end) {
    this.selectionStart = Math.max(0, start);
    this.selectionEnd = Math.max(this.selectionStart, end);
    
    this.emit(EVENTS.EDITOR.SELECTION_CHANGED, {
      start: this.selectionStart,
      end: this.selectionEnd,
      text: this.currentNote ? this.currentNote.content.substring(this.selectionStart, this.selectionEnd) : ''
    });
  }

  /**
   * 關閉編輯器管理器
   */
  async shutdown() {
    try {
      console.log('關閉編輯器管理器...');
      
      // 儲存當前筆記
      if (this.isModified && this.currentNote) {
        await this.saveCurrentNote();
      }
      
      // 儲存設定
      await this.saveEditorSettings();
      
      // 清除計時器
      if (this.autoSaveTimeout) {
        clearTimeout(this.autoSaveTimeout);
        this.autoSaveTimeout = null;
      }
      
      // 移除所有監聽器
      this.removeAllListeners();
      
      // 重置狀態
      this.currentNote = null;
      this.isModified = false;
      this.resetHistory();
      this.resetSearchState();
      
      console.log('編輯器管理器已關閉');
      return true;
    } catch (error) {
      console.error('關閉編輯器管理器失敗:', error);
      throw error;
    }
  }
}

module.exports = EditorManager;