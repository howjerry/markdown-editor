/*
---
task_id: "5.3"
status: "Completed"
next_task: "5.4"
documentation_status: "Completed"  
documentation_next_task: "5.4"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * UIManager 類別
 * 統一管理應用程式的使用者介面狀態、主題、動畫和響應式佈局
 * 提供一致的視覺體驗和互動效果
 */

// 導入相關模組
const path = require('path');
const { THEME_CONFIG, EVENTS, PERFORMANCE_CONFIG } = require('../../../shared/constants');
const { PerformanceUtils, ElementUtils } = require('../../../shared/utils');

class UIManager {
  constructor(options = {}) {
    // 儲存選項和依賴
    this.options = options;
    this.container = options.container;
    this.storageManager = options.storageManager;
    this.noteManager = options.noteManager;
    this.markdownEditor = options.markdownEditor;
    this.settings = options.settings || {};
    
    // 當前狀態
    this.state = {
      theme: 'auto',
      currentBreakpoint: 'desktop',
      isScrolling: false,
      isAnimationEnabled: true,
      isLoadingComplete: false,
      activeModal: null,
      sidebarVisible: true,
      toolbarVisible: true,
      zenMode: false
    };

    // 斷點定義
    this.breakpoints = {
      mobile: 768,
      tablet: 1024,
      desktop: 1025
    };

    // 動畫配置
    this.animations = {
      fadeInDuration: 300,
      slideInDuration: 500,
      parallaxEnabled: true,
      reducedMotion: false
    };

    // DOM 元素快取
    this.elements = new Map();
    
    // 觀察器
    this.observers = new Map();
    
    // 事件監聽器
    this.eventListeners = new Map();
    
    // 節流函式快取
    this.throttledFunctions = new Map();

    // 初始化標記
    this.isInitialized = false;
  }

  /**
   * 初始化 UI 管理器
   */
  async initialize() {
    try {
      console.log('初始化 UIManager...');
      
      // 快取 DOM 元素
      this.cacheElements();
      
      // 檢查使用者偏好
      this.detectUserPreferences();
      
      // 初始化主題系統
      this.initializeThemeSystem();
      
      // 初始化響應式系統
      this.initializeResponsiveSystem();
      
      // 初始化動畫系統
      this.initializeAnimationSystem();
      
      // 初始化滾動效果
      this.initializeScrollEffects();
      
      // 設定事件監聽器
      this.setupEventListeners();
      
      // 初始載入完成
      this.handleLoadingComplete();
      
      this.isInitialized = true;
      console.log('UIManager 初始化完成');
      
      return true;
    } catch (error) {
      console.error('UIManager 初始化失敗:', error);
      throw error;
    }
  }

  /**
   * 快取常用的 DOM 元素
   */
  cacheElements() {
    const elementIds = [
      'app',
      'app-loading',
      'navbar',
      'progressBar',
      'scrollIndicator',
      'editorModal',
      'mobileMenu',
      'tagFilter',
      'notificationContainer'
    ];

    elementIds.forEach(id => {
      try {
        const element = typeof document !== 'undefined' ? document.getElementById(id) : null;
        if (element) {
          this.elements.set(id, element);
        }
      } catch (error) {
        console.warn(`無法快取元素 ${id}:`, error.message);
      }
    });

    // 快取元素集合
    try {
      const parallaxElements = typeof document !== 'undefined' ? document.querySelectorAll('.parallax-element') : [];
      this.elements.set('parallaxElements', parallaxElements);
    } catch (error) {
      console.warn('無法快取 parallax 元素:', error.message);
      this.elements.set('parallaxElements', []);
    }
    try {
      const animatedElements = typeof document !== 'undefined' ? document.querySelectorAll('.fade-in, .slide-in') : [];
      this.elements.set('animatedElements', animatedElements);
    } catch (error) {
      console.warn('無法快取動畫元素:', error.message);
      this.elements.set('animatedElements', []);
    }
  }

  /**
   * 檢測使用者偏好設定
   */
  detectUserPreferences() {
    try {
      // 檢測偏好的顏色方案
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        this.state.theme = 'dark';
      } else {
        this.state.theme = 'light';
      }

      // 檢測是否偏好減少動畫
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.animations.reducedMotion = true;
        this.animations.parallaxEnabled = false;
        this.state.isAnimationEnabled = false;
      } else {
        this.animations.reducedMotion = false;
        this.animations.parallaxEnabled = true;
        this.state.isAnimationEnabled = true;
      }

      // 檢測當前斷點
      this.updateBreakpoint();
    } catch (error) {
      console.warn('無法檢測使用者偏好設定:', error.message);
      // 設定預設值
      this.state.theme = 'light';
      this.animations.reducedMotion = false;
      this.animations.parallaxEnabled = true;
      this.state.isAnimationEnabled = true;
    }
  }

  /**
   * 初始化主題系統
   */
  initializeThemeSystem() {
    try {
      // 從 localStorage 讀取主題設定
      const savedTheme = typeof localStorage !== 'undefined' ? localStorage.getItem('app-theme') : null;
      if (savedTheme && THEME_CONFIG.THEMES.includes(savedTheme)) {
        this.state.theme = savedTheme;
      }

      // 應用主題
      this.applyTheme(this.state.theme);

      // 監聽系統主題變更
      if (typeof window !== 'undefined' && window.matchMedia) {
        const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
        darkModeQuery.addEventListener('change', (e) => {
          if (this.state.theme === 'auto') {
            this.applyTheme('auto');
          }
        });
      }
    } catch (error) {
      console.warn('無法初始化主題系統:', error.message);
      // 使用預設主題
      this.state.theme = 'light';
      this.applyTheme(this.state.theme);
    }
  }

  /**
   * 應用主題
   * @param {string} theme - 主題名稱 ('light', 'dark', 'auto', 'minimal')
   */
  applyTheme(theme) {
    try {
      // 安全地取得 DOM 元素
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      const themeLink = typeof document !== 'undefined' ? document.getElementById('theme-css') : null;

      // 移除舊的主題類別
      if (root) {
        root.classList.remove('theme-light', 'theme-dark', 'theme-minimal');
      }

      let actualTheme = theme;
      
      if (theme === 'auto') {
        // 自動檢測系統主題
        actualTheme = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches 
          ? 'dark' 
          : 'light';
      }

      // 應用新主題
      if (root) {
        root.classList.add(`theme-${actualTheme}`);
        root.setAttribute('data-theme', actualTheme);
      }

      // 更新主題 CSS 檔案
      if (themeLink) {
        themeLink.href = `styles/themes/${theme}.css`;
      }

      // 儲存主題選擇
      this.state.theme = theme;
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('app-theme', theme);
      }

      // 觸發主題變更事件
      this.emit(EVENTS.UI.THEME_CHANGED, { theme, actualTheme });

      // 添加轉場動畫類別
      if (this.state.isAnimationEnabled && root) {
        root.classList.add('theme-transitioning');
        setTimeout(() => {
          if (root) {
            root.classList.remove('theme-transitioning');
          }
        }, 300);
      }
    } catch (error) {
      console.warn('無法應用主題:', error.message);
      // 確保 state 至少有基本值
      this.state.theme = theme || 'light';
    }
  }

  /**
   * 初始化響應式系統
   */
  initializeResponsiveSystem() {
    try {
      // 建立 ResizeObserver 監聽視窗大小變更
      if (typeof window !== 'undefined' && window.ResizeObserver) {
        const resizeObserver = new ResizeObserver(
          PerformanceUtils.debounce(() => {
            this.updateBreakpoint();
            this.handleResponsiveLayout();
          }, PERFORMANCE_CONFIG.DEBOUNCE_DELAYS.WINDOW_RESIZE)
        );

        if (typeof document !== 'undefined' && document.body) {
          resizeObserver.observe(document.body);
          this.observers.set('resize', resizeObserver);
        }
      }

      // 初始化響應式佈局
      this.handleResponsiveLayout();
    } catch (error) {
      console.warn('無法初始化響應式系統:', error.message);
      // 設定預設斷點
      this.state.currentBreakpoint = 'desktop';
    }
  }

  /**
   * 更新當前斷點
   */
  updateBreakpoint() {
    try {
      const width = typeof window !== 'undefined' ? window.innerWidth : 1024;
      let newBreakpoint;

      if (width < this.breakpoints.mobile) {
        newBreakpoint = 'mobile';
      } else if (width < this.breakpoints.tablet) {
        newBreakpoint = 'tablet';
      } else {
        newBreakpoint = 'desktop';
      }

      if (newBreakpoint !== this.state.currentBreakpoint) {
        const oldBreakpoint = this.state.currentBreakpoint;
        this.state.currentBreakpoint = newBreakpoint;
        
        // 更新 body 類別
        if (typeof document !== 'undefined' && document.body) {
          document.body.classList.remove(`breakpoint-${oldBreakpoint}`);
          document.body.classList.add(`breakpoint-${newBreakpoint}`);
        }

        // 觸發斷點變更事件
        this.emit(EVENTS.UI.BREAKPOINT_CHANGED, { 
          oldBreakpoint, 
          newBreakpoint 
        });
      }
    } catch (error) {
      console.warn('無法更新斷點:', error.message);
      // 設定預設斷點
      this.state.currentBreakpoint = 'desktop';
    }
  }

  /**
   * 處理響應式佈局
   */
  handleResponsiveLayout() {
    const { currentBreakpoint } = this.state;
    const appElement = this.elements.get('app');

    if (!appElement) return;

    // 根據斷點調整佈局
    switch (currentBreakpoint) {
      case 'mobile':
        this.handleMobileLayout();
        break;
      case 'tablet':
        this.handleTabletLayout();
        break;
      case 'desktop':
        this.handleDesktopLayout();
        break;
    }
  }

  /**
   * 行動裝置佈局處理
   */
  handleMobileLayout() {
    // 隱藏側邊欄
    this.setSidebarVisible(false);
    
    // 調整工具列
    const toolbar = document.getElementById('toolbar');
    if (toolbar) {
      toolbar.classList.add('mobile-compact');
    }
  }

  /**
   * 平板裝置佈局處理
   */
  handleTabletLayout() {
    // 自動調整側邊欄
    this.setSidebarVisible(true);
    
    // 移除行動版樣式
    const toolbar = document.getElementById('toolbar');
    if (toolbar) {
      toolbar.classList.remove('mobile-compact');
    }
  }

  /**
   * 桌面裝置佈局處理
   */
  handleDesktopLayout() {
    // 完全展開介面
    this.setSidebarVisible(true);
    this.setToolbarVisible(true);
  }

  /**
   * 初始化動畫系統
   */
  initializeAnimationSystem() {
    try {
      if (!this.state.isAnimationEnabled) {
        if (typeof document !== 'undefined' && document.body) {
          document.body.classList.add('reduced-motion');
        }
        return;
      }

      // 設定 Intersection Observer 用於入場動畫
      if (typeof IntersectionObserver !== 'undefined') {
        const animationObserver = new IntersectionObserver(
          (entries) => {
            entries.forEach(entry => {
              if (entry.isIntersecting) {
                this.triggerElementAnimation(entry.target);
              }
            });
          },
          {
            threshold: 0.1,
            rootMargin: '0px 0px -100px 0px'
          }
        );

        // 觀察所有動畫元素
        const animatedElements = this.elements.get('animatedElements');
        if (animatedElements && animatedElements.length > 0) {
          animatedElements.forEach(el => {
            animationObserver.observe(el);
          });
        }

        this.observers.set('animation', animationObserver);
      }
    } catch (error) {
      console.warn('無法初始化動畫系統:', error.message);
      // 在測試環境中優雅降級
      this.state.isAnimationEnabled = false;
    }
  }

  /**
   * 觸發元素動畫
   * @param {HTMLElement} element - 要動畫的元素
   */
  triggerElementAnimation(element) {
    if (!this.state.isAnimationEnabled) return;

    element.classList.add('animate-in');
    
    // 根據元素類型應用不同動畫
    if (element.classList.contains('fade-in')) {
      element.style.animation = `fadeInUp ${this.animations.fadeInDuration}ms ease-out`;
    } else if (element.classList.contains('slide-in')) {
      element.style.animation = `slideIn ${this.animations.slideInDuration}ms ease-out`;
    }
  }

  /**
   * 初始化滾動效果
   */
  initializeScrollEffects() {
    const progressBar = this.elements.get('progressBar');
    const navbar = this.elements.get('navbar');
    const scrollIndicator = this.elements.get('scrollIndicator');
    const parallaxElements = this.elements.get('parallaxElements');

    if (!progressBar || !navbar) return;

    // 建立節流的滾動處理函式
    const throttledScrollHandler = PerformanceUtils.throttle(() => {
      this.handleScroll();
    }, 16); // 60fps

    // 監聽滾動事件
    window.addEventListener('scroll', throttledScrollHandler, { passive: true });
    this.eventListeners.set('scroll', throttledScrollHandler);

    // 初始化滾動處理
    this.handleScroll();
  }

  /**
   * 處理滾動事件
   */
  handleScroll() {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
    const scrollPercentage = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;

    // 更新進度條
    const progressBar = this.elements.get('progressBar');
    if (progressBar) {
      progressBar.style.width = `${scrollPercentage}%`;
    }

    // 更新導覽列狀態
    const navbar = this.elements.get('navbar');
    if (navbar) {
      if (scrollTop > 50) {
        navbar.classList.add('scrolled');
      } else {
        navbar.classList.remove('scrolled');
      }
    }

    // 更新捲動指示器
    const scrollIndicator = this.elements.get('scrollIndicator');
    if (scrollIndicator) {
      if (scrollTop > 100) {
        scrollIndicator.classList.add('hide');
      } else {
        scrollIndicator.classList.remove('hide');
      }
    }

    // 視差效果
    if (this.animations.parallaxEnabled && this.state.isAnimationEnabled) {
      this.updateParallaxEffects(scrollTop);
    }

    // 更新滾動狀態
    this.state.isScrolling = true;
    
    // 使用 debounce 檢測滾動結束
    if (this.scrollEndTimer) {
      clearTimeout(this.scrollEndTimer);
    }
    
    this.scrollEndTimer = setTimeout(() => {
      this.state.isScrolling = false;
    }, 150);
  }

  /**
   * 更新視差效果
   * @param {number} scrollTop - 當前滾動位置
   */
  updateParallaxEffects(scrollTop) {
    const parallaxElements = this.elements.get('parallaxElements');
    if (!parallaxElements) return;

    parallaxElements.forEach(element => {
      const rect = element.getBoundingClientRect();
      
      // 只處理在視窗範圍內的元素
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;

      const speed = element.classList.contains('parallax-circle') ? 0.5 : 0.3;
      const yPos = rect.top * speed;
      
      let transform = `translateY(${yPos}px)`;
      
      if (element.classList.contains('parallax-square')) {
        transform += ' rotate(45deg)';
      }
      
      element.style.transform = transform;
    });
  }

  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    try {
      // 鍵盤快捷鍵
      if (typeof document !== 'undefined') {
        document.addEventListener('keydown', (e) => {
          this.handleKeyboardShortcuts(e);
        });
      }

      // 主題媒體查詢監聽器
      if (typeof window !== 'undefined' && window.matchMedia) {
        const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
        darkModeQuery.addEventListener('change', () => {
          if (this.state.theme === 'auto') {
            this.applyTheme('auto');
          }
        });

        const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        reducedMotionQuery.addEventListener('change', (e) => {
          this.animations.reducedMotion = e.matches;
          this.state.isAnimationEnabled = !e.matches;
          this.toggleAnimations();
        });
      }
    } catch (error) {
      console.warn('無法設定事件監聽器:', error.message);
    }
  }

  /**
   * 處理鍵盤快捷鍵
   * @param {KeyboardEvent} event - 鍵盤事件
   */
  handleKeyboardShortcuts(event) {
    const { ctrlKey, metaKey, altKey, shiftKey, key } = event;
    const cmdCtrl = ctrlKey || metaKey;

    // Alt + T: 切換主題
    if (altKey && key === 't') {
      event.preventDefault();
      this.toggleTheme();
    }

    // Alt + F: 切換全螢幕
    if (altKey && key === 'f') {
      event.preventDefault();
      this.toggleZenMode();
    }

    // Alt + S: 切換側邊欄
    if (altKey && key === 's') {
      event.preventDefault();
      this.toggleSidebar();
    }
  }

  /**
   * 處理載入完成
   */
  handleLoadingComplete() {
    const loadingElement = this.elements.get('app-loading');
    const appElement = this.elements.get('app');

    if (loadingElement && appElement) {
      // 淡出載入畫面
      loadingElement.style.opacity = '0';
      
      setTimeout(() => {
        loadingElement.style.display = 'none';
        appElement.style.display = 'block';
        
        // 淡入主應用程式
        if (this.state.isAnimationEnabled) {
          appElement.style.opacity = '0';
          setTimeout(() => {
            appElement.style.transition = 'opacity 0.3s ease';
            appElement.style.opacity = '1';
          }, 50);
        }
        
        this.state.isLoadingComplete = true;
        this.emit(EVENTS.APP.READY);
      }, 300);
    }
  }

  // ================== 公共 API 方法 ==================

  /**
   * 切換主題
   */
  toggleTheme() {
    const themes = THEME_CONFIG.THEMES;
    const currentIndex = themes.indexOf(this.state.theme);
    const nextIndex = (currentIndex + 1) % themes.length;
    const nextTheme = themes[nextIndex];
    
    this.applyTheme(nextTheme);
  }

  /**
   * 設定特定主題
   * @param {string} theme - 主題名稱
   */
  setTheme(theme) {
    if (THEME_CONFIG.THEMES.includes(theme)) {
      this.applyTheme(theme);
    }
  }

  /**
   * 切換側邊欄可見性
   */
  toggleSidebar() {
    this.setSidebarVisible(!this.state.sidebarVisible);
  }

  /**
   * 設定側邊欄可見性
   * @param {boolean} visible - 是否可見
   */
  setSidebarVisible(visible) {
    this.state.sidebarVisible = visible;
    document.body.classList.toggle('sidebar-visible', visible);
    
    this.emit(EVENTS.UI.SIDEBAR_TOGGLED, { visible });
  }

  /**
   * 設定工具列可見性
   * @param {boolean} visible - 是否可見
   */
  setToolbarVisible(visible) {
    this.state.toolbarVisible = visible;
    document.body.classList.toggle('toolbar-visible', visible);
    
    this.emit(EVENTS.UI.TOOLBAR_TOGGLED, { visible });
  }

  /**
   * 切換專注模式
   */
  toggleZenMode() {
    this.state.zenMode = !this.state.zenMode;
    document.body.classList.toggle('zen-mode', this.state.zenMode);
    
    this.emit(EVENTS.UI.ZEN_MODE_TOGGLED, { enabled: this.state.zenMode });
  }

  /**
   * 切換動畫
   */
  toggleAnimations() {
    this.state.isAnimationEnabled = !this.state.isAnimationEnabled;
    document.body.classList.toggle('reduced-motion', !this.state.isAnimationEnabled);
  }

  /**
   * 顯示通知
   * @param {string} message - 通知訊息
   * @param {string} type - 通知類型 ('success', 'error', 'warning', 'info')
   * @param {number} duration - 顯示時間（毫秒）
   */
  showNotification(message, type = 'info', duration = 3000) {
    const container = this.elements.get('notificationContainer');
    if (!container) return;

    const notification = ElementUtils.createElement('div', {
      className: `notification ${type}`,
      innerHTML: `
        <div class="notification-header">
          <h4 class="notification-title">${this.getNotificationTitle(type)}</h4>
          <button class="notification-close" aria-label="關閉通知">
            <i data-lucide="x"></i>
          </button>
        </div>
        <p class="notification-message">${message}</p>
      `
    });

    // 添加關閉事件
    const closeBtn = notification.querySelector('.notification-close');
    closeBtn.addEventListener('click', () => {
      this.hideNotification(notification);
    });

    // 添加到容器
    container.appendChild(notification);

    // 顯示動畫
    setTimeout(() => {
      notification.classList.add('show');
    }, 50);

    // 自動隱藏
    setTimeout(() => {
      this.hideNotification(notification);
    }, duration);

    return notification;
  }

  /**
   * 隱藏通知
   * @param {HTMLElement} notification - 通知元素
   */
  hideNotification(notification) {
    notification.classList.add('hide');
    
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 300);
  }

  /**
   * 取得通知標題
   * @param {string} type - 通知類型
   * @returns {string} 標題
   */
  getNotificationTitle(type) {
    const titles = {
      success: '成功',
      error: '錯誤',
      warning: '警告',
      info: '資訊'
    };
    return titles[type] || '通知';
  }

  /**
   * 觸發事件
   * @param {string} eventName - 事件名稱
   * @param {Object} data - 事件資料
   */
  /**
   * 註冊事件監聽器
   * @param {string} eventName - 事件名稱
   * @param {Function} handler - 事件處理器
   */
  on(eventName, handler) {
    if (!this.eventListeners.has(eventName)) {
      this.eventListeners.set(eventName, []);
    }
    this.eventListeners.get(eventName).push(handler);
  }

  /**
   * 移除事件監聽器
   * @param {string} eventName - 事件名稱
   * @param {Function} handler - 事件處理器
   */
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
   * 觸發事件
   * @param {string} eventName - 事件名稱
   * @param {Object} data - 事件資料
   */
  emit(eventName, data = {}) {
    // 觸發內部事件監聽器
    const handlers = this.eventListeners.get(eventName);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error('UI事件處理器錯誤:', error);
        }
      });
    }

    // 同時觸發 DOM 事件
    if (typeof document !== 'undefined') {
      const event = new CustomEvent(eventName, { detail: data });
      document.dispatchEvent(event);
    }
  }

  /**
   * 取得當前狀態
   * @returns {Object} 當前狀態
   */
  getState() {
    return { ...this.state };
  }

  /**
   * 取得當前主題
   * @returns {string} 主題名稱
   */
  getCurrentTheme() {
    return this.state.theme;
  }

  /**
   * 取得當前斷點
   * @returns {string} 斷點名稱
   */
  getCurrentBreakpoint() {
    return this.state.currentBreakpoint;
  }

  /**
   * 檢查是否為行動裝置
   * @returns {boolean} 是否為行動裝置
   */
  isMobile() {
    return this.state.currentBreakpoint === 'mobile';
  }

  /**
   * 檢查是否啟用動畫
   * @returns {boolean} 是否啟用動畫
   */
  isAnimationEnabled() {
    return this.state.isAnimationEnabled;
  }

  /**
   * 添加筆記到 UI
   */
  addNote(note) {
    // TODO: 實作 UI 筆記添加邏輯
    console.log('UIManager: 添加筆記', note.title);
  }

  /**
   * 更新 UI 中的筆記
   */
  updateNote(note) {
    // TODO: 實作 UI 筆記更新邏輯
    console.log('UIManager: 更新筆記', note.title);
  }

  /**
   * 從 UI 移除筆記
   */
  removeNote(noteId) {
    // TODO: 實作 UI 筆記移除邏輯
    console.log('UIManager: 移除筆記', noteId);
  }

  /**
   * 顯示設定面板
   */
  showSettingsPanel() {
    // TODO: 實作設定面板顯示邏輯
    console.log('UIManager: 顯示設定面板');
  }

  /**
   * 更新設定
   */
  updateSettings(settings) {
    // TODO: 實作設定更新邏輯
    console.log('UIManager: 更新設定', settings);
  }

  /**
   * 關閉所有面板
   */
  closeAllPanels() {
    // TODO: 實作關閉所有面板邏輯
    console.log('UIManager: 關閉所有面板');
  }

  /**
   * 顯示錯誤訊息
   */
  showErrorMessage(title, message) {
    // TODO: 實作錯誤訊息顯示邏輯
    console.log('UIManager: 顯示錯誤訊息', title, message);
  }

  /**
   * 恢復狀態
   */
  restoreState(state) {
    // TODO: 實作狀態恢復邏輯
    console.log('UIManager: 恢復狀態', state);
  }

  /**
   * 銷毀 UI 管理器
   */
  destroy() {
    // 移除事件監聽器
    this.eventListeners.forEach((listener, event) => {
      window.removeEventListener(event, listener);
    });

    // 斷開觀察器
    this.observers.forEach(observer => {
      observer.disconnect();
    });

    // 清除定時器
    if (this.scrollEndTimer) {
      clearTimeout(this.scrollEndTimer);
    }

    // 清除快取
    this.elements.clear();
    this.observers.clear();
    this.eventListeners.clear();
    this.throttledFunctions.clear();

    console.log('UIManager 已銷毀');
  }
}

module.exports = UIManager;