/*
---
task_id: "2.4"
status: "Completed"
next_task: "2.5"
documentation_status: "Completed"
documentation_next_task: "2.5"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * SearchEngine 類別
 * 負責處理筆記的全文搜尋、標籤搜尋和搜尋索引管理
 * 提供高效能的搜尋功能和結果排序
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

// 導入共享模組
const { 
  isValidNote 
} = require(path.join(__dirname, '../../shared/types'));
const { 
  SEARCH_CONFIG, 
  ERROR_CODES, 
  PERFORMANCE_CONFIG 
} = require(path.join(__dirname, '../../shared/constants'));
const { 
  StringUtils, 
  PerformanceUtils 
} = require(path.join(__dirname, '../../shared/utils'));

class SearchEngine {
  constructor(storageManager) {
    this.storageManager = storageManager;
    
    // 搜尋索引
    this.searchIndex = new Map();
    this.tagIndex = new Map();
    this.titleIndex = new Map();
    this.contentIndex = new Map();
    
    // 搜尋快取
    this.searchCache = new Map();
    this.cacheSize = PERFORMANCE_CONFIG.SEARCH_CACHE_SIZE;
    
    // 搜尋統計
    this.searchStats = {
      totalSearches: 0,
      cacheHits: 0,
      indexSize: 0,
      lastIndexUpdate: null
    };
    
    // 索引狀態
    this.isIndexing = false;
    this.isIndexReady = false;
    this.indexVersion = '1.0.0';
    
    // 防抖搜尋
    this.debouncedSearch = PerformanceUtils.debounce(
      this._performSearch.bind(this), 
      SEARCH_CONFIG.DEBOUNCE_DELAY
    );
  }

  /**
   * 初始化搜尋引擎
   * 建立搜尋索引和載入快取
   */
  async initialize() {
    try {
      console.log('初始化搜尋引擎...');
      
      // 確保 StorageManager 已初始化
      if (!this.storageManager.isReady) {
        throw new Error('StorageManager 尚未準備就緒');
      }
      
      // 嘗試載入搜尋索引
      const indexLoaded = await this.loadSearchIndex();
      
      // 如果索引不存在或過期，重建索引
      if (!indexLoaded || !this.isIndexReady || await this.isIndexOutdated()) {
        await this.rebuildSearchIndex();
      }
      
      console.log('搜尋引擎初始化完成');
      return true;
    } catch (error) {
      console.error('搜尋引擎初始化失敗:', error);
      throw new Error(`${ERROR_CODES.SEARCH.INDEX_ERROR}: ${error.message}`);
    }
  }

  /**
   * 執行搜尋
   * @param {string} query - 搜尋查詢
   * @param {Object} options - 搜尋選項
   * @returns {Promise<Array>} 搜尋結果
   */
  async search(query, options = {}) {
    try {
      // 驗證輸入
      if (!query || typeof query !== 'string') {
        return [];
      }
      
      query = query.trim();
      if (query.length === 0) {
        return [];
      }
      
      // 更新搜尋統計
      this.searchStats.totalSearches++;
      
      // 檢查快取
      const cacheKey = this._generateCacheKey(query, options);
      if (this.searchCache.has(cacheKey)) {
        this.searchStats.cacheHits++;
        console.log(`搜尋快取命中: ${query}`);
        return this.searchCache.get(cacheKey);
      }
      
      // 執行搜尋
      const results = await this._performSearch(query, options);
      
      // 快取結果
      this._cacheSearchResult(cacheKey, results);
      
      console.log(`搜尋完成: "${query}" 找到 ${results.length} 個結果`);
      return results;
    } catch (error) {
      console.error('搜尋執行失敗:', error);
      throw new Error(`${ERROR_CODES.SEARCH.SEARCH_FAILED}: ${error.message}`);
    }
  }

  /**
   * 即時搜尋 (防抖處理)
   * @param {string} query - 搜尋查詢
   * @param {Object} options - 搜尋選項
   * @param {Function} callback - 結果回調函式
   */
  searchLive(query, options = {}, callback) {
    this.debouncedSearch(query, options).then(callback).catch(console.error);
  }

  /**
   * 標籤搜尋
   * @param {string|Array} tags - 標籤或標籤陣列
   * @param {Object} options - 搜尋選項
   * @returns {Promise<Array>} 搜尋結果
   */
  async searchByTags(tags, options = {}) {
    try {
      const tagArray = Array.isArray(tags) ? tags : [tags];
      const results = [];
      
      for (const tag of tagArray) {
        if (this.tagIndex.has(tag.toLowerCase())) {
          const noteIds = this.tagIndex.get(tag.toLowerCase());
          for (const noteId of noteIds) {
            if (!results.find(r => r.id === noteId)) {
              const note = await this.storageManager.getNote(noteId);
              if (note) {
                results.push(this._createSearchResult(note, tag, 'tag'));
              }
            }
          }
        }
      }
      
      // 排序結果
      return this._sortSearchResults(results, options);
    } catch (error) {
      console.error('標籤搜尋失敗:', error);
      throw error;
    }
  }

  /**
   * 取得搜尋建議
   * @param {string} query - 部分查詢
   * @param {number} limit - 建議數量限制
   * @returns {Promise<Array>} 搜尋建議
   */
  async getSearchSuggestions(query, limit = 10) {
    try {
      if (!query || query.length < 2) {
        return [];
      }
      
      const suggestions = new Set();
      const lowerQuery = query.toLowerCase();
      
      // 從標題索引中搜尋建議
      for (const [term, noteIds] of this.titleIndex) {
        if (term.includes(lowerQuery) && suggestions.size < limit) {
          suggestions.add(term);
        }
      }
      
      // 從標籤索引中搜尋建議
      for (const [tag, noteIds] of this.tagIndex) {
        if (tag.includes(lowerQuery) && suggestions.size < limit) {
          suggestions.add(`#${tag}`);
        }
      }
      
      return Array.from(suggestions).slice(0, limit);
    } catch (error) {
      console.error('取得搜尋建議失敗:', error);
      return [];
    }
  }

  /**
   * 重建搜尋索引
   */
  async rebuildSearchIndex() {
    if (this.isIndexing) {
      console.log('索引重建正在進行中...');
      return;
    }
    
    try {
      this.isIndexing = true;
      console.log('開始重建搜尋索引...');
      
      // 清空現有索引
      this.searchIndex.clear();
      this.tagIndex.clear();
      this.titleIndex.clear();
      this.contentIndex.clear();
      
      // 取得所有筆記
      const notes = await this.storageManager.getAllNotes();
      console.log(`開始索引 ${notes.length} 筆記...`);
      
      // 建立索引
      for (const note of notes) {
        if (isValidNote(note)) {
          this._indexNote(note);
        }
      }
      
      // 更新索引狀態
      this.isIndexReady = true;
      this.searchStats.indexSize = this.searchIndex.size;
      this.searchStats.lastIndexUpdate = new Date().toISOString();
      
      // 儲存索引到檔案（在測試環境中可能會失敗，忽略錯誤）
      try {
        await this.saveSearchIndex();
      } catch (saveError) {
        console.warn('儲存索引失敗，但索引已在記憶體中建立:', saveError.message);
      }
      
      console.log(`搜尋索引重建完成，共索引 ${this.searchIndex.size} 個詞項`);
    } catch (error) {
      console.error('重建搜尋索引失敗:', error);
      this.isIndexReady = false;
      throw error;
    } finally {
      this.isIndexing = false;
    }
  }

  /**
   * 更新單一筆記的索引
   * @param {Object} note - 筆記物件
   */
  async updateNoteIndex(note) {
    try {
      if (!isValidNote(note)) {
        return;
      }
      
      // 移除舊索引
      this._removeNoteFromIndex(note.id);
      
      // 添加新索引
      this._indexNote(note);
      
      // 清除相關快取
      this._clearRelatedCache(note);
      
      // 更新統計
      this.searchStats.indexSize = this.searchIndex.size;
      this.searchStats.lastIndexUpdate = new Date().toISOString();
      
      console.log(`更新筆記索引: ${note.id}`);
    } catch (error) {
      console.error('更新筆記索引失敗:', error);
    }
  }

  /**
   * 從索引中移除筆記
   * @param {string} noteId - 筆記 ID
   */
  async removeNoteFromIndex(noteId) {
    try {
      this._removeNoteFromIndex(noteId);
      
      // 更新統計
      this.searchStats.indexSize = this.searchIndex.size;
      this.searchStats.lastIndexUpdate = new Date().toISOString();
      
      console.log(`從索引移除筆記: ${noteId}`);
    } catch (error) {
      console.error('從索引移除筆記失敗:', error);
    }
  }

  // ================== 私有方法 ==================

  /**
   * 執行實際搜尋
   * @param {string} query - 搜尋查詢
   * @param {Object} options - 搜尋選項
   * @returns {Promise<Array>} 搜尋結果
   */
  async _performSearch(query, options = {}) {
    const {
      searchIn = ['title', 'content', 'tags'], // 搜尋範圍
      matchMode = 'fuzzy', // 匹配模式: exact, fuzzy, regex
      sortBy = 'relevance', // 排序方式: relevance, date, title
      limit = 50, // 結果數量限制
      includeHighlight = true // 是否包含高亮資訊
    } = options;
    
    const results = new Map();
    const terms = this._parseQuery(query);
    
    // 搜尋不同範圍
    for (const term of terms) {
      if (searchIn.includes('title')) {
        await this._searchInTitles(term, results, matchMode, includeHighlight);
      }
      
      if (searchIn.includes('content')) {
        await this._searchInContent(term, results, matchMode, includeHighlight);
      }
      
      if (searchIn.includes('tags')) {
        await this._searchInTags(term, results, matchMode, includeHighlight);
      }
    }
    
    // 轉換為陣列並排序
    const sortedResults = this._sortSearchResults(Array.from(results.values()), options);
    
    // 限制結果數量
    return sortedResults.slice(0, limit);
  }

  /**
   * 解析搜尋查詢
   * @param {string} query - 搜尋查詢
   * @returns {Array} 搜尋詞項
   */
  _parseQuery(query) {
    // 使用與 _extractTerms 相同的邏輯來解析查詢
    return this._extractTerms(query);
  }

  /**
   * 在標題中搜尋
   */
  async _searchInTitles(term, results, matchMode, includeHighlight) {
    for (const [indexTerm, noteIds] of this.titleIndex) {
      if (this._isMatch(indexTerm, term, matchMode)) {
        for (const noteId of noteIds) {
          try {
            const note = await this.storageManager.getNote(noteId);
            if (note) {
              const resultKey = noteId;
              if (!results.has(resultKey)) {
                results.set(resultKey, this._createSearchResult(note, term, 'title'));
              } else {
                // 增加相關性分數
                results.get(resultKey).relevanceScore += 0.5;
              }
              
              if (includeHighlight) {
                this._addHighlight(results.get(resultKey), 'title', term, note.title);
              }
            }
          } catch (error) {
            console.warn(`讀取筆記失敗: ${noteId}`, error);
            throw error; // 重新拋出錯誤讓上層處理
          }
        }
      }
    }
  }

  /**
   * 在內容中搜尋
   */
  async _searchInContent(term, results, matchMode, includeHighlight) {
    for (const [indexTerm, noteIds] of this.contentIndex) {
      if (this._isMatch(indexTerm, term, matchMode)) {
        for (const noteId of noteIds) {
          const note = await this.storageManager.getNote(noteId);
          if (note) {
            const resultKey = noteId;
            if (!results.has(resultKey)) {
              results.set(resultKey, this._createSearchResult(note, term, 'content'));
            } else {
              // 增加相關性分數
              results.get(resultKey).relevanceScore += 0.3;
            }
            
            if (includeHighlight) {
              this._addHighlight(results.get(resultKey), 'content', term, note.content);
            }
          }
        }
      }
    }
  }

  /**
   * 在標籤中搜尋
   */
  async _searchInTags(term, results, matchMode, includeHighlight) {
    for (const [tag, noteIds] of this.tagIndex) {
      if (this._isMatch(tag, term, matchMode)) {
        for (const noteId of noteIds) {
          const note = await this.storageManager.getNote(noteId);
          if (note) {
            const resultKey = noteId;
            if (!results.has(resultKey)) {
              results.set(resultKey, this._createSearchResult(note, term, 'tag'));
            } else {
              // 增加相關性分數
              results.get(resultKey).relevanceScore += 0.7;
            }
            
            if (includeHighlight) {
              this._addHighlight(results.get(resultKey), 'tags', term, note.tags.join(' '));
            }
          }
        }
      }
    }
  }

  /**
   * 檢查是否匹配
   */
  _isMatch(indexTerm, searchTerm, matchMode) {
    switch (matchMode) {
      case 'exact':
        return indexTerm === searchTerm;
      case 'fuzzy':
        return indexTerm.includes(searchTerm) || searchTerm.includes(indexTerm);
      case 'regex':
        try {
          const regex = new RegExp(searchTerm, 'i');
          return regex.test(indexTerm);
        } catch {
          return indexTerm.includes(searchTerm);
        }
      default:
        return indexTerm.includes(searchTerm);
    }
  }

  /**
   * 建立搜尋結果物件
   */
  _createSearchResult(note, searchTerm, matchType) {
    return {
      id: note.id,
      title: note.title,
      content: note.content,
      tags: note.tags,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      metadata: note.metadata,
      searchTerm,
      matchType,
      relevanceScore: this._calculateRelevanceScore(note, searchTerm, matchType),
      highlights: []
    };
  }

  /**
   * 計算相關性分數
   */
  _calculateRelevanceScore(note, searchTerm, matchType) {
    let score = 0;
    
    // 基礎分數
    const baseScores = {
      'title': 1.0,
      'tag': 0.8,
      'content': 0.5
    };
    score += baseScores[matchType] || 0.3;
    
    // 標題匹配加分
    if (note.title.toLowerCase().includes(searchTerm.toLowerCase())) {
      score += 0.5;
    }
    
    // 精確匹配加分
    if (note.title.toLowerCase() === searchTerm.toLowerCase()) {
      score += 1.0;
    }
    
    // 內容長度調整
    const contentLength = note.content.length;
    if (contentLength > 0) {
      const termFrequency = (note.content.toLowerCase().match(new RegExp(searchTerm.toLowerCase(), 'g')) || []).length;
      score += (termFrequency / contentLength) * 100;
    }
    
    // 最近更新加分
    const daysSinceUpdate = (Date.now() - new Date(note.updatedAt)) / (1000 * 60 * 60 * 24);
    if (daysSinceUpdate < 7) {
      score += 0.2;
    }
    
    return Math.round(score * 100) / 100;
  }

  /**
   * 添加高亮資訊
   */
  _addHighlight(result, field, term, text) {
    const regex = new RegExp(`(${term})`, 'gi');
    const matches = [];
    let match;
    
    while ((match = regex.exec(text)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const context = this._getContext(text, start, end);
      
      matches.push({
        field,
        start,
        end,
        matchedText: match[0],
        context
      });
    }
    
    result.highlights.push(...matches);
  }

  /**
   * 取得匹配上下文
   */
  _getContext(text, start, end, contextLength = 50) {
    const beforeStart = Math.max(0, start - contextLength);
    const afterEnd = Math.min(text.length, end + contextLength);
    
    let before = text.substring(beforeStart, start);
    let after = text.substring(end, afterEnd);
    let matched = text.substring(start, end);
    
    // 確保上下文在單詞邊界
    if (beforeStart > 0) {
      const spaceIndex = before.indexOf(' ');
      if (spaceIndex !== -1) {
        before = '...' + before.substring(spaceIndex);
      }
    }
    
    if (afterEnd < text.length) {
      const spaceIndex = after.lastIndexOf(' ');
      if (spaceIndex !== -1) {
        after = after.substring(0, spaceIndex) + '...';
      }
    }
    
    return before + matched + after;
  }

  /**
   * 排序搜尋結果
   */
  _sortSearchResults(results, options) {
    const { sortBy = 'relevance' } = options;
    
    return results.sort((a, b) => {
      switch (sortBy) {
        case 'relevance':
          return b.relevanceScore - a.relevanceScore;
        case 'date':
          return new Date(b.updatedAt) - new Date(a.updatedAt);
        case 'title':
          return a.title.localeCompare(b.title);
        default:
          return b.relevanceScore - a.relevanceScore;
      }
    });
  }

  /**
   * 為筆記建立索引
   */
  _indexNote(note) {
    const noteId = note.id;
    
    // 索引標題
    const titleTerms = this._extractTerms(note.title);
    for (const term of titleTerms) {
      this._addToIndex(this.titleIndex, term, noteId);
      this._addToIndex(this.searchIndex, term, noteId);
    }
    
    // 索引內容
    const contentTerms = this._extractTerms(note.content);
    for (const term of contentTerms) {
      this._addToIndex(this.contentIndex, term, noteId);
      this._addToIndex(this.searchIndex, term, noteId);
    }
    
    // 索引標籤
    for (const tag of note.tags) {
      const normalizedTag = tag.toLowerCase().trim();
      this._addToIndex(this.tagIndex, normalizedTag, noteId);
      this._addToIndex(this.searchIndex, normalizedTag, noteId);
    }
  }

  /**
   * 從索引中移除筆記
   */
  _removeNoteFromIndex(noteId) {
    // 從所有索引中移除
    this._removeFromIndex(this.searchIndex, noteId);
    this._removeFromIndex(this.titleIndex, noteId);
    this._removeFromIndex(this.contentIndex, noteId);
    this._removeFromIndex(this.tagIndex, noteId);
  }

  /**
   * 提取詞項
   */
  _extractTerms(text) {
    if (!text || typeof text !== 'string') {
      return [];
    }
    
    const terms = [];
    const cleanText = text.toLowerCase().replace(/[^\w\s\u4e00-\u9fa5]/g, ' ');
    
    // 分詞處理
    const words = cleanText.split(/\s+/).filter(term => term.length > 0);
    
    for (const word of words) {
      // 對於中文，每個字符都作為一個詞項
      if (/[\u4e00-\u9fa5]/.test(word)) {
        for (let i = 0; i < word.length; i++) {
          const char = word[i];
          if (!SEARCH_CONFIG.STOP_WORDS.includes(char)) {
            terms.push(char);
          }
        }
        // 也添加完整詞語
        if (word.length >= SEARCH_CONFIG.MIN_SEARCH_LENGTH && !SEARCH_CONFIG.STOP_WORDS.includes(word)) {
          terms.push(word);
        }
      } else {
        // 英文詞語
        if (word.length >= SEARCH_CONFIG.MIN_SEARCH_LENGTH && !SEARCH_CONFIG.STOP_WORDS.includes(word)) {
          terms.push(word);
        }
      }
    }
    
    return [...new Set(terms)]; // 去重
  }

  /**
   * 添加到索引
   */
  _addToIndex(index, term, noteId) {
    if (!index.has(term)) {
      index.set(term, new Set());
    }
    index.get(term).add(noteId);
  }

  /**
   * 從索引移除
   */
  _removeFromIndex(index, noteId) {
    for (const [term, noteIds] of index) {
      noteIds.delete(noteId);
      if (noteIds.size === 0) {
        index.delete(term);
      }
    }
  }

  /**
   * 產生快取鍵
   */
  _generateCacheKey(query, options) {
    return `${query}:${JSON.stringify(options)}`;
  }

  /**
   * 快取搜尋結果
   */
  _cacheSearchResult(key, results) {
    // LRU 快取實作
    if (this.searchCache.size >= this.cacheSize) {
      const firstKey = this.searchCache.keys().next().value;
      this.searchCache.delete(firstKey);
    }
    
    this.searchCache.set(key, results);
  }

  /**
   * 清除相關快取
   */
  _clearRelatedCache(note) {
    // 清除包含此筆記的快取項目
    const keysToDelete = [];
    for (const [key, results] of this.searchCache) {
      if (results.some(result => result.id === note.id)) {
        keysToDelete.push(key);
      }
    }
    
    for (const key of keysToDelete) {
      this.searchCache.delete(key);
    }
  }

  /**
   * 載入搜尋索引
   */
  async loadSearchIndex() {
    try {
      const configDir = this.storageManager.configDir || '/tmp/test-config';
      const indexPath = path.join(configDir, 'search-index.json');
      
      if (!fsSync.existsSync(indexPath)) {
        console.log('搜尋索引檔案不存在，將重建索引');
        return false;
      }
      
      const indexData = await fs.readFile(indexPath, 'utf8');
      const savedIndex = JSON.parse(indexData);
      
      // 檢查索引版本
      if (savedIndex.version !== this.indexVersion) {
        console.log('搜尋索引版本不符，將重建索引');
        return false;
      }
      
      // 還原索引
      this._deserializeIndex(savedIndex);
      this.isIndexReady = true;
      
      console.log('搜尋索引載入成功');
      return true;
    } catch (error) {
      console.warn('載入搜尋索引失敗:', error);
      return false;
    }
  }

  /**
   * 儲存搜尋索引
   */
  async saveSearchIndex() {
    try {
      const configDir = this.storageManager.configDir || '/tmp/test-config';
      const indexPath = path.join(configDir, 'search-index.json');
      
      const indexData = {
        version: this.indexVersion,
        timestamp: new Date().toISOString(),
        stats: this.searchStats,
        searchIndex: this._serializeIndex(this.searchIndex),
        titleIndex: this._serializeIndex(this.titleIndex),
        contentIndex: this._serializeIndex(this.contentIndex),
        tagIndex: this._serializeIndex(this.tagIndex)
      };
      
      await fs.writeFile(indexPath, JSON.stringify(indexData, null, 2));
      console.log('搜尋索引儲存成功');
    } catch (error) {
      console.error('儲存搜尋索引失敗:', error);
    }
  }

  /**
   * 序列化索引
   */
  _serializeIndex(index) {
    const serialized = {};
    for (const [key, value] of index) {
      serialized[key] = Array.from(value);
    }
    return serialized;
  }

  /**
   * 反序列化索引
   */
  _deserializeIndex(savedIndex) {
    this.searchStats = savedIndex.stats || this.searchStats;
    
    this.searchIndex = this._restoreIndex(savedIndex.searchIndex);
    this.titleIndex = this._restoreIndex(savedIndex.titleIndex);
    this.contentIndex = this._restoreIndex(savedIndex.contentIndex);
    this.tagIndex = this._restoreIndex(savedIndex.tagIndex);
  }

  /**
   * 還原索引
   */
  _restoreIndex(serializedIndex) {
    const index = new Map();
    for (const [key, value] of Object.entries(serializedIndex || {})) {
      index.set(key, new Set(value));
    }
    return index;
  }

  /**
   * 檢查索引是否過期
   */
  async isIndexOutdated() {
    if (!this.searchStats.lastIndexUpdate) {
      return true;
    }
    
    try {
      const notes = await this.storageManager.getAllNotes();
      const lastNoteUpdate = Math.max(...notes.map(note => 
        new Date(note.updatedAt).getTime()
      ));
      
      const lastIndexUpdate = new Date(this.searchStats.lastIndexUpdate).getTime();
      
      return lastNoteUpdate > lastIndexUpdate;
    } catch (error) {
      console.warn('檢查索引是否過期失敗:', error);
      return true;
    }
  }

  /**
   * 取得搜尋統計
   */
  getSearchStats() {
    return {
      ...this.searchStats,
      cacheHitRate: this.searchStats.totalSearches > 0 
        ? Math.round((this.searchStats.cacheHits / this.searchStats.totalSearches) * 100) 
        : 0,
      isIndexReady: this.isIndexReady,
      isIndexing: this.isIndexing
    };
  }

  /**
   * 清除搜尋快取
   */
  clearSearchCache() {
    this.searchCache.clear();
    console.log('搜尋快取已清除');
  }

  /**
   * 關閉搜尋引擎
   */
  async shutdown() {
    try {
      console.log('關閉搜尋引擎...');
      
      // 儲存索引
      if (this.isIndexReady) {
        await this.saveSearchIndex();
      }
      
      // 清理資源
      this.searchCache.clear();
      this.searchIndex.clear();
      this.titleIndex.clear();
      this.contentIndex.clear();
      this.tagIndex.clear();
      
      this.isIndexReady = false;
      console.log('搜尋引擎已關閉');
    } catch (error) {
      console.error('關閉搜尋引擎失敗:', error);
    }
  }
}

module.exports = SearchEngine;