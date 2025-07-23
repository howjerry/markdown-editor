/**
 * ---
 * status: Completed
 * next_task: 無
 * documentation_status: Completed
 * documentation_next_task: 無
 * testing_hook: Completed
 * git_commit_hook: Completed
 * ---
 * 
 * UIManager 主題功能單元測試
 * 測試極簡主題的支援和切換功能
 */

const UIManager = require('../../src/renderer/modules/ui/ui-manager');
const { THEME_CONFIG, EVENTS, PERFORMANCE_CONFIG } = require('../../src/shared/constants');

describe('UIManager 主題功能測試', () => {
  let uiManager;
  let mockContainer;
  let mockDocument;
  let mockLocalStorage;

  beforeEach(() => {
    // 創建模擬的 DOM 元素
    mockContainer = {
      classList: { add: jest.fn(), remove: jest.fn() },
      style: {}
    };
    
    mockDocument = {
      documentElement: {
        classList: {
          add: jest.fn(),
          remove: jest.fn()
        },
        setAttribute: jest.fn()
      },
      getElementById: jest.fn(),
      createElement: jest.fn(() => mockContainer)
    };

    // 模擬 localStorage
    mockLocalStorage = {
      getItem: jest.fn(),
      setItem: jest.fn()
    };

    // 將模擬物件設置到全域
    global.document = mockDocument;
    global.localStorage = mockLocalStorage;

    // 創建 UIManager 實例
    uiManager = new UIManager({
      container: mockContainer
    });
  });

  afterEach(() => {
    // 清理全域模擬
    delete global.document;
    delete global.localStorage;
  });

  describe('主題列表測試', () => {
    test('THEME_CONFIG 應包含極簡主題', () => {
      expect(THEME_CONFIG.THEMES).toContain('minimal');
      expect(THEME_CONFIG.THEMES).toEqual(['light', 'dark', 'auto', 'minimal']);
    });
  });

  describe('setTheme 方法測試', () => {
    test('應該能夠設定極簡主題', () => {
      uiManager.setTheme('minimal');
      expect(uiManager.state.theme).toBe('minimal');
    });

    test('應該拒絕無效的主題', () => {
      const initialTheme = uiManager.state.theme;
      uiManager.setTheme('invalid-theme');
      expect(uiManager.state.theme).toBe(initialTheme);
    });
  });

  describe('toggleTheme 方法測試', () => {
    test('應該能夠循環切換所有主題，包括極簡主題', () => {
      // 設定初始主題為 light
      uiManager.state.theme = 'light';
      
      // 切換到 dark
      uiManager.toggleTheme();
      expect(uiManager.state.theme).toBe('dark');
      
      // 切換到 auto
      uiManager.toggleTheme();
      expect(uiManager.state.theme).toBe('auto');
      
      // 切換到 minimal
      uiManager.toggleTheme();
      expect(uiManager.state.theme).toBe('minimal');
      
      // 切換回 light
      uiManager.toggleTheme();
      expect(uiManager.state.theme).toBe('light');
    });
  });

  describe('applyTheme 方法測試', () => {
    test('應用極簡主題時應正確設定 DOM 屬性', () => {
      const mockRoot = mockDocument.documentElement;
      
      uiManager.applyTheme('minimal');
      
      // 檢查是否移除舊的主題類別
      expect(mockRoot.classList.remove).toHaveBeenCalledWith('theme-light', 'theme-dark', 'theme-minimal');
      
      // 檢查是否新增極簡主題類別
      expect(mockRoot.classList.add).toHaveBeenCalledWith('theme-minimal');
      
      // 檢查是否設定 data-theme 屬性
      expect(mockRoot.setAttribute).toHaveBeenCalledWith('data-theme', 'minimal');
      
      // 檢查是否儲存到 localStorage
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('app-theme', 'minimal');
    });

    test('自動主題不應影響極簡主題', () => {
      // 先設定為極簡主題
      uiManager.applyTheme('minimal');
      expect(uiManager.state.theme).toBe('minimal');
      
      // 確保 data-theme 是 minimal 而不是 auto 檢測的結果
      expect(mockDocument.documentElement.setAttribute).toHaveBeenCalledWith('data-theme', 'minimal');
    });
  });

  describe('主題持久化測試', () => {
    test('應該能夠從 localStorage 載入極簡主題', () => {
      mockLocalStorage.getItem.mockReturnValue('minimal');
      
      // 重新初始化以載入儲存的主題
      uiManager = new UIManager({
        container: mockContainer
      });
      uiManager.initializeThemeSystem();
      
      expect(uiManager.state.theme).toBe('minimal');
    });
  });
});

describe('主題系統整合測試', () => {
  test('所有支援的主題都應該能正常切換', () => {
    const mockContainer = {
      classList: { add: jest.fn(), remove: jest.fn() },
      style: {}
    };
    
    const uiManager = new UIManager({
      container: mockContainer
    });

    THEME_CONFIG.THEMES.forEach(theme => {
      uiManager.setTheme(theme);
      expect(uiManager.state.theme).toBe(theme);
    });
  });
});