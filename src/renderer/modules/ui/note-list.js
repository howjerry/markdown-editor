/*
---
task_id: "2.6.4"
status: "Completed"
next_task: "2.6.5"
documentation_status: "Completed"
documentation_next_task: "2.6.5"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * NoteList 類別
 * 專門負責筆記清單的顯示、管理和互動功能
 * 提供筆記的新增、編輯、刪除、排序、過濾等操作
 */

class NoteList {
  constructor(options = {}) {
    this.options = {
      // 基本配置
      enableVirtualization: true,     // 啟用虛擬滾動（大量筆記優化）
      itemHeight: 120,               // 每個筆記項目的高度
      visibleItems: 10,              // 可見項目數量
      
      // 顯示配置
      showPreview: true,             // 顯示筆記預覽
      previewLength: 150,            // 預覽文字長度
      showMetadata: true,            // 顯示元資料（日期、字數等）
      showTags: true,                // 顯示標籤
      showActions: true,             // 顯示操作按鈕
      
      // 排序配置
      sortBy: 'updatedAt',           // 預設排序：'updatedAt', 'createdAt', 'title', 'wordCount'
      sortOrder: 'desc',             // 排序順序：'asc', 'desc'
      allowSortChange: true,         // 允許用戶變更排序
      
      // 過濾配置
      enableSearch: true,            // 啟用搜尋功能
      searchFields: ['title', 'content', 'tags'], // 搜尋欄位
      enableTagFilter: true,         // 啟用標籤過濾
      enableDateFilter: false,       // 啟用日期過濾
      
      // 選擇配置
      allowMultiSelect: false,       // 允許多選
      selectOnClick: true,           // 點擊選擇
      highlightCurrent: true,        // 高亮當前筆記
      
      // 操作配置
      enableContextMenu: true,       // 啟用右鍵選單
      enableDragDrop: false,         // 啟用拖放重排序
      enableInlineEdit: true,        // 啟用行內編輯標題
      enableQuickActions: true,      // 啟用快速操作
      
      // 主題配置
      theme: 'default',              // 主題：'default', 'compact', 'card'
      showIcons: true,               // 顯示圖示
      showSeparators: true,          // 顯示分隔線
      
      // 效能配置
      debounceSearch: 300,           // 搜尋防抖延遲
      enableLazyLoading: true,       // 啟用延遲載入
      cacheSize: 100,                // 快取大小
      
      ...options
    };

    // 狀態管理
    this.state = {
      notes: [],                     // 筆記清單
      filteredNotes: [],             // 過濾後的筆記
      selectedNotes: new Set(),      // 選中的筆記 ID
      currentNoteId: null,           // 當前筆記 ID
      searchQuery: '',               // 搜尋查詢
      activeFilters: new Map(),      // 啟用的過濾器
      sortBy: this.options.sortBy,   // 當前排序方式
      sortOrder: this.options.sortOrder, // 當前排序順序
      isLoading: false,              // 載入狀態
      error: null,                   // 錯誤狀態
      viewportStart: 0,              // 虛擬滾動開始位置
      viewportEnd: 0,                // 虛擬滾動結束位置
      scrollTop: 0                   // 滾動位置
    };

    // DOM 元素
    this.elements = {};

    // 事件處理器
    this.eventHandlers = new Map();

    // 搜尋防抖計時器
    this.searchTimeout = null;

    // 虛擬滾動相關
    this.virtualScrollContainer = null;
    this.renderedItems = new Map();

    // 初始化
    this.init();
  }

  /**
   * 初始化組件
   */
  init() {
    this.createElements();
    this.setupEventListeners();
    this.setupVirtualScrolling();
    this.initializeFilters();
    this.render();
    
    console.log('NoteList 初始化完成');
  }

  /**
   * 建立 DOM 元素結構
   */
  createElements() {
    // 主容器
    this.elements.container = this.createElement('div', {
      className: 'note-list',
      'data-theme': this.options.theme
    });

    // 標題列
    if (this.options.allowSortChange || this.options.enableSearch) {
      this.elements.header = this.createElement('div', {
        className: 'note-list-header'
      });
      this.elements.container.appendChild(this.elements.header);

      // 標題和排序控制
      this.elements.titleBar = this.createElement('div', {
        className: 'note-list-title-bar'
      });
      this.elements.header.appendChild(this.elements.titleBar);

      this.elements.title = this.createElement('h3', {
        className: 'note-list-title',
        textContent: '筆記清單'
      });
      this.elements.titleBar.appendChild(this.elements.title);

      // 排序控制
      if (this.options.allowSortChange) {
        this.elements.sortControls = this.createElement('div', {
          className: 'note-list-sort-controls'
        });
        this.elements.titleBar.appendChild(this.elements.sortControls);

        this.elements.sortSelect = this.createElement('select', {
          className: 'sort-select'
        });
        this.elements.sortControls.appendChild(this.elements.sortSelect);

        // 排序選項
        const sortOptions = [
          { value: 'updatedAt', label: '修改時間' },
          { value: 'createdAt', label: '建立時間' },
          { value: 'title', label: '標題' },
          { value: 'wordCount', label: '字數' }
        ];

        sortOptions.forEach(option => {
          const optionElement = this.createElement('option', {
            value: option.value,
            textContent: option.label
          });
          if (option.value === this.state.sortBy) {
            optionElement.selected = true;
          }
          this.elements.sortSelect.appendChild(optionElement);
        });

        this.elements.sortOrderBtn = this.createElement('button', {
          className: 'sort-order-btn',
          type: 'button',
          title: this.state.sortOrder === 'desc' ? '降序' : '升序'
        });
        this.elements.sortOrderBtn.innerHTML = this.state.sortOrder === 'desc' ? '↓' : '↑';
        this.elements.sortControls.appendChild(this.elements.sortOrderBtn);
      }

      // 搜尋框
      if (this.options.enableSearch) {
        this.elements.searchContainer = this.createElement('div', {
          className: 'note-list-search'
        });
        this.elements.header.appendChild(this.elements.searchContainer);

        this.elements.searchInput = this.createElement('input', {
          type: 'text',
          className: 'search-input',
          placeholder: '搜尋筆記...'
        });
        this.elements.searchContainer.appendChild(this.elements.searchInput);

        this.elements.searchClearBtn = this.createElement('button', {
          className: 'search-clear-btn',
          type: 'button',
          style: 'display: none;'
        });
        this.elements.searchClearBtn.innerHTML = '×';
        this.elements.searchContainer.appendChild(this.elements.searchClearBtn);
      }
    }

    // 工具列（新增筆記等）
    this.elements.toolbar = this.createElement('div', {
      className: 'note-list-toolbar'
    });
    this.elements.container.appendChild(this.elements.toolbar);

    this.elements.addNoteBtn = this.createElement('button', {
      className: 'add-note-btn',
      type: 'button'
    });
    this.elements.addNoteBtn.innerHTML = '+ 新增筆記';
    this.elements.toolbar.appendChild(this.elements.addNoteBtn);

    // 清單容器
    this.elements.listContainer = this.createElement('div', {
      className: 'note-list-container'
    });
    this.elements.container.appendChild(this.elements.listContainer);

    // 虛擬滾動容器
    if (this.options.enableVirtualization) {
      this.elements.virtualContainer = this.createElement('div', {
        className: 'note-list-virtual-container'
      });
      this.elements.listContainer.appendChild(this.elements.virtualContainer);

      this.elements.virtualScroller = this.createElement('div', {
        className: 'note-list-virtual-scroller'
      });
      this.elements.virtualContainer.appendChild(this.elements.virtualScroller);

      this.elements.list = this.createElement('div', {
        className: 'note-list-items'
      });
      this.elements.virtualScroller.appendChild(this.elements.list);
    } else {
      this.elements.list = this.createElement('div', {
        className: 'note-list-items'
      });
      this.elements.listContainer.appendChild(this.elements.list);
    }

    // 空狀態提示
    this.elements.emptyState = this.createElement('div', {
      className: 'note-list-empty',
      style: 'display: none;'
    });
    this.elements.emptyState.innerHTML = `
      <div class="empty-icon">📝</div>
      <div class="empty-title">還沒有筆記</div>
      <div class="empty-subtitle">點擊「新增筆記」開始寫作</div>
    `;
    this.elements.listContainer.appendChild(this.elements.emptyState);

    // 載入指示器
    this.elements.loadingIndicator = this.createElement('div', {
      className: 'note-list-loading',
      style: 'display: none;'
    });
    this.elements.loadingIndicator.innerHTML = '載入中...';
    this.elements.listContainer.appendChild(this.elements.loadingIndicator);

    console.log('NoteList DOM 結構已建立');
  }

  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    // 搜尋功能
    if (this.elements.searchInput) {
      this.addEventHandler(this.elements.searchInput, 'input', (e) => {
        this.handleSearchInput(e);
      });

      this.addEventHandler(this.elements.searchClearBtn, 'click', () => {
        this.clearSearch();
      });
    }

    // 排序控制
    if (this.elements.sortSelect) {
      this.addEventHandler(this.elements.sortSelect, 'change', (e) => {
        this.changeSortBy(e.target.value);
      });
    }

    if (this.elements.sortOrderBtn) {
      this.addEventHandler(this.elements.sortOrderBtn, 'click', () => {
        this.toggleSortOrder();
      });
    }

    // 新增筆記
    this.addEventHandler(this.elements.addNoteBtn, 'click', () => {
      this.createNewNote();
    });

    // 清單項目點擊
    this.addEventHandler(this.elements.list, 'click', (e) => {
      this.handleItemClick(e);
    });

    // 右鍵選單
    if (this.options.enableContextMenu) {
      this.addEventHandler(this.elements.list, 'contextmenu', (e) => {
        this.handleContextMenu(e);
      });
    }

    // 虛擬滾動
    if (this.options.enableVirtualization) {
      this.addEventHandler(this.elements.virtualContainer, 'scroll', (e) => {
        this.handleVirtualScroll(e);
      });
    }

    // 鍵盤事件
    this.addEventHandler(document, 'keydown', (e) => {
      this.handleKeyboard(e);
    });

    console.log('NoteList 事件監聽器已設定');
  }

  /**
   * 設定虛擬滾動
   */
  setupVirtualScrolling() {
    if (!this.options.enableVirtualization) return;

    this.updateVirtualScrollHeight();
  }

  /**
   * 初始化過濾器
   */
  initializeFilters() {
    this.state.activeFilters.clear();
    this.applyFilters();
  }

  /**
   * 載入筆記清單
   * @param {Note[]} notes - 筆記陣列
   */
  loadNotes(notes = []) {
    this.state.notes = [...notes];
    this.applyFilters();
    this.render();
    this.emit('notes-loaded', { notes: this.state.notes });
  }

  /**
   * 新增筆記
   * @param {Note} note - 筆記物件
   */
  addNote(note) {
    this.state.notes.unshift(note);
    this.applyFilters();
    this.render();
    this.emit('note-added', { note });
  }

  /**
   * 更新筆記
   * @param {Note} note - 更新的筆記物件
   */
  updateNote(note) {
    const index = this.state.notes.findIndex(n => n.id === note.id);
    if (index !== -1) {
      this.state.notes[index] = note;
      this.applyFilters();
      this.render();
      this.emit('note-updated', { note });
    }
  }

  /**
   * 刪除筆記
   * @param {string} noteId - 筆記 ID
   */
  removeNote(noteId) {
    const index = this.state.notes.findIndex(n => n.id === noteId);
    if (index !== -1) {
      const removedNote = this.state.notes.splice(index, 1)[0];
      this.state.selectedNotes.delete(noteId);
      if (this.state.currentNoteId === noteId) {
        this.state.currentNoteId = null;
      }
      this.applyFilters();
      this.render();
      this.emit('note-removed', { note: removedNote });
    }
  }

  /**
   * 設定當前筆記
   * @param {string} noteId - 筆記 ID
   */
  setCurrentNote(noteId) {
    this.state.currentNoteId = noteId;
    this.updateItemStates();
    this.emit('current-note-changed', { noteId });
  }

  /**
   * 處理搜尋輸入
   * @param {Event} e - 輸入事件
   */
  handleSearchInput(e) {
    const query = e.target.value.trim();
    
    // 顯示/隱藏清除按鈕
    if (this.elements.searchClearBtn) {
      this.elements.searchClearBtn.style.display = query ? 'block' : 'none';
    }

    // 防抖搜尋
    if (this.searchTimeout) {
      clearTimeout(this.searchTimeout);
    }

    this.searchTimeout = setTimeout(() => {
      this.performSearch(query);
    }, this.options.debounceSearch);
  }

  /**
   * 執行搜尋
   * @param {string} query - 搜尋查詢
   */
  performSearch(query) {
    this.state.searchQuery = query;
    this.applyFilters();
    this.render();
    this.emit('search-performed', { query });
  }

  /**
   * 清除搜尋
   */
  clearSearch() {
    if (this.elements.searchInput) {
      this.elements.searchInput.value = '';
    }
    if (this.elements.searchClearBtn) {
      this.elements.searchClearBtn.style.display = 'none';
    }
    this.performSearch('');
  }

  /**
   * 變更排序方式
   * @param {string} sortBy - 排序欄位
   */
  changeSortBy(sortBy) {
    this.state.sortBy = sortBy;
    this.sortNotes();
    this.render();
    this.emit('sort-changed', { sortBy, sortOrder: this.state.sortOrder });
  }

  /**
   * 切換排序順序
   */
  toggleSortOrder() {
    this.state.sortOrder = this.state.sortOrder === 'desc' ? 'asc' : 'desc';
    if (this.elements.sortOrderBtn) {
      this.elements.sortOrderBtn.innerHTML = this.state.sortOrder === 'desc' ? '↓' : '↑';
      this.elements.sortOrderBtn.title = this.state.sortOrder === 'desc' ? '降序' : '升序';
    }
    this.sortNotes();
    this.render();
    this.emit('sort-changed', { sortBy: this.state.sortBy, sortOrder: this.state.sortOrder });
  }

  /**
   * 套用過濾器
   */
  applyFilters() {
    let filtered = [...this.state.notes];

    // 搜尋過濾
    if (this.state.searchQuery) {
      const query = this.state.searchQuery.toLowerCase();
      filtered = filtered.filter(note => {
        return this.options.searchFields.some(field => {
          if (field === 'tags') {
            return note.tags.some(tag => tag.toLowerCase().includes(query));
          }
          return note[field] && note[field].toLowerCase().includes(query);
        });
      });
    }

    // 其他過濾器
    for (const [filterType, filterValue] of this.state.activeFilters) {
      filtered = this.applyFilter(filtered, filterType, filterValue);
    }

    this.state.filteredNotes = filtered;
    this.sortNotes();
  }

  /**
   * 套用單一過濾器
   * @param {Note[]} notes - 筆記陣列
   * @param {string} filterType - 過濾器類型
   * @param {any} filterValue - 過濾器值
   * @returns {Note[]} 過濾後的筆記
   */
  applyFilter(notes, filterType, filterValue) {
    switch (filterType) {
      case 'tag':
        return notes.filter(note => note.tags.includes(filterValue));
      case 'dateRange':
        return notes.filter(note => {
          const date = new Date(note.updatedAt);
          return date >= filterValue.start && date <= filterValue.end;
        });
      default:
        return notes;
    }
  }

  /**
   * 排序筆記
   */
  sortNotes() {
    this.state.filteredNotes.sort((a, b) => {
      let valueA, valueB;

      switch (this.state.sortBy) {
        case 'title':
          valueA = a.title.toLowerCase();
          valueB = b.title.toLowerCase();
          break;
        case 'createdAt':
        case 'updatedAt':
          valueA = new Date(a[this.state.sortBy]);
          valueB = new Date(b[this.state.sortBy]);
          break;
        case 'wordCount':
          valueA = a.metadata.wordCount;
          valueB = b.metadata.wordCount;
          break;
        default:
          return 0;
      }

      if (valueA < valueB) {
        return this.state.sortOrder === 'asc' ? -1 : 1;
      }
      if (valueA > valueB) {
        return this.state.sortOrder === 'asc' ? 1 : -1;
      }
      return 0;
    });
  }

  /**
   * 處理項目點擊
   * @param {Event} e - 點擊事件
   */
  handleItemClick(e) {
    const item = e.target.closest('.note-item');
    if (!item) return;

    const noteId = item.dataset.noteId;
    if (!noteId) return;

    // 處理操作按鈕點擊
    if (e.target.closest('.note-item-actions')) {
      this.handleActionClick(e, noteId);
      return;
    }

    // 處理筆記選擇
    if (this.options.selectOnClick) {
      this.selectNote(noteId);
    }

    this.emit('note-clicked', { noteId, event: e });
  }

  /**
   * 處理操作按鈕點擊
   * @param {Event} e - 點擊事件
   * @param {string} noteId - 筆記 ID
   */
  handleActionClick(e, noteId) {
    const action = e.target.dataset.action;
    if (!action) return;

    e.stopPropagation();

    switch (action) {
      case 'edit':
        this.editNote(noteId);
        break;
      case 'duplicate':
        this.duplicateNote(noteId);
        break;
      case 'delete':
        this.deleteNote(noteId);
        break;
      case 'toggle-favorite':
        this.toggleFavorite(noteId);
        break;
    }
  }

  /**
   * 選擇筆記
   * @param {string} noteId - 筆記 ID
   */
  selectNote(noteId) {
    if (this.options.allowMultiSelect) {
      if (this.state.selectedNotes.has(noteId)) {
        this.state.selectedNotes.delete(noteId);
      } else {
        this.state.selectedNotes.add(noteId);
      }
    } else {
      this.state.selectedNotes.clear();
      this.state.selectedNotes.add(noteId);
    }

    this.setCurrentNote(noteId);
    this.updateItemStates();
  }

  /**
   * 建立新筆記
   */
  createNewNote() {
    this.emit('create-note-requested');
  }

  /**
   * 編輯筆記
   * @param {string} noteId - 筆記 ID
   */
  editNote(noteId) {
    this.emit('edit-note-requested', { noteId });
  }

  /**
   * 複製筆記
   * @param {string} noteId - 筆記 ID
   */
  duplicateNote(noteId) {
    this.emit('duplicate-note-requested', { noteId });
  }

  /**
   * 刪除筆記
   * @param {string} noteId - 筆記 ID
   */
  deleteNote(noteId) {
    if (confirm('確定要刪除這個筆記嗎？')) {
      this.emit('delete-note-requested', { noteId });
    }
  }

  /**
   * 切換收藏狀態
   * @param {string} noteId - 筆記 ID
   */
  toggleFavorite(noteId) {
    this.emit('toggle-favorite-requested', { noteId });
  }

  /**
   * 處理右鍵選單
   * @param {Event} e - 右鍵事件
   */
  handleContextMenu(e) {
    e.preventDefault();
    
    const item = e.target.closest('.note-item');
    if (!item) return;

    const noteId = item.dataset.noteId;
    this.showContextMenu(e.clientX, e.clientY, noteId);
  }

  /**
   * 顯示右鍵選單
   * @param {number} x - X 座標
   * @param {number} y - Y 座標
   * @param {string} noteId - 筆記 ID
   */
  showContextMenu(x, y, noteId) {
    // 簡化實作，直接觸發事件
    this.emit('context-menu-requested', { x, y, noteId });
  }

  /**
   * 處理虛擬滾動
   * @param {Event} e - 滾動事件
   */
  handleVirtualScroll(e) {
    if (!this.options.enableVirtualization) return;

    const scrollTop = e.target.scrollTop;
    this.state.scrollTop = scrollTop;

    const startIndex = Math.floor(scrollTop / this.options.itemHeight);
    const endIndex = Math.min(
      startIndex + this.options.visibleItems,
      this.state.filteredNotes.length
    );

    if (startIndex !== this.state.viewportStart || endIndex !== this.state.viewportEnd) {
      this.state.viewportStart = startIndex;
      this.state.viewportEnd = endIndex;
      this.renderVirtualItems();
    }
  }

  /**
   * 處理鍵盤事件
   * @param {Event} e - 鍵盤事件
   */
  handleKeyboard(e) {
    // 只在筆記清單有焦點時處理
    if (!this.elements.container.contains(document.activeElement)) return;

    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        this.navigateUp();
        break;
      case 'ArrowDown':
        e.preventDefault();
        this.navigateDown();
        break;
      case 'Enter':
        e.preventDefault();
        this.activateCurrentNote();
        break;
      case 'Delete':
        if (this.state.currentNoteId) {
          e.preventDefault();
          this.deleteNote(this.state.currentNoteId);
        }
        break;
    }
  }

  /**
   * 向上導航
   */
  navigateUp() {
    if (!this.state.currentNoteId || this.state.filteredNotes.length === 0) return;

    const currentIndex = this.state.filteredNotes.findIndex(note => note.id === this.state.currentNoteId);
    if (currentIndex > 0) {
      const prevNote = this.state.filteredNotes[currentIndex - 1];
      this.selectNote(prevNote.id);
    }
  }

  /**
   * 向下導航
   */
  navigateDown() {
    if (this.state.filteredNotes.length === 0) return;

    if (!this.state.currentNoteId) {
      // 選擇第一個筆記
      this.selectNote(this.state.filteredNotes[0].id);
      return;
    }

    const currentIndex = this.state.filteredNotes.findIndex(note => note.id === this.state.currentNoteId);
    if (currentIndex < this.state.filteredNotes.length - 1) {
      const nextNote = this.state.filteredNotes[currentIndex + 1];
      this.selectNote(nextNote.id);
    }
  }

  /**
   * 啟用當前筆記（開啟編輯）
   */
  activateCurrentNote() {
    if (this.state.currentNoteId) {
      this.editNote(this.state.currentNoteId);
    }
  }

  /**
   * 渲染組件
   */
  render() {
    if (this.state.isLoading) {
      this.showLoading();
      return;
    }

    this.hideLoading();

    if (this.state.filteredNotes.length === 0) {
      this.showEmptyState();
      return;
    }

    this.hideEmptyState();

    if (this.options.enableVirtualization) {
      this.renderVirtualList();
    } else {
      this.renderRegularList();
    }
  }

  /**
   * 渲染一般清單
   */
  renderRegularList() {
    this.elements.list.innerHTML = '';

    this.state.filteredNotes.forEach(note => {
      const item = this.createNoteItem(note);
      this.elements.list.appendChild(item);
    });

    this.updateItemStates();
  }

  /**
   * 渲染虛擬清單
   */
  renderVirtualList() {
    this.updateVirtualScrollHeight();
    this.renderVirtualItems();
  }

  /**
   * 更新虛擬滾動高度
   */
  updateVirtualScrollHeight() {
    if (!this.elements.virtualScroller) return;

    const totalHeight = this.state.filteredNotes.length * this.options.itemHeight;
    this.elements.virtualScroller.style.height = `${totalHeight}px`;
  }

  /**
   * 渲染虛擬項目
   */
  renderVirtualItems() {
    this.elements.list.innerHTML = '';

    const fragment = document.createDocumentFragment();
    const offsetTop = this.state.viewportStart * this.options.itemHeight;

    for (let i = this.state.viewportStart; i < this.state.viewportEnd; i++) {
      const note = this.state.filteredNotes[i];
      if (!note) continue;

      const item = this.createNoteItem(note);
      item.style.position = 'absolute';
      item.style.top = `${offsetTop + (i - this.state.viewportStart) * this.options.itemHeight}px`;
      item.style.height = `${this.options.itemHeight}px`;
      fragment.appendChild(item);
    }

    this.elements.list.appendChild(fragment);
    this.updateItemStates();
  }

  /**
   * 建立筆記項目元素
   * @param {Note} note - 筆記物件
   * @returns {HTMLElement} 筆記項目元素
   */
  createNoteItem(note) {
    const item = this.createElement('div', {
      className: 'note-item',
      'data-note-id': note.id
    });

    // 標題
    const title = this.createElement('div', {
      className: 'note-item-title'
    });
    title.textContent = note.title || '無標題';
    item.appendChild(title);

    // 預覽（如果啟用）
    if (this.options.showPreview && note.content) {
      const preview = this.createElement('div', {
        className: 'note-item-preview'
      });
      const previewText = note.content
        .replace(/[#*`_~]/g, '') // 移除 Markdown 標記
        .substring(0, this.options.previewLength);
      preview.textContent = previewText + (note.content.length > this.options.previewLength ? '...' : '');
      item.appendChild(preview);
    }

    // 元資料
    if (this.options.showMetadata) {
      const metadata = this.createElement('div', {
        className: 'note-item-metadata'
      });

      const date = this.createElement('span', {
        className: 'note-item-date'
      });
      date.textContent = this.formatDate(new Date(note.updatedAt));
      metadata.appendChild(date);

      if (note.metadata.wordCount > 0) {
        const wordCount = this.createElement('span', {
          className: 'note-item-word-count'
        });
        wordCount.textContent = `${note.metadata.wordCount} 字`;
        metadata.appendChild(wordCount);
      }

      item.appendChild(metadata);
    }

    // 標籤
    if (this.options.showTags && note.tags.length > 0) {
      const tags = this.createElement('div', {
        className: 'note-item-tags'
      });

      note.tags.slice(0, 3).forEach(tag => {
        const tagElement = this.createElement('span', {
          className: 'note-item-tag'
        });
        tagElement.textContent = tag;
        tags.appendChild(tagElement);
      });

      if (note.tags.length > 3) {
        const moreTag = this.createElement('span', {
          className: 'note-item-tag note-item-tag-more'
        });
        moreTag.textContent = `+${note.tags.length - 3}`;
        tags.appendChild(moreTag);
      }

      item.appendChild(tags);
    }

    // 操作按鈕
    if (this.options.showActions) {
      const actions = this.createElement('div', {
        className: 'note-item-actions'
      });

      const editBtn = this.createElement('button', {
        className: 'note-item-action',
        'data-action': 'edit',
        title: '編輯'
      });
      editBtn.innerHTML = '✏️';
      actions.appendChild(editBtn);

      const duplicateBtn = this.createElement('button', {
        className: 'note-item-action',
        'data-action': 'duplicate',
        title: '複製'
      });
      duplicateBtn.innerHTML = '📋';
      actions.appendChild(duplicateBtn);

      const deleteBtn = this.createElement('button', {
        className: 'note-item-action note-item-action-danger',
        'data-action': 'delete',
        title: '刪除'
      });
      deleteBtn.innerHTML = '🗑️';
      actions.appendChild(deleteBtn);

      item.appendChild(actions);
    }

    return item;
  }

  /**
   * 更新項目狀態
   */
  updateItemStates() {
    const items = this.elements.list.querySelectorAll('.note-item');
    
    items.forEach(item => {
      const noteId = item.dataset.noteId;
      
      // 移除所有狀態類別
      item.classList.remove('selected', 'current');
      
      // 設定狀態
      if (this.state.selectedNotes.has(noteId)) {
        item.classList.add('selected');
      }
      
      if (this.state.currentNoteId === noteId) {
        item.classList.add('current');
      }
    });
  }

  /**
   * 顯示載入狀態
   */
  showLoading() {
    this.state.isLoading = true;
    if (this.elements.loadingIndicator) {
      this.elements.loadingIndicator.style.display = 'block';
    }
    if (this.elements.list) {
      this.elements.list.style.display = 'none';
    }
    this.hideEmptyState();
  }

  /**
   * 隱藏載入狀態
   */
  hideLoading() {
    this.state.isLoading = false;
    if (this.elements.loadingIndicator) {
      this.elements.loadingIndicator.style.display = 'none';
    }
    if (this.elements.list) {
      this.elements.list.style.display = 'block';
    }
  }

  /**
   * 顯示空狀態
   */
  showEmptyState() {
    if (this.elements.emptyState) {
      this.elements.emptyState.style.display = 'block';
    }
    if (this.elements.list) {
      this.elements.list.style.display = 'none';
    }
  }

  /**
   * 隱藏空狀態
   */
  hideEmptyState() {
    if (this.elements.emptyState) {
      this.elements.emptyState.style.display = 'none';
    }
    if (this.elements.list) {
      this.elements.list.style.display = 'block';
    }
  }

  /**
   * 格式化日期
   * @param {Date} date - 日期物件
   * @returns {string} 格式化的日期字串
   */
  formatDate(date) {
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '剛剛';
    if (minutes < 60) return `${minutes} 分鐘前`;
    if (hours < 24) return `${hours} 小時前`;
    if (days < 7) return `${days} 天前`;
    
    return date.toLocaleDateString('zh-TW');
  }

  /**
   * 取得容器元素
   * @returns {HTMLElement} 容器元素
   */
  getContainer() {
    return this.elements.container;
  }

  /**
   * 取得當前狀態
   * @returns {Object} 狀態物件副本
   */
  getState() {
    return { ...this.state };
  }

  /**
   * 設定選項
   * @param {Object} newOptions - 新選項
   */
  setOptions(newOptions) {
    this.options = { ...this.options, ...newOptions };
    this.render();
  }

  /**
   * 觸發自訂事件
   * @param {string} eventName - 事件名稱
   * @param {Object} detail - 事件詳情
   */
  emit(eventName, detail = {}) {
    const event = new CustomEvent(eventName, { detail });
    this.elements.container.dispatchEvent(event);
  }

  /**
   * 註冊事件監聽器
   * @param {string} eventName - 事件名稱
   * @param {Function} handler - 事件處理器
   */
  on(eventName, handler) {
    this.elements.container.addEventListener(eventName, handler);
  }

  /**
   * 移除事件監聽器
   * @param {string} eventName - 事件名稱
   * @param {Function} handler - 事件處理器
   */
  off(eventName, handler) {
    this.elements.container.removeEventListener(eventName, handler);
  }

  /**
   * 新增事件處理器並記錄
   * @param {HTMLElement} element - DOM 元素
   * @param {string} event - 事件名稱
   * @param {Function} handler - 事件處理器
   */
  addEventHandler(element, event, handler) {
    element.addEventListener(event, handler);
    
    if (!this.eventHandlers.has(element)) {
      this.eventHandlers.set(element, []);
    }
    this.eventHandlers.get(element).push({ event, handler });
  }

  /**
   * 建立 DOM 元素
   * @param {string} tag - 標籤名稱
   * @param {Object} attributes - 屬性物件
   * @returns {HTMLElement} DOM 元素
   */
  createElement(tag, attributes = {}) {
    const element = document.createElement(tag);
    
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === 'textContent') {
        element.textContent = value;
      } else if (key === 'innerHTML') {
        element.innerHTML = value;
      } else if (key === 'className') {
        element.className = value;
      } else {
        element.setAttribute(key, value);
      }
    });
    
    return element;
  }

  /**
   * 銷毀組件
   */
  destroy() {
    try {
      // 清除計時器
      if (this.searchTimeout) {
        clearTimeout(this.searchTimeout);
        this.searchTimeout = null;
      }

      // 移除事件監聽器
      for (const [element, handlers] of this.eventHandlers) {
        handlers.forEach(({ event, handler }) => {
          element.removeEventListener(event, handler);
        });
      }
      this.eventHandlers.clear();

      // 清理 DOM
      if (this.elements.container && this.elements.container.parentNode) {
        this.elements.container.parentNode.removeChild(this.elements.container);
      }

      // 清理狀態
      Object.keys(this.state).forEach(key => {
        delete this.state[key];
      });

      // 清理元素引用
      Object.keys(this.elements).forEach(key => {
        delete this.elements[key];
      });

      console.log('NoteList 已銷毀');

    } catch (error) {
      console.error('NoteList 銷毀時發生錯誤:', error);
    }
  }
}

// 匯出 NoteList 類別
module.exports = NoteList;