/*
---
task_id: "2.6.1"
status: "Completed"
next_task: "2.6.2"
documentation_status: "Completed"
documentation_next_task: "2.6.2"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * AppShell 類別
 * 負責應用程式主框架和佈局管理
 * 提供響應式設計和主題切換功能
 */

class AppShell {
  constructor(options = {}) {
    this.options = {
      // 佈局配置
      layout: 'sidebar-left',         // 佈局類型：'sidebar-left', 'sidebar-right', 'no-sidebar'
      sidebarWidth: 280,              // 側邊欄寬度
      minSidebarWidth: 200,           // 最小側邊欄寬度
      maxSidebarWidth: 400,           // 最大側邊欄寬度
      
      // 主題配置
      theme: 'auto',                  // 主題：'light', 'dark', 'auto'
      enableThemeTransition: true,    // 啟用主題切換動畫
      
      // 響應式配置
      enableResponsive: true,         // 啟用響應式設計
      mobileBreakpoint: 768,          // 行動裝置斷點
      tabletBreakpoint: 1024,         // 平板裝置斷點
      
      // 功能開關
      enableSidebarResize: true,      // 啟用側邊欄調整大小
      enableSidebarCollapse: true,    // 啟用側邊欄摺疊
      enableFullscreen: true,         // 啟用全螢幕模式
      enableZenMode: false,           // 啟用專注模式
      
      // 狀態持久化
      persistState: true,             // 持久化狀態
      storagePrefix: 'app-shell',     // 儲存前綴
      
      ...options
    };
    
    // 驗證佈局類型
    const validLayouts = ['sidebar-left', 'sidebar-right', 'no-sidebar'];
    if (!validLayouts.includes(this.options.layout)) {
      throw new Error(`不支援的佈局類型: ${this.options.layout}`);
    }
    
    // 狀態管理
    this.state = {
      currentTheme: this.options.theme,
      sidebarVisible: true,
      sidebarCollapsed: false,
      sidebarWidth: this.options.sidebarWidth,
      currentBreakpoint: 'desktop',
      isFullscreen: false,
      isZenMode: false,
      isResizing: false
    };
    
    // DOM 元素
    this.elements = {
      container: null,
      header: null,
      sidebar: null,
      main: null,
      footer: null,
      resizeHandle: null,
      themeToggle: null
    };
    
    // 事件監聽器
    this.listeners = new Map();
    
    // 媒體查詢
    this.mediaQueries = new Map();
    
    // 調整大小相關
    this.resizeData = {
      isResizing: false,
      startX: 0,
      startWidth: 0
    };
    
    // 初始化
    this.init();
    
    console.log('AppShell 初始化完成');
  }
  
  /**
   * 初始化應用程式框架
   */
  init() {
    try {
      // 載入持久化狀態
      this.loadState();
      
      // 建立DOM結構
      this.createElements();
      
      // 設定事件監聽器
      this.setupEventListeners();
      
      // 設定響應式處理
      this.setupResponsive();
      
      // 設定主題
      this.setupTheme();
      
      // 初始化佈局
      this.updateLayout();
      
      // 觸發初始化完成事件
      this.emit('initialized');
      
    } catch (error) {
      console.error('AppShell 初始化失敗:', error);
      this.emit('error', error);
    }
  }
  
  /**
   * 建立DOM元素
   */
  createElements() {
    // 建立主容器
    this.elements.container = this.createElement('div', {
      className: 'app-shell',
      'data-theme': this.state.currentTheme,
      'data-layout': this.options.layout
    });
    
    // 建立標題列
    this.elements.header = this.createElement('header', {
      className: 'app-header'
    });
    
    // 建立側邊欄
    this.elements.sidebar = this.createElement('aside', {
      className: 'app-sidebar',
      style: `width: ${this.state.sidebarWidth}px`
    });
    
    // 建立主內容區
    this.elements.main = this.createElement('main', {
      className: 'app-main'
    });
    
    // 建立頁腳
    this.elements.footer = this.createElement('footer', {
      className: 'app-footer'
    });
    
    // 建立側邊欄調整把手
    if (this.options.enableSidebarResize) {
      this.elements.resizeHandle = this.createElement('div', {
        className: 'sidebar-resize-handle',
        title: '拖拽調整側邊欄寬度'
      });
      this.elements.sidebar.appendChild(this.elements.resizeHandle);
    }
    
    // 建立主題切換按鈕
    this.elements.themeToggle = this.createElement('button', {
      className: 'theme-toggle',
      title: '切換主題',
      'aria-label': '切換主題'
    });
    
    // 組裝DOM結構
    this.assembleLayout();
    
    console.log('AppShell DOM 結構已建立');
  }
  
  /**
   * 組裝佈局
   */
  assembleLayout() {
    // 清空容器
    this.elements.container.innerHTML = '';
    
    // 根據佈局類型組裝
    switch (this.options.layout) {
      case 'sidebar-left':
        this.elements.container.append(
          this.elements.header,
          this.elements.sidebar,
          this.elements.main,
          this.elements.footer
        );
        break;
        
      case 'sidebar-right':
        this.elements.container.append(
          this.elements.header,
          this.elements.main,
          this.elements.sidebar,
          this.elements.footer
        );
        break;
        
      case 'no-sidebar':
        this.elements.container.append(
          this.elements.header,
          this.elements.main,
          this.elements.footer
        );
        break;
    }
    
    // 將主題切換按鈕加入標題列
    this.elements.header.appendChild(this.elements.themeToggle);
    
    // 將容器加入文檔
    if (!document.body.contains(this.elements.container)) {
      document.body.appendChild(this.elements.container);
    }
  }
  
  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    // 主題切換
    this.addListener(this.elements.themeToggle, 'click', () => {
      this.toggleTheme();
    });
    
    // 側邊欄調整大小
    if (this.elements.resizeHandle) {
      this.addListener(this.elements.resizeHandle, 'mousedown', (e) => {
        this.startResize(e);
      });
    }
    
    // 全域鍵盤快捷鍵
    this.addListener(document, 'keydown', (e) => {
      this.handleKeyboardShortcuts(e);
    });
    
    // 視窗調整大小
    this.addListener(window, 'resize', () => {
      this.handleWindowResize();
    });
    
    // 滑鼠移動（用於調整大小）
    this.addListener(document, 'mousemove', (e) => {
      this.handleMouseMove(e);
    });
    
    // 滑鼠釋放（結束調整大小）
    this.addListener(document, 'mouseup', () => {
      this.endResize();
    });
    
    console.log('AppShell 事件監聽器已設定');
  }
  
  /**
   * 設定響應式處理
   */
  setupResponsive() {
    if (!this.options.enableResponsive) return;
    
    // 行動裝置媒體查詢
    const mobileQuery = window.matchMedia(`(max-width: ${this.options.mobileBreakpoint - 1}px)`);
    this.mediaQueries.set('mobile', mobileQuery);
    mobileQuery.addListener((e) => {
      if (e.matches) {
        this.updateBreakpoint('mobile');
      }
    });
    
    // 平板裝置媒體查詢
    const tabletQuery = window.matchMedia(
      `(min-width: ${this.options.mobileBreakpoint}px) and (max-width: ${this.options.tabletBreakpoint - 1}px)`
    );
    this.mediaQueries.set('tablet', tabletQuery);
    tabletQuery.addListener((e) => {
      if (e.matches) {
        this.updateBreakpoint('tablet');
      }
    });
    
    // 桌面裝置媒體查詢
    const desktopQuery = window.matchMedia(`(min-width: ${this.options.tabletBreakpoint}px)`);
    this.mediaQueries.set('desktop', desktopQuery);
    desktopQuery.addListener((e) => {
      if (e.matches) {
        this.updateBreakpoint('desktop');
      }
    });
    
    // 初始斷點檢測
    this.detectBreakpoint();
    
    console.log('AppShell 響應式處理已設定');
  }
  
  /**
   * 設定主題
   */
  setupTheme() {
    // 自動主題檢測
    if (this.state.currentTheme === 'auto') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
      this.state.currentTheme = prefersDark.matches ? 'dark' : 'light';
      
      // 監聽系統主題變化
      prefersDark.addListener((e) => {
        if (this.options.theme === 'auto') {
          this.setTheme(e.matches ? 'dark' : 'light');
        }
      });
    }
    
    // 應用主題
    this.applyTheme(this.state.currentTheme);
    
    console.log(`AppShell 主題已設定: ${this.state.currentTheme}`);
  }
  
  /**
   * 更新佈局
   */
  updateLayout() {
    // 更新CSS類別
    this.elements.container.className = this.generateContainerClasses();
    
    // 更新側邊欄狀態
    this.updateSidebarVisibility();
    
    // 更新側邊欄寬度
    this.updateSidebarWidth();
    
    // 觸發佈局更新事件
    this.emit('layout-updated', {
      breakpoint: this.state.currentBreakpoint,
      sidebarVisible: this.state.sidebarVisible,
      sidebarWidth: this.state.sidebarWidth
    });
  }
  
  /**
   * 生成容器CSS類別
   */
  generateContainerClasses() {
    const classes = ['app-shell'];
    
    // 佈局類別
    classes.push(`layout-${this.options.layout}`);
    
    // 主題類別
    classes.push(`theme-${this.state.currentTheme}`);
    
    // 斷點類別
    classes.push(`breakpoint-${this.state.currentBreakpoint}`);
    
    // 狀態類別
    if (this.state.sidebarVisible) classes.push('sidebar-visible');
    if (this.state.sidebarCollapsed) classes.push('sidebar-collapsed');
    if (this.state.isFullscreen) classes.push('fullscreen');
    if (this.state.isZenMode) classes.push('zen-mode');
    if (this.state.isResizing) classes.push('resizing');
    
    return classes.join(' ');
  }
  
  /**
   * 切換主題
   */
  toggleTheme() {
    const themes = ['light', 'dark'];
    const currentIndex = themes.indexOf(this.state.currentTheme);
    const nextTheme = themes[(currentIndex + 1) % themes.length];
    
    this.setTheme(nextTheme);
  }
  
  /**
   * 設定主題
   */
  setTheme(theme) {
    if (!['light', 'dark', 'auto'].includes(theme)) {
      console.error(`不支援的主題: ${theme}`);
      return;
    }
    
    const oldTheme = this.state.currentTheme;
    this.state.currentTheme = theme;
    
    // 如果是自動主題，檢測系統偏好
    if (theme === 'auto') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
      theme = prefersDark.matches ? 'dark' : 'light';
    }
    
    this.applyTheme(theme);
    this.updateLayout();
    
    // 觸發主題變化事件
    this.emit('theme-changed', {
      oldTheme,
      newTheme: this.state.currentTheme,
      actualTheme: theme
    });
    
    // 儲存狀態
    this.saveState();
    
    console.log(`主題已切換到: ${this.state.currentTheme}`);
  }
  
  /**
   * 應用主題
   */
  applyTheme(theme) {
    // 更新容器屬性
    this.elements.container.setAttribute('data-theme', theme);
    
    // 更新文檔根元素
    document.documentElement.setAttribute('data-theme', theme);
    
    // 更新主題切換按鈕圖示
    this.updateThemeToggleIcon(theme);
    
    // 如果啟用了主題切換動畫
    if (this.options.enableThemeTransition) {
      this.elements.container.classList.add('theme-transitioning');
      
      setTimeout(() => {
        this.elements.container.classList.remove('theme-transitioning');
      }, 300);
    }
  }
  
  /**
   * 更新主題切換按鈕圖示
   */
  updateThemeToggleIcon(theme) {
    const icon = theme === 'dark' ? '☀️' : '🌙';
    this.elements.themeToggle.textContent = icon;
  }
  
  /**
   * 切換側邊欄可見性
   */
  toggleSidebar() {
    this.state.sidebarVisible = !this.state.sidebarVisible;
    this.updateLayout();
    this.saveState();
    
    this.emit('sidebar-toggled', {
      visible: this.state.sidebarVisible
    });
  }
  
  /**
   * 顯示側邊欄
   */
  showSidebar() {
    if (!this.state.sidebarVisible) {
      this.state.sidebarVisible = true;
      this.updateLayout();
      this.saveState();
      
      this.emit('sidebar-shown');
    }
  }
  
  /**
   * 隱藏側邊欄
   */
  hideSidebar() {
    if (this.state.sidebarVisible) {
      this.state.sidebarVisible = false;
      this.updateLayout();
      this.saveState();
      
      this.emit('sidebar-hidden');
    }
  }
  
  /**
   * 切換側邊欄摺疊狀態
   */
  toggleSidebarCollapsed() {
    if (!this.options.enableSidebarCollapse) return;
    
    this.state.sidebarCollapsed = !this.state.sidebarCollapsed;
    this.updateLayout();
    this.saveState();
    
    this.emit('sidebar-collapse-toggled', {
      collapsed: this.state.sidebarCollapsed
    });
  }
  
  /**
   * 更新側邊欄可見性
   */
  updateSidebarVisibility() {
    if (this.options.layout === 'no-sidebar') {
      this.elements.sidebar.style.display = 'none';
      return;
    }
    
    // 在行動裝置上預設隱藏側邊欄
    if (this.state.currentBreakpoint === 'mobile' && this.state.sidebarVisible) {
      this.elements.sidebar.style.display = 'flex';
      this.elements.sidebar.style.position = 'absolute';
      this.elements.sidebar.style.zIndex = '1000';
    } else if (this.state.sidebarVisible) {
      this.elements.sidebar.style.display = 'flex';
      this.elements.sidebar.style.position = 'relative';
      this.elements.sidebar.style.zIndex = 'auto';
    } else {
      this.elements.sidebar.style.display = 'none';
    }
  }
  
  /**
   * 更新側邊欄寬度
   */
  updateSidebarWidth() {
    if (this.options.layout === 'no-sidebar' || !this.state.sidebarVisible) return;
    
    const width = this.state.sidebarCollapsed ? 60 : this.state.sidebarWidth;
    this.elements.sidebar.style.width = `${width}px`;
  }
  
  /**
   * 開始調整側邊欄大小
   */
  startResize(e) {
    if (!this.options.enableSidebarResize) return;
    
    e.preventDefault();
    
    this.resizeData.isResizing = true;
    this.resizeData.startX = e.clientX;
    this.resizeData.startWidth = this.state.sidebarWidth;
    
    this.state.isResizing = true;
    this.updateLayout();
    
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    
    this.emit('sidebar-resize-start', {
      startWidth: this.resizeData.startWidth
    });
  }
  
  /**
   * 處理調整大小
   */
  handleMouseMove(e) {
    if (!this.resizeData.isResizing) return;
    
    e.preventDefault();
    
    const deltaX = e.clientX - this.resizeData.startX;
    let newWidth = this.resizeData.startWidth + deltaX;
    
    // 應用寬度限制
    newWidth = Math.max(this.options.minSidebarWidth, newWidth);
    newWidth = Math.min(this.options.maxSidebarWidth, newWidth);
    
    this.state.sidebarWidth = newWidth;
    this.updateSidebarWidth();
    
    this.emit('sidebar-resize', {
      width: newWidth
    });
  }
  
  /**
   * 結束調整大小
   */
  endResize() {
    if (!this.resizeData.isResizing) return;
    
    this.resizeData.isResizing = false;
    this.state.isResizing = false;
    
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    
    this.updateLayout();
    this.saveState();
    
    this.emit('sidebar-resize-end', {
      finalWidth: this.state.sidebarWidth
    });
  }
  
  /**
   * 處理鍵盤快捷鍵
   */
  handleKeyboardShortcuts(e) {
    // Ctrl/Cmd + B: 切換側邊欄
    if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
      e.preventDefault();
      this.toggleSidebar();
    }
    
    // Ctrl/Cmd + Shift + T: 切換主題
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'T') {
      e.preventDefault();
      this.toggleTheme();
    }
    
    // F11: 切換全螢幕
    if (e.key === 'F11') {
      e.preventDefault();
      this.toggleFullscreen();
    }
  }
  
  /**
   * 處理視窗調整大小
   */
  handleWindowResize() {
    this.detectBreakpoint();
    this.updateLayout();
  }
  
  /**
   * 檢測當前斷點
   */
  detectBreakpoint() {
    const width = window.innerWidth;
    let breakpoint;
    
    if (width < this.options.mobileBreakpoint) {
      breakpoint = 'mobile';
    } else if (width < this.options.tabletBreakpoint) {
      breakpoint = 'tablet';
    } else {
      breakpoint = 'desktop';
    }
    
    if (breakpoint !== this.state.currentBreakpoint) {
      this.updateBreakpoint(breakpoint);
    }
  }
  
  /**
   * 更新斷點
   */
  updateBreakpoint(breakpoint) {
    const oldBreakpoint = this.state.currentBreakpoint;
    this.state.currentBreakpoint = breakpoint;
    
    // 在行動裝置上自動隱藏側邊欄
    if (breakpoint === 'mobile' && this.state.sidebarVisible) {
      // 不自動隱藏，而是改為覆蓋模式
    }
    
    this.updateLayout();
    
    this.emit('breakpoint-changed', {
      oldBreakpoint,
      newBreakpoint: breakpoint
    });
    
    console.log(`斷點已切換到: ${breakpoint}`);
  }
  
  /**
   * 切換全螢幕模式
   */
  toggleFullscreen() {
    if (!this.options.enableFullscreen) return;
    
    this.state.isFullscreen = !this.state.isFullscreen;
    
    if (this.state.isFullscreen) {
      document.documentElement.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    
    this.updateLayout();
    
    this.emit('fullscreen-toggled', {
      isFullscreen: this.state.isFullscreen
    });
  }
  
  /**
   * 切換專注模式
   */
  toggleZenMode() {
    if (!this.options.enableZenMode) return;
    
    this.state.isZenMode = !this.state.isZenMode;
    this.updateLayout();
    this.saveState();
    
    this.emit('zen-mode-toggled', {
      isZenMode: this.state.isZenMode
    });
  }
  
  /**
   * 載入持久化狀態
   */
  loadState() {
    if (!this.options.persistState) return;
    
    try {
      const stateKey = `${this.options.storagePrefix}-state`;
      const savedState = localStorage.getItem(stateKey);
      
      if (savedState) {
        const parsedState = JSON.parse(savedState);
        this.state = { ...this.state, ...parsedState };
        console.log('AppShell 狀態已載入');
      }
    } catch (error) {
      console.error('載入 AppShell 狀態失敗:', error);
    }
  }
  
  /**
   * 儲存持久化狀態
   */
  saveState() {
    if (!this.options.persistState) return;
    
    try {
      const stateKey = `${this.options.storagePrefix}-state`;
      const stateToSave = {
        currentTheme: this.state.currentTheme,
        sidebarVisible: this.state.sidebarVisible,
        sidebarCollapsed: this.state.sidebarCollapsed,
        sidebarWidth: this.state.sidebarWidth,
        isZenMode: this.state.isZenMode
      };
      
      localStorage.setItem(stateKey, JSON.stringify(stateToSave));
    } catch (error) {
      console.error('儲存 AppShell 狀態失敗:', error);
    }
  }
  
  /**
   * 取得當前狀態
   */
  getState() {
    return { ...this.state };
  }
  
  /**
   * 取得DOM元素
   */
  getElement(name) {
    return this.elements[name] || null;
  }
  
  /**
   * 取得所有DOM元素
   */
  getElements() {
    return { ...this.elements };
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
   * 工具方法：添加事件監聽器
   */
  addListener(element, event, handler) {
    element.addEventListener(event, handler);
    
    // 記錄監聽器以便後續清理
    const key = `${element.constructor.name}-${event}`;
    if (!this.listeners.has(key)) {
      this.listeners.set(key, []);
    }
    this.listeners.get(key).push({ element, event, handler });
  }
  
  /**
   * 工具方法：觸發自訂事件
   */
  emit(eventName, data = {}) {
    const event = new CustomEvent(`appshell:${eventName}`, {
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
    element.addEventListener(`appshell:${eventName}`, handler);
  }
  
  /**
   * 工具方法：移除事件監聽
   */
  off(eventName, handler) {
    const element = this.elements.container || document;
    element.removeEventListener(`appshell:${eventName}`, handler);
  }
  
  /**
   * 銷毀應用程式框架
   */
  destroy() {
    try {
      // 移除所有事件監聽器
      this.listeners.forEach((handlers) => {
        handlers.forEach(listenerInfo => {
          const { element, event, handler } = listenerInfo;
          if (element && element.removeEventListener) {
            element.removeEventListener(event, handler);
          }
        });
      });
      this.listeners.clear();
      
      // 移除媒體查詢監聽器
      this.mediaQueries.forEach(query => {
        // 註：MediaQueryList.removeListener 已棄用，但為了相容性保留
        if (query.removeListener) {
          query.removeListener(() => {});
        }
      });
      this.mediaQueries.clear();
      
      // 移除DOM元素
      if (this.elements.container && this.elements.container.parentNode) {
        this.elements.container.parentNode.removeChild(this.elements.container);
      }
      
      // 清理狀態
      this.state = {};
      this.elements = {};
      
      // 觸發銷毀事件
      this.emit('destroyed');
      
      console.log('AppShell 已銷毀');
      
    } catch (error) {
      console.error('銷毀 AppShell 時發生錯誤:', error);
    }
  }
}

// 匯出類別
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AppShell;
} else if (typeof window !== 'undefined') {
  window.AppShell = AppShell;
}