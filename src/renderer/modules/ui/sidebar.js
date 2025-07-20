/*
---
task_id: "2.6.2"
status: "Completed"
next_task: "2.6.3"
documentation_status: "Completed"
documentation_next_task: "2.6.3"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * Sidebar 類別
 * 負責側邊欄功能：筆記列表、搜尋、分類管理
 * 提供筆記導航和組織功能
 */

class Sidebar {
  constructor(options = {}) {
    this.options = {
      // 基本配置
      showSearch: true,              // 顯示搜尋功能
      showCategories: true,          // 顯示分類功能
      showTags: true,               // 顯示標籤功能
      showRecent: true,             // 顯示最近筆記
      
      // 搜尋配置
      searchPlaceholder: '搜尋筆記...',
      enableInstantSearch: true,     // 即時搜尋
      searchDelay: 300,             // 搜尋延遲（毫秒）
      
      // 列表配置
      maxRecentNotes: 10,           // 最大最近筆記數量
      sortBy: 'modified',           // 排序方式：'modified', 'created', 'title'
      sortOrder: 'desc',            // 排序順序：'asc', 'desc'
      
      // 顯示配置
      showNotePreview: true,        // 顯示筆記預覽
      previewLength: 100,           // 預覽文字長度
      showNoteStats: true,          // 顯示筆記統計
      
      // 操作配置
      enableDragDrop: true,         // 啟用拖放功能
      enableContextMenu: true,      // 啟用右鍵選單
      enableBatchOperations: false, // 啟用批次操作
      
      ...options
    };
    
    // 狀態管理
    this.state = {
      notes: [],                    // 筆記列表
      filteredNotes: [],           // 篩選後的筆記
      selectedNote: null,          // 當前選中的筆記
      searchQuery: '',             // 搜尋查詢
      activeCategory: null,        // 當前分類
      activeTags: [],              // 當前標籤
      sortBy: this.options.sortBy,
      sortOrder: this.options.sortOrder,
      isLoading: true,             // 初始載入狀態
      error: null                  // 錯誤訊息
    };
    
    // DOM 元素
    this.elements = {
      container: null,
      header: null,
      searchContainer: null,
      searchInput: null,
      clearSearchBtn: null,
      categoriesContainer: null,
      tagsContainer: null,
      notesContainer: null,
      notesList: null,
      statusBar: null,
      contextMenu: null
    };
    
    // 事件處理器
    this.eventHandlers = new Map();
    
    // 搜尋相關
    this.searchTimeout = null;
    
    // 拖放相關
    this.dragData = {
      isDragging: false,
      dragElement: null,
      dropTarget: null
    };
    
    // 初始化
    this.init();
    
    console.log('Sidebar 初始化完成');
  }
  
  /**
   * 初始化側邊欄
   */
  init() {
    try {
      // 建立DOM結構
      this.createElements();
      
      // 設定事件監聽器
      this.setupEventListeners();
      
      // 載入初始資料
      this.loadInitialData();
      
      // 觸發初始化完成事件
      this.emit('initialized');
      
    } catch (error) {
      console.error('Sidebar 初始化失敗:', error);
      this.handleError(error);
    }
  }
  
  /**
   * 建立DOM元素
   */
  createElements() {
    // 建立主容器
    this.elements.container = this.createElement('div', {
      className: 'sidebar-container'
    });
    
    // 建立標題區
    this.elements.header = this.createElement('div', {
      className: 'sidebar-header'
    });
    
    // 建立搜尋區
    if (this.options.showSearch) {
      this.createSearchSection();
    }
    
    // 建立分類區
    if (this.options.showCategories) {
      this.createCategoriesSection();
    }
    
    // 建立標籤區
    if (this.options.showTags) {
      this.createTagsSection();
    }
    
    // 建立筆記列表區
    this.createNotesSection();
    
    // 建立狀態列
    this.createStatusBar();
    
    // 建立右鍵選單
    if (this.options.enableContextMenu) {
      this.createContextMenu();
    }
    
    // 組裝DOM結構
    this.assembleLayout();
    
    console.log('Sidebar DOM 結構已建立');
  }
  
  /**
   * 建立搜尋區域
   */
  createSearchSection() {
    this.elements.searchContainer = this.createElement('div', {
      className: 'sidebar-search'
    });
    
    // 搜尋輸入框
    this.elements.searchInput = this.createElement('input', {
      type: 'text',
      className: 'search-input',
      placeholder: this.options.searchPlaceholder,
      'aria-label': '搜尋筆記'
    });
    
    // 清除搜尋按鈕
    this.elements.clearSearchBtn = this.createElement('button', {
      className: 'clear-search-btn',
      title: '清除搜尋',
      'aria-label': '清除搜尋'
    });
    this.elements.clearSearchBtn.innerHTML = '✕';
    
    // 搜尋圖示
    const searchIcon = this.createElement('span', {
      className: 'search-icon'
    });
    searchIcon.innerHTML = '🔍';
    
    this.elements.searchContainer.append(
      searchIcon,
      this.elements.searchInput,
      this.elements.clearSearchBtn
    );
  }
  
  /**
   * 建立分類區域
   */
  createCategoriesSection() {
    this.elements.categoriesContainer = this.createElement('div', {
      className: 'sidebar-categories'
    });
    
    const header = this.createElement('h3', {
      className: 'section-header'
    });
    header.textContent = '分類';
    
    const categoriesList = this.createElement('div', {
      className: 'categories-list'
    });
    
    this.elements.categoriesContainer.append(header, categoriesList);
  }
  
  /**
   * 建立標籤區域
   */
  createTagsSection() {
    this.elements.tagsContainer = this.createElement('div', {
      className: 'sidebar-tags'
    });
    
    const header = this.createElement('h3', {
      className: 'section-header'
    });
    header.textContent = '標籤';
    
    const tagsList = this.createElement('div', {
      className: 'tags-list'
    });
    
    this.elements.tagsContainer.append(header, tagsList);
  }
  
  /**
   * 建立筆記列表區域
   */
  createNotesSection() {
    this.elements.notesContainer = this.createElement('div', {
      className: 'sidebar-notes'
    });
    
    // 筆記列表標題
    const header = this.createElement('div', {
      className: 'notes-header'
    });
    
    const title = this.createElement('h3', {
      className: 'section-header'
    });
    title.textContent = '筆記';
    
    // 排序控制
    const sortControls = this.createElement('div', {
      className: 'sort-controls'
    });
    
    const sortSelect = this.createElement('select', {
      className: 'sort-select',
      'aria-label': '排序方式'
    });
    
    const sortOptions = [
      { value: 'modified', text: '修改時間' },
      { value: 'created', text: '建立時間' },
      { value: 'title', text: '標題' }
    ];
    
    sortOptions.forEach(option => {
      const optionEl = this.createElement('option', {
        value: option.value
      });
      optionEl.textContent = option.text;
      if (option.value === this.state.sortBy) {
        optionEl.selected = true;
      }
      sortSelect.appendChild(optionEl);
    });
    
    const sortOrderBtn = this.createElement('button', {
      className: 'sort-order-btn',
      title: this.state.sortOrder === 'desc' ? '降序排列' : '升序排列',
      'aria-label': '切換排序順序'
    });
    sortOrderBtn.innerHTML = this.state.sortOrder === 'desc' ? '↓' : '↑';
    
    sortControls.append(sortSelect, sortOrderBtn);
    header.append(title, sortControls);
    
    // 筆記列表
    this.elements.notesList = this.createElement('div', {
      className: 'notes-list'
    });
    
    this.elements.notesContainer.append(header, this.elements.notesList);
  }
  
  /**
   * 建立狀態列
   */
  createStatusBar() {
    this.elements.statusBar = this.createElement('div', {
      className: 'sidebar-status'
    });
    
    const notesCount = this.createElement('span', {
      className: 'notes-count'
    });
    
    const selectedInfo = this.createElement('span', {
      className: 'selected-info'
    });
    
    this.elements.statusBar.append(notesCount, selectedInfo);
  }
  
  /**
   * 建立右鍵選單
   */
  createContextMenu() {
    this.elements.contextMenu = this.createElement('div', {
      className: 'context-menu'
    });
    
    const menuItems = [
      { id: 'new-note', text: '新增筆記', icon: '📝' },
      { id: 'edit-note', text: '編輯筆記', icon: '✏️' },
      { id: 'duplicate-note', text: '複製筆記', icon: '📋' },
      { id: 'delete-note', text: '刪除筆記', icon: '🗑️' },
      { type: 'separator' },
      { id: 'move-to-category', text: '移動到分類', icon: '📁' },
      { id: 'add-tags', text: '新增標籤', icon: '🏷️' },
      { type: 'separator' },
      { id: 'export-note', text: '匯出筆記', icon: '📤' }
    ];
    
    menuItems.forEach(item => {
      if (item.type === 'separator') {
        const separator = this.createElement('div', {
          className: 'menu-separator'
        });
        this.elements.contextMenu.appendChild(separator);
      } else {
        const menuItem = this.createElement('div', {
          className: 'menu-item',
          'data-action': item.id
        });
        
        menuItem.innerHTML = `
          <span class="menu-icon">${item.icon}</span>
          <span class="menu-text">${item.text}</span>
        `;
        
        this.elements.contextMenu.appendChild(menuItem);
      }
    });
    
    // 預設隱藏選單
    this.elements.contextMenu.style.display = 'none';
    document.body.appendChild(this.elements.contextMenu);
  }
  
  /**
   * 組裝佈局
   */
  assembleLayout() {
    // 清空容器
    this.elements.container.innerHTML = '';
    
    // 組裝各個部分
    if (this.elements.header) {
      this.elements.container.appendChild(this.elements.header);
    }
    
    if (this.elements.searchContainer) {
      this.elements.container.appendChild(this.elements.searchContainer);
    }
    
    if (this.elements.categoriesContainer) {
      this.elements.container.appendChild(this.elements.categoriesContainer);
    }
    
    if (this.elements.tagsContainer) {
      this.elements.container.appendChild(this.elements.tagsContainer);
    }
    
    if (this.elements.notesContainer) {
      this.elements.container.appendChild(this.elements.notesContainer);
    }
    
    if (this.elements.statusBar) {
      this.elements.container.appendChild(this.elements.statusBar);
    }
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
      
      this.addEventHandler(this.elements.searchInput, 'keydown', (e) => {
        this.handleSearchKeydown(e);
      });
    }
    
    if (this.elements.clearSearchBtn) {
      this.addEventHandler(this.elements.clearSearchBtn, 'click', () => {
        this.clearSearch();
      });
    }
    
    // 排序控制
    const sortSelect = this.elements.container.querySelector('.sort-select');
    if (sortSelect) {
      this.addEventHandler(sortSelect, 'change', (e) => {
        this.handleSortChange(e);
      });
    }
    
    const sortOrderBtn = this.elements.container.querySelector('.sort-order-btn');
    if (sortOrderBtn) {
      this.addEventHandler(sortOrderBtn, 'click', () => {
        this.toggleSortOrder();
      });
    }
    
    // 筆記列表點擊
    this.addEventHandler(this.elements.notesList, 'click', (e) => {
      this.handleNoteClick(e);
    });
    
    // 右鍵選單
    if (this.options.enableContextMenu) {
      this.addEventHandler(this.elements.notesList, 'contextmenu', (e) => {
        this.handleContextMenu(e);
      });
      
      this.addEventHandler(this.elements.contextMenu, 'click', (e) => {
        this.handleContextMenuClick(e);
      });
      
      // 點擊其他地方關閉選單
      this.addEventHandler(document, 'click', (e) => {
        this.hideContextMenu();
      });
    }
    
    // 拖放功能
    if (this.options.enableDragDrop) {
      this.setupDragDropListeners();
    }
    
    console.log('Sidebar 事件監聽器已設定');
  }
  
  /**
   * 設定拖放監聽器
   */
  setupDragDropListeners() {
    this.addEventHandler(this.elements.notesList, 'dragstart', (e) => {
      this.handleDragStart(e);
    });
    
    this.addEventHandler(this.elements.notesList, 'dragover', (e) => {
      this.handleDragOver(e);
    });
    
    this.addEventHandler(this.elements.notesList, 'drop', (e) => {
      this.handleDrop(e);
    });
    
    this.addEventHandler(this.elements.notesList, 'dragend', (e) => {
      this.handleDragEnd(e);
    });
  }
  
  /**
   * 載入初始資料
   */
  async loadInitialData() {
    try {
      this.state.isLoading = true;
      this.updateLoadingState();
      
      // 載入筆記列表
      await this.loadNotes();
      
      // 載入分類
      if (this.options.showCategories) {
        await this.loadCategories();
      }
      
      // 載入標籤
      if (this.options.showTags) {
        await this.loadTags();
      }
      
      // 更新狀態列
      this.updateStatusBar();
      
    } catch (error) {
      console.error('載入初始資料失敗:', error);
      this.handleError(error);
    } finally {
      this.state.isLoading = false;
      this.updateLoadingState();
    }
  }
  
  /**
   * 載入筆記列表
   */
  async loadNotes() {
    try {
      // 這裡應該從主進程獲取筆記列表
      // 暫時使用模擬資料
      this.state.notes = await this.fetchNotes();
      this.applyFiltersAndSort();
      this.renderNotesList();
      
      this.emit('notes-loaded', {
        count: this.state.notes.length
      });
      
    } catch (error) {
      console.error('載入筆記失敗:', error);
      throw error;
    }
  }
  
  /**
   * 載入分類
   */
  async loadCategories() {
    try {
      const categories = await this.fetchCategories();
      this.renderCategories(categories);
      
    } catch (error) {
      console.error('載入分類失敗:', error);
    }
  }
  
  /**
   * 載入標籤
   */
  async loadTags() {
    try {
      const tags = await this.fetchTags();
      this.renderTags(tags);
      
    } catch (error) {
      console.error('載入標籤失敗:', error);
    }
  }
  
  /**
   * 模擬獲取筆記資料
   */
  async fetchNotes() {
    // 模擬 API 調用
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve([
          {
            id: '1',
            title: '第一篇筆記',
            content: '這是第一篇筆記的內容...',
            category: 'work',
            tags: ['重要', '工作'],
            created: new Date('2024-01-01'),
            modified: new Date('2024-01-15')
          },
          {
            id: '2',
            title: '學習筆記',
            content: '今天學習了 JavaScript 的相關知識...',
            category: 'study',
            tags: ['學習', 'JavaScript'],
            created: new Date('2024-01-02'),
            modified: new Date('2024-01-16')
          }
        ]);
      }, 100);
    });
  }
  
  /**
   * 模擬獲取分類資料
   */
  async fetchCategories() {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve([
          { id: 'work', name: '工作', count: 5 },
          { id: 'study', name: '學習', count: 3 },
          { id: 'personal', name: '個人', count: 2 }
        ]);
      }, 50);
    });
  }
  
  /**
   * 模擬獲取標籤資料
   */
  async fetchTags() {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve([
          { name: '重要', count: 4 },
          { name: '工作', count: 5 },
          { name: '學習', count: 3 },
          { name: 'JavaScript', count: 2 }
        ]);
      }, 50);
    });
  }
  
  /**
   * 處理搜尋輸入
   */
  handleSearchInput(e) {
    const query = e.target.value.trim();
    
    // 清除之前的搜尋計時器
    if (this.searchTimeout) {
      clearTimeout(this.searchTimeout);
    }
    
    // 如果啟用即時搜尋，設定延遲搜尋
    if (this.options.enableInstantSearch) {
      this.searchTimeout = setTimeout(() => {
        this.performSearch(query);
      }, this.options.searchDelay);
    }
    
    // 更新清除按鈕的顯示狀態
    this.updateClearSearchButton(query);
  }
  
  /**
   * 處理搜尋按鍵
   */
  handleSearchKeydown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const query = e.target.value.trim();
      this.performSearch(query);
    } else if (e.key === 'Escape') {
      this.clearSearch();
    }
  }
  
  /**
   * 執行搜尋
   */
  performSearch(query) {
    this.state.searchQuery = query;
    this.applyFiltersAndSort();
    this.renderNotesList();
    this.updateStatusBar();
    
    this.emit('search-performed', {
      query,
      resultsCount: this.state.filteredNotes.length
    });
  }
  
  /**
   * 清除搜尋
   */
  clearSearch() {
    this.elements.searchInput.value = '';
    this.state.searchQuery = '';
    this.applyFiltersAndSort();
    this.renderNotesList();
    this.updateStatusBar();
    this.updateClearSearchButton('');
    
    this.emit('search-cleared');
  }
  
  /**
   * 更新清除搜尋按鈕
   */
  updateClearSearchButton(query) {
    if (this.elements.clearSearchBtn) {
      this.elements.clearSearchBtn.style.display = query ? 'block' : 'none';
    }
  }
  
  /**
   * 處理排序變更
   */
  handleSortChange(e) {
    this.state.sortBy = e.target.value;
    this.applyFiltersAndSort();
    this.renderNotesList();
    
    this.emit('sort-changed', {
      sortBy: this.state.sortBy,
      sortOrder: this.state.sortOrder
    });
  }
  
  /**
   * 切換排序順序
   */
  toggleSortOrder() {
    this.state.sortOrder = this.state.sortOrder === 'desc' ? 'asc' : 'desc';
    
    // 更新按鈕圖示
    const sortOrderBtn = this.elements.container.querySelector('.sort-order-btn');
    if (sortOrderBtn) {
      sortOrderBtn.innerHTML = this.state.sortOrder === 'desc' ? '↓' : '↑';
      sortOrderBtn.title = this.state.sortOrder === 'desc' ? '降序排列' : '升序排列';
    }
    
    this.applyFiltersAndSort();
    this.renderNotesList();
    
    this.emit('sort-order-changed', {
      sortBy: this.state.sortBy,
      sortOrder: this.state.sortOrder
    });
  }
  
  /**
   * 應用篩選和排序
   */
  applyFiltersAndSort() {
    let filteredNotes = [...this.state.notes];
    
    // 應用搜尋篩選
    if (this.state.searchQuery) {
      filteredNotes = filteredNotes.filter(note => {
        const query = this.state.searchQuery.toLowerCase();
        return (note.title || '').toLowerCase().includes(query) ||
               (note.content || '').toLowerCase().includes(query) ||
               (note.tags || []).some(tag => tag.toLowerCase().includes(query));
      });
    }
    
    // 應用分類篩選
    if (this.state.activeCategory) {
      filteredNotes = filteredNotes.filter(note => 
        note.category === this.state.activeCategory
      );
    }
    
    // 應用標籤篩選
    if (this.state.activeTags.length > 0) {
      filteredNotes = filteredNotes.filter(note => 
        this.state.activeTags.every(tag => note.tags.includes(tag))
      );
    }
    
    // 排序
    filteredNotes.sort((a, b) => {
      let result = 0;
      
      switch (this.state.sortBy) {
        case 'title':
          result = (a.title || '').localeCompare(b.title || '');
          break;
        case 'created':
          const aCreated = a.created ? new Date(a.created).getTime() : 0;
          const bCreated = b.created ? new Date(b.created).getTime() : 0;
          result = aCreated - bCreated;
          break;
        case 'modified':
        default:
          const aModified = a.modified ? new Date(a.modified).getTime() : 0;
          const bModified = b.modified ? new Date(b.modified).getTime() : 0;
          result = aModified - bModified;
          break;
      }
      
      return this.state.sortOrder === 'desc' ? -result : result;
    });
    
    this.state.filteredNotes = filteredNotes;
  }
  
  /**
   * 渲染筆記列表
   */
  renderNotesList() {
    if (!this.elements.notesList) return;
    
    // 清空現有列表
    this.elements.notesList.innerHTML = '';
    
    if (this.state.filteredNotes.length === 0) {
      this.renderEmptyState();
      return;
    }
    
    // 渲染每個筆記項目
    this.state.filteredNotes.forEach(note => {
      const noteElement = this.createNoteElement(note);
      this.elements.notesList.appendChild(noteElement);
    });
  }
  
  /**
   * 渲染空狀態
   */
  renderEmptyState() {
    const emptyState = this.createElement('div', {
      className: 'empty-state'
    });
    
    const icon = this.createElement('div', {
      className: 'empty-icon'
    });
    icon.textContent = '📝';
    
    const message = this.createElement('div', {
      className: 'empty-message'
    });
    
    if (this.state.searchQuery) {
      message.textContent = '沒有找到符合條件的筆記';
    } else {
      message.textContent = '還沒有任何筆記';
    }
    
    emptyState.append(icon, message);
    this.elements.notesList.appendChild(emptyState);
  }
  
  /**
   * 建立筆記元素
   */
  createNoteElement(note) {
    const noteEl = this.createElement('div', {
      className: 'note-item',
      'data-note-id': note.id,
      draggable: this.options.enableDragDrop
    });
    
    // 如果是當前選中的筆記，添加選中狀態
    if (this.state.selectedNote?.id === note.id) {
      noteEl.classList.add('selected');
    }
    
    // 筆記標題
    const title = this.createElement('div', {
      className: 'note-title'
    });
    title.textContent = note.title;
    
    // 筆記預覽
    let preview = null;
    if (this.options.showNotePreview && note.content) {
      preview = this.createElement('div', {
        className: 'note-preview'
      });
      const previewText = note.content.substring(0, this.options.previewLength);
      preview.textContent = previewText + (note.content.length > this.options.previewLength ? '...' : '');
    }
    
    // 筆記元資訊
    const meta = this.createElement('div', {
      className: 'note-meta'
    });
    
    // 修改時間
    const modifiedTime = this.createElement('span', {
      className: 'note-time'
    });
    modifiedTime.textContent = this.formatDate(note.modified);
    
    // 標籤
    const tags = this.createElement('div', {
      className: 'note-tags'
    });
    
    (note.tags || []).forEach(tag => {
      const tagEl = this.createElement('span', {
        className: 'note-tag'
      });
      tagEl.textContent = tag;
      tags.appendChild(tagEl);
    });
    
    meta.append(modifiedTime, tags);
    
    // 組裝筆記元素
    noteEl.appendChild(title);
    if (preview) {
      noteEl.appendChild(preview);
    }
    noteEl.appendChild(meta);
    
    return noteEl;
  }
  
  /**
   * 渲染分類
   */
  renderCategories(categories) {
    const categoriesList = this.elements.categoriesContainer.querySelector('.categories-list');
    if (!categoriesList) return;
    
    categoriesList.innerHTML = '';
    
    // 全部分類選項
    const allCategory = this.createElement('div', {
      className: 'category-item',
      'data-category': 'all'
    });
    
    if (!this.state.activeCategory) {
      allCategory.classList.add('active');
    }
    
    allCategory.innerHTML = `
      <span class="category-name">全部</span>
      <span class="category-count">${this.state.notes.length}</span>
    `;
    
    categoriesList.appendChild(allCategory);
    
    // 具體分類
    categories.forEach(category => {
      const categoryEl = this.createElement('div', {
        className: 'category-item',
        'data-category': category.id
      });
      
      if (this.state.activeCategory === category.id) {
        categoryEl.classList.add('active');
      }
      
      categoryEl.innerHTML = `
        <span class="category-name">${category.name}</span>
        <span class="category-count">${category.count}</span>
      `;
      
      categoriesList.appendChild(categoryEl);
    });
    
    // 添加分類點擊事件
    this.addEventHandler(categoriesList, 'click', (e) => {
      this.handleCategoryClick(e);
    });
  }
  
  /**
   * 渲染標籤
   */
  renderTags(tags) {
    const tagsList = this.elements.tagsContainer.querySelector('.tags-list');
    if (!tagsList) return;
    
    tagsList.innerHTML = '';
    
    tags.forEach(tag => {
      const tagEl = this.createElement('div', {
        className: 'tag-item',
        'data-tag': tag.name
      });
      
      if (this.state.activeTags.includes(tag.name)) {
        tagEl.classList.add('active');
      }
      
      tagEl.innerHTML = `
        <span class="tag-name">${tag.name}</span>
        <span class="tag-count">${tag.count}</span>
      `;
      
      tagsList.appendChild(tagEl);
    });
    
    // 添加標籤點擊事件
    this.addEventHandler(tagsList, 'click', (e) => {
      this.handleTagClick(e);
    });
  }
  
  /**
   * 處理筆記點擊
   */
  handleNoteClick(e) {
    const noteItem = e.target.closest('.note-item');
    if (!noteItem) return;
    
    const noteId = noteItem.dataset.noteId;
    const note = this.state.notes.find(n => n.id === noteId);
    
    if (note) {
      this.selectNote(note);
    }
  }
  
  /**
   * 處理分類點擊
   */
  handleCategoryClick(e) {
    const categoryItem = e.target.closest('.category-item');
    if (!categoryItem) return;
    
    const category = categoryItem.dataset.category;
    
    // 更新活動分類
    this.state.activeCategory = category === 'all' ? null : category;
    
    // 更新分類狀態
    this.elements.categoriesContainer.querySelectorAll('.category-item').forEach(item => {
      item.classList.remove('active');
    });
    categoryItem.classList.add('active');
    
    // 重新篩選和渲染
    this.applyFiltersAndSort();
    this.renderNotesList();
    this.updateStatusBar();
    
    this.emit('category-changed', {
      category: this.state.activeCategory
    });
  }
  
  /**
   * 處理標籤點擊
   */
  handleTagClick(e) {
    const tagItem = e.target.closest('.tag-item');
    if (!tagItem) return;
    
    const tagName = tagItem.dataset.tag;
    
    // 切換標籤狀態
    const tagIndex = this.state.activeTags.indexOf(tagName);
    if (tagIndex > -1) {
      this.state.activeTags.splice(tagIndex, 1);
      tagItem.classList.remove('active');
    } else {
      this.state.activeTags.push(tagName);
      tagItem.classList.add('active');
    }
    
    // 重新篩選和渲染
    this.applyFiltersAndSort();
    this.renderNotesList();
    this.updateStatusBar();
    
    this.emit('tags-changed', {
      tags: [...this.state.activeTags]
    });
  }
  
  /**
   * 選擇筆記
   */
  selectNote(note) {
    // 更新選中狀態
    const previousNote = this.state.selectedNote;
    this.state.selectedNote = note;
    
    // 更新UI
    this.elements.notesList.querySelectorAll('.note-item').forEach(item => {
      item.classList.remove('selected');
    });
    
    const selectedElement = this.elements.notesList.querySelector(`[data-note-id="${note.id}"]`);
    if (selectedElement) {
      selectedElement.classList.add('selected');
    }
    
    // 更新狀態列
    this.updateStatusBar();
    
    // 觸發事件
    this.emit('note-selected', {
      note,
      previousNote
    });
  }
  
  /**
   * 處理右鍵選單
   */
  handleContextMenu(e) {
    e.preventDefault();
    
    const noteItem = e.target.closest('.note-item');
    if (!noteItem) return;
    
    const noteId = noteItem.dataset.noteId;
    const note = this.state.notes.find(n => n.id === noteId);
    
    if (note) {
      this.showContextMenu(e.pageX, e.pageY, note);
    }
  }
  
  /**
   * 顯示右鍵選單
   */
  showContextMenu(x, y, note) {
    if (!this.elements.contextMenu) return;
    
    this.elements.contextMenu.style.display = 'block';
    this.elements.contextMenu.style.left = `${x}px`;
    this.elements.contextMenu.style.top = `${y}px`;
    
    // 儲存當前選單對應的筆記
    this.elements.contextMenu.dataset.noteId = note.id;
    
    // 調整選單位置以確保不超出視窗
    this.adjustContextMenuPosition();
  }
  
  /**
   * 隱藏右鍵選單
   */
  hideContextMenu() {
    if (this.elements.contextMenu) {
      this.elements.contextMenu.style.display = 'none';
      delete this.elements.contextMenu.dataset.noteId;
    }
  }
  
  /**
   * 調整右鍵選單位置
   */
  adjustContextMenuPosition() {
    const menu = this.elements.contextMenu;
    const rect = menu.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    // 如果選單超出右邊界，向左調整
    if (rect.right > viewportWidth) {
      menu.style.left = `${viewportWidth - rect.width - 10}px`;
    }
    
    // 如果選單超出下邊界，向上調整
    if (rect.bottom > viewportHeight) {
      menu.style.top = `${viewportHeight - rect.height - 10}px`;
    }
  }
  
  /**
   * 處理右鍵選單點擊
   */
  handleContextMenuClick(e) {
    const menuItem = e.target.closest('.menu-item');
    if (!menuItem) return;
    
    const action = menuItem.dataset.action;
    const noteId = this.elements.contextMenu.dataset.noteId;
    const note = this.state.notes.find(n => n.id === noteId);
    
    if (note) {
      this.handleContextMenuAction(action, note);
    }
    
    this.hideContextMenu();
  }
  
  /**
   * 處理右鍵選單動作
   */
  handleContextMenuAction(action, note) {
    switch (action) {
      case 'new-note':
        this.emit('create-note-requested');
        break;
      case 'edit-note':
        this.emit('edit-note-requested', { note });
        break;
      case 'duplicate-note':
        this.emit('duplicate-note-requested', { note });
        break;
      case 'delete-note':
        this.emit('delete-note-requested', { note });
        break;
      case 'move-to-category':
        this.emit('move-note-requested', { note });
        break;
      case 'add-tags':
        this.emit('tag-note-requested', { note });
        break;
      case 'export-note':
        this.emit('export-note-requested', { note });
        break;
    }
  }
  
  /**
   * 拖放處理
   */
  handleDragStart(e) {
    const noteItem = e.target.closest('.note-item');
    if (!noteItem) return;
    
    this.dragData.isDragging = true;
    this.dragData.dragElement = noteItem;
    
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', noteItem.dataset.noteId);
    }
    
    noteItem.classList.add('dragging');
  }
  
  handleDragOver(e) {
    if (!this.dragData.isDragging) return;
    
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
    
    const noteItem = e.target.closest('.note-item');
    if (noteItem && noteItem !== this.dragData.dragElement) {
      this.dragData.dropTarget = noteItem;
      noteItem.classList.add('drop-target');
    }
  }
  
  handleDrop(e) {
    if (!this.dragData.isDragging) return;
    
    e.preventDefault();
    
    const draggedNoteId = e.dataTransfer ? e.dataTransfer.getData('text/plain') : null;
    const targetNoteId = this.dragData.dropTarget?.dataset.noteId;
    
    if (draggedNoteId && targetNoteId && draggedNoteId !== targetNoteId) {
      this.emit('note-reordered', {
        draggedNoteId,
        targetNoteId
      });
    }
    
    this.cleanupDragState();
  }
  
  handleDragEnd(e) {
    this.cleanupDragState();
  }
  
  /**
   * 清理拖放狀態
   */
  cleanupDragState() {
    if (this.dragData.dragElement) {
      this.dragData.dragElement.classList.remove('dragging');
    }
    
    if (this.dragData.dropTarget) {
      this.dragData.dropTarget.classList.remove('drop-target');
    }
    
    this.dragData.isDragging = false;
    this.dragData.dragElement = null;
    this.dragData.dropTarget = null;
  }
  
  /**
   * 更新載入狀態
   */
  updateLoadingState() {
    if (this.state.isLoading) {
      this.elements.container.classList.add('loading');
    } else {
      this.elements.container.classList.remove('loading');
    }
  }
  
  /**
   * 更新狀態列
   */
  updateStatusBar() {
    if (!this.elements.statusBar) return;
    
    const notesCount = this.elements.statusBar.querySelector('.notes-count');
    const selectedInfo = this.elements.statusBar.querySelector('.selected-info');
    
    if (notesCount) {
      const total = this.state.notes.length;
      const filtered = this.state.filteredNotes.length;
      
      if (this.state.searchQuery || this.state.activeCategory || this.state.activeTags.length > 0) {
        notesCount.textContent = `${filtered} / ${total} 篇筆記`;
      } else {
        notesCount.textContent = `${total} 篇筆記`;
      }
    }
    
    if (selectedInfo) {
      if (this.state.selectedNote) {
        selectedInfo.textContent = `已選擇: ${this.state.selectedNote.title}`;
      } else {
        selectedInfo.textContent = '';
      }
    }
  }
  
  /**
   * 處理錯誤
   */
  handleError(error) {
    this.state.error = error;
    console.error('Sidebar 錯誤:', error);
    
    this.emit('error', { error });
  }
  
  /**
   * 格式化日期
   */
  formatDate(date) {
    if (!date) return '--';
    
    // 確保 date 是 Date 物件
    if (!(date instanceof Date)) {
      date = new Date(date);
    }
    
    // 檢查是否為有效日期
    if (isNaN(date.getTime())) {
      return '--';
    }
    
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) {
      return '今天';
    } else if (days === 1) {
      return '昨天';
    } else if (days < 7) {
      return `${days} 天前`;
    } else {
      return date.toLocaleDateString('zh-TW');
    }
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
    const event = new CustomEvent(`sidebar:${eventName}`, {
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
    element.addEventListener(`sidebar:${eventName}`, handler);
  }
  
  /**
   * 工具方法：移除事件監聽
   */
  off(eventName, handler) {
    const element = this.elements.container || document;
    element.removeEventListener(`sidebar:${eventName}`, handler);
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
   * 刷新資料
   */
  async refresh() {
    await this.loadInitialData();
  }
  
  /**
   * 新增筆記到列表
   */
  addNote(note) {
    this.state.notes.unshift(note);
    this.applyFiltersAndSort();
    this.renderNotesList();
    this.updateStatusBar();
    
    this.emit('note-added', { note });
  }
  
  /**
   * 更新筆記
   */
  updateNote(noteId, updates) {
    const noteIndex = this.state.notes.findIndex(n => n.id === noteId);
    if (noteIndex > -1) {
      this.state.notes[noteIndex] = { ...this.state.notes[noteIndex], ...updates };
      this.applyFiltersAndSort();
      this.renderNotesList();
      this.updateStatusBar();
      
      this.emit('note-updated', { 
        noteId, 
        note: this.state.notes[noteIndex] 
      });
    }
  }
  
  /**
   * 移除筆記
   */
  removeNote(noteId) {
    const noteIndex = this.state.notes.findIndex(n => n.id === noteId);
    if (noteIndex > -1) {
      const removedNote = this.state.notes.splice(noteIndex, 1)[0];
      
      // 如果移除的是當前選中的筆記，清除選中狀態
      if (this.state.selectedNote?.id === noteId) {
        this.state.selectedNote = null;
      }
      
      this.applyFiltersAndSort();
      this.renderNotesList();
      this.updateStatusBar();
      
      this.emit('note-removed', { note: removedNote });
    }
  }
  
  /**
   * 銷毀側邊欄
   */
  destroy() {
    try {
      // 清除搜尋計時器
      if (this.searchTimeout) {
        clearTimeout(this.searchTimeout);
      }
      
      // 移除所有事件監聽器
      this.eventHandlers.forEach((handlers) => {
        handlers.forEach(({ element, event, handler }) => {
          if (element && element.removeEventListener) {
            element.removeEventListener(event, handler);
          }
        });
      });
      this.eventHandlers.clear();
      
      // 移除右鍵選單
      if (this.elements.contextMenu && this.elements.contextMenu.parentNode) {
        this.elements.contextMenu.parentNode.removeChild(this.elements.contextMenu);
      }
      
      // 清理狀態
      this.state = {};
      this.elements = {};
      
      // 觸發銷毀事件
      this.emit('destroyed');
      
      console.log('Sidebar 已銷毀');
      
    } catch (error) {
      console.error('銷毀 Sidebar 時發生錯誤:', error);
    }
  }
}

// 匯出類別
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Sidebar;
} else if (typeof window !== 'undefined') {
  window.Sidebar = Sidebar;
}