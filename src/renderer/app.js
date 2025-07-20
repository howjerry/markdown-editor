/**
 * ---
 * status: "Completed"
 * next_task: "建立應用程式主樣式檔案"
 * documentation_status: "In Progress"
 * documentation_next_task: "撰寫應用程式使用文件"
 * testing_hook: "Completed"
 * git_commit_hook: "Completed"
 * ---
 * 
 * 主應用程式入口點
 * 負責初始化和協調所有模組，建立完整的 Markdown 編輯器應用程式
 */

// 匯入所有必要的模組
const AppShell = require('./modules/ui/app-shell');
const Sidebar = require('./modules/ui/sidebar');
const EditorPanel = require('./modules/ui/editor-panel');
const NoteList = require('./modules/ui/note-list');
const SettingsPanel = require('./modules/ui/settings-panel');

/**
 * 主應用程式類別
 * 管理整個應用程式的生命週期和模組協調
 */
class MarkdownEditorApp {
  /**
   * 建構函式
   * @param {Object} options - 應用程式設定選項
   */
  constructor(options = {}) {
    this.options = {
      // 預設設定
      theme: 'light',
      language: 'zh-TW',
      enableAutoSave: true,
      autoSaveInterval: 30000, // 30 秒
      enableSpellCheck: true,
      enableSyntaxHighlighting: true,
      defaultView: 'split', // 'editor', 'preview', 'split'
      ...options
    };

    // 應用程式狀態
    this.state = {
      isInitialized: false,
      currentNoteId: null,
      notes: [],
      isLoading: false,
      hasUnsavedChanges: false,
      lastSaveTime: null,
      settings: {},
      searchQuery: '',
      selectedTags: []
    };

    // 模組實例
    this.modules = {};
    
    // 事件監聽器映射
    this.eventListeners = new Map();
    
    // 自動儲存計時器
    this.autoSaveTimer = null;
    
    // 快捷鍵綁定
    this.keyboardShortcuts = new Map();
    
    // 初始化應用程式
    this.init();
  }

  /**
   * 初始化應用程式
   */
  async init() {
    try {
      console.log('正在初始化 Markdown 編輯器應用程式...');
      
      // 顯示載入狀態
      this.showLoading();
      
      // 初始化模組
      await this.initializeModules();
      
      // 設定模組間的通訊
      this.setupModuleCommunication();
      
      // 載入用戶設定
      await this.loadSettings();
      
      // 載入筆記資料
      await this.loadNotes();
      
      // 設定事件監聽器
      this.setupEventListeners();
      
      // 設定鍵盤快捷鍵
      this.setupKeyboardShortcuts();
      
      // 啟動自動儲存
      this.startAutoSave();
      
      // 應用設定
      this.applySettings();
      
      // 渲染應用程式
      this.render();
      
      // 隱藏載入狀態
      this.hideLoading();
      
      // 標記為已初始化
      this.state.isInitialized = true;
      
      console.log('Markdown 編輯器應用程式初始化完成');
      
      // 觸發初始化完成事件
      this.emit('app-initialized');
      
    } catch (error) {
      console.error('應用程式初始化失敗:', error);
      this.showError('應用程式初始化失敗', error.message);
    }
  }

  /**
   * 初始化所有模組
   */
  async initializeModules() {
    // 建立應用程式外殼
    this.modules.appShell = new AppShell({
      title: 'Markdown 編輯器',
      theme: this.options.theme
    });

    // 建立側邊欄
    this.modules.sidebar = new Sidebar({
      width: 250,
      collapsible: true,
      showSearch: true
    });

    // 建立筆記清單
    this.modules.noteList = new NoteList({
      enableVirtualization: true,
      showPreview: true,
      sortBy: 'updatedAt',
      sortOrder: 'desc'
    });

    // 建立編輯器面板
    this.modules.editorPanel = new EditorPanel({
      enableLineNumbers: true,
      enableWordWrap: true,
      enableAutoComplete: true,
      theme: this.options.theme,
      defaultView: this.options.defaultView
    });

    // 建立設定面板
    this.modules.settingsPanel = new SettingsPanel({
      theme: this.options.theme,
      initialSettings: this.options,
      onSettingsChange: (settings) => this.handleSettingsChange(settings)
    });

    console.log('所有模組初始化完成');
  }

  /**
   * 設定模組間的通訊
   */
  setupModuleCommunication() {
    // 筆記清單事件
    this.modules.noteList.on('note-selected', (event) => {
      this.handleNoteSelection(event.detail.noteId);
    });

    this.modules.noteList.on('note-created', (event) => {
      this.handleNoteCreation(event.detail);
    });

    this.modules.noteList.on('note-deleted', (event) => {
      this.handleNoteDeletion(event.detail.noteId);
    });

    // 編輯器面板事件
    this.modules.editorPanel.on('content-changed', (event) => {
      this.handleContentChange(event.detail);
    });

    this.modules.editorPanel.on('save-requested', () => {
      this.saveCurrentNote();
    });

    this.modules.editorPanel.on('export-requested', (event) => {
      this.handleExportRequest(event.detail);
    });

    // 側邊欄事件
    this.modules.sidebar.on('search-query-changed', (event) => {
      this.handleSearchQueryChange(event.detail.query);
    });

    this.modules.sidebar.on('tag-filter-changed', (event) => {
      this.handleTagFilterChange(event.detail.tags);
    });

    // 設定面板事件
    this.modules.settingsPanel.on('settings-applied', (event) => {
      this.handleSettingsChange(event.detail.settings);
    });

    this.modules.settingsPanel.on('export-all-notes', () => {
      this.exportAllNotes();
    });

    this.modules.settingsPanel.on('database-reset-requested', () => {
      this.handleDatabaseReset();
    });

    console.log('模組間通訊設定完成');
  }

  /**
   * 載入用戶設定
   */
  async loadSettings() {
    try {
      const settings = localStorage.getItem('markdownEditorSettings');
      if (settings) {
        this.state.settings = { ...this.options, ...JSON.parse(settings) };
      } else {
        this.state.settings = { ...this.options };
      }
      console.log('用戶設定載入完成');
    } catch (error) {
      console.error('載入用戶設定失敗:', error);
      this.state.settings = { ...this.options };
    }
  }

  /**
   * 儲存用戶設定
   */
  async saveSettings() {
    try {
      localStorage.setItem('markdownEditorSettings', JSON.stringify(this.state.settings));
      console.log('用戶設定儲存完成');
    } catch (error) {
      console.error('儲存用戶設定失敗:', error);
    }
  }

  /**
   * 載入筆記資料
   */
  async loadNotes() {
    try {
      const notesData = localStorage.getItem('markdownEditorNotes');
      if (notesData) {
        this.state.notes = JSON.parse(notesData);
        
        // 載入筆記到筆記清單
        this.modules.noteList.loadNotes(this.state.notes);
        
        // 如果有筆記，載入最後編輯的筆記
        if (this.state.notes.length > 0) {
          const lastNoteId = localStorage.getItem('markdownEditorLastNoteId');
          if (lastNoteId) {
            const lastNote = this.state.notes.find(note => note.id === lastNoteId);
            if (lastNote) {
              this.loadNote(lastNoteId);
            } else {
              // 載入第一個筆記
              this.loadNote(this.state.notes[0].id);
            }
          } else {
            // 載入第一個筆記
            this.loadNote(this.state.notes[0].id);
          }
        }
      } else {
        // 建立示例筆記
        await this.createSampleNotes();
      }
      console.log(`載入了 ${this.state.notes.length} 個筆記`);
    } catch (error) {
      console.error('載入筆記資料失敗:', error);
      this.state.notes = [];
    }
  }

  /**
   * 建立示例筆記
   */
  async createSampleNotes() {
    const sampleNotes = [
      {
        id: this.generateId(),
        title: '歡迎使用 Markdown 編輯器',
        content: `# 歡迎使用 Markdown 編輯器

這是一個功能強大的 Markdown 編輯器，支援：

## 主要功能

- **即時預覽**: 邊寫邊看效果
- **語法高亮**: 清晰的程式碼顯示
- **筆記管理**: 輕鬆組織你的筆記
- **搜尋功能**: 快速找到需要的內容
- **標籤系統**: 分類管理筆記
- **匯出功能**: 支援多種格式匯出

## 快捷鍵

- \`Ctrl+S\`: 儲存筆記
- \`Ctrl+N\`: 新增筆記
- \`Ctrl+F\`: 搜尋
- \`Ctrl+/\`: 切換預覽

開始寫作吧！`,
        tags: ['教學', '開始'],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        metadata: {
          wordCount: 150,
          readingTime: 1,
          lastCursorPosition: 0
        }
      },
      {
        id: this.generateId(),
        title: 'Markdown 語法指南',
        content: `# Markdown 語法指南

## 標題
\`\`\`
# 一級標題
## 二級標題
### 三級標題
\`\`\`

## 文字格式
- **粗體**: \`**文字**\`
- *斜體*: \`*文字*\`
- ~~刪除線~~: \`~~文字~~\`
- \`程式碼\`: \`\\\`程式碼\\\`\`

## 清單
### 無序清單
- 項目 1
- 項目 2
  - 子項目
  - 子項目

### 有序清單
1. 第一項
2. 第二項
3. 第三項

## 連結和圖片
- [連結文字](https://example.com)
- ![圖片描述](image.jpg)

## 程式碼區塊
\`\`\`javascript
function hello() {
  console.log("Hello, World!");
}
\`\`\`

## 表格
| 欄位1 | 欄位2 | 欄位3 |
|-------|-------|-------|
| 內容1 | 內容2 | 內容3 |
| 內容4 | 內容5 | 內容6 |

## 引用
> 這是一個引用。
> 可以跨越多行。

---

祝你寫作愉快！`,
        tags: ['教學', 'Markdown', '語法'],
        createdAt: new Date(Date.now() - 86400000).toISOString(), // 昨天
        updatedAt: new Date(Date.now() - 86400000).toISOString(),
        metadata: {
          wordCount: 250,
          readingTime: 2,
          lastCursorPosition: 0
        }
      }
    ];

    this.state.notes = sampleNotes;
    await this.saveNotes();
    this.modules.noteList.loadNotes(this.state.notes);
  }

  /**
   * 儲存筆記資料
   */
  async saveNotes() {
    try {
      localStorage.setItem('markdownEditorNotes', JSON.stringify(this.state.notes));
      this.state.lastSaveTime = new Date();
      this.state.hasUnsavedChanges = false;
      console.log('筆記資料儲存完成');
      this.emit('notes-saved');
    } catch (error) {
      console.error('儲存筆記資料失敗:', error);
      throw error;
    }
  }

  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    // 視窗關閉前檢查未儲存變更
    window.addEventListener('beforeunload', (event) => {
      if (this.state.hasUnsavedChanges) {
        event.preventDefault();
        event.returnValue = '您有未儲存的變更，確定要離開嗎？';
        return event.returnValue;
      }
    });

    // 視窗失去焦點時自動儲存
    window.addEventListener('blur', () => {
      if (this.state.hasUnsavedChanges) {
        this.saveCurrentNote();
      }
    });

    // 監聽線上/離線狀態
    window.addEventListener('online', () => {
      this.showNotification('網路連線已恢復', 'success');
    });

    window.addEventListener('offline', () => {
      this.showNotification('目前處於離線狀態', 'warning');
    });

    console.log('全域事件監聽器設定完成');
  }

  /**
   * 設定鍵盤快捷鍵
   */
  setupKeyboardShortcuts() {
    const shortcuts = [
      { key: 'Ctrl+S', action: () => this.saveCurrentNote() },
      { key: 'Ctrl+N', action: () => this.createNewNote() },
      { key: 'Ctrl+O', action: () => this.showNoteList() },
      { key: 'Ctrl+F', action: () => this.showSearch() },
      { key: 'Ctrl+,', action: () => this.showSettings() },
      { key: 'Ctrl+/', action: () => this.togglePreview() },
      { key: 'F11', action: () => this.toggleFullscreen() },
      { key: 'Escape', action: () => this.handleEscape() }
    ];

    shortcuts.forEach(shortcut => {
      this.keyboardShortcuts.set(shortcut.key, shortcut.action);
    });

    document.addEventListener('keydown', (event) => {
      const key = this.getKeyString(event);
      const action = this.keyboardShortcuts.get(key);
      
      if (action) {
        event.preventDefault();
        action();
      }
    });

    console.log('鍵盤快捷鍵設定完成');
  }

  /**
   * 取得按鍵字串
   */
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
   * 啟動自動儲存
   */
  startAutoSave() {
    if (this.options.enableAutoSave) {
      this.autoSaveTimer = setInterval(() => {
        if (this.state.hasUnsavedChanges) {
          this.saveCurrentNote();
        }
      }, this.options.autoSaveInterval);
      
      console.log(`自動儲存已啟動 (間隔: ${this.options.autoSaveInterval / 1000}秒)`);
    }
  }

  /**
   * 停止自動儲存
   */
  stopAutoSave() {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
      console.log('自動儲存已停止');
    }
  }

  /**
   * 應用設定
   */
  applySettings() {
    const { settings } = this.state;
    
    // 應用主題
    document.documentElement.setAttribute('data-theme', settings.theme || 'light');
    
    // 應用字型大小
    if (settings.fontSize) {
      document.documentElement.style.setProperty('--font-size-base', `${settings.fontSize}px`);
    }
    
    // 應用緊湊模式
    document.documentElement.classList.toggle('compact-mode', settings.compactMode);
    
    // 更新模組設定
    Object.values(this.modules).forEach(module => {
      if (module.updateSettings) {
        module.updateSettings(settings);
      }
    });
    
    console.log('設定已應用');
  }

  /**
   * 渲染應用程式
   */
  render() {
    // 獲取應用程式容器
    const appContainer = document.getElementById('app') || document.body;
    
    // 清空容器
    appContainer.innerHTML = '';
    
    // 添加應用程式外殼
    appContainer.appendChild(this.modules.appShell.getContainer());
    
    // 設定佈局
    const shell = this.modules.appShell;
    
    // 添加側邊欄和筆記清單
    const sidebarContainer = shell.getSidebarContainer();
    sidebarContainer.appendChild(this.modules.sidebar.getContainer());
    sidebarContainer.appendChild(this.modules.noteList.getContainer());
    
    // 添加編輯器面板
    const mainContainer = shell.getMainContainer();
    mainContainer.appendChild(this.modules.editorPanel.getContainer());
    
    // 添加設定面板（浮動）
    appContainer.appendChild(this.modules.settingsPanel.elements.container);
    
    console.log('應用程式渲染完成');
  }

  /**
   * 處理筆記選擇
   */
  handleNoteSelection(noteId) {
    this.loadNote(noteId);
  }

  /**
   * 載入筆記
   */
  loadNote(noteId) {
    const note = this.state.notes.find(n => n.id === noteId);
    if (note) {
      // 儲存當前筆記（如果有變更）
      if (this.state.hasUnsavedChanges) {
        this.saveCurrentNote();
      }
      
      // 載入新筆記
      this.state.currentNoteId = noteId;
      this.modules.editorPanel.loadNote(note);
      this.modules.noteList.setCurrentNote(noteId);
      
      // 記住最後編輯的筆記
      localStorage.setItem('markdownEditorLastNoteId', noteId);
      
      console.log(`載入筆記: ${note.title}`);
      this.emit('note-loaded', { noteId, note });
    }
  }

  /**
   * 處理筆記建立
   */
  handleNoteCreation(noteData = {}) {
    this.createNewNote(noteData);
  }

  /**
   * 建立新筆記
   */
  createNewNote(noteData = {}) {
    const newNote = {
      id: this.generateId(),
      title: noteData.title || '新筆記',
      content: noteData.content || '',
      tags: noteData.tags || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      metadata: {
        wordCount: 0,
        readingTime: 0,
        lastCursorPosition: 0,
        ...noteData.metadata
      }
    };

    // 添加到筆記清單
    this.state.notes.unshift(newNote);
    
    // 更新 UI
    this.modules.noteList.addNote(newNote);
    
    // 載入新筆記
    this.loadNote(newNote.id);
    
    // 儲存變更
    this.saveNotes();
    
    console.log(`建立新筆記: ${newNote.title}`);
    this.emit('note-created', { note: newNote });
    
    return newNote;
  }

  /**
   * 處理筆記刪除
   */
  handleNoteDeletion(noteId) {
    const noteIndex = this.state.notes.findIndex(n => n.id === noteId);
    if (noteIndex !== -1) {
      const note = this.state.notes[noteIndex];
      
      // 從陣列中移除
      this.state.notes.splice(noteIndex, 1);
      
      // 更新 UI
      this.modules.noteList.removeNote(noteId);
      
      // 如果刪除的是當前筆記，載入其他筆記
      if (this.state.currentNoteId === noteId) {
        if (this.state.notes.length > 0) {
          // 載入下一個筆記（如果存在）或上一個筆記
          const nextNoteIndex = Math.min(noteIndex, this.state.notes.length - 1);
          this.loadNote(this.state.notes[nextNoteIndex].id);
        } else {
          // 沒有筆記了，清空編輯器
          this.state.currentNoteId = null;
          this.modules.editorPanel.clear();
        }
      }
      
      // 儲存變更
      this.saveNotes();
      
      console.log(`刪除筆記: ${note.title}`);
      this.emit('note-deleted', { noteId, note });
    }
  }

  /**
   * 處理內容變更
   */
  handleContentChange(changeData) {
    const { content, title, metadata } = changeData;
    
    if (this.state.currentNoteId) {
      const note = this.state.notes.find(n => n.id === this.state.currentNoteId);
      if (note) {
        // 更新筆記內容
        note.content = content;
        if (title !== undefined) note.title = title;
        if (metadata) Object.assign(note.metadata, metadata);
        note.updatedAt = new Date().toISOString();
        
        // 標記有未儲存變更
        this.state.hasUnsavedChanges = true;
        
        // 更新筆記清單顯示
        this.modules.noteList.updateNote(note);
        
        this.emit('content-changed', { noteId: this.state.currentNoteId, note });
      }
    }
  }

  /**
   * 儲存當前筆記
   */
  async saveCurrentNote() {
    if (this.state.currentNoteId && this.state.hasUnsavedChanges) {
      try {
        await this.saveNotes();
        this.showNotification('筆記已儲存', 'success');
        console.log('當前筆記已儲存');
      } catch (error) {
        this.showNotification('儲存失敗', 'error');
        console.error('儲存當前筆記失敗:', error);
      }
    }
  }

  /**
   * 處理搜尋查詢變更
   */
  handleSearchQueryChange(query) {
    this.state.searchQuery = query;
    this.modules.noteList.performSearch(query);
    this.emit('search-query-changed', { query });
  }

  /**
   * 處理標籤篩選變更
   */
  handleTagFilterChange(tags) {
    this.state.selectedTags = tags;
    // 實作標籤篩選邏輯
    this.emit('tag-filter-changed', { tags });
  }

  /**
   * 處理設定變更
   */
  handleSettingsChange(newSettings) {
    this.state.settings = { ...this.state.settings, ...newSettings };
    this.saveSettings();
    this.applySettings();
    
    // 重新啟動自動儲存（如果設定有變更）
    if (newSettings.enableAutoSave !== undefined || newSettings.autoSaveInterval !== undefined) {
      this.stopAutoSave();
      this.options.enableAutoSave = newSettings.enableAutoSave;
      this.options.autoSaveInterval = newSettings.autoSaveInterval;
      this.startAutoSave();
    }
    
    console.log('設定已更新');
    this.emit('settings-changed', { settings: this.state.settings });
  }

  /**
   * 處理匯出請求
   */
  handleExportRequest(exportData) {
    const { format, noteId } = exportData;
    
    if (noteId) {
      this.exportNote(noteId, format);
    } else {
      this.exportAllNotes(format);
    }
  }

  /**
   * 匯出單個筆記
   */
  exportNote(noteId, format = 'markdown') {
    const note = this.state.notes.find(n => n.id === noteId);
    if (!note) return;
    
    let content = '';
    let filename = `${note.title}.${format}`;
    
    switch (format) {
      case 'markdown':
        content = note.content;
        break;
      case 'html':
        // 使用 Marked.js 轉換（需要引入）
        content = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${note.title}</title>
</head>
<body>
${note.content}
</body>
</html>`;
        break;
      case 'json':
        content = JSON.stringify(note, null, 2);
        break;
      default:
        content = note.content;
    }
    
    this.downloadFile(content, filename);
    console.log(`匯出筆記: ${note.title} (${format})`);
  }

  /**
   * 匯出所有筆記
   */
  exportAllNotes(format = 'json') {
    let content = '';
    let filename = `markdown-notes-${Date.now()}.${format}`;
    
    switch (format) {
      case 'json':
        content = JSON.stringify(this.state.notes, null, 2);
        break;
      case 'markdown':
        content = this.state.notes.map(note => 
          `# ${note.title}\n\n${note.content}\n\n---\n\n`
        ).join('');
        filename = `markdown-notes-${Date.now()}.md`;
        break;
      default:
        content = JSON.stringify(this.state.notes, null, 2);
    }
    
    this.downloadFile(content, filename);
    console.log(`匯出所有筆記 (${format})`);
  }

  /**
   * 下載檔案
   */
  downloadFile(content, filename) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  /**
   * 處理資料庫重置
   */
  handleDatabaseReset() {
    if (confirm('這將刪除所有筆記和設定，且無法復原。確定要繼續嗎？')) {
      // 清除所有資料
      localStorage.removeItem('markdownEditorNotes');
      localStorage.removeItem('markdownEditorSettings');
      localStorage.removeItem('markdownEditorLastNoteId');
      
      // 重新載入頁面
      window.location.reload();
    }
  }

  /**
   * 快捷功能方法
   */
  showNoteList() {
    this.modules.sidebar.toggle();
  }

  showSearch() {
    this.modules.sidebar.focusSearch();
  }

  showSettings() {
    this.modules.settingsPanel.show();
  }

  togglePreview() {
    this.modules.editorPanel.togglePreview();
  }

  toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen();
    }
  }

  handleEscape() {
    // 關閉開啟的面板
    if (this.modules.settingsPanel.state.isVisible) {
      this.modules.settingsPanel.hide();
    }
    // 可以添加其他 Escape 處理邏輯
  }

  /**
   * 顯示載入狀態
   */
  showLoading() {
    this.state.isLoading = true;
    // 可以顯示載入動畫
    document.body.classList.add('loading');
  }

  /**
   * 隱藏載入狀態
   */
  hideLoading() {
    this.state.isLoading = false;
    document.body.classList.remove('loading');
  }

  /**
   * 顯示通知
   */
  showNotification(message, type = 'info') {
    // 簡單的通知實作
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    // 自動移除
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 3000);
  }

  /**
   * 顯示錯誤
   */
  showError(title, message) {
    console.error(`${title}: ${message}`);
    this.showNotification(`${title}: ${message}`, 'error');
  }

  /**
   * 產生唯一 ID
   */
  generateId() {
    return 'note_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  /**
   * 事件發射器
   */
  emit(eventName, data = {}) {
    const event = new CustomEvent(eventName, { detail: data });
    document.dispatchEvent(event);
  }

  /**
   * 事件監聽器
   */
  on(eventName, handler) {
    document.addEventListener(eventName, handler);
    this.eventListeners.set(eventName, handler);
  }

  /**
   * 移除事件監聽器
   */
  off(eventName, handler) {
    document.removeEventListener(eventName, handler);
    this.eventListeners.delete(eventName);
  }

  /**
   * 獲取應用程式狀態
   */
  getState() {
    return { ...this.state };
  }

  /**
   * 獲取應用程式設定
   */
  getSettings() {
    return { ...this.state.settings };
  }

  /**
   * 銷毀應用程式
   */
  destroy() {
    try {
      // 儲存未儲存的變更
      if (this.state.hasUnsavedChanges) {
        this.saveCurrentNote();
      }
      
      // 停止自動儲存
      this.stopAutoSave();
      
      // 銷毀所有模組
      Object.values(this.modules).forEach(module => {
        if (module.destroy) {
          module.destroy();
        }
      });
      
      // 清理事件監聽器
      this.eventListeners.forEach((handler, eventName) => {
        document.removeEventListener(eventName, handler);
      });
      this.eventListeners.clear();
      
      // 清理快捷鍵
      this.keyboardShortcuts.clear();
      
      // 重置狀態
      this.state = {};
      this.modules = {};
      
      console.log('應用程式已銷毀');
      
    } catch (error) {
      console.error('銷毀應用程式時發生錯誤:', error);
    }
  }
}

// 全域應用程式實例
let app = null;

/**
 * 初始化應用程式
 */
function initializeApp(options = {}) {
  if (app) {
    console.warn('應用程式已經初始化');
    return app;
  }
  
  app = new MarkdownEditorApp(options);
  return app;
}

/**
 * 取得應用程式實例
 */
function getApp() {
  return app;
}

// 當 DOM 載入完成時自動初始化
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
  });
}

// 匯出模組
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    MarkdownEditorApp,
    initializeApp,
    getApp
  };
}

// 在瀏覽器環境中加到全域物件
if (typeof window !== 'undefined') {
  window.MarkdownEditorApp = MarkdownEditorApp;
  window.initializeApp = initializeApp;
  window.getApp = getApp;
}