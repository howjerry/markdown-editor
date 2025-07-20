/**
 * Jest 測試環境設定檔
 * 在每個測試檔案執行前都會載入此檔案
 */

// 擴展 Jest 匹配器
require('jest-extended');

// 全域測試設定
global.console = {
  ...console,
  // 在測試中隱藏某些日誌輸出
  warn: jest.fn(),
  error: jest.fn(),
  log: jest.fn()
};

// 模擬瀏覽器 API
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn()
  },
  writable: true
});

Object.defineProperty(window, 'sessionStorage', {
  value: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn()
  },
  writable: true
});

// 模擬 requestAnimationFrame
global.requestAnimationFrame = (cb) => setTimeout(cb, 0);
global.cancelAnimationFrame = (id) => clearTimeout(id);

// 模擬 ResizeObserver
global.ResizeObserver = class ResizeObserver {
  constructor(cb) {
    this.cb = cb;
  }
  observe() {
    this.cb([{ borderBoxSize: { inlineSize: 0, blockSize: 0 } }]);
  }
  unobserve() {}
  disconnect() {}
};

// 模擬 IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
};

// 測試工具函式
global.testUtils = {
  // 建立測試用的筆記資料
  createMockNote: (overrides = {}) => ({
    id: 'test-note-' + Date.now(),
    title: 'Test Note',
    content: '# Test Content\n\nThis is a test note.',
    tags: ['test'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    metadata: {
      wordCount: 8,
      readingTime: 1,
      lastCursorPosition: 0
    },
    ...overrides
  }),

  // 建立測試用的應用程式設定
  createMockSettings: (overrides = {}) => ({
    theme: 'light',
    fontSize: 16,
    fontFamily: 'SF Mono',
    autoSave: true,
    autoSaveInterval: 1000,
    windowState: {
      width: 1400,
      height: 900,
      x: 100,
      y: 100,
      maximized: false
    },
    shortcuts: {},
    ...overrides
  }),

  // 等待異步操作完成
  waitFor: (ms = 100) => new Promise(resolve => setTimeout(resolve, ms)),

  // 觸發 DOM 事件
  triggerEvent: (element, eventType, options = {}) => {
    const event = new Event(eventType, { bubbles: true, ...options });
    element.dispatchEvent(event);
    return event;
  }
};

// 設定測試環境變數
process.env.NODE_ENV = 'test';
process.env.BABEL_ENV = 'test';