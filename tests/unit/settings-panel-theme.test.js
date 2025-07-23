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
 * SettingsPanel 主題功能單元測試
 * 測試設定面板中極簡主題的顯示和選擇功能
 */

// 使用動態導入以支援 ES6 模組
let SettingsPanel;
const { THEME_CONFIG } = require('../../src/shared/constants');

beforeAll(async () => {
  const module = await import('../../src/renderer/modules/ui/settings-panel.js');
  SettingsPanel = module.default;
});

describe('SettingsPanel 主題功能測試', () => {
  let settingsPanel;
  let mockContainer;
  let mockOnSettingsChange;

  beforeEach(() => {
    // 創建模擬的 DOM 容器
    mockContainer = document.createElement('div');
    mockContainer.id = 'settings-container';
    document.body.appendChild(mockContainer);

    // 模擬設定變更回調
    mockOnSettingsChange = jest.fn();

    // 創建 SettingsPanel 實例
    settingsPanel = new SettingsPanel({
      container: mockContainer,
      onSettingsChange: mockOnSettingsChange,
      initialSettings: {
        theme: 'light'
      }
    });
  });

  afterEach(() => {
    // 清理 DOM
    if (mockContainer && mockContainer.parentNode) {
      mockContainer.parentNode.removeChild(mockContainer);
    }
    jest.clearAllMocks();
  });

  describe('主題選項渲染測試', () => {
    test('應該渲染所有主題選項，包括極簡主題', () => {
      // 確保 settingsPanel 有正確的內容容器
      settingsPanel.elements.content = document.createElement('div');
      mockContainer.appendChild(settingsPanel.elements.content);

      // 設定當前標籤為外觀設定並渲染
      settingsPanel.state.currentTab = 'appearance';
      settingsPanel.renderTabContent('appearance');

      // 取得主題下拉選單
      const themeSelect = mockContainer.querySelector('select[name="theme"]');
      expect(themeSelect).toBeTruthy();

      // 取得所有選項
      const options = themeSelect.querySelectorAll('option');
      const optionValues = Array.from(options).map(opt => opt.value);

      // 驗證極簡主題選項存在
      expect(optionValues).toContain('minimal');
      expect(optionValues).toEqual(['light', 'dark', 'auto', 'minimal']);
    });

    test('極簡主題選項應該有正確的顯示文字', () => {
      // 確保 settingsPanel 有正確的內容容器
      settingsPanel.elements.content = document.createElement('div');
      mockContainer.appendChild(settingsPanel.elements.content);

      // 渲染外觀設定
      settingsPanel.renderTabContent('appearance');

      const themeSelect = mockContainer.querySelector('select[name="theme"]');
      const minimalOption = themeSelect.querySelector('option[value="minimal"]');
      
      expect(minimalOption).toBeTruthy();
      expect(minimalOption.textContent).toBe('極簡主題');
    });
  });

  describe('主題選擇功能測試', () => {
    test('選擇極簡主題應該更新設定狀態', () => {
      // 設定內容容器
      settingsPanel.elements.content = document.createElement('div');
      mockContainer.appendChild(settingsPanel.elements.content);
      
      // 渲染外觀設定
      settingsPanel.renderTabContent('appearance');

      const themeSelect = mockContainer.querySelector('select[name="theme"]');
      
      // 模擬選擇極簡主題
      themeSelect.value = 'minimal';
      const changeEvent = new Event('change', { bubbles: true });
      themeSelect.dispatchEvent(changeEvent);

      // 驗證狀態更新
      expect(settingsPanel.state.pendingChanges.theme).toBe('minimal');
    });

    test('選擇極簡主題應該觸發 onSettingsChange 回調', (done) => {
      // 設定內容容器
      settingsPanel.elements.content = document.createElement('div');
      mockContainer.appendChild(settingsPanel.elements.content);
      
      // 渲染外觀設定
      settingsPanel.renderTabContent('appearance');

      // 設定回調驗證
      settingsPanel.options.onSettingsChange = (changes) => {
        expect(changes.theme).toBe('minimal');
        done();
      };

      const themeSelect = mockContainer.querySelector('select[name="theme"]');
      themeSelect.value = 'minimal';
      const changeEvent = new Event('change', { bubbles: true });
      themeSelect.dispatchEvent(changeEvent);
    });
  });

  describe('主題套用測試', () => {
    test('applyTheme 應該正確處理極簡主題', () => {
      // 套用極簡主題
      settingsPanel.applyTheme('minimal');

      // 驗證 DOM 屬性設定
      expect(document.documentElement.getAttribute('data-theme')).toBe('minimal');
      expect(mockContainer.getAttribute('data-theme')).toBe('minimal');
    });

    test('儲存設定時應該保存極簡主題選擇', () => {
      // 更新為極簡主題
      settingsPanel.state.pendingChanges.theme = 'minimal';
      
      // 儲存設定
      settingsPanel.saveSettings();

      // 驗證設定已保存
      expect(settingsPanel.state.settings.theme).toBe('minimal');
      expect(settingsPanel.state.pendingChanges).toEqual({});
      expect(settingsPanel.state.isDirty).toBe(false);
    });
  });

  describe('主題持久化測試', () => {
    test('應該從 localStorage 正確載入極簡主題設定', () => {
      // 模擬 localStorage 中有極簡主題設定
      const mockSettings = {
        theme: 'minimal',
        fontSize: 14
      };
      
      localStorage.setItem('app-settings', JSON.stringify(mockSettings));

      // 創建新的 SettingsPanel 實例
      const newSettingsPanel = new SettingsPanel({
        container: mockContainer
      });

      // 載入設定
      newSettingsPanel.loadSettings();

      // 驗證主題設定
      expect(newSettingsPanel.state.settings.theme).toBe('minimal');
    });

    test('應該將極簡主題設定儲存到 localStorage', () => {
      // 設定並儲存極簡主題
      settingsPanel.state.settings.theme = 'minimal';
      
      // 呼叫儲存設定方法（會自動儲存到 localStorage）
      settingsPanel.saveSettings();

      // 從 localStorage 讀取
      const savedSettings = JSON.parse(localStorage.getItem('app-settings'));
      
      // 驗證
      expect(savedSettings.theme).toBe('minimal');
    });
  });

  describe('初始狀態測試', () => {
    test('如果初始設定為極簡主題，應該正確顯示', () => {
      // 使用極簡主題作為初始設定創建新實例
      const panelWithMinimal = new SettingsPanel({
        container: mockContainer,
        initialSettings: {
          theme: 'minimal'
        }
      });

      // 設定內容容器
      panelWithMinimal.elements.content = document.createElement('div');
      mockContainer.appendChild(panelWithMinimal.elements.content);

      // 渲染一般設定
      panelWithMinimal.renderTabContent('appearance');

      // 檢查下拉選單的選中狀態
      const themeSelect = mockContainer.querySelector('select[name="theme"]');
      expect(themeSelect.value).toBe('minimal');
      
      const minimalOption = themeSelect.querySelector('option[value="minimal"]');
      expect(minimalOption.selected).toBe(true);
    });
  });
});

describe('主題整合測試', () => {
  test('設定面板應該支援所有 THEME_CONFIG 中定義的主題', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const settingsPanel = new SettingsPanel({
      container: container
    });

    // 設定內容容器
    settingsPanel.elements.content = document.createElement('div');
    container.appendChild(settingsPanel.elements.content);

    // 渲染一般設定
    settingsPanel.renderTabContent('general');

    const themeSelect = container.querySelector('select[name="theme"]');
    const options = Array.from(themeSelect.querySelectorAll('option')).map(opt => opt.value);

    // 驗證所有主題都有對應的選項
    THEME_CONFIG.THEMES.forEach(theme => {
      expect(options).toContain(theme);
    });

    // 清理
    document.body.removeChild(container);
  });
});