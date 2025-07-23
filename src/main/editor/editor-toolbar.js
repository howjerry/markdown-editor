/*
---
task_id: "2.5.5"
status: "Completed"
next_task: "2.6.1"
documentation_status: "Completed"
documentation_next_task: "2.6.1"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * EditorToolbar 類別
 * 負責編輯器工具列和快捷鍵管理
 * 提供豐富的編輯功能和自訂快捷鍵支援
 */

const path = require('path');
const EventEmitter = require('events');

// 導入共享模組
const { 
  EDITOR_CONFIG,
  KEYBOARD_CONFIG,
  TOOLBAR_CONFIG,
  EVENTS
} = require(path.join(__dirname, '../../shared/constants'));
const { 
  StringUtils,
  KeyboardUtils,
  ElementUtils
} = require(path.join(__dirname, '../../shared/utils'));

class EditorToolbar extends EventEmitter {
  constructor(editorManager, options = {}) {
    super();
    
    if (!editorManager) {
      throw new Error('EditorManager 是必要的依賴');
    }
    
    this.editorManager = editorManager;
    
    this.options = {
      // 工具列配置
      enabled: true,                    // 啟用工具列
      position: 'top',                  // 工具列位置：'top', 'bottom', 'floating'
      theme: 'default',                 // 工具列主題
      showLabels: false,                // 顯示按鈕標籤
      showTooltips: true,               // 顯示工具提示
      compact: false,                   // 緊湊模式
      
      // 按鈕組配置
      buttonGroups: [
        'file',           // 檔案操作
        'edit',           // 編輯操作
        'format',         // 格式化
        'insert',         // 插入元素
        'view',           // 檢視選項
        'tools'           // 工具
      ],
      
      // 快捷鍵配置
      enableShortcuts: true,            // 啟用快捷鍵
      customShortcuts: {},              // 自訂快捷鍵
      showShortcutsInTooltips: true,    // 在工具提示中顯示快捷鍵
      
      // 響應式配置
      responsive: true,                 // 響應式設計
      mobileOptimized: true,            // 行動裝置最佳化
      hiddenOnMobile: ['format'],       // 在行動裝置上隱藏的按鈕組
      
      ...options
    };
    
    // 狀態管理
    this.isVisible = this.options.enabled;
    this.currentTheme = this.options.theme;
    this.activeButtons = new Set();
    this.disabledButtons = new Set();
    
    // DOM 元素
    this.container = null;
    this.toolbar = null;
    this.buttonGroups = new Map();
    this.buttons = new Map();
    
    // 快捷鍵管理
    this.shortcuts = new Map();
    this.shortcutListeners = new Map();
    this.isShortcutsEnabled = this.options.enableShortcuts;
    
    // 響應式管理
    this.mediaQueries = new Map();
    this.currentBreakpoint = 'desktop';
    
    // 統計資訊
    this.stats = {
      buttonsClicked: 0,
      shortcutsUsed: 0,
      mostUsedButton: null,
      mostUsedShortcut: null,
      lastInteraction: null,
      buttonUsage: new Map(),
      shortcutUsage: new Map()
    };
    
    // 初始化
    this._initialize();
    
    console.log('EditorToolbar 初始化完成');
  }

  /**
   * 初始化工具列
   */
  async _initialize() {
    try {
      // 建立工具列結構
      this._createToolbarStructure();
      
      // 設定按鈕組
      this._setupButtonGroups();
      
      // 設定快捷鍵
      this._setupShortcuts();
      
      // 設定響應式處理
      this._setupResponsive();
      
      // 設定事件監聽器
      this._setupEventListeners();
      
      // 初始化狀態
      this._updateToolbarState();
      
      this.emit(EVENTS.EDITOR.READY);
      
    } catch (error) {
      console.error('EditorToolbar 初始化失敗:', error);
      this.emit(EVENTS.EDITOR.ERROR, error);
    }
  }

  /**
   * 建立工具列結構
   */
  _createToolbarStructure() {
    // 建立主容器
    this.container = ElementUtils.createElement('div', {
      className: `editor-toolbar-container ${this.options.theme}`,
      id: 'editor-toolbar-container'
    });
    
    // 建立工具列
    this.toolbar = ElementUtils.createElement('div', {
      className: `editor-toolbar ${this.options.position}`,
      role: 'toolbar',
      'aria-label': '編輯器工具列'
    });
    
    // 設定工具列樣式
    this._applyToolbarStyles();
    
    this.container.appendChild(this.toolbar);
    
    console.log('工具列結構已建立');
  }

  /**
   * 設定按鈕組
   */
  _setupButtonGroups() {
    this.options.buttonGroups.forEach(groupName => {
      if (this._shouldShowButtonGroup(groupName)) {
        const group = this._createButtonGroup(groupName);
        this.buttonGroups.set(groupName, group);
        this.toolbar.appendChild(group.element);
      }
    });
    
    console.log(`已設定 ${this.buttonGroups.size} 個按鈕組`);
  }

  /**
   * 建立按鈕組
   * @param {string} groupName - 按鈕組名稱
   * @returns {Object} 按鈕組物件
   */
  _createButtonGroup(groupName) {
    const groupConfig = this._getButtonGroupConfig(groupName);
    
    const groupElement = ElementUtils.createElement('div', {
      className: `toolbar-group toolbar-group-${groupName}`,
      'data-group': groupName
    });
    
    const buttons = [];
    
    groupConfig.buttons.forEach(buttonConfig => {
      const button = this._createButton(buttonConfig, groupName);
      buttons.push(button);
      groupElement.appendChild(button.element);
    });
    
    return {
      name: groupName,
      element: groupElement,
      buttons,
      config: groupConfig
    };
  }

  /**
   * 建立按鈕
   * @param {Object} config - 按鈕配置
   * @param {string} groupName - 所屬按鈕組
   * @returns {Object} 按鈕物件
   */
  _createButton(config, groupName) {
    const buttonElement = ElementUtils.createElement('button', {
      className: `toolbar-button toolbar-button-${config.id}`,
      type: 'button',
      'data-action': config.action,
      'data-group': groupName,
      'aria-label': config.label,
      title: this._generateTooltip(config)
    });
    
    // 添加圖示
    if (config.icon) {
      const iconElement = ElementUtils.createElement('span', {
        className: `toolbar-icon ${config.icon}`,
        'aria-hidden': 'true'
      });
      buttonElement.appendChild(iconElement);
    }
    
    // 添加標籤
    if (this.options.showLabels && config.label) {
      const labelElement = ElementUtils.createElement('span', {
        className: 'toolbar-label',
        textContent: config.label
      });
      buttonElement.appendChild(labelElement);
    }
    
    // 設定事件處理
    buttonElement.addEventListener('click', (event) => {
      this._handleButtonClick(config, event);
    });
    
    const button = {
      id: config.id,
      element: buttonElement,
      config,
      groupName,
      isActive: false,
      isDisabled: false
    };
    
    this.buttons.set(config.id, button);
    
    return button;
  }

  /**
   * 設定快捷鍵
   */
  _setupShortcuts() {
    if (!this.isShortcutsEnabled) {
      return;
    }
    
    // 載入預設快捷鍵
    const defaultShortcuts = this._getDefaultShortcuts();
    
    // 合併自訂快捷鍵
    const allShortcuts = {
      ...defaultShortcuts,
      ...this.options.customShortcuts
    };
    
    // 註冊快捷鍵
    Object.entries(allShortcuts).forEach(([key, action]) => {
      this._registerShortcut(key, action);
    });
    
    // 設定全域快捷鍵監聽器
    this._setupGlobalShortcutListener();
    
    console.log(`已註冊 ${this.shortcuts.size} 個快捷鍵`);
  }

  /**
   * 註冊快捷鍵
   * @param {string} key - 快捷鍵組合
   * @param {string|Function} action - 動作或回呼函式
   */
  _registerShortcut(key, action) {
    const normalizedKey = KeyboardUtils.normalizeShortcut(key);
    
    this.shortcuts.set(normalizedKey, {
      key: normalizedKey,
      originalKey: key,
      action,
      enabled: true,
      usage: 0
    });
  }

  /**
   * 設定全域快捷鍵監聽器
   */
  _setupGlobalShortcutListener() {
    const handleKeyDown = (event) => {
      if (!this.isShortcutsEnabled) return;
      
      const shortcutKey = KeyboardUtils.getShortcutKey(event);
      const shortcut = this.shortcuts.get(shortcutKey);
      
      if (shortcut && shortcut.enabled) {
        event.preventDefault();
        event.stopPropagation();
        
        this._executeShortcut(shortcut, event);
      }
    };
    
    document.addEventListener('keydown', handleKeyDown, true);
    this.shortcutListeners.set('global', handleKeyDown);
  }

  /**
   * 設定響應式處理
   */
  _setupResponsive() {
    if (!this.options.responsive) {
      return;
    }
    
    // 檢查是否在瀏覽器環境中
    if (typeof window === 'undefined' || !window.matchMedia) {
      console.warn('響應式功能需要瀏覽器環境支援');
      return;
    }
    
    // 設定媒體查詢
    const breakpoints = {
      mobile: '(max-width: 768px)',
      tablet: '(min-width: 769px) and (max-width: 1024px)',
      desktop: '(min-width: 1025px)'
    };
    
    Object.entries(breakpoints).forEach(([name, query]) => {
      const mediaQuery = window.matchMedia(query);
      this.mediaQueries.set(name, mediaQuery);
      
      mediaQuery.addEventListener('change', () => {
        this._handleBreakpointChange();
      });
    });
    
    // 初始檢查
    this._handleBreakpointChange();
  }

  /**
   * 設定事件監聽器
   */
  _setupEventListeners() {
    // 監聽編輯器狀態變化
    this.editorManager.on('content-changed', this._handleContentChange.bind(this));
    this.editorManager.on('selection-changed', this._handleSelectionChange.bind(this));
    this.editorManager.on('mode-changed', this._handleModeChange.bind(this));
    
    // 監聽視窗事件
    window.addEventListener('resize', this._handleWindowResize.bind(this));
    window.addEventListener('blur', this._handleWindowBlur.bind(this));
    window.addEventListener('focus', this._handleWindowFocus.bind(this));
  }

  // ================ 按鈕組配置 ================

  /**
   * 取得按鈕組配置
   * @param {string} groupName - 按鈕組名稱
   * @returns {Object} 按鈕組配置
   */
  _getButtonGroupConfig(groupName) {
    const configs = {
      file: {
        label: '檔案',
        buttons: [
          { id: 'new', action: 'file:new', icon: 'icon-file-new', label: '新增' },
          { id: 'open', action: 'file:open', icon: 'icon-file-open', label: '開啟' },
          { id: 'save', action: 'file:save', icon: 'icon-file-save', label: '儲存' },
          { id: 'export', action: 'file:export', icon: 'icon-file-export', label: '匯出' }
        ]
      },
      
      edit: {
        label: '編輯',
        buttons: [
          { id: 'undo', action: 'edit:undo', icon: 'icon-undo', label: '復原' },
          { id: 'redo', action: 'edit:redo', icon: 'icon-redo', label: '重做' },
          { id: 'cut', action: 'edit:cut', icon: 'icon-cut', label: '剪下' },
          { id: 'copy', action: 'edit:copy', icon: 'icon-copy', label: '複製' },
          { id: 'paste', action: 'edit:paste', icon: 'icon-paste', label: '貼上' },
          { id: 'selectAll', action: 'edit:selectAll', icon: 'icon-select-all', label: '全選' }
        ]
      },
      
      format: {
        label: '格式',
        buttons: [
          { id: 'bold', action: 'format:bold', icon: 'icon-bold', label: '粗體' },
          { id: 'italic', action: 'format:italic', icon: 'icon-italic', label: '斜體' },
          { id: 'strikethrough', action: 'format:strikethrough', icon: 'icon-strikethrough', label: '刪除線' },
          { id: 'code', action: 'format:code', icon: 'icon-code', label: '行內程式碼' },
          { id: 'codeBlock', action: 'format:codeBlock', icon: 'icon-code-block', label: '程式碼區塊' }
        ]
      },
      
      insert: {
        label: '插入',
        buttons: [
          { id: 'heading', action: 'insert:heading', icon: 'icon-heading', label: '標題' },
          { id: 'link', action: 'insert:link', icon: 'icon-link', label: '連結' },
          { id: 'image', action: 'insert:image', icon: 'icon-image', label: '圖片' },
          { id: 'table', action: 'insert:table', icon: 'icon-table', label: '表格' },
          { id: 'list', action: 'insert:list', icon: 'icon-list', label: '清單' },
          { id: 'quote', action: 'insert:quote', icon: 'icon-quote', label: '引用' }
        ]
      },
      
      view: {
        label: '檢視',
        buttons: [
          { id: 'preview', action: 'view:preview', icon: 'icon-preview', label: '預覽' },
          { id: 'split', action: 'view:split', icon: 'icon-split', label: '分割檢視' },
          { id: 'fullscreen', action: 'view:fullscreen', icon: 'icon-fullscreen', label: '全螢幕' },
          { id: 'zen', action: 'view:zen', icon: 'icon-zen', label: '專注模式' }
        ]
      },
      
      tools: {
        label: '工具',
        buttons: [
          { id: 'search', action: 'tools:search', icon: 'icon-search', label: '搜尋' },
          { id: 'replace', action: 'tools:replace', icon: 'icon-replace', label: '取代' },
          { id: 'wordCount', action: 'tools:wordCount', icon: 'icon-word-count', label: '字數統計' },
          { id: 'settings', action: 'tools:settings', icon: 'icon-settings', label: '設定' }
        ]
      }
    };
    
    return configs[groupName] || { label: groupName, buttons: [] };
  }

  /**
   * 取得預設快捷鍵
   * @returns {Object} 預設快捷鍵映射
   */
  _getDefaultShortcuts() {
    return {
      // 檔案操作
      'Ctrl+N': 'file:new',
      'Ctrl+O': 'file:open',
      'Ctrl+S': 'file:save',
      'Ctrl+Shift+S': 'file:saveAs',
      'Ctrl+E': 'file:export',
      
      // 編輯操作
      'Ctrl+Z': 'edit:undo',
      'Ctrl+Y': 'edit:redo',
      'Ctrl+Shift+Z': 'edit:redo',
      'Ctrl+X': 'edit:cut',
      'Ctrl+C': 'edit:copy',
      'Ctrl+V': 'edit:paste',
      'Ctrl+A': 'edit:selectAll',
      
      // 格式化
      'Ctrl+B': 'format:bold',
      'Ctrl+I': 'format:italic',
      'Ctrl+Shift+S': 'format:strikethrough',
      'Ctrl+`': 'format:code',
      'Ctrl+Shift+`': 'format:codeBlock',
      
      // 插入
      'Ctrl+H': 'insert:heading',
      'Ctrl+K': 'insert:link',
      'Ctrl+Shift+I': 'insert:image',
      'Ctrl+Shift+T': 'insert:table',
      'Ctrl+L': 'insert:list',
      'Ctrl+Shift+Q': 'insert:quote',
      
      // 檢視
      'Ctrl+Shift+P': 'view:preview',
      'Ctrl+Shift+D': 'view:split',
      'F11': 'view:fullscreen',
      'Ctrl+Shift+Z': 'view:zen',
      
      // 工具
      'Ctrl+F': 'tools:search',
      'Ctrl+R': 'tools:replace',
      'Ctrl+Shift+W': 'tools:wordCount',
      'Ctrl+,': 'tools:settings'
    };
  }

  // ================ 事件處理 ================

  /**
   * 處理按鈕點擊
   * @param {Object} config - 按鈕配置
   * @param {Event} event - 點擊事件
   */
  _handleButtonClick(config, event) {
    if (this.disabledButtons.has(config.id)) {
      return;
    }
    
    try {
      // 更新統計
      this.stats.buttonsClicked++;
      this.stats.lastInteraction = Date.now();
      
      const usage = this.stats.buttonUsage.get(config.id) || 0;
      this.stats.buttonUsage.set(config.id, usage + 1);
      
      // 更新最常用按鈕
      this._updateMostUsedButton();
      
      // 執行動作
      this._executeAction(config.action, { source: 'button', config, event });
      
      // 觸發事件
      this.emit(EVENTS.EDITOR.BUTTON_CLICKED, {
        buttonId: config.id,
        action: config.action,
        timestamp: Date.now()
      });
      
      console.log(`按鈕點擊: ${config.id} (${config.action})`);
      
    } catch (error) {
      console.error('按鈕點擊處理失敗:', error);
      this.emit(EVENTS.EDITOR.ERROR, error);
    }
  }

  /**
   * 執行快捷鍵
   * @param {Object} shortcut - 快捷鍵物件
   * @param {Event} event - 鍵盤事件
   */
  _executeShortcut(shortcut, event) {
    try {
      // 更新統計
      this.stats.shortcutsUsed++;
      this.stats.lastInteraction = Date.now();
      shortcut.usage++;
      
      const usage = this.stats.shortcutUsage.get(shortcut.key) || 0;
      this.stats.shortcutUsage.set(shortcut.key, usage + 1);
      
      // 更新最常用快捷鍵
      this._updateMostUsedShortcut();
      
      // 執行動作
      this._executeAction(shortcut.action, { source: 'shortcut', shortcut, event });
      
      // 觸發事件
      this.emit(EVENTS.EDITOR.SHORTCUT_USED, {
        shortcut: shortcut.key,
        action: shortcut.action,
        timestamp: Date.now()
      });
      
      console.log(`快捷鍵使用: ${shortcut.key} (${shortcut.action})`);
      
    } catch (error) {
      console.error('快捷鍵執行失敗:', error);
      this.emit(EVENTS.EDITOR.ERROR, error);
    }
  }

  /**
   * 執行動作
   * @param {string|Function} action - 動作或回呼函式
   * @param {Object} context - 執行上下文
   */
  _executeAction(action, context) {
    if (typeof action === 'function') {
      action.call(this, context);
      return;
    }
    
    if (typeof action === 'string') {
      const [category, command] = action.split(':');
      
      switch (category) {
        case 'file':
          this._executeFileAction(command, context);
          break;
        case 'edit':
          this._executeEditAction(command, context);
          break;
        case 'format':
          this._executeFormatAction(command, context);
          break;
        case 'insert':
          this._executeInsertAction(command, context);
          break;
        case 'view':
          this._executeViewAction(command, context);
          break;
        case 'tools':
          this._executeToolsAction(command, context);
          break;
        default:
          console.warn(`未知的動作類別: ${category}`);
      }
    }
  }

  /**
   * 執行檔案動作
   * @param {string} command - 命令
   * @param {Object} context - 上下文
   */
  _executeFileAction(command, context) {
    switch (command) {
      case 'new':
        this.editorManager.createNewNote();
        break;
      case 'open':
        this.editorManager.openNote();
        break;
      case 'save':
        this.editorManager.saveCurrentNote();
        break;
      case 'saveAs':
        this.editorManager.saveCurrentNoteAs();
        break;
      case 'export':
        this.editorManager.exportNote();
        break;
      default:
        console.warn(`未知的檔案命令: ${command}`);
    }
  }

  /**
   * 執行編輯動作
   * @param {string} command - 命令
   * @param {Object} context - 上下文
   */
  _executeEditAction(command, context) {
    switch (command) {
      case 'undo':
        this.editorManager.undo();
        break;
      case 'redo':
        this.editorManager.redo();
        break;
      case 'cut':
        this.editorManager.cut();
        break;
      case 'copy':
        this.editorManager.copy();
        break;
      case 'paste':
        this.editorManager.paste();
        break;
      case 'selectAll':
        this.editorManager.selectAll();
        break;
      default:
        console.warn(`未知的編輯命令: ${command}`);
    }
  }

  /**
   * 執行格式動作
   * @param {string} command - 命令
   * @param {Object} context - 上下文
   */
  _executeFormatAction(command, context) {
    switch (command) {
      case 'bold':
        this.editorManager.formatText('bold');
        break;
      case 'italic':
        this.editorManager.formatText('italic');
        break;
      case 'strikethrough':
        this.editorManager.formatText('strikethrough');
        break;
      case 'code':
        this.editorManager.formatText('code');
        break;
      case 'codeBlock':
        this.editorManager.insertCodeBlock();
        break;
      default:
        console.warn(`未知的格式命令: ${command}`);
    }
  }

  /**
   * 執行插入動作
   * @param {string} command - 命令
   * @param {Object} context - 上下文
   */
  _executeInsertAction(command, context) {
    switch (command) {
      case 'heading':
        this.editorManager.insertHeading();
        break;
      case 'link':
        this.editorManager.insertLink();
        break;
      case 'image':
        this.editorManager.insertImage();
        break;
      case 'table':
        this.editorManager.insertTable();
        break;
      case 'list':
        this.editorManager.insertList();
        break;
      case 'quote':
        this.editorManager.insertQuote();
        break;
      default:
        console.warn(`未知的插入命令: ${command}`);
    }
  }

  /**
   * 執行檢視動作
   * @param {string} command - 命令
   * @param {Object} context - 上下文
   */
  _executeViewAction(command, context) {
    switch (command) {
      case 'preview':
        this.editorManager.togglePreview();
        break;
      case 'split':
        this.editorManager.toggleSplitView();
        break;
      case 'fullscreen':
        this.editorManager.toggleFullscreen();
        break;
      case 'zen':
        this.editorManager.toggleZenMode();
        break;
      default:
        console.warn(`未知的檢視命令: ${command}`);
    }
  }

  /**
   * 執行工具動作
   * @param {string} command - 命令
   * @param {Object} context - 上下文
   */
  _executeToolsAction(command, context) {
    switch (command) {
      case 'search':
        this.editorManager.showSearchDialog();
        break;
      case 'replace':
        this.editorManager.showReplaceDialog();
        break;
      case 'wordCount':
        this.editorManager.showWordCount();
        break;
      case 'settings':
        this.editorManager.showSettings();
        break;
      default:
        console.warn(`未知的工具命令: ${command}`);
    }
  }

  // ================ 狀態管理 ================

  /**
   * 處理內容變化
   * @param {Object} data - 變化資料
   */
  _handleContentChange(data) {
    this._updateButtonStates();
  }

  /**
   * 處理選擇變化
   * @param {Object} data - 選擇資料
   */
  _handleSelectionChange(data) {
    this._updateFormatButtons(data.selection);
  }

  /**
   * 處理模式變化
   * @param {Object} data - 模式資料
   */
  _handleModeChange(data) {
    this._updateModeButtons(data.mode);
  }

  /**
   * 處理斷點變化
   */
  _handleBreakpointChange() {
    let newBreakpoint = 'desktop';
    
    for (const [name, mediaQuery] of this.mediaQueries) {
      if (mediaQuery.matches) {
        newBreakpoint = name;
        break;
      }
    }
    
    if (newBreakpoint !== this.currentBreakpoint) {
      this.currentBreakpoint = newBreakpoint;
      this._updateResponsiveLayout();
    }
  }

  /**
   * 更新按鈕狀態
   */
  _updateButtonStates() {
    // 更新復原/重做按鈕
    this._updateButtonState('undo', this.editorManager.canUndo());
    this._updateButtonState('redo', this.editorManager.canRedo());
    
    // 更新剪下/複製按鈕
    const hasSelection = this.editorManager.hasSelection();
    this._updateButtonState('cut', hasSelection);
    this._updateButtonState('copy', hasSelection);
    
    // 更新貼上按鈕
    this._updateButtonState('paste', this.editorManager.canPaste());
  }

  /**
   * 更新格式按鈕
   * @param {Object} selection - 選擇物件
   */
  _updateFormatButtons(selection) {
    if (!selection) return;
    
    const formats = this.editorManager.getActiveFormats(selection);
    
    this._setButtonActive('bold', formats.includes('bold'));
    this._setButtonActive('italic', formats.includes('italic'));
    this._setButtonActive('strikethrough', formats.includes('strikethrough'));
    this._setButtonActive('code', formats.includes('code'));
  }

  /**
   * 更新模式按鈕
   * @param {string} mode - 當前模式
   */
  _updateModeButtons(mode) {
    this._setButtonActive('preview', mode === 'preview');
    this._setButtonActive('split', mode === 'split');
    this._setButtonActive('zen', mode === 'zen');
  }

  /**
   * 更新工具列狀態
   */
  _updateToolbarState() {
    if (this.toolbar) {
      this.toolbar.classList.toggle('hidden', !this.isVisible);
      this.toolbar.classList.toggle('compact', this.options.compact);
      this.toolbar.setAttribute('data-theme', this.currentTheme);
      this.toolbar.setAttribute('data-breakpoint', this.currentBreakpoint);
    }
  }

  // ================ 輔助方法 ================

  /**
   * 生成工具提示
   * @param {Object} config - 按鈕配置
   * @returns {string} 工具提示文字
   */
  _generateTooltip(config) {
    let tooltip = config.label || config.id;
    
    if (this.options.showShortcutsInTooltips) {
      const shortcut = this._findShortcutForAction(config.action);
      if (shortcut) {
        tooltip += ` (${shortcut.originalKey})`;
      }
    }
    
    return tooltip;
  }

  /**
   * 尋找動作的快捷鍵
   * @param {string} action - 動作
   * @returns {Object|null} 快捷鍵物件
   */
  _findShortcutForAction(action) {
    for (const shortcut of this.shortcuts.values()) {
      if (shortcut.action === action) {
        return shortcut;
      }
    }
    return null;
  }

  /**
   * 檢查是否應該顯示按鈕組
   * @param {string} groupName - 按鈕組名稱
   * @returns {boolean} 是否顯示
   */
  _shouldShowButtonGroup(groupName) {
    if (this.currentBreakpoint === 'mobile' && 
        this.options.hiddenOnMobile.includes(groupName)) {
      return false;
    }
    
    return true;
  }

  /**
   * 應用工具列樣式
   */
  _applyToolbarStyles() {
    const styles = {
      position: this.options.position === 'floating' ? 'absolute' : 'relative',
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      padding: this.options.compact ? '4px 8px' : '8px 12px',
      backgroundColor: 'var(--toolbar-bg, #f8f9fa)',
      borderBottom: this.options.position === 'top' ? '1px solid var(--toolbar-border, #e9ecef)' : 'none',
      borderTop: this.options.position === 'bottom' ? '1px solid var(--toolbar-border, #e9ecef)' : 'none'
    };
    
    Object.assign(this.toolbar.style, styles);
  }

  /**
   * 更新響應式佈局
   */
  _updateResponsiveLayout() {
    this.buttonGroups.forEach((group, groupName) => {
      const shouldShow = this._shouldShowButtonGroup(groupName);
      group.element.style.display = shouldShow ? 'flex' : 'none';
    });
    
    this._updateToolbarState();
    
    this.emit(EVENTS.EDITOR.BREAKPOINT_CHANGED, {
      breakpoint: this.currentBreakpoint,
      timestamp: Date.now()
    });
  }

  /**
   * 更新按鈕狀態
   * @param {string} buttonId - 按鈕 ID
   * @param {boolean} enabled - 是否啟用
   */
  _updateButtonState(buttonId, enabled) {
    const button = this.buttons.get(buttonId);
    if (button) {
      button.element.disabled = !enabled;
      button.isDisabled = !enabled;
      
      if (enabled) {
        this.disabledButtons.delete(buttonId);
      } else {
        this.disabledButtons.add(buttonId);
      }
    }
  }

  /**
   * 設定按鈕啟用狀態
   * @param {string} buttonId - 按鈕 ID
   * @param {boolean} active - 是否啟用
   */
  _setButtonActive(buttonId, active) {
    const button = this.buttons.get(buttonId);
    if (button) {
      button.element.classList.toggle('active', active);
      button.isActive = active;
      
      if (active) {
        this.activeButtons.add(buttonId);
      } else {
        this.activeButtons.delete(buttonId);
      }
    }
  }

  /**
   * 更新最常用按鈕
   */
  _updateMostUsedButton() {
    let maxUsage = 0;
    let mostUsed = null;
    
    for (const [buttonId, usage] of this.stats.buttonUsage) {
      if (usage > maxUsage) {
        maxUsage = usage;
        mostUsed = buttonId;
      }
    }
    
    this.stats.mostUsedButton = mostUsed;
  }

  /**
   * 更新最常用快捷鍵
   */
  _updateMostUsedShortcut() {
    let maxUsage = 0;
    let mostUsed = null;
    
    for (const [shortcut, usage] of this.stats.shortcutUsage) {
      if (usage > maxUsage) {
        maxUsage = usage;
        mostUsed = shortcut;
      }
    }
    
    this.stats.mostUsedShortcut = mostUsed;
  }

  // ================ 公用方法 ================

  /**
   * 顯示工具列
   */
  show() {
    this.isVisible = true;
    this._updateToolbarState();
    
    this.emit(EVENTS.EDITOR.TOOLBAR_SHOWN, {
      timestamp: Date.now()
    });
  }

  /**
   * 隱藏工具列
   */
  hide() {
    this.isVisible = false;
    this._updateToolbarState();
    
    this.emit(EVENTS.EDITOR.TOOLBAR_HIDDEN, {
      timestamp: Date.now()
    });
  }

  /**
   * 切換工具列顯示
   */
  toggle() {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * 設定主題
   * @param {string} theme - 主題名稱
   */
  setTheme(theme) {
    this.currentTheme = theme;
    this.container.className = this.container.className.replace(/theme-\w+/, `theme-${theme}`);
    this._updateToolbarState();
    
    this.emit(EVENTS.EDITOR.THEME_CHANGED, {
      theme,
      timestamp: Date.now()
    });
  }

  /**
   * 添加自訂按鈕
   * @param {Object} config - 按鈕配置
   * @param {string} groupName - 按鈕組名稱
   */
  addButton(config, groupName = 'tools') {
    const group = this.buttonGroups.get(groupName);
    if (!group) {
      console.warn(`按鈕組不存在: ${groupName}`);
      return;
    }
    
    const button = this._createButton(config, groupName);
    group.buttons.push(button);
    group.element.appendChild(button.element);
    
    this.emit(EVENTS.EDITOR.BUTTON_ADDED, {
      buttonId: config.id,
      groupName,
      timestamp: Date.now()
    });
  }

  /**
   * 移除按鈕
   * @param {string} buttonId - 按鈕 ID
   */
  removeButton(buttonId) {
    const button = this.buttons.get(buttonId);
    if (!button) {
      console.warn(`按鈕不存在: ${buttonId}`);
      return;
    }
    
    // 從按鈕組移除
    const group = this.buttonGroups.get(button.groupName);
    if (group) {
      const index = group.buttons.findIndex(b => b.id === buttonId);
      if (index !== -1) {
        group.buttons.splice(index, 1);
      }
    }
    
    // 從 DOM 移除
    button.element.remove();
    
    // 從映射移除
    this.buttons.delete(buttonId);
    this.activeButtons.delete(buttonId);
    this.disabledButtons.delete(buttonId);
    
    this.emit(EVENTS.EDITOR.BUTTON_REMOVED, {
      buttonId,
      timestamp: Date.now()
    });
  }

  /**
   * 註冊自訂快捷鍵
   * @param {string} key - 快捷鍵組合
   * @param {string|Function} action - 動作或回呼函式
   */
  registerShortcut(key, action) {
    this._registerShortcut(key, action);
    
    this.emit(EVENTS.EDITOR.SHORTCUT_REGISTERED, {
      shortcut: key,
      action,
      timestamp: Date.now()
    });
  }

  /**
   * 移除快捷鍵
   * @param {string} key - 快捷鍵組合
   */
  unregisterShortcut(key) {
    const normalizedKey = KeyboardUtils.normalizeShortcut(key);
    const removed = this.shortcuts.delete(normalizedKey);
    
    if (removed) {
      this.emit(EVENTS.EDITOR.SHORTCUT_UNREGISTERED, {
        shortcut: key,
        timestamp: Date.now()
      });
    }
  }

  /**
   * 啟用/停用快捷鍵
   * @param {boolean} enabled - 是否啟用
   */
  setShortcutsEnabled(enabled) {
    this.isShortcutsEnabled = enabled;
    
    this.emit(EVENTS.EDITOR.SHORTCUTS_TOGGLED, {
      enabled,
      timestamp: Date.now()
    });
  }

  /**
   * 取得工具列元素
   * @returns {HTMLElement} 工具列容器
   */
  getElement() {
    return this.container;
  }

  /**
   * 取得統計資訊
   * @returns {Object} 統計資訊
   */
  getStats() {
    return {
      ...this.stats,
      totalButtons: this.buttons.size,
      totalShortcuts: this.shortcuts.size,
      activeButtons: Array.from(this.activeButtons),
      disabledButtons: Array.from(this.disabledButtons),
      currentBreakpoint: this.currentBreakpoint,
      isVisible: this.isVisible,
      shortcutsEnabled: this.isShortcutsEnabled
    };
  }

  /**
   * 更新選項
   * @param {Object} newOptions - 新選項
   */
  updateOptions(newOptions) {
    this.options = { ...this.options, ...newOptions };
    
    // 重新初始化相關功能
    if (newOptions.buttonGroups) {
      this._setupButtonGroups();
    }
    
    if (newOptions.customShortcuts) {
      this._setupShortcuts();
    }
    
    if (newOptions.theme) {
      this.setTheme(newOptions.theme);
    }
    
    this._updateToolbarState();
    
    console.log('EditorToolbar 選項已更新');
  }

  /**
   * 銷毀工具列
   */
  destroy() {
    // 移除事件監聽器
    this.removeAllListeners();
    
    // 移除快捷鍵監聽器
    this.shortcutListeners.forEach((listener, type) => {
      if (type === 'global') {
        document.removeEventListener('keydown', listener, true);
      }
    });
    
    // 移除視窗事件監聽器
    window.removeEventListener('resize', this._handleWindowResize);
    window.removeEventListener('blur', this._handleWindowBlur);
    window.removeEventListener('focus', this._handleWindowFocus);
    
    // 清理 DOM
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
    }
    
    // 清理資料
    this.buttons.clear();
    this.buttonGroups.clear();
    this.shortcuts.clear();
    this.shortcutListeners.clear();
    this.mediaQueries.clear();
    this.activeButtons.clear();
    this.disabledButtons.clear();
    
    console.log('EditorToolbar 已銷毀');
  }
}

module.exports = EditorToolbar;