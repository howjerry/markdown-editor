/**
 * AppShell 類別單元測試
 * 測試應用程式主框架功能
 */

// 添加 Node.js polyfills
const { TextEncoder, TextDecoder } = require('util');
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// 模擬 DOM 環境
const { JSDOM } = require('jsdom');

// 設定 JSDOM 環境
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
  url: 'http://localhost',
  pretendToBeVisual: true,
  resources: 'usable'
});

global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;

// 修復 CustomEvent 在 JSDOM 中的問題
global.CustomEvent = class CustomEvent extends Event {
  constructor(type, options = {}) {
    super(type, options);
    this.detail = options.detail;
  }
};

// 模擬 localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};
global.localStorage = localStorageMock;

// 模擬 matchMedia
global.window.matchMedia = jest.fn((query) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: jest.fn(),
  removeListener: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  dispatchEvent: jest.fn()
}));

// 模擬 requestFullscreen 和 exitFullscreen
global.document.documentElement.requestFullscreen = jest.fn();
global.document.exitFullscreen = jest.fn();

const AppShell = require('../../../src/renderer/modules/ui/app-shell');

describe('AppShell 類別測試', () => {
  let appShell;

  beforeEach(() => {
    // 重置 DOM
    document.body.innerHTML = '';
    
    // 重置 localStorage mock
    localStorageMock.getItem.mockClear();
    localStorageMock.setItem.mockClear();
    localStorageMock.removeItem.mockClear();
    localStorageMock.clear.mockClear();
    
    // 重置 matchMedia mock
    global.window.matchMedia.mockClear();
    
    // 建立新的 AppShell 實例
    appShell = new AppShell({
      persistState: false  // 測試時關閉狀態持久化
    });
  });

  afterEach(() => {
    if (appShell) {
      appShell.destroy();
    }
  });

  describe('建構函式', () => {
    test('應該正確初始化預設選項', () => {
      expect(appShell.options.layout).toBe('sidebar-left');
      expect(appShell.options.sidebarWidth).toBe(280);
      expect(appShell.options.theme).toBe('auto');
      expect(appShell.options.enableResponsive).toBe(true);
      expect(appShell.options.enableSidebarResize).toBe(true);
    });

    test('應該接受自訂選項', () => {
      const customShell = new AppShell({
        layout: 'sidebar-right',
        sidebarWidth: 320,
        theme: 'dark',
        enableResponsive: false
      });

      expect(customShell.options.layout).toBe('sidebar-right');
      expect(customShell.options.sidebarWidth).toBe(320);
      expect(customShell.options.theme).toBe('dark');
      expect(customShell.options.enableResponsive).toBe(false);
      
      customShell.destroy();
    });

    test('應該初始化狀態物件', () => {
      expect(appShell.state.sidebarVisible).toBe(true);
      expect(appShell.state.sidebarCollapsed).toBe(false);
      expect(appShell.state.currentBreakpoint).toBe('desktop');
      expect(appShell.state.isFullscreen).toBe(false);
      expect(appShell.state.isZenMode).toBe(false);
    });
  });

  describe('DOM 元素建立', () => {
    test('應該建立主要 DOM 元素', () => {
      expect(appShell.elements.container).toBeDefined();
      expect(appShell.elements.header).toBeDefined();
      expect(appShell.elements.sidebar).toBeDefined();
      expect(appShell.elements.main).toBeDefined();
      expect(appShell.elements.footer).toBeDefined();
      expect(appShell.elements.themeToggle).toBeDefined();
    });

    test('應該正確設定 CSS 類別', () => {
      expect(appShell.elements.container.className).toContain('app-shell');
      expect(appShell.elements.header.className).toContain('app-header');
      expect(appShell.elements.sidebar.className).toContain('app-sidebar');
      expect(appShell.elements.main.className).toContain('app-main');
      expect(appShell.elements.footer.className).toContain('app-footer');
    });

    test('應該將容器加入 DOM', () => {
      expect(document.body.contains(appShell.elements.container)).toBe(true);
    });

    test('如果啟用調整大小功能，應該建立調整把手', () => {
      expect(appShell.elements.resizeHandle).toBeDefined();
      expect(appShell.elements.sidebar.contains(appShell.elements.resizeHandle)).toBe(true);
    });
  });

  describe('佈局管理', () => {
    test('應該根據佈局類型組裝元素', () => {
      const leftSidebarShell = new AppShell({ layout: 'sidebar-left', persistState: false });
      expect(leftSidebarShell.elements.container.children[1]).toBe(leftSidebarShell.elements.sidebar);
      leftSidebarShell.destroy();

      const rightSidebarShell = new AppShell({ layout: 'sidebar-right', persistState: false });
      expect(rightSidebarShell.elements.container.children[2]).toBe(rightSidebarShell.elements.sidebar);
      rightSidebarShell.destroy();
    });

    test('無側邊欄佈局不應該包含側邊欄', () => {
      const noSidebarShell = new AppShell({ layout: 'no-sidebar', persistState: false });
      expect(noSidebarShell.elements.sidebar.style.display).toBe('none');
      noSidebarShell.destroy();
    });

    test('generateContainerClasses 應該返回正確的類別', () => {
      const classes = appShell.generateContainerClasses();
      expect(classes).toContain('app-shell');
      expect(classes).toContain('layout-sidebar-left');
      expect(classes).toContain('sidebar-visible');
      expect(classes).toContain('breakpoint-desktop');
    });
  });

  describe('主題管理', () => {
    test('setTheme 應該更新主題狀態', () => {
      appShell.setTheme('dark');
      expect(appShell.state.currentTheme).toBe('dark');
      expect(appShell.elements.container.getAttribute('data-theme')).toBe('dark');
    });

    test('toggleTheme 應該在淺色和深色主題間切換', () => {
      appShell.state.currentTheme = 'light';
      appShell.toggleTheme();
      expect(appShell.state.currentTheme).toBe('dark');
      
      appShell.toggleTheme();
      expect(appShell.state.currentTheme).toBe('light');
    });

    test('應該更新主題切換按鈕圖示', () => {
      appShell.updateThemeToggleIcon('dark');
      expect(appShell.elements.themeToggle.textContent).toBe('☀️');
      
      appShell.updateThemeToggleIcon('light');
      expect(appShell.elements.themeToggle.textContent).toBe('🌙');
    });

    test('自動主題應該檢測系統偏好', () => {
      // 模擬深色模式偏好
      global.window.matchMedia = jest.fn((query) => ({
        matches: query === '(prefers-color-scheme: dark)',
        addListener: jest.fn()
      }));

      const autoThemeShell = new AppShell({ theme: 'auto', persistState: false });
      expect(autoThemeShell.state.currentTheme).toBe('dark');
      autoThemeShell.destroy();
    });
  });

  describe('側邊欄管理', () => {
    test('toggleSidebar 應該切換側邊欄可見性', () => {
      const initialVisible = appShell.state.sidebarVisible;
      appShell.toggleSidebar();
      expect(appShell.state.sidebarVisible).toBe(!initialVisible);
    });

    test('showSidebar 應該顯示側邊欄', () => {
      appShell.state.sidebarVisible = false;
      appShell.showSidebar();
      expect(appShell.state.sidebarVisible).toBe(true);
    });

    test('hideSidebar 應該隱藏側邊欄', () => {
      appShell.state.sidebarVisible = true;
      appShell.hideSidebar();
      expect(appShell.state.sidebarVisible).toBe(false);
    });

    test('toggleSidebarCollapsed 應該切換摺疊狀態', () => {
      const initialCollapsed = appShell.state.sidebarCollapsed;
      appShell.toggleSidebarCollapsed();
      expect(appShell.state.sidebarCollapsed).toBe(!initialCollapsed);
    });

    test('updateSidebarWidth 應該更新側邊欄寬度', () => {
      appShell.state.sidebarWidth = 320;
      appShell.updateSidebarWidth();
      expect(appShell.elements.sidebar.style.width).toBe('320px');
    });

    test('摺疊狀態下應該設定固定寬度', () => {
      appShell.state.sidebarCollapsed = true;
      appShell.updateSidebarWidth();
      expect(appShell.elements.sidebar.style.width).toBe('60px');
    });
  });

  describe('響應式處理', () => {
    test('detectBreakpoint 應該正確檢測斷點', () => {
      // 模擬不同視窗寬度
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 500
      });
      
      appShell.detectBreakpoint();
      expect(appShell.state.currentBreakpoint).toBe('mobile');

      window.innerWidth = 900;
      appShell.detectBreakpoint();
      expect(appShell.state.currentBreakpoint).toBe('tablet');

      window.innerWidth = 1200;
      appShell.detectBreakpoint();
      expect(appShell.state.currentBreakpoint).toBe('desktop');
    });

    test('updateBreakpoint 應該觸發事件', () => {
      const eventSpy = jest.fn();
      appShell.on('breakpoint-changed', eventSpy);
      
      appShell.updateBreakpoint('mobile');
      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: expect.objectContaining({
            newBreakpoint: 'mobile'
          })
        })
      );
    });
  });

  describe('調整大小功能', () => {
    test('startResize 應該初始化調整狀態', () => {
      const mockEvent = {
        preventDefault: jest.fn(),
        clientX: 100
      };
      
      appShell.startResize(mockEvent);
      
      expect(appShell.resizeData.isResizing).toBe(true);
      expect(appShell.resizeData.startX).toBe(100);
      expect(appShell.state.isResizing).toBe(true);
      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    test('handleMouseMove 應該更新寬度', () => {
      // 先開始調整
      appShell.resizeData.isResizing = true;
      appShell.resizeData.startX = 100;
      appShell.resizeData.startWidth = 280;
      
      const mockEvent = {
        preventDefault: jest.fn(),
        clientX: 150
      };
      
      appShell.handleMouseMove(mockEvent);
      
      expect(appShell.state.sidebarWidth).toBe(330); // 280 + 50
      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    test('handleMouseMove 應該限制最小和最大寬度', () => {
      appShell.resizeData.isResizing = true;
      appShell.resizeData.startX = 100;
      appShell.resizeData.startWidth = 280;
      
      // 測試最小寬度限制
      const smallEvent = { preventDefault: jest.fn(), clientX: -200 };
      appShell.handleMouseMove(smallEvent);
      expect(appShell.state.sidebarWidth).toBe(appShell.options.minSidebarWidth);
      
      // 測試最大寬度限制
      const largeEvent = { preventDefault: jest.fn(), clientX: 500 };
      appShell.handleMouseMove(largeEvent);
      expect(appShell.state.sidebarWidth).toBe(appShell.options.maxSidebarWidth);
    });

    test('endResize 應該結束調整狀態', () => {
      appShell.resizeData.isResizing = true;
      appShell.state.isResizing = true;
      
      appShell.endResize();
      
      expect(appShell.resizeData.isResizing).toBe(false);
      expect(appShell.state.isResizing).toBe(false);
    });
  });

  describe('鍵盤快捷鍵', () => {
    test('Ctrl+B 應該切換側邊欄', () => {
      const mockEvent = {
        ctrlKey: true,
        key: 'b',
        preventDefault: jest.fn()
      };
      
      const initialVisible = appShell.state.sidebarVisible;
      appShell.handleKeyboardShortcuts(mockEvent);
      
      expect(appShell.state.sidebarVisible).toBe(!initialVisible);
      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    test('Ctrl+Shift+T 應該切換主題', () => {
      const mockEvent = {
        ctrlKey: true,
        shiftKey: true,
        key: 'T',
        preventDefault: jest.fn()
      };
      
      const initialTheme = appShell.state.currentTheme;
      appShell.handleKeyboardShortcuts(mockEvent);
      
      expect(appShell.state.currentTheme).not.toBe(initialTheme);
      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });

    test('F11 應該切換全螢幕模式', () => {
      const mockEvent = {
        key: 'F11',
        preventDefault: jest.fn()
      };
      
      appShell.handleKeyboardShortcuts(mockEvent);
      
      expect(appShell.state.isFullscreen).toBe(true);
      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(document.documentElement.requestFullscreen).toHaveBeenCalled();
    });
  });

  describe('全螢幕和專注模式', () => {
    test('toggleFullscreen 應該切換全螢幕狀態', () => {
      appShell.toggleFullscreen();
      expect(appShell.state.isFullscreen).toBe(true);
      expect(document.documentElement.requestFullscreen).toHaveBeenCalled();
      
      appShell.toggleFullscreen();
      expect(appShell.state.isFullscreen).toBe(false);
      expect(document.exitFullscreen).toHaveBeenCalled();
    });

    test('toggleZenMode 應該切換專注模式', () => {
      // 先啟用專注模式功能
      appShell.options.enableZenMode = true;
      
      appShell.toggleZenMode();
      expect(appShell.state.isZenMode).toBe(true);
      
      appShell.toggleZenMode();
      expect(appShell.state.isZenMode).toBe(false);
    });

    test('如果功能未啟用，toggleZenMode 不應該執行', () => {
      appShell.options.enableZenMode = false;
      
      appShell.toggleZenMode();
      expect(appShell.state.isZenMode).toBe(false);
    });
  });

  describe('狀態持久化', () => {
    test('應該有持久化相關方法', () => {
      expect(typeof appShell.saveState).toBe('function');
      expect(typeof appShell.loadState).toBe('function');
    });

    test('非持久化模式不應該調用 localStorage', () => {
      localStorageMock.getItem.mockClear();
      localStorageMock.setItem.mockClear();
      
      const nonPersistentShell = new AppShell({ persistState: false });
      nonPersistentShell.saveState();
      
      expect(localStorageMock.setItem).not.toHaveBeenCalled();
      
      nonPersistentShell.destroy();
    });

    test('持久化模式應該有正確的儲存前綴', () => {
      const customPrefixShell = new AppShell({ 
        persistState: true,
        storagePrefix: 'custom-prefix' 
      });
      
      expect(customPrefixShell.options.storagePrefix).toBe('custom-prefix');
      
      customPrefixShell.destroy();
    });
  });

  describe('事件系統', () => {
    test('emit 應該觸發自訂事件', () => {
      const eventSpy = jest.fn();
      appShell.on('test-event', eventSpy);
      
      const testData = { message: 'test' };
      appShell.emit('test-event', testData);
      
      expect(eventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          detail: testData
        })
      );
    });

    test('on 應該註冊事件監聽器', () => {
      const handler = jest.fn();
      appShell.on('test-event', handler);
      
      appShell.emit('test-event', { data: 'test' });
      
      expect(handler).toHaveBeenCalled();
    });

    test('off 應該移除事件監聽器', () => {
      const handler = jest.fn();
      appShell.on('test-event', handler);
      appShell.off('test-event', handler);
      
      appShell.emit('test-event', { data: 'test' });
      
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('工具方法', () => {
    test('createElement 應該建立 DOM 元素', () => {
      const element = appShell.createElement('div', {
        className: 'test-class',
        id: 'test-id',
        'data-test': 'value'
      });
      
      expect(element.tagName).toBe('DIV');
      expect(element.className).toBe('test-class');
      expect(element.id).toBe('test-id');
      expect(element.getAttribute('data-test')).toBe('value');
    });

    test('getState 應該返回狀態副本', () => {
      const state = appShell.getState();
      expect(state).toEqual(appShell.state);
      expect(state).not.toBe(appShell.state); // 應該是副本，不是引用
    });

    test('getElement 應該返回指定元素', () => {
      expect(appShell.getElement('container')).toBe(appShell.elements.container);
      expect(appShell.getElement('header')).toBe(appShell.elements.header);
      expect(appShell.getElement('nonexistent')).toBe(null);
    });

    test('getElements 應該返回所有元素的副本', () => {
      const elements = appShell.getElements();
      expect(elements).toEqual(appShell.elements);
      expect(elements).not.toBe(appShell.elements);
    });
  });

  describe('銷毀', () => {
    test('destroy 應該清理所有資源', () => {
      const containerParent = appShell.elements.container.parentNode;
      const originalContainer = appShell.elements.container;
      
      appShell.destroy();
      
      // 檢查 DOM 元素是否已移除
      expect(containerParent.contains(originalContainer)).toBe(false);
      
      // 檢查狀態是否已清理
      expect(Object.keys(appShell.state)).toHaveLength(0);
      expect(Object.keys(appShell.elements)).toHaveLength(0);
      
      // 檢查事件監聽器是否已清理
      expect(appShell.listeners.size).toBe(0);
      expect(appShell.mediaQueries.size).toBe(0);
    });

    test('destroy 後應該觸發 destroyed 事件', () => {
      const destroyedSpy = jest.fn();
      
      // 監聽事件需要在 DOM 上設定，因為 destroy 會移除容器
      document.addEventListener('appshell:destroyed', destroyedSpy);
      
      appShell.destroy();
      
      expect(destroyedSpy).toHaveBeenCalled();
      
      // 清理事件監聽器
      document.removeEventListener('appshell:destroyed', destroyedSpy);
    });

    test('destroy 應該正常處理錯誤', () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      
      // 故意破壞一些東西來觸發錯誤
      appShell.elements.container = null;
      
      expect(() => appShell.destroy()).not.toThrow();
      
      consoleErrorSpy.mockRestore();
    });
  });

  describe('邊界情況', () => {
    test('應該處理未知的佈局類型', () => {
      expect(() => {
        new AppShell({ layout: 'unknown-layout' });
      }).toThrow('不支援的佈局類型: unknown-layout');
    });

    test('應該處理無效的主題', () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      
      appShell.setTheme('invalid-theme');
      
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining('不支援的主題')
      );
      
      consoleErrorSpy.mockRestore();
    });

    test('調整大小功能被禁用時應該正常處理', () => {
      const noResizeShell = new AppShell({ 
        enableSidebarResize: false,
        persistState: false 
      });
      
      expect(noResizeShell.elements.resizeHandle).toBe(null);
      
      noResizeShell.startResize({ preventDefault: jest.fn(), clientX: 100 });
      expect(noResizeShell.resizeData.isResizing).toBe(false);
      
      noResizeShell.destroy();
    });

    test('響應式功能被禁用時不應該設定媒體查詢', () => {
      const noResponsiveShell = new AppShell({ 
        enableResponsive: false,
        persistState: false 
      });
      
      expect(noResponsiveShell.mediaQueries.size).toBe(0);
      
      noResponsiveShell.destroy();
    });

    test('調整大小時滑鼠不在調整狀態應該忽略', () => {
      const initialWidth = appShell.state.sidebarWidth;
      
      appShell.handleMouseMove({ 
        preventDefault: jest.fn(), 
        clientX: 200 
      });
      
      expect(appShell.state.sidebarWidth).toBe(initialWidth);
    });
  });
});