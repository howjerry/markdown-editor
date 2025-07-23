/**
 * UIManager 簡化單元測試
 * 專注於測試核心邏輯，避免複雜的 DOM 模擬
 */

const UIManager = require('../../src/renderer/modules/ui/ui-manager');

// 簡化的 mock 設定
const createMockElement = () => ({
  classList: { add: jest.fn(), remove: jest.fn(), toggle: jest.fn(), contains: jest.fn() },
  style: {},
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  setAttribute: jest.fn(),
  getAttribute: jest.fn(),
  appendChild: jest.fn(),
  removeChild: jest.fn()
});

global.document = {
  documentElement: createMockElement(),
  body: createMockElement(),
  getElementById: jest.fn(() => createMockElement()),
  querySelectorAll: jest.fn(() => []),
  createElement: jest.fn(() => createMockElement()),
  addEventListener: jest.fn(),
  dispatchEvent: jest.fn()
};

global.window = {
  innerWidth: 1200,
  innerHeight: 800,
  matchMedia: jest.fn(() => ({ matches: false, addEventListener: jest.fn() })),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  pageYOffset: 0,
  IntersectionObserver: jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() })),
  ResizeObserver: jest.fn(() => ({ observe: jest.fn(), disconnect: jest.fn() }))
};

global.IntersectionObserver = global.window.IntersectionObserver;
global.ResizeObserver = global.window.ResizeObserver;

global.localStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};

describe('UIManager - 簡化測試', () => {
  let uiManager;
  
  beforeEach(() => {
    jest.clearAllMocks();
    uiManager = new UIManager();
  });
  
  afterEach(() => {
    if (uiManager) {
      uiManager.destroy();
    }
  });
  
  describe('建構函式和基本狀態', () => {
    test('應該正確初始化預設狀態', () => {
      expect(uiManager.state.theme).toBe('auto');
      expect(uiManager.state.currentBreakpoint).toBe('desktop');
      expect(uiManager.state.isAnimationEnabled).toBe(true);
      expect(uiManager.state.sidebarVisible).toBe(true);
      expect(uiManager.state.zenMode).toBe(false);
    });
    
    test('應該正確設定斷點配置', () => {
      expect(uiManager.breakpoints.mobile).toBe(768);
      expect(uiManager.breakpoints.tablet).toBe(1024);
      expect(uiManager.breakpoints.desktop).toBe(1025);
    });
  });
  
  describe('狀態管理方法', () => {
    test('getState 應該返回狀態副本', () => {
      const state = uiManager.getState();
      expect(state).toEqual(uiManager.state);
      expect(state).not.toBe(uiManager.state);
    });
    
    test('getCurrentTheme 應該返回當前主題', () => {
      uiManager.state.theme = 'dark';
      expect(uiManager.getCurrentTheme()).toBe('dark');
    });
    
    test('getCurrentBreakpoint 應該返回當前斷點', () => {
      uiManager.state.currentBreakpoint = 'tablet';
      expect(uiManager.getCurrentBreakpoint()).toBe('tablet');
    });
    
    test('isMobile 應該正確判斷行動裝置', () => {
      uiManager.state.currentBreakpoint = 'mobile';
      expect(uiManager.isMobile()).toBe(true);
      
      uiManager.state.currentBreakpoint = 'desktop';
      expect(uiManager.isMobile()).toBe(false);
    });
    
    test('isAnimationEnabled 應該返回動畫狀態', () => {
      uiManager.state.isAnimationEnabled = true;
      expect(uiManager.isAnimationEnabled()).toBe(true);
      
      uiManager.state.isAnimationEnabled = false;
      expect(uiManager.isAnimationEnabled()).toBe(false);
    });
  });
  
  describe('斷點檢測', () => {
    test('應該正確檢測行動裝置斷點', () => {
      global.window.innerWidth = 600;
      uiManager.updateBreakpoint();
      expect(uiManager.state.currentBreakpoint).toBe('mobile');
    });
    
    test('應該正確檢測平板裝置斷點', () => {
      global.window.innerWidth = 900;
      uiManager.updateBreakpoint();
      expect(uiManager.state.currentBreakpoint).toBe('tablet');
    });
    
    test('應該正確檢測桌面裝置斷點', () => {
      global.window.innerWidth = 1400;
      uiManager.updateBreakpoint();
      expect(uiManager.state.currentBreakpoint).toBe('desktop');
    });
  });
  
  describe('主題管理', () => {
    test('切換主題應該按順序循環', () => {
      uiManager.state.theme = 'light';
      uiManager.toggleTheme();
      expect(uiManager.state.theme).toBe('dark');
      
      uiManager.toggleTheme();
      expect(uiManager.state.theme).toBe('auto');
      
      uiManager.toggleTheme();
      expect(uiManager.state.theme).toBe('light');
    });
    
    test('setTheme 應該設定有效主題', () => {
      uiManager.setTheme('dark');
      expect(uiManager.state.theme).toBe('dark');
    });
    
    test('setTheme 應該忽略無效主題', () => {
      const originalTheme = uiManager.state.theme;
      uiManager.setTheme('invalid-theme');
      expect(uiManager.state.theme).toBe(originalTheme);
    });
  });
  
  describe('UI 控制', () => {
    test('toggleSidebar 應該切換側邊欄狀態', () => {
      const originalState = uiManager.state.sidebarVisible;
      uiManager.toggleSidebar();
      expect(uiManager.state.sidebarVisible).toBe(!originalState);
    });
    
    test('setSidebarVisible 應該設定側邊欄可見性', () => {
      uiManager.setSidebarVisible(true);
      expect(uiManager.state.sidebarVisible).toBe(true);
      
      uiManager.setSidebarVisible(false);
      expect(uiManager.state.sidebarVisible).toBe(false);
    });
    
    test('setToolbarVisible 應該設定工具列可見性', () => {
      uiManager.setToolbarVisible(true);
      expect(uiManager.state.toolbarVisible).toBe(true);
      
      uiManager.setToolbarVisible(false);
      expect(uiManager.state.toolbarVisible).toBe(false);
    });
    
    test('toggleZenMode 應該切換專注模式', () => {
      const originalState = uiManager.state.zenMode;
      uiManager.toggleZenMode();
      expect(uiManager.state.zenMode).toBe(!originalState);
    });
    
    test('toggleAnimations 應該切換動畫狀態', () => {
      const originalState = uiManager.state.isAnimationEnabled;
      uiManager.toggleAnimations();
      expect(uiManager.state.isAnimationEnabled).toBe(!originalState);
    });
  });
  
  describe('偏好設定檢測', () => {
    beforeEach(() => {
      // 重置 matchMedia mock
      window.matchMedia = jest.fn().mockImplementation(query => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn()
      }));
    });

    test('應該檢測深色模式偏好', () => {
      window.matchMedia.mockImplementation((query) => ({
        matches: query === '(prefers-color-scheme: dark)',
        addEventListener: jest.fn(),
        removeEventListener: jest.fn()
      }));
      
      uiManager.detectUserPreferences();
      expect(uiManager.state.theme).toBe('dark');
    });
    
    test('應該檢測淺色模式偏好', () => {
      window.matchMedia.mockImplementation((query) => ({
        matches: false,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn()
      }));
      
      uiManager.detectUserPreferences();
      expect(uiManager.state.theme).toBe('light');
    });
    
    test('應該檢測減少動畫偏好', () => {
      window.matchMedia.mockImplementation((query) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        addEventListener: jest.fn(),
        removeEventListener: jest.fn()
      }));
      
      uiManager.detectUserPreferences();
      expect(uiManager.state.isAnimationEnabled).toBe(false);
    });
  });
  
  describe('通知系統', () => {
    test('getNotificationTitle 應該返回正確標題', () => {
      expect(uiManager.getNotificationTitle('success')).toBe('成功');
      expect(uiManager.getNotificationTitle('error')).toBe('錯誤');
      expect(uiManager.getNotificationTitle('warning')).toBe('警告');
      expect(uiManager.getNotificationTitle('info')).toBe('資訊');
      expect(uiManager.getNotificationTitle('unknown')).toBe('通知');
    });
  });
  
  describe('事件處理', () => {
    beforeEach(() => {
      // 重置 document.dispatchEvent mock
      document.dispatchEvent = jest.fn();
    });

    test('emit 應該觸發自訂事件', () => {
      const eventData = { test: 'data' };
      uiManager.emit('test-event', eventData);
      
      expect(document.dispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'test-event',
          detail: eventData
        })
      );
    });
    
    test('handleKeyboardShortcuts 應該處理主題切換快捷鍵', () => {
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
  
  describe('清理資源', () => {
    test('destroy 應該清理所有資源', () => {
      const mockObserver = { disconnect: jest.fn() };
      uiManager.observers.set('test', mockObserver);
      uiManager.scrollEndTimer = 123;
      
      uiManager.destroy();
      
      expect(mockObserver.disconnect).toHaveBeenCalled();
      expect(uiManager.elements.size).toBe(0);
      expect(uiManager.observers.size).toBe(0);
      expect(uiManager.eventListeners.size).toBe(0);
    });
  });
});