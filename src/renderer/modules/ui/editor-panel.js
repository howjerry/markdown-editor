/*
---
task_id: "2.6.3"
status: "In Progress"
next_task: "2.6.4"
documentation_status: "In Progress"
documentation_next_task: "2.6.4"
testing_hook: "Pending"
git_commit_hook: "Pending"
---
*/

/**
 * EditorPanel 類別
 * 負責編輯器介面：編輯區域、預覽區域、工具列
 * 提供Markdown編輯和即時預覽功能
 */

class EditorPanel {
  constructor(options = {}) {
    this.options = {
      // 基本配置
      enablePreview: true,              // 啟用預覽功能
      enableToolbar: true,              // 啟用工具列
      enableLineNumbers: true,          // 啟用行號
      enableSyntaxHighlight: true,      // 啟用語法高亮
      
      // 編輯器配置
      theme: 'default',                 // 編輯器主題
      fontSize: 14,                     // 字體大小
      tabSize: 2,                       // Tab尺寸
      wordWrap: true,                   // 自動換行
      autoSave: true,                   // 自動儲存
      autoSaveDelay: 1000,              // 自動儲存延遲
      
      // 預覽配置
      previewMode: 'side',              // 預覽模式：'side', 'top', 'hidden'
      livePreview: true,                // 即時預覽
      previewDelay: 300,                // 預覽更新延遲
      
      // 工具列配置
      toolbarItems: [                   // 工具列項目
        'bold', 'italic', 'strikethrough', '|',
        'heading1', 'heading2', 'heading3', '|',
        'unordered-list', 'ordered-list', 'checklist', '|',
        'link', 'image', 'code', 'quote', '|',
        'table', 'horizontal-rule', '|',
        'undo', 'redo', '|',
        'preview-toggle', 'fullscreen'
      ],
      
      // 快捷鍵配置
      shortcuts: {
        'Ctrl+B': 'bold',
        'Ctrl+I': 'italic',
        'Ctrl+K': 'link',
        'Ctrl+Shift+I': 'image',
        'Ctrl+E': 'code',
        'Ctrl+Shift+Q': 'quote',
        'Ctrl+Z': 'undo',
        'Ctrl+Y': 'redo',
        'Ctrl+S': 'save',
        'F11': 'fullscreen'
      },
      
      ...options
    };
    
    // 狀態管理
    this.state = {
      content: '',                      // 編輯器內容
      currentNote: null,                // 當前筆記
      isModified: false,                // 是否已修改
      isFullscreen: false,              // 全螢幕狀態
      previewVisible: this.options.enablePreview,
      cursorPosition: { line: 0, column: 0 },
      scrollPosition: { top: 0, left: 0 },
      searchQuery: '',                  // 搜尋查詢
      searchResults: [],                // 搜尋結果
      currentSearchIndex: -1,           // 當前搜尋索引
      isLoading: false,                 // 載入狀態
      error: null                       // 錯誤訊息
    };
    
    // DOM 元素
    this.elements = {
      container: null,
      toolbar: null,
      editorContainer: null,
      editor: null,
      lineNumbers: null,
      previewContainer: null,
      preview: null,
      statusBar: null,
      searchBar: null,
      loadingIndicator: null
    };
    
    // 編輯器實例和輔助工具
    this.editor = null;
    this.previewRenderer = null;
    
    // 事件處理器
    this.eventHandlers = new Map();
    
    // 自動儲存相關
    this.autoSaveTimeout = null;
    this.lastSaveTime = null;
    
    // 預覽更新相關
    this.previewTimeout = null;
    
    // 搜尋相關
    this.searchTimeout = null;
    
    // 歷史記錄（undo/redo）
    this.history = {
      states: [],
      currentIndex: -1,
      maxSize: 100
    };
    
    // 初始化
    this.init();
    
    console.log('EditorPanel 初始化完成');
  }
  
  /**
   * 初始化編輯器面板
   */
  init() {
    try {
      // 建立DOM結構
      this.createElements();
      
      // 初始化編輯器
      this.initializeEditor();
      
      // 初始化預覽器
      if (this.options.enablePreview) {
        this.initializePreview();
      }
      
      // 設定事件監聽器
      this.setupEventListeners();
      
      // 設定快捷鍵
      this.setupKeyboardShortcuts();
      
      // 初始化工具列
      if (this.options.enableToolbar) {
        this.initializeToolbar();
      }
      
      // 觸發初始化完成事件
      this.emit('initialized');
      
    } catch (error) {
      console.error('EditorPanel 初始化失敗:', error);
      this.handleError(error);
    }
  }
  
  /**
   * 建立DOM元素
   */
  createElements() {
    // 建立主容器
    this.elements.container = this.createElement('div', {
      className: 'editor-panel'
    });
    
    // 建立工具列
    if (this.options.enableToolbar) {
      this.elements.toolbar = this.createElement('div', {
        className: 'editor-toolbar'
      });
    }
    
    // 建立編輯器容器
    this.elements.editorContainer = this.createElement('div', {
      className: 'editor-container'
    });
    
    // 建立編輯器主體
    this.elements.editor = this.createElement('textarea', {
      className: 'editor-textarea',
      placeholder: '開始寫作...',
      'data-gramm': 'false',  // 停用Grammarly
      spellcheck: 'false'
    });
    
    // 建立行號區域
    if (this.options.enableLineNumbers) {
      this.elements.lineNumbers = this.createElement('div', {
        className: 'editor-line-numbers'
      });
    }
    
    // 建立預覽容器
    if (this.options.enablePreview) {
      this.elements.previewContainer = this.createElement('div', {
        className: 'preview-container'
      });
      
      this.elements.preview = this.createElement('div', {
        className: 'preview-content'
      });
    }
    
    // 建立狀態列
    this.elements.statusBar = this.createElement('div', {
      className: 'editor-status-bar'
    });
    
    // 建立搜尋列
    this.elements.searchBar = this.createElement('div', {
      className: 'editor-search-bar'
    });
    this.elements.searchBar.style.display = 'none';
    
    // 建立載入指示器
    this.elements.loadingIndicator = this.createElement('div', {
      className: 'editor-loading'
    });
    this.elements.loadingIndicator.style.display = 'none';
    
    // 組裝DOM結構
    this.assembleLayout();
    
    console.log('EditorPanel DOM 結構已建立');
  }
  
  /**
   * 組裝佈局
   */
  assembleLayout() {
    // 清空容器
    this.elements.container.innerHTML = '';
    
    // 加入工具列
    if (this.elements.toolbar) {
      this.elements.container.appendChild(this.elements.toolbar);
    }
    
    // 建立主要內容區域
    const contentArea = this.createElement('div', {
      className: 'editor-content-area'
    });
    
    // 組裝編輯器區域
    if (this.elements.lineNumbers) {
      this.elements.editorContainer.appendChild(this.elements.lineNumbers);
    }
    this.elements.editorContainer.appendChild(this.elements.editor);
    
    // 組裝預覽區域
    if (this.elements.previewContainer) {
      this.elements.previewContainer.appendChild(this.elements.preview);
    }
    
    // 根據預覽模式組裝內容區域
    switch (this.options.previewMode) {
      case 'side':
        contentArea.appendChild(this.elements.editorContainer);
        if (this.elements.previewContainer) {
          contentArea.appendChild(this.elements.previewContainer);
        }
        break;
        
      case 'top':
        if (this.elements.previewContainer) {
          contentArea.appendChild(this.elements.previewContainer);
        }
        contentArea.appendChild(this.elements.editorContainer);
        break;
        
      case 'hidden':
      default:
        contentArea.appendChild(this.elements.editorContainer);
        break;
    }
    
    this.elements.container.appendChild(contentArea);
    this.elements.container.appendChild(this.elements.searchBar);
    this.elements.container.appendChild(this.elements.statusBar);
    this.elements.container.appendChild(this.elements.loadingIndicator);
  }
  
  /**
   * 初始化編輯器
   */
  initializeEditor() {
    // 設定編輯器屬性
    this.elements.editor.style.fontSize = `${this.options.fontSize}px`;
    this.elements.editor.style.tabSize = this.options.tabSize;
    
    if (this.options.wordWrap) {
      this.elements.editor.style.whiteSpace = 'pre-wrap';
    } else {
      this.elements.editor.style.whiteSpace = 'pre';
    }
    
    // 初始化歷史記錄
    this.saveToHistory();
    
    console.log('編輯器已初始化');
  }
  
  /**
   * 初始化預覽器
   */
  initializePreview() {
    // 這裡可以整合 marked.js 或其他 Markdown 解析庫
    this.previewRenderer = {
      render: (markdown) => {
        // 簡單的 Markdown 渲染實作
        return this.renderMarkdown(markdown);
      }
    };
    
    // 初始化預覽內容
    this.updatePreview();
    
    console.log('預覽器已初始化');
  }
  
  /**
   * 初始化工具列
   */
  initializeToolbar() {
    this.elements.toolbar.innerHTML = '';
    
    this.options.toolbarItems.forEach(item => {
      if (item === '|') {
        // 分隔符
        const separator = this.createElement('div', {
          className: 'toolbar-separator'
        });
        this.elements.toolbar.appendChild(separator);
      } else {
        // 工具按鈕
        const button = this.createToolbarButton(item);
        this.elements.toolbar.appendChild(button);
      }
    });
    
    console.log('工具列已初始化');
  }
  
  /**
   * 建立工具列按鈕
   */
  createToolbarButton(action) {
    const button = this.createElement('button', {
      className: `toolbar-btn toolbar-btn-${action}`,
      'data-action': action,
      title: this.getToolbarButtonTitle(action)
    });
    
    // 設定按鈕圖示和文字
    const icon = this.getToolbarButtonIcon(action);
    if (icon) {
      button.innerHTML = icon;
    }
    
    // 綁定點擊事件
    this.addEventHandler(button, 'click', (e) => {
      e.preventDefault();
      this.executeAction(action);
    });
    
    return button;
  }
  
  /**
   * 取得工具列按鈕標題
   */
  getToolbarButtonTitle(action) {
    const titles = {
      'bold': '粗體 (Ctrl+B)',
      'italic': '斜體 (Ctrl+I)',
      'strikethrough': '刪除線',
      'heading1': '標題 1',
      'heading2': '標題 2', 
      'heading3': '標題 3',
      'unordered-list': '無序列表',
      'ordered-list': '有序列表',
      'checklist': '待辦清單',
      'link': '連結 (Ctrl+K)',
      'image': '圖片 (Ctrl+Shift+I)',
      'code': '程式碼 (Ctrl+E)',
      'quote': '引用 (Ctrl+Shift+Q)',
      'table': '表格',
      'horizontal-rule': '分隔線',
      'undo': '復原 (Ctrl+Z)',
      'redo': '重做 (Ctrl+Y)',
      'preview-toggle': '切換預覽',
      'fullscreen': '全螢幕 (F11)'
    };
    
    return titles[action] || action;
  }
  
  /**
   * 取得工具列按鈕圖示
   */
  getToolbarButtonIcon(action) {
    const icons = {
      'bold': '𝐁',
      'italic': '𝐼',
      'strikethrough': '̶S̶',
      'heading1': 'H1',
      'heading2': 'H2',
      'heading3': 'H3',
      'unordered-list': '•',
      'ordered-list': '1.',
      'checklist': '☑',
      'link': '🔗',
      'image': '🖼',
      'code': '</>',
      'quote': '❝',
      'table': '⊞',
      'horizontal-rule': '━',
      'undo': '↶',
      'redo': '↷',
      'preview-toggle': '👁',
      'fullscreen': '⛶'
    };
    
    return icons[action] || '';
  }
  
  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    // 編輯器內容變化
    this.addEventHandler(this.elements.editor, 'input', (e) => {
      this.handleContentChange(e);
    });
    
    // 編輯器滾動同步
    this.addEventHandler(this.elements.editor, 'scroll', (e) => {
      this.handleEditorScroll(e);
    });
    
    // 游標位置變化
    this.addEventHandler(this.elements.editor, 'selectionchange', (e) => {
      this.handleSelectionChange(e);
    });
    
    // 拖拽檔案支援
    this.addEventHandler(this.elements.editor, 'dragover', (e) => {
      e.preventDefault();
    });
    
    this.addEventHandler(this.elements.editor, 'drop', (e) => {
      this.handleFileDrop(e);
    });
    
    // 預覽區滾動同步
    if (this.elements.preview) {
      this.addEventHandler(this.elements.preview, 'scroll', (e) => {
        this.handlePreviewScroll(e);
      });
    }
    
    console.log('EditorPanel 事件監聽器已設定');
  }
  
  /**
   * 設定快捷鍵
   */
  setupKeyboardShortcuts() {
    this.addEventHandler(document, 'keydown', (e) => {
      this.handleKeyboardShortcut(e);
    });
    
    console.log('快捷鍵已設定');
  }
  
  /**
   * 處理內容變化
   */
  handleContentChange(e) {
    this.state.content = e.target.value;
    this.state.isModified = true;
    
    // 更新行號
    if (this.options.enableLineNumbers) {
      this.updateLineNumbers();
    }
    
    // 即時預覽更新
    if (this.options.livePreview && this.options.enablePreview) {
      this.schedulePreviewUpdate();
    }
    
    // 自動儲存
    if (this.options.autoSave) {
      this.scheduleAutoSave();
    }
    
    // 更新狀態列
    this.updateStatusBar();
    
    // 觸發內容變化事件
    this.emit('content-changed', {
      content: this.state.content,
      isModified: this.state.isModified
    });
  }
  
  /**
   * 處理編輯器滾動
   */
  handleEditorScroll(e) {
    this.state.scrollPosition.top = e.target.scrollTop;
    this.state.scrollPosition.left = e.target.scrollLeft;
    
    // 同步行號滾動
    if (this.elements.lineNumbers) {
      this.elements.lineNumbers.scrollTop = e.target.scrollTop;
    }
    
    // 同步預覽滾動
    if (this.elements.preview && this.options.livePreview) {
      this.syncPreviewScroll();
    }
  }
  
  /**
   * 處理選擇變化
   */
  handleSelectionChange(e) {
    const { selectionStart, selectionEnd } = this.elements.editor;
    const content = this.elements.editor.value;
    
    // 計算游標位置
    const beforeCursor = content.substring(0, selectionStart);
    const lines = beforeCursor.split('\n');
    
    this.state.cursorPosition = {
      line: lines.length,
      column: lines[lines.length - 1].length + 1
    };
    
    // 更新狀態列
    this.updateStatusBar();
  }
  
  /**
   * 處理檔案拖拽
   */
  handleFileDrop(e) {
    e.preventDefault();
    
    const files = Array.from(e.dataTransfer.files);
    const imageFiles = files.filter(file => file.type.startsWith('image/'));
    
    if (imageFiles.length > 0) {
      imageFiles.forEach(file => {
        this.insertImageFromFile(file);
      });
    }
  }
  
  /**
   * 處理快捷鍵
   */
  handleKeyboardShortcut(e) {
    // 檢查編輯器是否有焦點（在測試環境中可能需要特殊處理）
    const activeElement = document.activeElement;
    const isEditorFocused = activeElement === this.elements.editor || 
                           (activeElement && activeElement.className && activeElement.className.includes('editor-textarea'));
    
    if (!isEditorFocused) return;
    
    const shortcut = this.getShortcutString(e);
    const action = this.options.shortcuts[shortcut];
    
    if (action) {
      e.preventDefault();
      this.executeAction(action);
    }
  }
  
  /**
   * 取得快捷鍵字串
   */
  getShortcutString(e) {
    const parts = [];
    
    if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    
    parts.push(e.key);
    
    return parts.join('+');
  }
  
  /**
   * 執行動作
   */
  executeAction(action) {
    switch (action) {
      case 'bold':
        this.insertFormat('**', '**', '粗體文字');
        break;
      case 'italic':
        this.insertFormat('*', '*', '斜體文字');
        break;
      case 'strikethrough':
        this.insertFormat('~~', '~~', '刪除線文字');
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
      case 'unordered-list':
        this.insertList('- ');
        break;
      case 'ordered-list':
        this.insertList('1. ');
        break;
      case 'checklist':
        this.insertList('- [ ] ');
        break;
      case 'link':
        this.insertLink();
        break;
      case 'image':
        this.insertImage();
        break;
      case 'code':
        this.insertCode();
        break;
      case 'quote':
        this.insertQuote();
        break;
      case 'table':
        this.insertTable();
        break;
      case 'horizontal-rule':
        this.insertHorizontalRule();
        break;
      case 'undo':
        this.undo();
        break;
      case 'redo':
        this.redo();
        break;
      case 'save':
        this.save();
        break;
      case 'preview-toggle':
        this.togglePreview();
        break;
      case 'fullscreen':
        this.toggleFullscreen();
        break;
      default:
        console.warn(`未知的動作: ${action}`);
    }
  }
  
  /**
   * 插入格式化文字
   */
  insertFormat(before, after, placeholder = '') {
    const editor = this.elements.editor;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selectedText = editor.value.substring(start, end);
    
    const textToInsert = selectedText || placeholder;
    const replacement = before + textToInsert + after;
    
    // 手動替換選中文字以確保正確性
    const value = editor.value;
    const beforeText = value.substring(0, start);
    const afterText = value.substring(end);
    
    editor.value = beforeText + replacement + afterText;
    
    // 設定正確的游標位置
    if (!selectedText && placeholder) {
      const newStart = start + before.length;
      const newEnd = newStart + placeholder.length;
      editor.setSelectionRange(newStart, newEnd);
    } else {
      const newPos = start + replacement.length;
      editor.setSelectionRange(newPos, newPos);
    }
    
    // 觸發內容變化事件
    this.handleContentChange({ target: editor });
  }
  
  /**
   * 插入標題
   */
  insertHeading(level) {
    const prefix = '#'.repeat(level) + ' ';
    this.insertLinePrefix(prefix);
  }
  
  /**
   * 插入列表
   */
  insertList(prefix) {
    this.insertLinePrefix(prefix);
  }
  
  /**
   * 插入行前綴
   */
  insertLinePrefix(prefix) {
    const editor = this.elements.editor;
    const start = editor.selectionStart;
    const value = editor.value;
    
    // 找到行的開始
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const lineEnd = value.indexOf('\n', start);
    const actualLineEnd = lineEnd === -1 ? value.length : lineEnd;
    
    const line = value.substring(lineStart, actualLineEnd);
    
    // 如果行已經有前綴，移除它；否則添加前綴
    let newLine;
    if (line.startsWith(prefix)) {
      newLine = line.substring(prefix.length);
    } else {
      newLine = prefix + line;
    }
    
    // 替換整行
    const before = value.substring(0, lineStart);
    const after = value.substring(actualLineEnd);
    
    editor.value = before + newLine + after;
    
    // 設定游標位置
    const newCursorPos = lineStart + newLine.length;
    editor.setSelectionRange(newCursorPos, newCursorPos);
    
    this.handleContentChange({ target: editor });
  }
  
  /**
   * 插入連結
   */
  insertLink() {
    const url = prompt('請輸入連結網址:');
    if (url) {
      const text = prompt('請輸入連結文字:', url);
      this.insertFormat(`[${text || url}]`, `(${url})`);
    }
  }
  
  /**
   * 插入圖片
   */
  insertImage() {
    const url = prompt('請輸入圖片網址:');
    if (url) {
      const alt = prompt('請輸入圖片說明:', '圖片');
      this.replaceSelection(`![${alt}](${url})`);
    }
  }
  
  /**
   * 從檔案插入圖片
   */
  insertImageFromFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      this.replaceSelection(`![${file.name}](${dataUrl})`);
    };
    reader.readAsDataURL(file);
  }
  
  /**
   * 插入程式碼
   */
  insertCode() {
    const editor = this.elements.editor;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selectedText = editor.value.substring(start, end);
    
    if (selectedText.includes('\n')) {
      // 多行程式碼區塊
      const language = prompt('請輸入程式語言 (可選):', 'javascript');
      this.insertFormat(`\`\`\`${language || ''}\n`, '\n```', selectedText || '程式碼');
    } else {
      // 行內程式碼
      this.insertFormat('`', '`', selectedText || '程式碼');
    }
  }
  
  /**
   * 插入引用
   */
  insertQuote() {
    this.insertLinePrefix('> ');
  }
  
  /**
   * 插入表格
   */
  insertTable() {
    const table = `| 欄位1 | 欄位2 | 欄位3 |
|-------|-------|-------|
| 內容1 | 內容2 | 內容3 |
| 內容4 | 內容5 | 內容6 |`;
    
    this.replaceSelection(table);
  }
  
  /**
   * 插入分隔線
   */
  insertHorizontalRule() {
    this.replaceSelection('\n---\n');
  }
  
  /**
   * 替換選中文字
   */
  replaceSelection(replacement) {
    const editor = this.elements.editor;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    
    const before = editor.value.substring(0, start);
    const after = editor.value.substring(end);
    
    editor.value = before + replacement + after;
    
    // 設定游標位置
    const newCursorPos = start + replacement.length;
    editor.setSelectionRange(newCursorPos, newCursorPos);
    
    // 觸發變化事件
    this.handleContentChange({ target: editor });
    
    // 儲存到歷史記錄
    this.saveToHistory();
  }
  
  /**
   * 更新行號
   */
  updateLineNumbers() {
    if (!this.elements.lineNumbers) return;
    
    const lines = this.state.content.split('\n');
    const lineCount = lines.length;
    
    let html = '';
    for (let i = 1; i <= lineCount; i++) {
      html += `<span class="line-number">${i}</span>\n`;
    }
    
    this.elements.lineNumbers.innerHTML = html;
  }
  
  /**
   * 排程預覽更新
   */
  schedulePreviewUpdate() {
    if (this.previewTimeout) {
      clearTimeout(this.previewTimeout);
    }
    
    this.previewTimeout = setTimeout(() => {
      this.updatePreview();
    }, this.options.previewDelay);
  }
  
  /**
   * 更新預覽
   */
  updatePreview() {
    if (!this.elements.preview || !this.previewRenderer) return;
    
    try {
      const html = this.previewRenderer.render(this.state.content);
      this.elements.preview.innerHTML = html;
      
      // 觸發預覽更新事件
      this.emit('preview-updated', { html });
      
    } catch (error) {
      console.error('預覽更新失敗:', error);
      this.elements.preview.innerHTML = '<p class="error">預覽渲染錯誤</p>';
    }
  }
  
  /**
   * 簡單的Markdown渲染
   */
  renderMarkdown(markdown) {
    if (!markdown) return '';
    
    let html = markdown
      // 標題
      .replace(/^### (.*$)/gm, '<h3>$1</h3>')
      .replace(/^## (.*$)/gm, '<h2>$1</h2>')
      .replace(/^# (.*$)/gm, '<h1>$1</h1>')
      
      // 圖片（必須在連結之前處理）
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
      
      // 連結
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
      
      // 粗體和斜體
      .replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      
      // 刪除線
      .replace(/~~(.*?)~~/g, '<del>$1</del>')
      
      // 程式碼
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      
      // 換行
      .replace(/\n/g, '<br>');
    
    return html;
  }
  
  /**
   * 同步預覽滾動
   */
  syncPreviewScroll() {
    if (!this.elements.preview) return;
    
    const editor = this.elements.editor;
    const preview = this.elements.preview;
    
    const scrollPercentage = editor.scrollTop / (editor.scrollHeight - editor.clientHeight);
    const previewScrollTop = scrollPercentage * (preview.scrollHeight - preview.clientHeight);
    
    preview.scrollTop = previewScrollTop;
  }
  
  /**
   * 處理預覽滾動
   */
  handlePreviewScroll(e) {
    // 可以實作預覽到編輯器的同步滾動
  }
  
  /**
   * 排程自動儲存
   */
  scheduleAutoSave() {
    if (this.autoSaveTimeout) {
      clearTimeout(this.autoSaveTimeout);
    }
    
    this.autoSaveTimeout = setTimeout(() => {
      this.autoSave();
    }, this.options.autoSaveDelay);
  }
  
  /**
   * 自動儲存
   */
  autoSave() {
    if (this.state.isModified && this.state.currentNote) {
      this.save();
      console.log('自動儲存完成');
    }
  }
  
  /**
   * 儲存
   */
  save() {
    if (!this.state.currentNote) return;
    
    try {
      this.state.currentNote.content = this.state.content;
      this.state.currentNote.modified = new Date();
      this.state.isModified = false;
      this.lastSaveTime = new Date();
      
      // 觸發儲存事件
      this.emit('note-saved', {
        note: this.state.currentNote
      });
      
      this.updateStatusBar();
      console.log('筆記已儲存');
      
    } catch (error) {
      console.error('儲存失敗:', error);
      this.handleError(error);
    }
  }
  
  /**
   * 載入筆記
   */
  loadNote(note) {
    this.state.currentNote = note;
    this.state.content = note.content || '';
    this.state.isModified = false;
    
    // 更新編輯器內容
    this.elements.editor.value = this.state.content;
    
    // 更新預覽
    if (this.options.enablePreview) {
      this.updatePreview();
    }
    
    // 更新行號
    if (this.options.enableLineNumbers) {
      this.updateLineNumbers();
    }
    
    // 更新狀態列
    this.updateStatusBar();
    
    // 重置歷史記錄
    this.resetHistory();
    this.saveToHistory();
    
    // 觸發載入事件
    this.emit('note-loaded', { note });
    
    console.log('筆記已載入:', note.title);
  }
  
  /**
   * 清空編輯器
   */
  clear() {
    this.state.currentNote = null;
    this.state.content = '';
    this.state.isModified = false;
    
    this.elements.editor.value = '';
    
    if (this.elements.preview) {
      this.elements.preview.innerHTML = '';
    }
    
    if (this.elements.lineNumbers) {
      this.elements.lineNumbers.innerHTML = '';
    }
    
    this.updateStatusBar();
    this.resetHistory();
  }
  
  /**
   * 切換預覽
   */
  togglePreview() {
    this.state.previewVisible = !this.state.previewVisible;
    
    if (this.elements.previewContainer) {
      this.elements.previewContainer.style.display = 
        this.state.previewVisible ? 'block' : 'none';
    }
    
    // 更新工具列按鈕狀態
    const previewBtn = this.elements.toolbar?.querySelector('[data-action="preview-toggle"]');
    if (previewBtn) {
      previewBtn.classList.toggle('active', this.state.previewVisible);
    }
    
    this.emit('preview-toggled', {
      visible: this.state.previewVisible
    });
  }
  
  /**
   * 切換全螢幕
   */
  toggleFullscreen() {
    this.state.isFullscreen = !this.state.isFullscreen;
    
    if (this.state.isFullscreen) {
      // 嘗試進入全螢幕
      if (this.elements.container.requestFullscreen) {
        this.elements.container.requestFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen();
      }
    } else {
      // 嘗試退出全螢幕
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
    
    this.elements.container.classList.toggle('fullscreen', this.state.isFullscreen);
    
    this.emit('fullscreen-toggled', {
      isFullscreen: this.state.isFullscreen
    });
  }
  
  /**
   * 儲存到歷史記錄
   */
  saveToHistory() {
    const state = {
      content: this.state.content,
      cursorPosition: { ...this.state.cursorPosition },
      timestamp: Date.now()
    };
    
    // 移除當前位置之後的歷史記錄
    this.history.states = this.history.states.slice(0, this.history.currentIndex + 1);
    
    // 添加新狀態
    this.history.states.push(state);
    this.history.currentIndex = this.history.states.length - 1;
    
    // 限制歷史記錄大小
    if (this.history.states.length > this.history.maxSize) {
      this.history.states.shift();
      this.history.currentIndex--;
    }
  }
  
  /**
   * 復原
   */
  undo() {
    if (this.history.currentIndex > 0) {
      this.history.currentIndex--;
      const state = this.history.states[this.history.currentIndex];
      this.restoreFromHistory(state);
    }
  }
  
  /**
   * 重做
   */
  redo() {
    if (this.history.currentIndex < this.history.states.length - 1) {
      this.history.currentIndex++;
      const state = this.history.states[this.history.currentIndex];
      this.restoreFromHistory(state);
    }
  }
  
  /**
   * 從歷史記錄恢復
   */
  restoreFromHistory(state) {
    this.state.content = state.content;
    this.elements.editor.value = state.content;
    
    // 恢復游標位置（簡化實作）
    const lines = state.content.split('\n');
    let position = 0;
    for (let i = 0; i < state.cursorPosition.line - 1 && i < lines.length; i++) {
      position += lines[i].length + 1; // +1 for newline
    }
    position += Math.min(state.cursorPosition.column - 1, lines[state.cursorPosition.line - 1]?.length || 0);
    
    this.elements.editor.setSelectionRange(position, position);
    
    // 更新相關UI
    this.updatePreview();
    this.updateLineNumbers();
    this.updateStatusBar();
    
    this.state.isModified = true;
  }
  
  /**
   * 重置歷史記錄
   */
  resetHistory() {
    this.history.states = [];
    this.history.currentIndex = -1;
  }
  
  /**
   * 更新狀態列
   */
  updateStatusBar() {
    if (!this.elements.statusBar) return;
    
    const { line, column } = this.state.cursorPosition;
    const wordCount = this.state.content.split(/\s+/).filter(word => word.length > 0).length;
    const charCount = this.state.content.length;
    const lineCount = this.state.content.split('\n').length;
    
    let statusText = `行 ${line}, 列 ${column} | ${lineCount} 行 | ${wordCount} 字 | ${charCount} 字元`;
    
    if (this.state.isModified) {
      statusText += ' | 已修改';
    }
    
    if (this.lastSaveTime) {
      const timeAgo = this.formatTimeAgo(this.lastSaveTime);
      statusText += ` | 上次儲存: ${timeAgo}`;
    }
    
    this.elements.statusBar.textContent = statusText;
  }
  
  /**
   * 格式化時間差
   */
  formatTimeAgo(date) {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const seconds = Math.floor(diff / 1000);
    
    if (seconds < 60) return '剛剛';
    
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} 分鐘前`;
    
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} 小時前`;
    
    return date.toLocaleDateString('zh-TW');
  }
  
  /**
   * 處理錯誤
   */
  handleError(error) {
    this.state.error = error;
    console.error('EditorPanel 錯誤:', error);
    
    this.emit('error', { error });
  }
  
  /**
   * 工具方法：建立DOM元素
   */
  createElement(tagName, attributes = {}) {
    const element = document.createElement(tagName);
    
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === 'className') {
        element.className = value;
      } else if (key === 'style') {
        element.style.cssText = value;
      } else {
        element.setAttribute(key, value);
      }
    });
    
    return element;
  }
  
  /**
   * 工具方法：添加事件處理器
   */
  addEventHandler(element, event, handler) {
    element.addEventListener(event, handler);
    
    // 記錄事件處理器以便後續清理
    const key = `${element.constructor.name}-${event}`;
    if (!this.eventHandlers.has(key)) {
      this.eventHandlers.set(key, []);
    }
    this.eventHandlers.get(key).push({ element, event, handler });
  }
  
  /**
   * 工具方法：觸發自訂事件
   */
  emit(eventName, data = {}) {
    const event = new CustomEvent(`editor:${eventName}`, {
      detail: data
    });
    
    if (this.elements.container) {
      this.elements.container.dispatchEvent(event);
    } else {
      document.dispatchEvent(event);
    }
  }
  
  /**
   * 工具方法：監聽自訂事件
   */
  on(eventName, handler) {
    const element = this.elements.container || document;
    element.addEventListener(`editor:${eventName}`, handler);
  }
  
  /**
   * 工具方法：移除事件監聽
   */
  off(eventName, handler) {
    const element = this.elements.container || document;
    element.removeEventListener(`editor:${eventName}`, handler);
  }
  
  /**
   * 取得容器元素
   */
  getContainer() {
    return this.elements.container;
  }
  
  /**
   * 取得當前狀態
   */
  getState() {
    return { ...this.state };
  }
  
  /**
   * 設定選項
   */
  setOptions(newOptions) {
    this.options = { ...this.options, ...newOptions };
    
    // 重新初始化相關功能
    if (newOptions.hasOwnProperty('enablePreview')) {
      if (newOptions.enablePreview && !this.elements.preview) {
        this.initializePreview();
      }
    }
    
    if (newOptions.hasOwnProperty('enableToolbar')) {
      if (newOptions.enableToolbar && !this.elements.toolbar) {
        this.initializeToolbar();
      }
    }
  }
  
  /**
   * 銷毀編輯器面板
   */
  destroy() {
    try {
      // 清除計時器
      if (this.autoSaveTimeout) clearTimeout(this.autoSaveTimeout);
      if (this.previewTimeout) clearTimeout(this.previewTimeout);
      if (this.searchTimeout) clearTimeout(this.searchTimeout);
      
      // 移除所有事件監聽器
      this.eventHandlers.forEach((handlers) => {
        handlers.forEach(({ element, event, handler }) => {
          if (element && element.removeEventListener) {
            element.removeEventListener(event, handler);
          }
        });
      });
      this.eventHandlers.clear();
      
      // 清理狀態
      this.state = {};
      this.elements = {};
      this.history = { states: [], currentIndex: -1, maxSize: 100 };
      
      // 觸發銷毀事件
      this.emit('destroyed');
      
      console.log('EditorPanel 已銷毀');
      
    } catch (error) {
      console.error('銷毀 EditorPanel 時發生錯誤:', error);
    }
  }
}

// 匯出類別
if (typeof module !== 'undefined' && module.exports) {
  module.exports = EditorPanel;
} else if (typeof window !== 'undefined') {
  window.EditorPanel = EditorPanel;
}