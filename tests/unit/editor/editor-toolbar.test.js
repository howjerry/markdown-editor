/**
 * EditorToolbar 類別單元測試
 * 測試編輯器工具列和快捷鍵功能
 */

// 模擬依賴模組
const mockEditorManager = {
  on: jest.fn(),
  createNewNote: jest.fn(),
  openNote: jest.fn(),
  saveCurrentNote: jest.fn(),
  saveCurrentNoteAs: jest.fn(),
  exportNote: jest.fn(),
  undo: jest.fn(),
  redo: jest.fn(),
  cut: jest.fn(),
  copy: jest.fn(),
  paste: jest.fn(),
  selectAll: jest.fn(),
  formatText: jest.fn(),
  insertCodeBlock: jest.fn(),
  insertHeading: jest.fn(),
  insertLink: jest.fn(),
  insertImage: jest.fn(),
  insertTable: jest.fn(),
  insertList: jest.fn(),
  insertQuote: jest.fn(),
  togglePreview: jest.fn(),
  toggleSplitView: jest.fn(),
  toggleFullscreen: jest.fn(),
  toggleZenMode: jest.fn(),
  showSearchDialog: jest.fn(),
  showReplaceDialog: jest.fn(),
  showWordCount: jest.fn(),
  showSettings: jest.fn(),
  canUndo: jest.fn(() => true),
  canRedo: jest.fn(() => false),
  hasSelection: jest.fn(() => false),
  canPaste: jest.fn(() => true),
  getActiveFormats: jest.fn(() => [])
};

// 模擬 DOM 環境
const mockElement = {
  appendChild: jest.fn(),
  removeChild: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  classList: {
    add: jest.fn(),
    remove: jest.fn(),
    toggle: jest.fn(),
    contains: jest.fn()
  },
  setAttribute: jest.fn(),
  remove: jest.fn(),
  style: {},
  className: ''
};

// 建立 Jest spy 函式
const mockCreateElement = jest.fn(() => mockElement);
const mockMatchMedia = jest.fn(() => ({
  matches: false,
  addEventListener: jest.fn()
}));

// 建立其他全域 spy 函式
const mockDocAddEventListener = jest.fn();
const mockDocRemoveEventListener = jest.fn();
const mockWinAddEventListener = jest.fn();
const mockWinRemoveEventListener = jest.fn();

// 模擬全域物件
global.document = {
  addEventListener: mockDocAddEventListener,
  removeEventListener: mockDocRemoveEventListener,
  createElement: mockCreateElement
};

global.window = {
  addEventListener: mockWinAddEventListener,
  removeEventListener: mockWinRemoveEventListener,
  matchMedia: mockMatchMedia
};

// 模擬 performance
global.performance = {
  now: jest.fn(() => Date.now())
};

const EditorToolbar = require('../../../src/main/editor/editor-toolbar');

describe('EditorToolbar 類別測試', () => {
  let toolbar;
  let mockEmit;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // 重置模擬元素
    mockElement.appendChild.mockClear();
    mockElement.addEventListener.mockClear();
    mockElement.classList.toggle.mockClear();
    
    // 重置 DOM 模擬
    mockCreateElement.mockClear();
    mockMatchMedia.mockClear();
    mockDocAddEventListener.mockClear();
    mockDocRemoveEventListener.mockClear();
    mockWinAddEventListener.mockClear();
    mockWinRemoveEventListener.mockClear();
    
    toolbar = new EditorToolbar(mockEditorManager, {
      enabled: true,
      position: 'top',
      buttonGroups: ['file', 'edit']
    });
    
    // 模擬 emit 方法
    mockEmit = jest.fn();
    toolbar.emit = mockEmit;
  });

  afterEach(() => {
    if (toolbar) {
      toolbar.destroy();
    }
  });

  describe('建構函式', () => {
    test('應該正確初始化預設選項', () => {
      expect(toolbar.options.enabled).toBe(true);
      expect(toolbar.options.position).toBe('top');
      expect(toolbar.options.showLabels).toBe(false);
      expect(toolbar.options.showTooltips).toBe(true);
      expect(toolbar.options.enableShortcuts).toBe(true);
    });

    test('應該接受自訂選項', () => {
      const customToolbar = new EditorToolbar(mockEditorManager, {
        position: 'bottom',
        showLabels: true,
        theme: 'dark',
        compact: true
      });

      expect(customToolbar.options.position).toBe('bottom');
      expect(customToolbar.options.showLabels).toBe(true);
      expect(customToolbar.options.theme).toBe('dark');
      expect(customToolbar.options.compact).toBe(true);
      
      customToolbar.destroy();
    });

    test('沒有 EditorManager 應該拋出錯誤', () => {
      expect(() => {
        new EditorToolbar(null);
      }).toThrow('EditorManager 是必要的依賴');
    });

    test('應該初始化狀態變數', () => {
      expect(toolbar.isVisible).toBe(true);
      expect(toolbar.buttons).toBeInstanceOf(Map);
      expect(toolbar.shortcuts).toBeInstanceOf(Map);
      expect(toolbar.activeButtons).toBeInstanceOf(Set);
      expect(toolbar.disabledButtons).toBeInstanceOf(Set);
    });
  });

  describe('工具列結構', () => {
    test('應該建立工具列容器', () => {
      expect(toolbar.container).toBeDefined();
      expect(toolbar.toolbar).toBeDefined();
    });

    test('應該設定正確的 CSS 類別', () => {
      // EditorToolbar 使用 ElementUtils.createElement，在測試環境中會建立模擬元素
      expect(toolbar.container).toBeDefined();
      expect(toolbar.toolbar).toBeDefined();
      expect(toolbar.container.className).toContain('editor-toolbar-container');
      expect(toolbar.toolbar.className).toContain('editor-toolbar');
    });
  });

  describe('按鈕管理', () => {
    test('應該建立按鈕組', () => {
      expect(toolbar.buttonGroups.size).toBeGreaterThan(0);
      expect(toolbar.buttonGroups.has('file')).toBe(true);
      expect(toolbar.buttonGroups.has('edit')).toBe(true);
    });

    test('應該建立按鈕', () => {
      expect(toolbar.buttons.size).toBeGreaterThan(0);
      expect(toolbar.buttons.has('new')).toBe(true);
      expect(toolbar.buttons.has('save')).toBe(true);
      expect(toolbar.buttons.has('undo')).toBe(true);
    });

    test('_getButtonGroupConfig 應該返回正確配置', () => {
      const fileConfig = toolbar._getButtonGroupConfig('file');
      expect(fileConfig.label).toBe('檔案');
      expect(fileConfig.buttons).toBeInstanceOf(Array);
      expect(fileConfig.buttons.length).toBeGreaterThan(0);
      
      const editConfig = toolbar._getButtonGroupConfig('edit');
      expect(editConfig.label).toBe('編輯');
      expect(editConfig.buttons).toBeInstanceOf(Array);
    });

    test('addButton 應該添加自訂按鈕', () => {
      const config = {
        id: 'custom',
        action: 'custom:action',
        icon: 'icon-custom',
        label: '自訂'
      };
      
      // 先確保有 tools 群組
      toolbar.buttonGroups.set('tools', {
        name: 'tools',
        element: mockElement,
        buttons: []
      });
      
      toolbar.addButton(config, 'tools');
      
      expect(toolbar.buttons.has('custom')).toBe(true);
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('button-added'),
        expect.objectContaining({
          buttonId: 'custom',
          groupName: 'tools'
        })
      );
    });

    test('removeButton 應該移除按鈕', () => {
      // 先添加一個按鈕
      const mockButton = {
        id: 'test',
        element: mockElement,
        groupName: 'edit'
      };
      toolbar.buttons.set('test', mockButton);
      
      const mockGroup = {
        buttons: [mockButton]
      };
      toolbar.buttonGroups.set('edit', mockGroup);
      
      toolbar.removeButton('test');
      
      expect(toolbar.buttons.has('test')).toBe(false);
      expect(mockElement.remove).toHaveBeenCalled();
    });
  });

  describe('快捷鍵管理', () => {
    test('_getDefaultShortcuts 應該返回預設快捷鍵', () => {
      const shortcuts = toolbar._getDefaultShortcuts();
      expect(shortcuts['Ctrl+N']).toBe('file:new');
      expect(shortcuts['Ctrl+S']).toBe('file:save');
      expect(shortcuts['Ctrl+Z']).toBe('edit:undo');
      expect(shortcuts['Ctrl+C']).toBe('edit:copy');
    });

    test('registerShortcut 應該註冊新快捷鍵', () => {
      toolbar.registerShortcut('Ctrl+Shift+X', 'custom:action');
      
      expect(toolbar.shortcuts.has('ctrl+shift+x')).toBe(true);
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('shortcut-registered'),
        expect.objectContaining({
          shortcut: 'Ctrl+Shift+X',
          action: 'custom:action'
        })
      );
    });

    test('unregisterShortcut 應該移除快捷鍵', () => {
      // 先註冊一個快捷鍵
      toolbar.shortcuts.set('ctrl+t', { action: 'test:action' });
      
      toolbar.unregisterShortcut('Ctrl+T');
      
      expect(toolbar.shortcuts.has('ctrl+t')).toBe(false);
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('shortcut-unregistered'),
        expect.objectContaining({
          shortcut: 'Ctrl+T'
        })
      );
    });

    test('setShortcutsEnabled 應該切換快捷鍵狀態', () => {
      toolbar.setShortcutsEnabled(false);
      
      expect(toolbar.isShortcutsEnabled).toBe(false);
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('shortcuts-toggled'),
        expect.objectContaining({
          enabled: false
        })
      );
    });
  });

  describe('動作執行', () => {
    test('_executeFileAction 應該執行檔案動作', () => {
      toolbar._executeFileAction('new');
      expect(mockEditorManager.createNewNote).toHaveBeenCalled();
      
      toolbar._executeFileAction('save');
      expect(mockEditorManager.saveCurrentNote).toHaveBeenCalled();
      
      toolbar._executeFileAction('open');
      expect(mockEditorManager.openNote).toHaveBeenCalled();
    });

    test('_executeEditAction 應該執行編輯動作', () => {
      toolbar._executeEditAction('undo');
      expect(mockEditorManager.undo).toHaveBeenCalled();
      
      toolbar._executeEditAction('copy');
      expect(mockEditorManager.copy).toHaveBeenCalled();
      
      toolbar._executeEditAction('paste');
      expect(mockEditorManager.paste).toHaveBeenCalled();
    });

    test('_executeFormatAction 應該執行格式動作', () => {
      toolbar._executeFormatAction('bold');
      expect(mockEditorManager.formatText).toHaveBeenCalledWith('bold');
      
      toolbar._executeFormatAction('italic');
      expect(mockEditorManager.formatText).toHaveBeenCalledWith('italic');
      
      toolbar._executeFormatAction('codeBlock');
      expect(mockEditorManager.insertCodeBlock).toHaveBeenCalled();
    });

    test('_executeInsertAction 應該執行插入動作', () => {
      toolbar._executeInsertAction('heading');
      expect(mockEditorManager.insertHeading).toHaveBeenCalled();
      
      toolbar._executeInsertAction('link');
      expect(mockEditorManager.insertLink).toHaveBeenCalled();
      
      toolbar._executeInsertAction('table');
      expect(mockEditorManager.insertTable).toHaveBeenCalled();
    });

    test('_executeViewAction 應該執行檢視動作', () => {
      toolbar._executeViewAction('preview');
      expect(mockEditorManager.togglePreview).toHaveBeenCalled();
      
      toolbar._executeViewAction('fullscreen');
      expect(mockEditorManager.toggleFullscreen).toHaveBeenCalled();
      
      toolbar._executeViewAction('zen');
      expect(mockEditorManager.toggleZenMode).toHaveBeenCalled();
    });

    test('_executeToolsAction 應該執行工具動作', () => {
      toolbar._executeToolsAction('search');
      expect(mockEditorManager.showSearchDialog).toHaveBeenCalled();
      
      toolbar._executeToolsAction('wordCount');
      expect(mockEditorManager.showWordCount).toHaveBeenCalled();
      
      toolbar._executeToolsAction('settings');
      expect(mockEditorManager.showSettings).toHaveBeenCalled();
    });

    test('_executeAction 應該處理字串動作', () => {
      const spy = jest.spyOn(toolbar, '_executeFileAction');
      
      toolbar._executeAction('file:new', {});
      
      expect(spy).toHaveBeenCalledWith('new', {});
    });

    test('_executeAction 應該處理函式動作', () => {
      const actionFn = jest.fn();
      const context = { test: true };
      
      toolbar._executeAction(actionFn, context);
      
      expect(actionFn).toHaveBeenCalledWith(context);
    });
  });

  describe('狀態管理', () => {
    test('_updateButtonStates 應該更新按鈕狀態', () => {
      mockEditorManager.canUndo.mockReturnValue(true);
      mockEditorManager.canRedo.mockReturnValue(false);
      
      const spy = jest.spyOn(toolbar, '_updateButtonState');
      
      toolbar._updateButtonStates();
      
      expect(spy).toHaveBeenCalledWith('undo', true);
      expect(spy).toHaveBeenCalledWith('redo', false);
    });

    test('_setButtonActive 應該設定按鈕啟用狀態', () => {
      // 先建立一個測試按鈕
      const testButton = {
        element: mockElement,
        isActive: false
      };
      toolbar.buttons.set('test', testButton);
      
      toolbar._setButtonActive('test', true);
      
      expect(testButton.isActive).toBe(true);
      expect(toolbar.activeButtons.has('test')).toBe(true);
      expect(mockElement.classList.toggle).toHaveBeenCalledWith('active', true);
    });

    test('_updateButtonState 應該更新按鈕啟用/停用', () => {
      const testButton = {
        element: mockElement,
        isDisabled: false
      };
      toolbar.buttons.set('test', testButton);
      
      toolbar._updateButtonState('test', false);
      
      expect(testButton.isDisabled).toBe(true);
      expect(toolbar.disabledButtons.has('test')).toBe(true);
      expect(mockElement.disabled).toBe(true);
    });
  });

  describe('響應式處理', () => {
    test('_shouldShowButtonGroup 應該根據斷點決定顯示', () => {
      toolbar.currentBreakpoint = 'mobile';
      toolbar.options.hiddenOnMobile = ['format'];
      
      expect(toolbar._shouldShowButtonGroup('file')).toBe(true);
      expect(toolbar._shouldShowButtonGroup('format')).toBe(false);
    });

    test('_handleBreakpointChange 應該更新斷點', () => {
      const spy = jest.spyOn(toolbar, '_updateResponsiveLayout');
      
      toolbar.currentBreakpoint = 'desktop';
      toolbar._handleBreakpointChange();
      
      // 由於 matchMedia 模擬始終返回 false，斷點會保持不變
      expect(toolbar.currentBreakpoint).toBe('desktop');
    });
  });

  describe('工具提示', () => {
    test('_generateTooltip 應該生成基本工具提示', () => {
      const config = { id: 'test', label: '測試按鈕' };
      const tooltip = toolbar._generateTooltip(config);
      
      expect(tooltip).toBe('測試按鈕');
    });

    test('_generateTooltip 應該包含快捷鍵', () => {
      toolbar.options.showShortcutsInTooltips = true;
      toolbar.shortcuts.set('ctrl+s', {
        action: 'file:save',
        originalKey: 'Ctrl+S'
      });
      
      const config = { 
        id: 'save', 
        label: '儲存',
        action: 'file:save'
      };
      
      const tooltip = toolbar._generateTooltip(config);
      
      expect(tooltip).toBe('儲存 (Ctrl+S)');
    });

    test('_findShortcutForAction 應該找到對應快捷鍵', () => {
      toolbar.shortcuts.set('ctrl+n', {
        action: 'file:new',
        originalKey: 'Ctrl+N'
      });
      
      const shortcut = toolbar._findShortcutForAction('file:new');
      
      expect(shortcut).toBeDefined();
      expect(shortcut.originalKey).toBe('Ctrl+N');
    });
  });

  describe('統計功能', () => {
    test('_updateMostUsedButton 應該更新最常用按鈕', () => {
      toolbar.stats.buttonUsage.set('save', 5);
      toolbar.stats.buttonUsage.set('copy', 3);
      toolbar.stats.buttonUsage.set('paste', 7);
      
      toolbar._updateMostUsedButton();
      
      expect(toolbar.stats.mostUsedButton).toBe('paste');
    });

    test('_updateMostUsedShortcut 應該更新最常用快捷鍵', () => {
      toolbar.stats.shortcutUsage.set('ctrl+s', 8);
      toolbar.stats.shortcutUsage.set('ctrl+c', 5);
      toolbar.stats.shortcutUsage.set('ctrl+v', 12);
      
      toolbar._updateMostUsedShortcut();
      
      expect(toolbar.stats.mostUsedShortcut).toBe('ctrl+v');
    });

    test('getStats 應該返回完整統計資訊', () => {
      const stats = toolbar.getStats();
      
      expect(stats.totalButtons).toBe(toolbar.buttons.size);
      expect(stats.totalShortcuts).toBe(toolbar.shortcuts.size);
      expect(stats.isVisible).toBe(toolbar.isVisible);
      expect(stats.shortcutsEnabled).toBe(toolbar.isShortcutsEnabled);
      expect(stats.currentBreakpoint).toBe(toolbar.currentBreakpoint);
    });
  });

  describe('顯示/隱藏', () => {
    test('show 應該顯示工具列', () => {
      toolbar.hide(); // 先隱藏
      toolbar.show();
      
      expect(toolbar.isVisible).toBe(true);
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('toolbar-shown'),
        expect.objectContaining({
          timestamp: expect.any(Number)
        })
      );
    });

    test('hide 應該隱藏工具列', () => {
      toolbar.hide();
      
      expect(toolbar.isVisible).toBe(false);
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('toolbar-hidden'),
        expect.objectContaining({
          timestamp: expect.any(Number)
        })
      );
    });

    test('toggle 應該切換工具列顯示', () => {
      const initialVisible = toolbar.isVisible;
      toolbar.toggle();
      
      expect(toolbar.isVisible).toBe(!initialVisible);
    });
  });

  describe('主題管理', () => {
    test('setTheme 應該設定主題', () => {
      toolbar.setTheme('dark');
      
      expect(toolbar.currentTheme).toBe('dark');
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('theme-changed'),
        expect.objectContaining({
          theme: 'dark'
        })
      );
    });
  });

  describe('事件處理', () => {
    test('_handleContentChange 應該更新按鈕狀態', () => {
      const spy = jest.spyOn(toolbar, '_updateButtonStates');
      
      toolbar._handleContentChange({ content: 'test' });
      
      expect(spy).toHaveBeenCalled();
    });

    test('_handleSelectionChange 應該更新格式按鈕', () => {
      const spy = jest.spyOn(toolbar, '_updateFormatButtons');
      const selection = { start: 0, end: 5 };
      
      toolbar._handleSelectionChange({ selection });
      
      expect(spy).toHaveBeenCalledWith(selection);
    });

    test('_handleModeChange 應該更新模式按鈕', () => {
      const spy = jest.spyOn(toolbar, '_updateModeButtons');
      
      toolbar._handleModeChange({ mode: 'preview' });
      
      expect(spy).toHaveBeenCalledWith('preview');
    });
  });

  describe('選項更新', () => {
    test('updateOptions 應該更新選項', () => {
      const newOptions = {
        theme: 'dark',
        showLabels: true,
        compact: true
      };
      
      toolbar.updateOptions(newOptions);
      
      expect(toolbar.options.theme).toBe('dark');
      expect(toolbar.options.showLabels).toBe(true);
      expect(toolbar.options.compact).toBe(true);
    });
  });

  describe('輔助方法', () => {
    test('getElement 應該返回工具列容器', () => {
      const element = toolbar.getElement();
      expect(element).toBe(toolbar.container);
    });

    test('_applyToolbarStyles 應該應用樣式', () => {
      toolbar._applyToolbarStyles();
      
      expect(toolbar.toolbar.style.display).toBe('flex');
      expect(toolbar.toolbar.style.alignItems).toBe('center');
    });
  });

  describe('銷毀', () => {
    test('destroy 應該清理所有資源', () => {
      const removeAllListenersSpy = jest.spyOn(toolbar, 'removeAllListeners');
      
      toolbar.destroy();
      
      expect(removeAllListenersSpy).toHaveBeenCalled();
      expect(toolbar.buttons.size).toBe(0);
      expect(toolbar.shortcuts.size).toBe(0);
      expect(toolbar.buttonGroups.size).toBe(0);
    });
  });
});