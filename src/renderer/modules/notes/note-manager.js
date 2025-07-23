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
 * 筆記管理器
 * 負責筆記的 CRUD 操作、搜尋、標籤管理和元資料處理
 * 整合 StorageManager 進行資料持久化
 */

/**
 * 筆記管理器類別
 * 提供完整的筆記管理功能
 */
class NoteManager {
  constructor(storageManager, options = {}) {
    if (!storageManager) {
      throw new Error('NoteManager 需要 StorageManager 實例');
    }

    this.storage = storageManager;
    this.options = {
      autoSave: options.autoSave !== false,
      autoSaveDelay: options.autoSaveDelay || 2000,
      enableVersioning: options.enableVersioning !== false,
      maxVersions: options.maxVersions || 10,
      ...options
    };

    // 筆記快取
    this.notes = new Map();
    this.currentNote = null;
    
    // 自動儲存計時器
    this.autoSaveTimers = new Map();
    
    // 事件發射器
    this.eventListeners = new Map();
    
    // 搜尋索引
    this.searchIndex = new Map();
    
    // 標籤索引
    this.tagIndex = new Map();
    
    // 初始化狀態
    this.isInitialized = false;
    
    console.log('NoteManager 已建立');
  }

  /**
   * 初始化筆記管理器
   */
  async initialize() {
    try {
      console.log('正在初始化筆記管理器...');
      
      // 確保儲存系統已初始化
      if (!this.storage.isInitialized) {
        await this.storage.initialize();
      }
      
      // 載入所有筆記
      await this.loadAllNotes();
      
      // 建立搜尋索引
      this.buildSearchIndex();
      
      // 建立標籤索引
      this.buildTagIndex();
      
      // 設定儲存事件監聽器
      this.setupStorageListeners();
      
      this.isInitialized = true;
      console.log('筆記管理器初始化完成');
      
      this.emit('notes-manager-initialized');
      
    } catch (error) {
      console.error('筆記管理器初始化失敗:', error);
      throw error;
    }
  }

  /**
   * 載入所有筆記
   */
  async loadAllNotes() {
    try {
      const notes = await this.storage.loadAllNotes();
      
      // 載入到快取
      this.notes.clear();
      for (const note of notes) {
        this.notes.set(note.id, note);
      }
      
      console.log(`載入了 ${notes.length} 個筆記`);
      this.emit('notes-loaded', notes);
      
      return notes;
    } catch (error) {
      console.error('載入筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 建立新筆記
   */
  async createNote(title = '新筆記', content = '', options = {}) {
    try {
      const now = new Date().toISOString();
      
      const note = {
        id: this.generateNoteId(),
        title: title.trim() || '新筆記',
        content: content || '',
        tags: options.tags || [],
        createdAt: now,
        updatedAt: now,
        metadata: {
          wordCount: this.calculateWordCount(content),
          readingTime: this.calculateReadingTime(content),
          lastCursorPosition: 0,
          version: 1,
          ...options.metadata
        }
      };
      
      // 儲存筆記
      const savedNote = await this.storage.saveNote(note);
      
      // 加入快取
      this.notes.set(savedNote.id, savedNote);
      
      // 更新索引
      this.updateSearchIndex(savedNote);
      this.updateTagIndex(savedNote);
      
      console.log(`建立新筆記: ${savedNote.title}`);
      this.emit('note-created', savedNote);
      
      return savedNote;
    } catch (error) {
      console.error('建立筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 更新筆記
   */
  async updateNote(noteId, updates) {
    try {
      const existingNote = this.notes.get(noteId);
      if (!existingNote) {
        throw new Error(`筆記不存在: ${noteId}`);
      }
      
      // 準備更新的筆記
      const updatedNote = {
        ...existingNote,
        ...updates,
        id: noteId, // 確保 ID 不被更改
        updatedAt: new Date().toISOString()
      };
      
      // 更新元資料
      if (updates.content !== undefined) {
        updatedNote.metadata = {
          ...existingNote.metadata,
          wordCount: this.calculateWordCount(updatedNote.content),
          readingTime: this.calculateReadingTime(updatedNote.content),
          version: (existingNote.metadata.version || 1) + 1
        };
      }
      
      // 版本控制
      if (this.options.enableVersioning && updates.content !== undefined) {
        await this.saveVersion(existingNote);
      }
      
      // 儲存更新
      const savedNote = await this.storage.saveNote(updatedNote);
      
      // 更新快取
      this.notes.set(noteId, savedNote);
      
      // 更新索引
      this.updateSearchIndex(savedNote);
      this.updateTagIndex(savedNote, existingNote);
      
      console.log(`筆記已更新: ${savedNote.title}`);
      this.emit('note-updated', savedNote, existingNote);
      
      return savedNote;
    } catch (error) {
      console.error('更新筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 刪除筆記
   */
  async deleteNote(noteId) {
    try {
      const note = this.notes.get(noteId);
      if (!note) {
        throw new Error(`筆記不存在: ${noteId}`);
      }
      
      // 從儲存中刪除
      await this.storage.deleteNote(noteId);
      
      // 從快取移除
      this.notes.delete(noteId);
      
      // 清理自動儲存計時器
      if (this.autoSaveTimers.has(noteId)) {
        clearTimeout(this.autoSaveTimers.get(noteId));
        this.autoSaveTimers.delete(noteId);
      }
      
      // 更新索引
      this.removeFromSearchIndex(noteId);
      this.removeFromTagIndex(note);
      
      // 如果刪除的是當前筆記，清除當前筆記
      if (this.currentNote && this.currentNote.id === noteId) {
        this.currentNote = null;
      }
      
      console.log(`筆記已刪除: ${note.title}`);
      this.emit('note-deleted', note);
      
      return note;
    } catch (error) {
      console.error('刪除筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 取得筆記
   */
  async getNote(noteId) {
    try {
      // 先檢查快取
      if (this.notes.has(noteId)) {
        return this.notes.get(noteId);
      }
      
      // 從儲存載入
      const note = await this.storage.loadNote(noteId);
      
      // 加入快取
      this.notes.set(noteId, note);
      
      return note;
    } catch (error) {
      console.error('取得筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 取得所有筆記
   */
  getAllNotes() {
    return Array.from(this.notes.values()).sort((a, b) => 
      new Date(b.updatedAt) - new Date(a.updatedAt)
    );
  }

  /**
   * 搜尋筆記
   */
  async searchNotes(query, options = {}) {
    try {
      const {
        fields = ['title', 'content'],
        tags = [],
        sortBy = 'relevance',
        limit = 50
      } = options;
      
      if (!query.trim() && tags.length === 0) {
        return this.getAllNotes().slice(0, limit);
      }
      
      // 使用儲存管理器的搜尋功能
      const results = await this.storage.searchNotes(query, {
        fields,
        tags,
        limit
      });
      
      return results;
    } catch (error) {
      console.error('搜尋筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 根據標籤過濾筆記
   */
  filterNotesByTags(tags) {
    if (!tags || tags.length === 0) {
      return this.getAllNotes();
    }
    
    return this.getAllNotes().filter(note => {
      const noteTags = note.tags || [];
      return tags.every(tag => noteTags.includes(tag));
    });
  }

  /**
   * 取得所有標籤
   */
  getAllTags() {
    const tagCounts = new Map();
    
    for (const note of this.notes.values()) {
      for (const tag of note.tags || []) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }
    
    return Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }

  /**
   * 設定當前筆記
   */
  setCurrentNote(noteId) {
    const note = this.notes.get(noteId);
    if (note) {
      this.currentNote = note;
      this.emit('current-note-changed', note);
      return note;
    }
    return null;
  }

  /**
   * 取得當前筆記
   */
  getCurrentNote() {
    return this.currentNote;
  }

  /**
   * 自動儲存筆記
   */
  scheduleAutoSave(noteId, updates) {
    if (!this.options.autoSave) return;
    
    // 清除現有計時器
    if (this.autoSaveTimers.has(noteId)) {
      clearTimeout(this.autoSaveTimers.get(noteId));
    }
    
    // 設定新的計時器
    const timer = setTimeout(async () => {
      try {
        await this.updateNote(noteId, updates);
        this.autoSaveTimers.delete(noteId);
      } catch (error) {
        console.error('自動儲存失敗:', error);
      }
    }, this.options.autoSaveDelay);
    
    this.autoSaveTimers.set(noteId, timer);
  }

  /**
   * 立即儲存筆記
   */
  async saveNote(noteId, updates) {
    // 清除自動儲存計時器
    if (this.autoSaveTimers.has(noteId)) {
      clearTimeout(this.autoSaveTimers.get(noteId));
      this.autoSaveTimers.delete(noteId);
    }
    
    return await this.updateNote(noteId, updates);
  }

  /**
   * 複製筆記
   */
  async duplicateNote(noteId) {
    try {
      const originalNote = await this.getNote(noteId);
      
      const duplicatedNote = await this.createNote(
        `${originalNote.title} (副本)`,
        originalNote.content,
        {
          tags: [...(originalNote.tags || [])],
          metadata: {
            ...originalNote.metadata,
            lastCursorPosition: 0,
            version: 1
          }
        }
      );
      
      return duplicatedNote;
    } catch (error) {
      console.error('複製筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 匯出筆記
   */
  async exportNote(noteId, format = 'markdown') {
    try {
      const note = await this.getNote(noteId);
      
      switch (format.toLowerCase()) {
        case 'markdown':
          return this.exportAsMarkdown(note);
        case 'html':
          return this.exportAsHTML(note);
        case 'json':
          return this.exportAsJSON(note);
        case 'txt':
          return this.exportAsText(note);
        default:
          throw new Error(`不支援的匯出格式: ${format}`);
      }
    } catch (error) {
      console.error('匯出筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 匯出為 Markdown
   */
  exportAsMarkdown(note) {
    let content = `# ${note.title}\n\n`;
    
    if (note.tags && note.tags.length > 0) {
      content += `**標籤:** ${note.tags.join(', ')}\n`;
    }
    
    content += `**建立時間:** ${new Date(note.createdAt).toLocaleString()}\n`;
    content += `**更新時間:** ${new Date(note.updatedAt).toLocaleString()}\n\n`;
    content += `---\n\n`;
    content += note.content;
    
    return content;
  }

  /**
   * 匯出為 HTML
   */
  exportAsHTML(note) {
    // 這裡可以整合 Marked.js 來轉換 Markdown
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>${note.title}</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
        .metadata { color: #666; font-size: 0.9em; margin-bottom: 20px; }
        .tags { margin: 10px 0; }
        .tag { background: #e0e0e0; padding: 2px 6px; border-radius: 3px; margin-right: 5px; }
    </style>
</head>
<body>
    <h1>${note.title}</h1>
    <div class="metadata">
        <div class="tags">
            ${(note.tags || []).map(tag => `<span class="tag">${tag}</span>`).join('')}
        </div>
        <p>建立時間: ${new Date(note.createdAt).toLocaleString()}</p>
        <p>更新時間: ${new Date(note.updatedAt).toLocaleString()}</p>
    </div>
    <hr>
    <pre>${note.content}</pre>
</body>
</html>`;
  }

  /**
   * 匯出為 JSON
   */
  exportAsJSON(note) {
    return JSON.stringify(note, null, 2);
  }

  /**
   * 匯出為純文字
   */
  exportAsText(note) {
    let content = `${note.title}\n`;
    content += '='.repeat(note.title.length) + '\n\n';
    
    if (note.tags && note.tags.length > 0) {
      content += `標籤: ${note.tags.join(', ')}\n`;
    }
    
    content += `建立時間: ${new Date(note.createdAt).toLocaleString()}\n`;
    content += `更新時間: ${new Date(note.updatedAt).toLocaleString()}\n\n`;
    content += note.content;
    
    return content;
  }

  /**
   * 產生筆記 ID
   */
  generateNoteId() {
    return 'note_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  /**
   * 計算字數
   */
  calculateWordCount(content) {
    if (!content) return 0;
    
    // 移除 Markdown 語法
    const plainText = content
      .replace(/[#*`_~\[\]()]/g, '')
      .replace(/!\[.*?\]\(.*?\)/g, '')
      .replace(/\[.*?\]\(.*?\)/g, '')
      .trim();
    
    // 計算中英文字數
    const chineseChars = (plainText.match(/[\u4e00-\u9fff]/g) || []).length;
    const englishWords = (plainText.match(/[a-zA-Z]+/g) || []).length;
    
    return chineseChars + englishWords;
  }

  /**
   * 計算閱讀時間
   */
  calculateReadingTime(content) {
    const wordCount = this.calculateWordCount(content);
    // 假設每分鐘閱讀 200 個中文字或 250 個英文單字
    const readingSpeed = 225;
    return Math.max(1, Math.ceil(wordCount / readingSpeed));
  }

  /**
   * 建立搜尋索引
   */
  buildSearchIndex() {
    this.searchIndex.clear();
    
    for (const note of this.notes.values()) {
      this.updateSearchIndex(note);
    }
    
    console.log('搜尋索引建立完成');
  }

  /**
   * 更新搜尋索引
   */
  updateSearchIndex(note) {
    const keywords = this.extractKeywords(note);
    this.searchIndex.set(note.id, keywords);
  }

  /**
   * 從搜尋索引移除
   */
  removeFromSearchIndex(noteId) {
    this.searchIndex.delete(noteId);
  }

  /**
   * 提取關鍵字
   */
  extractKeywords(note) {
    const text = `${note.title} ${note.content} ${(note.tags || []).join(' ')}`;
    return text.toLowerCase()
      .replace(/[^\w\s\u4e00-\u9fff]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 1);
  }

  /**
   * 建立標籤索引
   */
  buildTagIndex() {
    this.tagIndex.clear();
    
    for (const note of this.notes.values()) {
      this.updateTagIndex(note);
    }
    
    console.log('標籤索引建立完成');
  }

  /**
   * 更新標籤索引
   */
  updateTagIndex(note, previousNote = null) {
    // 移除舊標籤
    if (previousNote && previousNote.tags) {
      for (const tag of previousNote.tags) {
        const noteIds = this.tagIndex.get(tag) || new Set();
        noteIds.delete(note.id);
        if (noteIds.size === 0) {
          this.tagIndex.delete(tag);
        } else {
          this.tagIndex.set(tag, noteIds);
        }
      }
    }
    
    // 添加新標籤
    if (note.tags) {
      for (const tag of note.tags) {
        if (!this.tagIndex.has(tag)) {
          this.tagIndex.set(tag, new Set());
        }
        this.tagIndex.get(tag).add(note.id);
      }
    }
  }

  /**
   * 從標籤索引移除
   */
  removeFromTagIndex(note) {
    if (note.tags) {
      for (const tag of note.tags) {
        const noteIds = this.tagIndex.get(tag);
        if (noteIds) {
          noteIds.delete(note.id);
          if (noteIds.size === 0) {
            this.tagIndex.delete(tag);
          }
        }
      }
    }
  }

  /**
   * 儲存版本
   */
  async saveVersion(note) {
    try {
      // 簡化的版本控制，可以擴展
      const versionData = {
        noteId: note.id,
        content: note.content,
        timestamp: new Date().toISOString(),
        version: note.metadata.version || 1
      };
      
      // 這裡可以儲存到單獨的版本檔案
      console.log(`版本已儲存: ${note.title} v${versionData.version}`);
    } catch (error) {
      console.error('儲存版本失敗:', error);
    }
  }

  /**
   * 設定儲存事件監聽器
   */
  setupStorageListeners() {
    this.storage.on('note-saved', (note) => {
      this.emit('note-saved', note);
    });
    
    this.storage.on('note-deleted', (noteId) => {
      this.emit('note-deleted', noteId);
    });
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
   * 銷毀筆記管理器
   */
  async destroy() {
    try {
      // 清除所有自動儲存計時器
      for (const timer of this.autoSaveTimers.values()) {
        clearTimeout(timer);
      }
      this.autoSaveTimers.clear();
      
      // 清理快取和索引
      this.notes.clear();
      this.searchIndex.clear();
      this.tagIndex.clear();
      this.eventListeners.clear();
      
      this.currentNote = null;
      this.isInitialized = false;
      
      console.log('NoteManager 已銷毀');
    } catch (error) {
      console.error('銷毀 NoteManager 時發生錯誤:', error);
    }
  }
}

module.exports = NoteManager;