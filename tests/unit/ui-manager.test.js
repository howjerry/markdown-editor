/**
 * UIManager 單元測試
 * 驗證 UI 狀態管理的各項功能
 */

const UIManager = require('../../src/renderer/modules/ui/ui-manager');
const { THEME_CONFIG, EVENTS, PERFORMANCE_CONFIG } = require('../../src/shared/constants');

// Mock DOM 環境
const mockDocument = {
  documentElement: {
    classList: {
      add: jest.fn(),
      remove: jest.fn(),
      contains: jest.fn()
    },
    setAttribute: jest.fn(),
    style: {},
    scrollHeight: 2000
  },
  body: {
    classList: {
      add: jest.fn(),
      remove: jest.fn(),
      toggle: jest.fn()
    }
  },
  getElementById: jest.fn(),
  querySelectorAll: jest.fn(),
  createElement: jest.fn(() => ({
    classList: {
      add: jest.fn(),
      remove: jest.fn(),
      toggle: jest.fn(),
      contains: jest.fn()
    },
    style: {},
    appendChild: jest.fn(),
    addEventListener: jest.fn(),
    querySelector: jest.fn(),
    innerHTML: '',
    parentNode: {
      removeChild: jest.fn()
    }
  })),
  addEventListener: jest.fn(),
  dispatchEvent: jest.fn()
};

global.document = mockDocument;

const mockWindow = {
  innerWidth: 1200,
  innerHeight: 800,
  matchMedia: jest.fn(() => ({
    matches: false,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
  })),
  pageYOffset: 0,
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  ResizeObserver: jest.fn(() => ({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn()
  })),
  IntersectionObserver: jest.fn(() => ({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn()
  }))
};

global.window = mockWindow;

// Mock IntersectionObserver 和 ResizeObserver
global.IntersectionObserver = mockWindow.IntersectionObserver;
global.ResizeObserver = mockWindow.ResizeObserver;

// Mock localStorage
global.localStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};

describe('UIManager', () => {
  let uiManager;
  
  beforeEach(() => {
    // 重置 mocks
    jest.clearAllMocks();
    
    // 設定預設的 mock 返回值
    mockDocument.getElementById.mockImplementation((id) => {
      const mockElement = {
        id,
        style: {},
        classList: {
          add: jest.fn(),
          remove: jest.fn(),
          toggle: jest.fn(),
          contains: jest.fn()
        },
        addEventListener: jest.fn(),
        removeEventListener: jest.fn()
      };
      return mockElement;
    });
    
    mockDocument.querySelectorAll.mockReturnValue([]);
    
    uiManager = new UIManager();
  });
  
  afterEach(() => {
    if (uiManager) {
      uiManager.destroy();
    }
  });
  
  describe('建構函式', () => {
    test('應該正確初始化預設狀態', () => {
      expect(uiManager.state.theme).toBe('auto');
      expect(uiManager.state.currentBreakpoint).toBe('desktop');
      expect(uiManager.state.isScrolling).toBe(false);
      expect(uiManager.state.isAnimationEnabled).toBe(true);
      expect(uiManager.state.isLoadingComplete).toBe(false);
      expect(uiManager.state.activeModal).toBe(null);
      expect(uiManager.state.sidebarVisible).toBe(true);
      expect(uiManager.state.toolbarVisible).toBe(true);
      expect(uiManager.state.zenMode).toBe(false);
    });
    
    test('應該正確初始化斷點配置', () => {
      expect(uiManager.breakpoints.mobile).toBe(768);
      expect(uiManager.breakpoints.tablet).toBe(1024);
      expect(uiManager.breakpoints.desktop).toBe(1025);
    });
    
    test('應該正確初始化動畫配置', () => {
      expect(uiManager.animations.fadeInDuration).toBe(300);
      expect(uiManager.animations.slideInDuration).toBe(500);
      expect(uiManager.animations.parallaxEnabled).toBe(true);
      expect(uiManager.animations.reducedMotion).toBe(false);
    });
  });
  
  describe('初始化', () => {
    test('應該成功初始化所有子系統', async () => {
      const result = await uiManager.initialize();
      
      expect(result).toBe(true);
      expect(uiManager.isInitialized).toBe(true);
    });
    
    test('初始化失敗時應該拋出錯誤', async () => {
      // 模擬初始化失敗
      jest.spyOn(uiManager, 'cacheElements').mockImplementation(() => {
        throw new Error('測試錯誤');
      });
      
      await expect(uiManager.initialize()).rejects.toThrow('測試錯誤');
    });
  });
  
  describe('主題系統', () => {
    test('應該正確應用明亮主題', () => {
      uiManager.applyTheme('light');
      
      expect(mockDocument.documentElement.classList.add).toHaveBeenCalledWith('theme-light');
      expect(mockDocument.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'light');
      expect(localStorage.setItem).toHaveBeenCalledWith('app-theme', 'light');
      expect(uiManager.state.theme).toBe('light');
    });
    
    test('應該正確應用深色主題', () => {
      uiManager.applyTheme('dark');
      
      expect(mockDocument.documentElement.classList.add).toHaveBeenCalledWith('theme-dark');
      expect(mockDocument.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark');
      expect(localStorage.setItem).toHaveBeenCalledWith('app-theme', 'dark');
      expect(uiManager.state.theme).toBe('dark');
    });
    
    test('自動主題應該根據系統偏好設定', () => {
      // 模擬深色模式
      mockWindow.matchMedia.mockReturnValue({
        matches: true,
        addEventListener: jest.fn()
      });
      
      uiManager.applyTheme('auto');
      
      expect(mockDocument.documentElement.classList.add).toHaveBeenCalledWith('theme-dark');
      expect(mockDocument.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'dark');
    });
    
    test('切換主題應該按順序循環', () => {
      uiManager.state.theme = 'light';
      uiManager.toggleTheme();
      expect(uiManager.state.theme).toBe('dark');
      
      uiManager.toggleTheme();
      expect(uiManager.state.theme).toBe('auto');
      
      uiManager.toggleTheme();
      expect(uiManager.state.theme).toBe('light');
    });
    
    test('設定無效主題應該被忽略', () => {
      const originalTheme = uiManager.state.theme;
      uiManager.setTheme('invalid-theme');
      expect(uiManager.state.theme).toBe(originalTheme);
    });
  });
  
  describe('響應式系統', () => {
    test('應該正確檢測行動裝置斷點', () => {
      window.innerWidth = 600;
      uiManager.updateBreakpoint();
      
      expect(uiManager.state.currentBreakpoint).toBe('mobile');
      expect(mockDocument.body.classList.add).toHaveBeenCalledWith('breakpoint-mobile');
    });
    
    test('應該正確檢測平板裝置斷點', () => {
      window.innerWidth = 900;
      uiManager.updateBreakpoint();
      
      expect(uiManager.state.currentBreakpoint).toBe('tablet');
      expect(mockDocument.body.classList.add).toHaveBeenCalledWith('breakpoint-tablet');
    });
    
    test('應該正確檢測桌面裝置斷點', () => {
      window.innerWidth = 1400;
      uiManager.updateBreakpoint();
      
      expect(uiManager.state.currentBreakpoint).toBe('desktop');
      expect(mockDocument.body.classList.add).toHaveBeenCalledWith('breakpoint-desktop');
    });
    
    test('isMobile 方法應該正確返回結果', () => {
      uiManager.state.currentBreakpoint = 'mobile';
      expect(uiManager.isMobile()).toBe(true);
      
      uiManager.state.currentBreakpoint = 'desktop';
      expect(uiManager.isMobile()).toBe(false);
    });
  });
  
  describe('側邊欄管理', () => {
    test('應該正確切換側邊欄可見性', () => {
      uiManager.state.sidebarVisible = true;
      uiManager.toggleSidebar();
      
      expect(uiManager.state.sidebarVisible).toBe(false);
      expect(mockDocument.body.classList.toggle).toHaveBeenCalledWith('sidebar-visible', false);
    });
    
    test('應該正確設定側邊欄可見性', () => {
      uiManager.setSidebarVisible(true);
      
      expect(uiManager.state.sidebarVisible).toBe(true);
      expect(mockDocument.body.classList.toggle).toHaveBeenCalledWith('sidebar-visible', true);
    });
    
    test('應該正確設定工具列可見性', () => {
      uiManager.setToolbarVisible(false);
      
      expect(uiManager.state.toolbarVisible).toBe(false);
      expect(mockDocument.body.classList.toggle).toHaveBeenCalledWith('toolbar-visible', false);
    });
  });
  
  describe('專注模式', () => {
    test('應該正確切換專注模式', () => {
      uiManager.state.zenMode = false;
      uiManager.toggleZenMode();
      
      expect(uiManager.state.zenMode).toBe(true);
      expect(mockDocument.body.classList.toggle).toHaveBeenCalledWith('zen-mode', true);
    });
  });
  
  describe('動畫控制', () => {
    test('應該正確切換動畫狀態', () => {
      uiManager.state.isAnimationEnabled = true;
      uiManager.toggleAnimations();
      
      expect(uiManager.state.isAnimationEnabled).toBe(false);
      expect(mockDocument.body.classList.toggle).toHaveBeenCalledWith('reduced-motion', true);
    });
    
    test('isAnimationEnabled 方法應該返回正確狀態', () => {
      uiManager.state.isAnimationEnabled = true;
      expect(uiManager.isAnimationEnabled()).toBe(true);
      
      uiManager.state.isAnimationEnabled = false;
      expect(uiManager.isAnimationEnabled()).toBe(false);
    });
    
    test('應該正確檢測並應用減少動畫偏好', () => {
      mockWindow.matchMedia.mockImplementation((query) => {
        if (query === '(prefers-reduced-motion: reduce)') {
          return { matches: true, addEventListener: jest.fn() };
        }
        return { matches: false, addEventListener: jest.fn() };
      });
      
      uiManager.detectUserPreferences();
      
      expect(uiManager.animations.reducedMotion).toBe(true);
      expect(uiManager.animations.parallaxEnabled).toBe(false);
      expect(uiManager.state.isAnimationEnabled).toBe(false);
    });
  });
  
  describe('通知系統', () => {
    test('應該正確顯示成功通知', () => {
      const notification = uiManager.showNotification('測試訊息', 'success', 1000);
      
      expect(notification).toBeDefined();
    });
    
    test('應該正確顯示錯誤通知', () => {
      const notification = uiManager.showNotification('錯誤訊息', 'error');
      
      expect(notification).toBeDefined();
    });
    
    test('沒有通知容器時應該返回 undefined', () => {
      mockDocument.getElementById.mockReturnValue(null);
      uiManager.elements.clear(); // 清除快取
      
      const notification = uiManager.showNotification('測試訊息');
      
      expect(notification).toBeUndefined();
    });
    
    test('getNotificationTitle 應該返回正確的標題', () => {
      expect(uiManager.getNotificationTitle('success')).toBe('成功');
      expect(uiManager.getNotificationTitle('error')).toBe('錯誤');
      expect(uiManager.getNotificationTitle('warning')).toBe('警告');
      expect(uiManager.getNotificationTitle('info')).toBe('資訊');
      expect(uiManager.getNotificationTitle('unknown')).toBe('通知');
    });
  });
  
  describe('狀態獲取', () => {
    test('getState 應該返回狀態的副本', () => {
      const state = uiManager.getState();
      
      expect(state).toEqual(uiManager.state);
      expect(state).not.toBe(uiManager.state); // 應該是副本，不是原始物件
    });
    
    test('getCurrentTheme 應該返回當前主題', () => {
      uiManager.state.theme = 'dark';
      expect(uiManager.getCurrentTheme()).toBe('dark');
    });
    
    test('getCurrentBreakpoint 應該返回當前斷點', () => {
      uiManager.state.currentBreakpoint = 'tablet';
      expect(uiManager.getCurrentBreakpoint()).toBe('tablet');
    });
  });
  
  describe('事件處理', () => {
    test('emit 方法應該正確觸發自訂事件', () => {
      const eventData = { test: 'data' };
      uiManager.emit('test-event', eventData);
      
      expect(mockDocument.dispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'test-event',
          detail: eventData
        })
      );
    });
    
    test('應該正確處理鍵盤快捷鍵', () => {
      const mockEvent = {
        preventDefault: jest.fn(),
        altKey: true,
        key: 't',
        ctrlKey: false,
        metaKey: false,
        shiftKey: false
      };
      
      jest.spyOn(uiManager, 'toggleTheme');
      uiManager.handleKeyboardShortcuts(mockEvent);
      
      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(uiManager.toggleTheme).toHaveBeenCalled();
    });
  });
  
  describe('滾動效果', () => {
    test('handleScroll 應該正確更新滾動狀態', () => {
      // Mock 必要的元素
      const mockProgressBar = { style: {} };
      const mockNavbar = { classList: { add: jest.fn(), remove: jest.fn() } };
      const mockScrollIndicator = { classList: { add: jest.fn(), remove: jest.fn() } };
      
      uiManager.elements.set('progressBar', mockProgressBar);
      uiManager.elements.set('navbar', mockNavbar);
      uiManager.elements.set('scrollIndicator', mockScrollIndicator);
      
      // Mock window properties
      Object.defineProperty(window, 'pageYOffset', { value: 100, writable: true });
      Object.defineProperty(document.documentElement, 'scrollHeight', { value: 2000, writable: true });
      Object.defineProperty(window, 'innerHeight', { value: 800, writable: true });
      
      uiManager.handleScroll();
      
      expect(uiManager.state.isScrolling).toBe(true);
      expect(mockNavbar.classList.add).toHaveBeenCalledWith('scrolled');
    });
  });
  
  describe('銷毀', () => {
    test('destroy 方法應該正確清理資源', () => {
      const mockObserver = { disconnect: jest.fn() };
      const mockListener = jest.fn();
      
      uiManager.observers.set('test', mockObserver);
      uiManager.eventListeners.set('scroll', mockListener);
      uiManager.scrollEndTimer = 123;
      
      uiManager.destroy();
      
      expect(mockObserver.disconnect).toHaveBeenCalled();
      expect(uiManager.elements.size).toBe(0);
      expect(uiManager.observers.size).toBe(0);
      expect(uiManager.eventListeners.size).toBe(0);
      expect(uiManager.throttledFunctions.size).toBe(0);
    });
  });
  
  describe('偏好設定檢測', () => {
    test('應該正確檢測系統顏色方案偏好', () => {
      mockWindow.matchMedia.mockImplementation((query) => {
        if (query === '(prefers-color-scheme: dark)') {
          return { matches: true, addEventListener: jest.fn() };
        }
        return { matches: false, addEventListener: jest.fn() };
      });
      
      uiManager.detectUserPreferences();
      
      expect(uiManager.state.theme).toBe('dark');
    });
    
    test('應該正確檢測明亮模式偏好', () => {
      mockWindow.matchMedia.mockImplementation((query) => {
        if (query === '(prefers-color-scheme: dark)') {
          return { matches: false, addEventListener: jest.fn() };
        }
        return { matches: false, addEventListener: jest.fn() };
      });
      
      uiManager.detectUserPreferences();
      
      expect(uiManager.state.theme).toBe('light');
    });
  });
  
  describe('佈局處理', () => {
    test('handleMobileLayout 應該正確調整行動版佈局', () => {
      jest.spyOn(uiManager, 'setSidebarVisible');
      const mockToolbar = { classList: { add: jest.fn() } };
      mockDocument.getElementById.mockReturnValue(mockToolbar);
      
      uiManager.handleMobileLayout();
      
      expect(uiManager.setSidebarVisible).toHaveBeenCalledWith(false);
      expect(mockToolbar.classList.add).toHaveBeenCalledWith('mobile-compact');
    });
    
    test('handleTabletLayout 應該正確調整平板版佈局', () => {
      jest.spyOn(uiManager, 'setSidebarVisible');
      const mockToolbar = { classList: { remove: jest.fn() } };
      mockDocument.getElementById.mockReturnValue(mockToolbar);
      
      uiManager.handleTabletLayout();
      
      expect(uiManager.setSidebarVisible).toHaveBeenCalledWith(true);
      expect(mockToolbar.classList.remove).toHaveBeenCalledWith('mobile-compact');
    });
    
    test('handleDesktopLayout 應該正確調整桌面版佈局', () => {
      jest.spyOn(uiManager, 'setSidebarVisible');
      jest.spyOn(uiManager, 'setToolbarVisible');
      
      uiManager.handleDesktopLayout();
      
      expect(uiManager.setSidebarVisible).toHaveBeenCalledWith(true);
      expect(uiManager.setToolbarVisible).toHaveBeenCalledWith(true);
    });
  });
});