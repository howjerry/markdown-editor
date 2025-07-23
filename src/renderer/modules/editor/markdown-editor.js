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
 * Markdown 編輯器核心模組
 * 負責 Markdown 編輯、預覽、格式化和編輯歷史管理
 * 整合 Marked.js 和 Prism.js 提供完整的編輯體驗
 */

/**
 * Markdown 編輯器類別
 * 提供完整的 Markdown 編輯功能
 */
class MarkdownEditor {
  constructor(container, options = {}) {
    if (!container) {
      throw new Error('MarkdownEditor 需要容器元素');
    }

    this.container = container;
    this.options = {
      theme: options.theme || 'light',
      viewMode: options.viewMode || 'split', // 'edit', 'preview', 'split'
      enableLineNumbers: options.enableLineNumbers !== false,
      enableWordWrap: options.enableWordWrap !== false,
      enableAutoComplete: options.enableAutoComplete !== false,
      fontSize: options.fontSize || 14,
      fontFamily: options.fontFamily || 'Monaco, "Cascadia Code", "Roboto Mono", monospace',
      tabSize: options.tabSize || 2,
      enableVimMode: options.enableVimMode || false,
      enableSpellCheck: options.enableSpellCheck !== false,
      autoSave: options.autoSave !== false,
      autoSaveDelay: options.autoSaveDelay || 2000,
      ...options
    };

    // DOM 元素
    this.elements = {};
    
    // 編輯器狀態
    this.state = {
      currentNote: null,
      hasUnsavedChanges: false,
      viewMode: this.options.viewMode,
      cursorPosition: { line: 0, ch: 0 },
      scrollPosition: { top: 0, left: 0 },
      searchTerm: '',
      searchResults: [],
      currentSearchIndex: -1
    };

    // 編輯歷史
    this.history = {
      undoStack: [],
      redoStack: [],
      maxSize: 100,
      isCapturing: true
    };

    // 事件發射器
    this.eventListeners = new Map();
    
    // 自動儲存計時器
    this.autoSaveTimer = null;
    
    // 搜尋高亮
    this.searchHighlights = [];
    
    // 初始化狀態
    this.isInitialized = false;
    
    console.log('MarkdownEditor 已建立');
  }

  /**
   * 初始化編輯器
   */
  async initialize() {
    try {
      console.log('正在初始化 Markdown 編輯器...');
      
      // 建立 UI 結構
      this.createEditorUI();
      
      // 設定事件監聽器
      this.setupEventListeners();
      
      // 初始化外部程式庫
      await this.initializeLibraries();
      
      // 應用設定
      this.applySettings();
      
      // 設定快捷鍵
      this.setupKeyboardShortcuts();
      
      this.isInitialized = true;
      console.log('Markdown 編輯器初始化完成');
      
      this.emit('editor-initialized');
      
    } catch (error) {
      console.error('Markdown 編輯器初始化失敗:', error);
      throw error;
    }
  }

  /**
   * 建立編輯器 UI 結構
   */
  createEditorUI() {
    this.container.innerHTML = `
      <div class="markdown-editor" data-theme="${this.options.theme}">
        <!-- 工具列 -->
        <div class="editor-toolbar">
          <div class="toolbar-group">
            <button class="toolbar-btn" data-action="bold" title="粗體 (Ctrl+B)">
              <span class="icon">B</span>
            </button>
            <button class="toolbar-btn" data-action="italic" title="斜體 (Ctrl+I)">
              <span class="icon">I</span>
            </button>
            <button class="toolbar-btn" data-action="strikethrough" title="刪除線">
              <span class="icon">S</span>
            </button>
          </div>
          
          <div class="toolbar-group">
            <button class="toolbar-btn" data-action="heading1" title="標題 1">
              <span class="icon">H1</span>
            </button>
            <button class="toolbar-btn" data-action="heading2" title="標題 2">
              <span class="icon">H2</span>
            </button>
            <button class="toolbar-btn" data-action="heading3" title="標題 3">
              <span class="icon">H3</span>
            </button>
          </div>
          
          <div class="toolbar-group">
            <button class="toolbar-btn" data-action="bulletList" title="無序清單">
              <span class="icon">•</span>
            </button>
            <button class="toolbar-btn" data-action="numberedList" title="有序清單">
              <span class="icon">1.</span>
            </button>
            <button class="toolbar-btn" data-action="quote" title="引用">
              <span class="icon">"</span>
            </button>
          </div>
          
          <div class="toolbar-group">
            <button class="toolbar-btn" data-action="link" title="連結 (Ctrl+K)">
              <span class="icon">🔗</span>
            </button>
            <button class="toolbar-btn" data-action="image" title="圖片">
              <span class="icon">🖼️</span>
            </button>
            <button class="toolbar-btn" data-action="code" title="程式碼">
              <span class="icon">\`</span>
            </button>
            <button class="toolbar-btn" data-action="codeBlock" title="程式碼區塊">
              <span class="icon">{ }</span>
            </button>
          </div>
          
          <div class="toolbar-group">
            <button class="toolbar-btn" data-action="undo" title="復原 (Ctrl+Z)">
              <span class="icon">↶</span>
            </button>
            <button class="toolbar-btn" data-action="redo" title="重做 (Ctrl+Y)">
              <span class="icon">↷</span>
            </button>
          </div>
          
          <div class="toolbar-group toolbar-view-controls">
            <button class="toolbar-btn view-btn ${this.state.viewMode === 'edit' ? 'active' : ''}" 
                    data-view="edit" title="編輯模式">
              <span class="icon">📝</span>
            </button>
            <button class="toolbar-btn view-btn ${this.state.viewMode === 'split' ? 'active' : ''}" 
                    data-view="split" title="分割模式">
              <span class="icon">⫤</span>
            </button>
            <button class="toolbar-btn view-btn ${this.state.viewMode === 'preview' ? 'active' : ''}" 
                    data-view="preview" title="預覽模式">
              <span class="icon">👁️</span>
            </button>
          </div>
        </div>
        
        <!-- 搜尋面板 -->
        <div class="search-panel" style="display: none;">
          <div class="search-input-group">
            <input type="text" class="search-input" placeholder="搜尋...">
            <button class="search-btn" data-action="findNext">下一個</button>
            <button class="search-btn" data-action="findPrevious">上一個</button>
            <button class="search-btn" data-action="closeSearch">關閉</button>
          </div>
          <div class="search-replace-group" style="display: none;">
            <input type="text" class="replace-input" placeholder="取代為...">
            <button class="search-btn" data-action="replace">取代</button>
            <button class="search-btn" data-action="replaceAll">全部取代</button>
          </div>
          <div class="search-info">
            <span class="search-count">0 個結果</span>
          </div>
        </div>
        
        <!-- 編輯器主要區域 -->
        <div class="editor-main">
          <!-- 編輯區域 -->
          <div class="editor-pane ${this.state.viewMode === 'preview' ? 'hidden' : ''}">
            <textarea class="editor-textarea" placeholder="開始寫作..."></textarea>
          </div>
          
          <!-- 預覽區域 -->
          <div class="preview-pane ${this.state.viewMode === 'edit' ? 'hidden' : ''}">
            <div class="preview-content"></div>
          </div>
        </div>
        
        <!-- 狀態列 -->
        <div class="editor-status">
          <span class="status-item cursor-position">行 1, 列 1</span>
          <span class="status-item word-count">0 字</span>
          <span class="status-item reading-time">0 分鐘閱讀</span>
          <span class="status-item view-mode">${this.getViewModeText()}</span>
        </div>
      </div>
    `;

    // 快取 DOM 元素
    this.elements = {
      container: this.container.querySelector('.markdown-editor'),
      toolbar: this.container.querySelector('.editor-toolbar'),
      searchPanel: this.container.querySelector('.search-panel'),
      searchInput: this.container.querySelector('.search-input'),
      replaceInput: this.container.querySelector('.replace-input'),
      searchCount: this.container.querySelector('.search-count'),
      editorPane: this.container.querySelector('.editor-pane'),
      textarea: this.container.querySelector('.editor-textarea'),
      previewPane: this.container.querySelector('.preview-pane'),
      previewContent: this.container.querySelector('.preview-content'),
      statusBar: this.container.querySelector('.editor-status'),
      cursorPosition: this.container.querySelector('.cursor-position'),
      wordCount: this.container.querySelector('.word-count'),
      readingTime: this.container.querySelector('.reading-time'),
      viewModeStatus: this.container.querySelector('.view-mode')
    };
  }

  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    // 工具列按鈕事件
    this.elements.toolbar.addEventListener('click', (e) => {
      const button = e.target.closest('.toolbar-btn');
      if (button) {
        const action = button.dataset.action || button.dataset.view;
        if (button.dataset.view) {
          this.setViewMode(action);
        } else {
          this.executeToolbarAction(action);
        }
      }
    });

    // 編輯器文字變更事件
    if (this.elements.textarea) {
      this.elements.textarea.addEventListener('input', (e) => {
        this.handleContentChange();
      });

      // 游標位置變更事件
      this.elements.textarea.addEventListener('selectionchange', () => {
        this.updateCursorPosition();
      });

      // 捲動同步
      this.elements.textarea.addEventListener('scroll', () => {
        this.syncPreviewScroll();
      });
    }

    // 搜尋相關事件
    this.elements.searchInput.addEventListener('input', (e) => {
      this.performSearch(e.target.value);
    });

    this.elements.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) {
          this.findPrevious();
        } else {
          this.findNext();
        }
      } else if (e.key === 'Escape') {
        this.closeSearch();
      }
    });

    // 搜尋面板按鈕事件
    this.elements.searchPanel.addEventListener('click', (e) => {
      const button = e.target.closest('.search-btn');
      if (button) {
        const action = button.dataset.action;
        switch (action) {
          case 'findNext':
            this.findNext();
            break;
          case 'findPrevious':
            this.findPrevious();
            break;
          case 'replace':
            this.replaceOne();
            break;
          case 'replaceAll':
            this.replaceAll();
            break;
          case 'closeSearch':
            this.closeSearch();
            break;
        }
      }
    });
  }

  /**
   * 初始化外部程式庫
   */
  async initializeLibraries() {
    // 這裡可以初始化 Marked.js 和 Prism.js
    console.log('初始化外部程式庫...');
    
    // 設定 Marked.js（如果可用）
    if (typeof marked !== 'undefined') {
      this.marked = marked;
      this.marked.setOptions({
        highlight: function(code, lang) {
          // 使用 Prism.js 進行語法高亮（如果可用）
          if (typeof Prism !== 'undefined' && lang && Prism.languages[lang]) {
            return Prism.highlight(code, Prism.languages[lang], lang);
          }
          return code;
        },
        breaks: true,
        gfm: true
      });
    }
  }

  /**
   * 應用設定
   */
  applySettings() {
    const textarea = this.elements.textarea;
    if (!textarea) return;
    
    // 字型設定
    textarea.style.fontSize = `${this.options.fontSize}px`;
    textarea.style.fontFamily = this.options.fontFamily;
    
    // Tab 大小
    textarea.style.tabSize = this.options.tabSize;
    
    // 自動換行
    textarea.style.whiteSpace = this.options.enableWordWrap ? 'pre-wrap' : 'pre';
    
    // 拼字檢查
    textarea.spellcheck = this.options.enableSpellCheck;
    
    // 主題
    this.elements.container.setAttribute('data-theme', this.options.theme);
  }

  /**
   * 設定鍵盤快捷鍵
   */
  setupKeyboardShortcuts() {
    if (!this.elements.textarea) return;
    
    this.elements.textarea.addEventListener('keydown', (e) => {
      const key = this.getKeyString(e);
      
      switch (key) {
        case 'Ctrl+B':
          e.preventDefault();
          this.toggleBold();
          break;
        case 'Ctrl+I':
          e.preventDefault();
          this.toggleItalic();
          break;
        case 'Ctrl+K':
          e.preventDefault();
          this.insertLink();
          break;
        case 'Ctrl+Z':
          e.preventDefault();
          this.undo();
          break;
        case 'Ctrl+Y':
        case 'Ctrl+Shift+Z':
          e.preventDefault();
          this.redo();
          break;
        case 'Ctrl+F':
          e.preventDefault();
          this.showSearch();
          break;
        case 'Ctrl+H':
          e.preventDefault();
          this.showSearchReplace();
          break;
        case 'Ctrl+S':
          e.preventDefault();
          this.save();
          break;
        case 'Tab':
          if (!e.shiftKey) {
            e.preventDefault();
            this.insertTab();
          } else {
            e.preventDefault();
            this.removeTab();
          }
          break;
        case 'Enter':
          this.handleEnter(e);
          break;
      }
    });
  }

  /**
   * 載入筆記
   */
  loadNote(note) {
    this.state.currentNote = note;
    
    if (this.elements.textarea) {
      this.elements.textarea.value = note.content || '';
      
      // 恢復游標位置
      if (note.metadata && note.metadata.lastCursorPosition) {
        this.setCursorPosition(note.metadata.lastCursorPosition);
      }
    }
    
    // 更新預覽
    this.updatePreview();
    
    // 更新狀態
    this.updateStatus();
    
    // 重置編輯歷史
    this.clearHistory();
    
    // 標記為已儲存
    this.state.hasUnsavedChanges = false;
    
    this.emit('note-loaded', note);
  }

  /**
   * 取得內容
   */
  getContent() {
    return this.elements.textarea ? this.elements.textarea.value : '';
  }

  /**
   * 設定內容
   */
  setContent(content) {
    if (this.elements.textarea) {
      this.elements.textarea.value = content || '';
      this.updatePreview();
      this.updateStatus();
    } else {
      console.warn('MarkdownEditor: textarea 元素不存在，無法設定內容');
    }
  }

  /**
   * 處理內容變更
   */
  handleContentChange() {
    // 標記有未儲存變更
    this.state.hasUnsavedChanges = true;
    
    // 更新預覽
    this.updatePreview();
    
    // 更新狀態
    this.updateStatus();
    
    // 捕獲編輯歷史
    this.captureState();
    
    // 排程自動儲存
    this.scheduleAutoSave();
    
    // 發射事件
    this.emit('content-changed', {
      content: this.getContent(),
      hasUnsavedChanges: this.state.hasUnsavedChanges
    });
  }

  /**
   * 更新預覽
   */
  updatePreview() {
    const content = this.getContent();
    
    if (this.marked) {
      try {
        const html = this.marked.parse(content);
        this.elements.previewContent.innerHTML = html;
      } catch (error) {
        console.error('Markdown 解析錯誤:', error);
        this.elements.previewContent.innerHTML = `<pre>${content}</pre>`;
      }
    } else {
      // 簡單的 Markdown 預覽
      const html = this.simpleMarkdownToHTML(content);
      this.elements.previewContent.innerHTML = html;
    }
  }

  /**
   * 簡單的 Markdown 轉 HTML
   */
  simpleMarkdownToHTML(markdown) {
    return markdown
      .replace(/^### (.*$)/gim, '<h3>$1</h3>')
      .replace(/^## (.*$)/gim, '<h2>$1</h2>')
      .replace(/^# (.*$)/gim, '<h1>$1</h1>')
      .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
      .replace(/\*(.*)\*/gim, '<em>$1</em>')
      .replace(/!\[([^\]]*)\]\(([^\)]*)\)/gim, '<img alt="$1" src="$2" />')
      .replace(/\[([^\]]*)\]\(([^\)]*)\)/gim, '<a href="$2">$1</a>')
      .replace(/`([^`]*)`/gim, '<code>$1</code>')
      .replace(/\n/gim, '<br>');
  }

  /**
   * 更新狀態列
   */
  updateStatus() {
    const content = this.getContent();
    const position = this.getCursorPosition();
    
    // 更新游標位置
    if (this.elements.cursorPosition) {
      this.elements.cursorPosition.textContent = `行 ${position.line + 1}, 列 ${position.ch + 1}`;
    }
    
    // 更新字數
    const wordCount = this.calculateWordCount(content);
    if (this.elements.wordCount) {
      this.elements.wordCount.textContent = `${wordCount} 字`;
    }
    
    // 更新閱讀時間
    const readingTime = this.calculateReadingTime(content);
    if (this.elements.readingTime) {
      this.elements.readingTime.textContent = `${readingTime} 分鐘閱讀`;
    }
    
    // 更新檢視模式
    if (this.elements.viewModeStatus) {
      this.elements.viewModeStatus.textContent = this.getViewModeText();
    }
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
    const readingSpeed = 225; // 每分鐘閱讀字數
    return Math.max(1, Math.ceil(wordCount / readingSpeed));
  }

  /**
   * 工具列動作執行
   */
  executeToolbarAction(action) {
    switch (action) {
      case 'bold':
        this.toggleBold();
        break;
      case 'italic':
        this.toggleItalic();
        break;
      case 'strikethrough':
        this.toggleStrikethrough();
        break;
      case 'heading1':
        this.insertHeading(1);
        break;
      case 'heading2':
        this.insertHeading(2);
        break;
      case 'heading3':
        this.insertHeading(3);
        break;
      case 'bulletList':
        this.insertBulletList();
        break;
      case 'numberedList':
        this.insertNumberedList();
        break;
      case 'quote':
        this.insertQuote();
        break;
      case 'link':
        this.insertLink();
        break;
      case 'image':
        this.insertImage();
        break;
      case 'code':
        this.insertInlineCode();
        break;
      case 'codeBlock':
        this.insertCodeBlock();
        break;
      case 'undo':
        this.undo();
        break;
      case 'redo':
        this.redo();
        break;
    }
  }

  /**
   * 格式化方法
   */
  toggleBold() {
    this.wrapSelection('**', '**');
  }

  toggleItalic() {
    this.wrapSelection('*', '*');
  }

  toggleStrikethrough() {
    this.wrapSelection('~~', '~~');
  }

  insertHeading(level) {
    const prefix = '#'.repeat(level) + ' ';
    this.insertAtLineStart(prefix);
  }

  insertBulletList() {
    this.insertAtLineStart('- ');
  }

  insertNumberedList() {
    this.insertAtLineStart('1. ');
  }

  insertQuote() {
    this.insertAtLineStart('> ');
  }

  insertLink() {
    const selectedText = this.getSelectedText();
    const linkText = selectedText || '連結文字';
    this.replaceSelection(`[${linkText}](url)`);
  }

  insertImage() {
    this.replaceSelection('![替代文字](圖片網址)');
  }

  insertInlineCode() {
    this.wrapSelection('`', '`');
  }

  insertCodeBlock() {
    this.wrapSelection('\n```\n', '\n```\n');
  }

  /**
   * 輔助方法
   */
  wrapSelection(before, after) {
    const textarea = this.elements.textarea;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = textarea.value.substring(start, end);
    
    const replacement = before + selectedText + after;
    this.replaceSelection(replacement);
    
    // 設定新的選取範圍
    const newStart = start + before.length;
    const newEnd = newStart + selectedText.length;
    textarea.setSelectionRange(newStart, newEnd);
  }

  replaceSelection(replacement) {
    const textarea = this.elements.textarea;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    
    textarea.value = textarea.value.substring(0, start) + replacement + textarea.value.substring(end);
    
    // 觸發變更事件
    this.handleContentChange();
  }

  getSelectedText() {
    const textarea = this.elements.textarea;
    return textarea.value.substring(textarea.selectionStart, textarea.selectionEnd);
  }

  insertAtLineStart(prefix) {
    const textarea = this.elements.textarea;
    const start = textarea.selectionStart;
    const value = textarea.value;
    
    // 找到行的開始
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const lineEnd = value.indexOf('\n', start);
    const actualLineEnd = lineEnd === -1 ? value.length : lineEnd;
    
    const line = value.substring(lineStart, actualLineEnd);
    
    if (line.startsWith(prefix)) {
      // 移除前綴
      textarea.value = value.substring(0, lineStart) + line.substring(prefix.length) + value.substring(actualLineEnd);
      textarea.selectionStart = textarea.selectionEnd = start - prefix.length;
    } else {
      // 添加前綴
      textarea.value = value.substring(0, lineStart) + prefix + line + value.substring(actualLineEnd);
      textarea.selectionStart = textarea.selectionEnd = start + prefix.length;
    }
    
    this.handleContentChange();
  }

  /**
   * 檢視模式管理
   */
  setViewMode(mode) {
    this.state.viewMode = mode;
    
    // 更新按鈕狀態
    this.container.querySelectorAll('.view-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === mode);
    });
    
    // 更新面板顯示
    this.elements.editorPane.classList.toggle('hidden', mode === 'preview');
    this.elements.previewPane.classList.toggle('hidden', mode === 'edit');
    
    this.updateStatus();
    this.emit('view-mode-changed', mode);
  }

  getViewModeText() {
    const modes = {
      edit: '編輯',
      preview: '預覽',
      split: '分割'
    };
    return modes[this.state.viewMode] || '未知';
  }

  /**
   * 搜尋功能
   */
  showSearch() {
    this.elements.searchPanel.style.display = 'block';
    this.elements.searchInput.focus();
  }

  showSearchReplace() {
    this.showSearch();
    this.elements.searchPanel.querySelector('.search-replace-group').style.display = 'flex';
  }

  closeSearch() {
    this.elements.searchPanel.style.display = 'none';
    this.elements.searchPanel.querySelector('.search-replace-group').style.display = 'none';
    this.clearSearchHighlights();
    this.elements.textarea.focus();
  }

  performSearch(term) {
    this.state.searchTerm = term;
    this.state.searchResults = [];
    this.state.currentSearchIndex = -1;
    
    if (!term) {
      this.clearSearchHighlights();
      this.updateSearchCount();
      return;
    }
    
    const content = this.getContent();
    const regex = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    let match;
    
    while ((match = regex.exec(content)) !== null) {
      this.state.searchResults.push({
        index: match.index,
        length: match[0].length
      });
    }
    
    this.updateSearchCount();
    
    if (this.state.searchResults.length > 0) {
      this.highlightSearchResults();
      this.state.currentSearchIndex = 0;
      this.scrollToSearchResult(0);
    }
  }

  findNext() {
    if (this.state.searchResults.length === 0) return;
    
    this.state.currentSearchIndex = (this.state.currentSearchIndex + 1) % this.state.searchResults.length;
    this.scrollToSearchResult(this.state.currentSearchIndex);
  }

  findPrevious() {
    if (this.state.searchResults.length === 0) return;
    
    this.state.currentSearchIndex = this.state.currentSearchIndex - 1;
    if (this.state.currentSearchIndex < 0) {
      this.state.currentSearchIndex = this.state.searchResults.length - 1;
    }
    this.scrollToSearchResult(this.state.currentSearchIndex);
  }

  scrollToSearchResult(index) {
    const result = this.state.searchResults[index];
    if (result) {
      this.elements.textarea.setSelectionRange(result.index, result.index + result.length);
      this.elements.textarea.focus();
    }
  }

  updateSearchCount() {
    const count = this.state.searchResults.length;
    const current = this.state.currentSearchIndex + 1;
    
    if (count === 0) {
      this.elements.searchCount.textContent = '0 個結果';
    } else {
      this.elements.searchCount.textContent = `${current}/${count} 個結果`;
    }
  }

  highlightSearchResults() {
    // 簡化的搜尋高亮實作
    // 在真實環境中，可能需要更複雜的高亮邏輯
  }

  clearSearchHighlights() {
    // 清除搜尋高亮
  }

  /**
   * 編輯歷史管理
   */
  captureState() {
    if (!this.history.isCapturing) return;
    
    const state = {
      content: this.getContent(),
      selectionStart: this.elements.textarea.selectionStart,
      selectionEnd: this.elements.textarea.selectionEnd,
      timestamp: Date.now()
    };
    
    // 避免捕獲相同的狀態
    const lastState = this.history.undoStack[this.history.undoStack.length - 1];
    if (lastState && lastState.content === state.content) {
      return;
    }
    
    this.history.undoStack.push(state);
    this.history.redoStack = []; // 清空重做堆疊
    
    // 限制歷史大小
    if (this.history.undoStack.length > this.history.maxSize) {
      this.history.undoStack.shift();
    }
  }

  undo() {
    if (this.history.undoStack.length === 0) return;
    
    const currentState = {
      content: this.getContent(),
      selectionStart: this.elements.textarea.selectionStart,
      selectionEnd: this.elements.textarea.selectionEnd,
      timestamp: Date.now()
    };
    
    this.history.redoStack.push(currentState);
    const previousState = this.history.undoStack.pop();
    
    this.restoreState(previousState);
  }

  redo() {
    if (this.history.redoStack.length === 0) return;
    
    const currentState = {
      content: this.getContent(),
      selectionStart: this.elements.textarea.selectionStart,
      selectionEnd: this.elements.textarea.selectionEnd,
      timestamp: Date.now()
    };
    
    this.history.undoStack.push(currentState);
    const nextState = this.history.redoStack.pop();
    
    this.restoreState(nextState);
  }

  restoreState(state) {
    this.history.isCapturing = false;
    
    this.elements.textarea.value = state.content;
    this.elements.textarea.setSelectionRange(state.selectionStart, state.selectionEnd);
    
    this.updatePreview();
    this.updateStatus();
    
    this.history.isCapturing = true;
    
    this.emit('content-changed', {
      content: state.content,
      hasUnsavedChanges: this.state.hasUnsavedChanges
    });
  }

  clearHistory() {
    this.history.undoStack = [];
    this.history.redoStack = [];
  }

  /**
   * 其他功能
   */
  getCursorPosition() {
    const textarea = this.elements.textarea;
    if (!textarea) return { line: 0, ch: 0 };
    
    const start = textarea.selectionStart;
    const text = textarea.value.substring(0, start);
    const lines = text.split('\n');
    
    return {
      line: lines.length - 1,
      ch: lines[lines.length - 1].length
    };
  }

  setCursorPosition(position) {
    const textarea = this.elements.textarea;
    if (!textarea) return;
    
    const lines = textarea.value.split('\n');
    let charIndex = 0;
    
    for (let i = 0; i < position && i < lines.length; i++) {
      charIndex += lines[i].length + 1; // +1 for newline
    }
    
    textarea.setSelectionRange(charIndex, charIndex);
  }

  updateCursorPosition() {
    this.state.cursorPosition = this.getCursorPosition();
    this.updateStatus();
  }

  syncPreviewScroll() {
    // 同步編輯器和預覽的捲動位置
    if (!this.elements.textarea || !this.elements.previewPane || !this.elements.previewContent) {
      return;
    }
    
    const scrollPercentage = this.elements.textarea.scrollTop / 
      (this.elements.textarea.scrollHeight - this.elements.textarea.clientHeight);
    
    const previewScrollTop = scrollPercentage * 
      (this.elements.previewContent.scrollHeight - this.elements.previewPane.clientHeight);
    
    this.elements.previewPane.scrollTop = previewScrollTop;
  }

  insertTab() {
    const tab = ' '.repeat(this.options.tabSize);
    this.replaceSelection(tab);
  }

  removeTab() {
    const textarea = this.elements.textarea;
    const start = textarea.selectionStart;
    const value = textarea.value;
    
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const lineText = value.substring(lineStart, start);
    
    const tabSize = this.options.tabSize;
    const spacesToRemove = Math.min(tabSize, lineText.length - lineText.trimStart().length);
    
    if (spacesToRemove > 0) {
      textarea.value = value.substring(0, lineStart) + 
        lineText.substring(spacesToRemove) + 
        value.substring(start);
      textarea.selectionStart = textarea.selectionEnd = start - spacesToRemove;
      this.handleContentChange();
    }
  }

  handleEnter(e) {
    // 自動縮排等功能可以在這裡實作
  }

  scheduleAutoSave() {
    if (!this.options.autoSave) return;
    
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
    }
    
    this.autoSaveTimer = setTimeout(() => {
      this.save();
    }, this.options.autoSaveDelay);
  }

  save() {
    if (this.state.currentNote && this.state.hasUnsavedChanges) {
      const updates = {
        content: this.getContent(),
        metadata: {
          ...this.state.currentNote.metadata,
          lastCursorPosition: this.state.cursorPosition,
          wordCount: this.calculateWordCount(this.getContent()),
          readingTime: this.calculateReadingTime(this.getContent())
        }
      };
      
      this.emit('save-requested', {
        noteId: this.state.currentNote.id,
        updates
      });
      
      this.state.hasUnsavedChanges = false;
    }
  }

  getKeyString(event) {
    const parts = [];
    
    if (event.ctrlKey) parts.push('Ctrl');
    if (event.altKey) parts.push('Alt');
    if (event.shiftKey) parts.push('Shift');
    if (event.metaKey) parts.push('Meta');
    
    parts.push(event.key);
    
    return parts.join('+');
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
   * 更新設定
   */
  updateSettings(settings) {
    Object.assign(this.options, settings);
    this.applySettings();
  }

  /**
   * 檢查是否有未儲存的變更
   */
  hasUnsavedChanges() {
    return this.state.hasUnsavedChanges;
  }

  /**
   * 清空編輯器
   */
  clear() {
    if (this.elements.textarea) {
      this.elements.textarea.value = '';
    }
    this.updatePreview();
    this.updateStatus();
    this.clearHistory();
    this.state.currentNote = null;
    this.state.hasUnsavedChanges = false;
  }

  /**
   * 銷毀編輯器
   */
  destroy() {
    try {
      // 清除計時器
      if (this.autoSaveTimer) {
        clearTimeout(this.autoSaveTimer);
      }
      
      // 清理事件監聽器
      this.eventListeners.clear();
      
      // 清理歷史
      this.clearHistory();
      
      // 清空容器
      this.container.innerHTML = '';
      
      this.isInitialized = false;
      
      console.log('MarkdownEditor 已銷毀');
    } catch (error) {
      console.error('銷毀 MarkdownEditor 時發生錯誤:', error);
    }
  }
}

module.exports = MarkdownEditor;