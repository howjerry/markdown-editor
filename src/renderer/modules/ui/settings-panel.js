/**
 * ---
 * status: "Completed"
 * next_task: "建立下一個UI組件"
 * documentation_status: "Completed"
 * documentation_next_task: "建立使用者介面整合文件"
 * testing_hook: "Completed"
 * git_commit_hook: "Pending"
 * ---
 * 
 * SettingsPanel 組件
 * 提供應用程式設定管理功能，包括主題、編輯器、自動儲存、匯出等設定
 */

/**
 * 設定面板類別
 * 管理應用程式的各種設定選項和偏好設定
 */
class SettingsPanel {
  /**
   * 建構函式
   * @param {Object} options - 設定選項
   * @param {string} options.container - 容器選擇器或元素
   * @param {Object} options.initialSettings - 初始設定值
   * @param {Function} options.onSettingsChange - 設定變更回調函式
   * @param {string} options.theme - 主題模式 ('light', 'dark', 'auto')
   * @param {boolean} options.showAdvanced - 是否顯示進階設定
   */
  constructor(options = {}) {
    this.options = {
      container: null,
      initialSettings: {},
      onSettingsChange: null,
      theme: 'light',
      showAdvanced: false,
      exportFormats: ['json', 'markdown', 'html'],
      ...options
    };

    // 狀態管理
    this.state = {
      isVisible: false,
      currentTab: 'general',
      settings: {
        // 一般設定
        theme: 'light',
        language: 'zh-TW',
        fontSize: 14,
        fontFamily: 'Inter',
        
        // 編輯器設定
        editorFontSize: 14,
        editorFontFamily: 'Monaco',
        lineHeight: 1.6,
        tabSize: 2,
        wordWrap: true,
        showLineNumbers: true,
        syntaxHighlighting: true,
        vim模式: false,
        
        // 自動儲存設定
        autoSave: true,
        autoSaveInterval: 30,
        backupEnabled: true,
        backupInterval: 300,
        
        // 檢視設定
        showPreview: true,
        previewSync: true,
        showMinimap: false,
        showSidebar: true,
        compactMode: false,
        
        // 匯出設定
        defaultExportFormat: 'markdown',
        includeMetadata: true,
        exportLocation: 'downloads',
        
        // 隱私設定
        analyticsEnabled: false,
        crashReporting: true,
        updateCheck: true,
        
        ...options.initialSettings
      },
      pendingChanges: {},
      isDirty: false
    };

    // DOM 元素
    this.elements = {};
    
    // 事件處理器
    this.eventHandlers = new Map();
    
    // 設定驗證規則
    this.validationRules = this.setupValidationRules();
    
    // 初始化
    this.init();
  }

  /**
   * 初始化設定面板
   */
  init() {
    this.createElements();
    this.setupEventListeners();
    this.loadSettings();
    this.render();
  }

  /**
   * 建立 DOM 元素
   */
  createElements() {
    // 主容器
    this.elements.container = this.createElement('div', {
      className: 'settings-panel',
      'data-theme': this.options.theme
    });

    // 標題列
    this.elements.header = this.createElement('div', {
      className: 'settings-header'
    });

    // 標題
    this.elements.title = this.createElement('h2', {
      className: 'settings-title',
      textContent: '設定'
    });

    // 關閉按鈕
    this.elements.closeBtn = this.createElement('button', {
      className: 'settings-close-btn',
      innerHTML: '×',
      'aria-label': '關閉設定面板',
      title: '關閉設定面板'
    });

    // 標籤導航
    this.elements.tabs = this.createElement('div', {
      className: 'settings-tabs'
    });

    this.createTabs();

    // 內容區域
    this.elements.content = this.createElement('div', {
      className: 'settings-content'
    });

    // 底部按鈕
    this.elements.footer = this.createElement('div', {
      className: 'settings-footer'
    });

    this.createFooterButtons();

    // 組裝結構
    this.elements.header.append(this.elements.title, this.elements.closeBtn);
    this.elements.container.append(
      this.elements.header,
      this.elements.tabs,
      this.elements.content,
      this.elements.footer
    );

    // 添加到指定容器
    if (this.options.container) {
      const container = typeof this.options.container === 'string' 
        ? document.querySelector(this.options.container)
        : this.options.container;
      if (container) {
        container.appendChild(this.elements.container);
      }
    }
  }

  /**
   * 建立標籤導航
   */
  createTabs() {
    const tabs = [
      { id: 'general', label: '一般', icon: '⚙️' },
      { id: 'editor', label: '編輯器', icon: '📝' },
      { id: 'appearance', label: '外觀', icon: '🎨' },
      { id: 'export', label: '匯出', icon: '📤' },
      { id: 'advanced', label: '進階', icon: '🔧' }
    ];

    tabs.forEach(tab => {
      const tabElement = this.createElement('button', {
        className: `settings-tab ${tab.id === 'general' ? 'active' : ''}`,
        'data-tab': tab.id,
        innerHTML: `
          <span class="tab-icon">${tab.icon}</span>
          <span class="tab-label">${tab.label}</span>
        `
      });

      this.elements.tabs.appendChild(tabElement);
    });
  }

  /**
   * 建立底部按鈕
   */
  createFooterButtons() {
    // 重置按鈕
    this.elements.resetBtn = this.createElement('button', {
      className: 'settings-btn settings-btn-secondary',
      textContent: '重置為預設'
    });

    // 匯出設定按鈕
    this.elements.exportBtn = this.createElement('button', {
      className: 'settings-btn settings-btn-secondary',
      textContent: '匯出設定'
    });

    // 匯入設定按鈕
    this.elements.importBtn = this.createElement('button', {
      className: 'settings-btn settings-btn-secondary',
      textContent: '匯入設定'
    });

    // 套用按鈕
    this.elements.applyBtn = this.createElement('button', {
      className: 'settings-btn settings-btn-primary',
      textContent: '套用',
      disabled: true
    });

    this.elements.footer.append(
      this.elements.resetBtn,
      this.elements.exportBtn,
      this.elements.importBtn,
      this.elements.applyBtn
    );
  }

  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    // 關閉按鈕
    this.elements.closeBtn.addEventListener('click', () => {
      this.hide();
    });

    // 標籤切換
    this.elements.tabs.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-tab]');
      if (tab) {
        this.switchTab(tab.dataset.tab);
      }
    });

    // 底部按鈕
    this.elements.resetBtn.addEventListener('click', () => {
      this.resetToDefaults();
    });

    this.elements.exportBtn.addEventListener('click', () => {
      this.exportSettings();
    });

    this.elements.importBtn.addEventListener('click', () => {
      this.importSettings();
    });

    this.elements.applyBtn.addEventListener('click', () => {
      this.applySettings();
    });

    // 鍵盤快捷鍵
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.state.isVisible) {
        this.hide();
      }
    });

    // 設定變更監聽
    this.elements.content.addEventListener('change', (e) => {
      this.handleSettingChange(e);
    });

    this.elements.content.addEventListener('input', (e) => {
      this.handleSettingChange(e);
    });
  }

  /**
   * 載入設定
   */
  loadSettings() {
    try {
      const savedSettings = localStorage.getItem('markdownEditorSettings');
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        this.state.settings = { ...this.state.settings, ...parsed };
      }
    } catch (error) {
      console.error('載入設定失敗:', error);
    }
  }

  /**
   * 儲存設定
   */
  saveSettings() {
    try {
      localStorage.setItem('markdownEditorSettings', JSON.stringify(this.state.settings));
      this.state.isDirty = false;
      this.state.pendingChanges = {};
      this.updateApplyButton();
      
      // 觸發設定變更回調
      if (this.options.onSettingsChange) {
        this.options.onSettingsChange(this.state.settings);
      }
      
      this.emit('settings-changed', { settings: this.state.settings });
    } catch (error) {
      console.error('儲存設定失敗:', error);
    }
  }

  /**
   * 渲染設定面板
   */
  render() {
    this.renderTabContent();
    this.updateApplyButton();
  }

  /**
   * 渲染標籤內容
   */
  renderTabContent() {
    const { currentTab } = this.state;
    
    this.elements.content.innerHTML = '';
    
    switch (currentTab) {
      case 'general':
        this.renderGeneralSettings();
        break;
      case 'editor':
        this.renderEditorSettings();
        break;
      case 'appearance':
        this.renderAppearanceSettings();
        break;
      case 'export':
        this.renderExportSettings();
        break;
      case 'advanced':
        this.renderAdvancedSettings();
        break;
    }
  }

  /**
   * 渲染一般設定
   */
  renderGeneralSettings() {
    const section = this.createElement('div', {
      className: 'settings-section'
    });

    section.innerHTML = `
      <h3>語言和地區</h3>
      <div class="setting-group">
        <label for="language">介面語言</label>
        <select id="language" name="language" value="${this.state.settings.language}">
          <option value="zh-TW">繁體中文</option>
          <option value="zh-CN">简体中文</option>
          <option value="en">English</option>
          <option value="ja">日本語</option>
        </select>
      </div>

      <h3>自動儲存</h3>
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="autoSave" ${this.state.settings.autoSave ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          啟用自動儲存
        </label>
      </div>
      
      <div class="setting-group ${!this.state.settings.autoSave ? 'disabled' : ''}">
        <label for="autoSaveInterval">自動儲存間隔 (秒)</label>
        <input type="number" id="autoSaveInterval" name="autoSaveInterval" 
               value="${this.state.settings.autoSaveInterval}" min="5" max="300">
      </div>

      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="backupEnabled" ${this.state.settings.backupEnabled ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          啟用自動備份
        </label>
      </div>

      <h3>更新和診斷</h3>
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="updateCheck" ${this.state.settings.updateCheck ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          自動檢查更新
        </label>
      </div>
      
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="crashReporting" ${this.state.settings.crashReporting ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          啟用錯誤回報
        </label>
      </div>
    `;

    this.elements.content.appendChild(section);
  }

  /**
   * 渲染編輯器設定
   */
  renderEditorSettings() {
    const section = this.createElement('div', {
      className: 'settings-section'
    });

    section.innerHTML = `
      <h3>字型設定</h3>
      <div class="setting-group">
        <label for="editorFontFamily">編輯器字型</label>
        <select id="editorFontFamily" name="editorFontFamily">
          <option value="Monaco" ${this.state.settings.editorFontFamily === 'Monaco' ? 'selected' : ''}>Monaco</option>
          <option value="Consolas" ${this.state.settings.editorFontFamily === 'Consolas' ? 'selected' : ''}>Consolas</option>
          <option value="Source Code Pro" ${this.state.settings.editorFontFamily === 'Source Code Pro' ? 'selected' : ''}>Source Code Pro</option>
          <option value="Fira Code" ${this.state.settings.editorFontFamily === 'Fira Code' ? 'selected' : ''}>Fira Code</option>
        </select>
      </div>
      
      <div class="setting-group">
        <label for="editorFontSize">編輯器字型大小</label>
        <input type="range" id="editorFontSize" name="editorFontSize" 
               value="${this.state.settings.editorFontSize}" min="10" max="24" step="1">
        <span class="range-value">${this.state.settings.editorFontSize}px</span>
      </div>
      
      <div class="setting-group">
        <label for="lineHeight">行高</label>
        <input type="range" id="lineHeight" name="lineHeight" 
               value="${this.state.settings.lineHeight}" min="1.2" max="2.0" step="0.1">
        <span class="range-value">${this.state.settings.lineHeight}</span>
      </div>

      <h3>編輯行為</h3>
      <div class="setting-group">
        <label for="tabSize">Tab 大小</label>
        <select id="tabSize" name="tabSize">
          <option value="2" ${this.state.settings.tabSize === 2 ? 'selected' : ''}>2 空格</option>
          <option value="4" ${this.state.settings.tabSize === 4 ? 'selected' : ''}>4 空格</option>
          <option value="8" ${this.state.settings.tabSize === 8 ? 'selected' : ''}>8 空格</option>
        </select>
      </div>
      
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="wordWrap" ${this.state.settings.wordWrap ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          自動換行
        </label>
      </div>
      
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="showLineNumbers" ${this.state.settings.showLineNumbers ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          顯示行號
        </label>
      </div>
      
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="syntaxHighlighting" ${this.state.settings.syntaxHighlighting ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          語法高亮
        </label>
      </div>
      
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="vim模式" ${this.state.settings.vim模式 ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          Vim 模式 (實驗性)
        </label>
      </div>
    `;

    this.elements.content.appendChild(section);
    this.setupRangeInputs();
  }

  /**
   * 渲染外觀設定
   */
  renderAppearanceSettings() {
    const section = this.createElement('div', {
      className: 'settings-section'
    });

    section.innerHTML = `
      <h3>主題</h3>
      <div class="setting-group">
        <label for="theme">外觀主題</label>
        <select id="theme" name="theme">
          <option value="light" ${this.state.settings.theme === 'light' ? 'selected' : ''}>淺色主題</option>
          <option value="dark" ${this.state.settings.theme === 'dark' ? 'selected' : ''}>深色主題</option>
          <option value="auto" ${this.state.settings.theme === 'auto' ? 'selected' : ''}>跟隨系統</option>
          <option value="minimal" ${this.state.settings.theme === 'minimal' ? 'selected' : ''}>極簡主題</option>
        </select>
      </div>

      <h3>介面設定</h3>
      <div class="setting-group">
        <label for="fontSize">介面字型大小</label>
        <input type="range" id="fontSize" name="fontSize" 
               value="${this.state.settings.fontSize}" min="12" max="18" step="1">
        <span class="range-value">${this.state.settings.fontSize}px</span>
      </div>
      
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="compactMode" ${this.state.settings.compactMode ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          緊湊模式
        </label>
      </div>

      <h3>版面配置</h3>
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="showSidebar" ${this.state.settings.showSidebar ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          顯示側邊欄
        </label>
      </div>
      
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="showPreview" ${this.state.settings.showPreview ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          顯示預覽面板
        </label>
      </div>
      
      <div class="setting-group ${!this.state.settings.showPreview ? 'disabled' : ''}">
        <label class="checkbox-label">
          <input type="checkbox" name="previewSync" ${this.state.settings.previewSync ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          預覽同步滾動
        </label>
      </div>
      
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="showMinimap" ${this.state.settings.showMinimap ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          顯示小地圖
        </label>
      </div>
    `;

    this.elements.content.appendChild(section);
    this.setupRangeInputs();
  }

  /**
   * 渲染匯出設定
   */
  renderExportSettings() {
    const section = this.createElement('div', {
      className: 'settings-section'
    });

    section.innerHTML = `
      <h3>預設匯出設定</h3>
      <div class="setting-group">
        <label for="defaultExportFormat">預設匯出格式</label>
        <select id="defaultExportFormat" name="defaultExportFormat">
          <option value="markdown" ${this.state.settings.defaultExportFormat === 'markdown' ? 'selected' : ''}>Markdown (.md)</option>
          <option value="html" ${this.state.settings.defaultExportFormat === 'html' ? 'selected' : ''}>HTML (.html)</option>
          <option value="pdf" ${this.state.settings.defaultExportFormat === 'pdf' ? 'selected' : ''}>PDF (.pdf)</option>
          <option value="json" ${this.state.settings.defaultExportFormat === 'json' ? 'selected' : ''}>JSON (.json)</option>
        </select>
      </div>
      
      <div class="setting-group">
        <label for="exportLocation">預設匯出位置</label>
        <select id="exportLocation" name="exportLocation">
          <option value="downloads" ${this.state.settings.exportLocation === 'downloads' ? 'selected' : ''}>下載資料夾</option>
          <option value="desktop" ${this.state.settings.exportLocation === 'desktop' ? 'selected' : ''}>桌面</option>
          <option value="documents" ${this.state.settings.exportLocation === 'documents' ? 'selected' : ''}>文件資料夾</option>
          <option value="custom" ${this.state.settings.exportLocation === 'custom' ? 'selected' : ''}>自訂位置</option>
        </select>
      </div>

      <h3>匯出選項</h3>
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="includeMetadata" ${this.state.settings.includeMetadata ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          包含筆記元資料
        </label>
      </div>

      <h3>快速動作</h3>
      <div class="setting-group">
        <button type="button" class="settings-btn settings-btn-secondary" id="exportAllNotes">
          匯出所有筆記
        </button>
        <button type="button" class="settings-btn settings-btn-secondary" id="exportCurrentNote">
          匯出當前筆記
        </button>
      </div>
    `;

    this.elements.content.appendChild(section);
    
    // 設定快速動作按鈕事件
    this.elements.content.querySelector('#exportAllNotes')?.addEventListener('click', () => {
      this.emit('export-all-notes');
    });
    
    this.elements.content.querySelector('#exportCurrentNote')?.addEventListener('click', () => {
      this.emit('export-current-note');
    });
  }

  /**
   * 渲染進階設定
   */
  renderAdvancedSettings() {
    const section = this.createElement('div', {
      className: 'settings-section'
    });

    section.innerHTML = `
      <h3>隱私設定</h3>
      <div class="setting-group">
        <label class="checkbox-label">
          <input type="checkbox" name="analyticsEnabled" ${this.state.settings.analyticsEnabled ? 'checked' : ''}>
          <span class="checkbox-custom"></span>
          啟用使用情況分析
        </label>
        <p class="setting-description">幫助我們改善產品體驗，不會收集個人資料</p>
      </div>

      <h3>開發者選項</h3>
      <div class="setting-group">
        <button type="button" class="settings-btn settings-btn-secondary" id="clearCache">
          清除快取
        </button>
        <button type="button" class="settings-btn settings-btn-secondary" id="resetDatabase">
          重置資料庫
        </button>
      </div>
      
      <div class="setting-group">
        <button type="button" class="settings-btn settings-btn-secondary" id="showDebugInfo">
          顯示除錯資訊
        </button>
      </div>

      <h3>資料管理</h3>
      <div class="setting-group">
        <button type="button" class="settings-btn settings-btn-secondary" id="backupData">
          手動備份資料
        </button>
        <button type="button" class="settings-btn settings-btn-secondary" id="restoreData">
          還原資料
        </button>
      </div>
    `;

    this.elements.content.appendChild(section);
    
    // 設定進階功能按鈕事件
    this.setupAdvancedButtons();
  }

  /**
   * 設定滑桿輸入控制
   */
  setupRangeInputs() {
    const rangeInputs = this.elements.content.querySelectorAll('input[type="range"]');
    rangeInputs.forEach(input => {
      const valueSpan = input.nextElementSibling;
      if (valueSpan && valueSpan.classList.contains('range-value')) {
        input.addEventListener('input', () => {
          valueSpan.textContent = input.value + (input.name.includes('Size') ? 'px' : '');
        });
      }
    });
  }

  /**
   * 設定進階功能按鈕
   */
  setupAdvancedButtons() {
    const buttons = {
      '#clearCache': () => this.clearCache(),
      '#resetDatabase': () => this.resetDatabase(),
      '#showDebugInfo': () => this.showDebugInfo(),
      '#backupData': () => this.backupData(),
      '#restoreData': () => this.restoreData()
    };

    Object.entries(buttons).forEach(([selector, handler]) => {
      const button = this.elements.content.querySelector(selector);
      if (button) {
        button.addEventListener('click', handler);
      }
    });
  }

  /**
   * 切換標籤
   * @param {string} tabId - 標籤 ID
   */
  switchTab(tabId) {
    if (this.state.currentTab === tabId) return;

    // 更新標籤狀態
    this.elements.tabs.querySelectorAll('.settings-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tab === tabId);
    });

    this.state.currentTab = tabId;
    this.renderTabContent();
  }

  /**
   * 處理設定變更
   * @param {Event} event - 變更事件
   */
  handleSettingChange(event) {
    const { name, value, type, checked } = event.target;
    if (!name) return;

    const newValue = type === 'checkbox' ? checked : 
                     type === 'number' || type === 'range' ? Number(value) : value;

    // 暫存變更
    this.state.pendingChanges[name] = newValue;
    this.state.isDirty = true;
    this.updateApplyButton();

    // 即時套用部分設定
    if (this.shouldApplyImmediately(name)) {
      this.applyImmediateSetting(name, newValue);
    }
  }

  /**
   * 檢查是否應該立即套用設定
   * @param {string} settingName - 設定名稱
   * @returns {boolean}
   */
  shouldApplyImmediately(settingName) {
    const immediateSettings = ['theme', 'fontSize', 'compactMode'];
    return immediateSettings.includes(settingName);
  }

  /**
   * 立即套用設定
   * @param {string} name - 設定名稱
   * @param {*} value - 設定值
   */
  applyImmediateSetting(name, value) {
    this.state.settings[name] = value;
    
    switch (name) {
      case 'theme':
        this.applyTheme(value);
        break;
      case 'fontSize':
        this.applyFontSize(value);
        break;
      case 'compactMode':
        this.applyCompactMode(value);
        break;
    }
  }

  /**
   * 套用主題
   * @param {string} theme - 主題名稱 ('light', 'dark', 'auto', 'minimal')
   */
  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    this.elements.container.setAttribute('data-theme', theme);
  }

  /**
   * 套用字型大小
   * @param {number} fontSize - 字型大小
   */
  applyFontSize(fontSize) {
    document.documentElement.style.setProperty('--font-size-base', `${fontSize}px`);
  }

  /**
   * 套用緊湊模式
   * @param {boolean} compact - 是否啟用緊湊模式
   */
  applyCompactMode(compact) {
    document.documentElement.classList.toggle('compact-mode', compact);
  }

  /**
   * 套用所有設定
   */
  applySettings() {
    // 合併暫存變更
    Object.assign(this.state.settings, this.state.pendingChanges);
    
    // 儲存到 localStorage
    this.saveSettings();
    
    // 套用所有設定
    this.applyAllSettings();
    
    this.emit('settings-applied', { settings: this.state.settings });
  }

  /**
   * 套用所有設定
   */
  applyAllSettings() {
    const { settings } = this.state;
    
    // 套用主題
    this.applyTheme(settings.theme);
    
    // 套用字型大小
    this.applyFontSize(settings.fontSize);
    
    // 套用緊湊模式
    this.applyCompactMode(settings.compactMode);
    
    // 觸發其他設定變更事件
    this.emit('editor-settings-changed', {
      fontFamily: settings.editorFontFamily,
      fontSize: settings.editorFontSize,
      lineHeight: settings.lineHeight,
      tabSize: settings.tabSize,
      wordWrap: settings.wordWrap,
      showLineNumbers: settings.showLineNumbers,
      syntaxHighlighting: settings.syntaxHighlighting,
      vimMode: settings.vim模式
    });
  }

  /**
   * 重置為預設值
   */
  resetToDefaults() {
    if (!confirm('確定要重置所有設定為預設值嗎？此操作無法復原。')) {
      return;
    }

    // 重置為預設設定
    this.state.settings = {
      theme: 'light',
      language: 'zh-TW',
      fontSize: 14,
      fontFamily: 'Inter',
      editorFontSize: 14,
      editorFontFamily: 'Monaco',
      lineHeight: 1.6,
      tabSize: 2,
      wordWrap: true,
      showLineNumbers: true,
      syntaxHighlighting: true,
      vim模式: false,
      autoSave: true,
      autoSaveInterval: 30,
      backupEnabled: true,
      backupInterval: 300,
      showPreview: true,
      previewSync: true,
      showMinimap: false,
      showSidebar: true,
      compactMode: false,
      defaultExportFormat: 'markdown',
      includeMetadata: true,
      exportLocation: 'downloads',
      analyticsEnabled: false,
      crashReporting: true,
      updateCheck: true
    };

    this.state.pendingChanges = {};
    this.state.isDirty = true;
    
    this.render();
    this.applyAllSettings();
    this.saveSettings();
  }

  /**
   * 匯出設定
   */
  exportSettings() {
    const settingsData = {
      version: '1.0',
      timestamp: new Date().toISOString(),
      settings: this.state.settings
    };

    const blob = new Blob([JSON.stringify(settingsData, null, 2)], {
      type: 'application/json'
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `markdown-editor-settings-${Date.now()}.json`;
    a.click();

    URL.revokeObjectURL(url);
  }

  /**
   * 匯入設定
   */
  importSettings() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';

    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target.result);
          
          if (data.settings) {
            this.state.settings = { ...this.state.settings, ...data.settings };
            this.state.isDirty = true;
            this.render();
            this.applyAllSettings();
            this.saveSettings();
            
            alert('設定匯入成功！');
          } else {
            throw new Error('無效的設定檔格式');
          }
        } catch (error) {
          console.error('匯入設定失敗:', error);
          alert('匯入設定失敗：檔案格式無效');
        }
      };

      reader.readAsText(file);
    });

    input.click();
  }

  /**
   * 清除快取
   */
  clearCache() {
    if (confirm('確定要清除所有快取嗎？')) {
      // 清除相關快取
      localStorage.removeItem('markdownEditorCache');
      sessionStorage.clear();
      
      alert('快取已清除');
      this.emit('cache-cleared');
    }
  }

  /**
   * 重置資料庫
   */
  resetDatabase() {
    if (confirm('警告：此操作將刪除所有筆記和設定！確定要繼續嗎？')) {
      if (confirm('最後確認：您確定要重置資料庫嗎？此操作無法復原！')) {
        this.emit('database-reset-requested');
      }
    }
  }

  /**
   * 顯示除錯資訊
   */
  showDebugInfo() {
    const debugInfo = {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      cookieEnabled: navigator.cookieEnabled,
      onlineStatus: navigator.onLine,
      screenResolution: `${screen.width}x${screen.height}`,
      windowSize: `${window.innerWidth}x${window.innerHeight}`,
      localStorage: this.getLocalStorageInfo(),
      settings: this.state.settings
    };

    console.log('Debug Info:', debugInfo);
    this.emit('debug-info-shown', { debugInfo });
  }

  /**
   * 獲取 localStorage 資訊
   */
  getLocalStorageInfo() {
    try {
      const info = {};
      const length = localStorage.length || 0;
      for (let i = 0; i < length; i++) {
        const key = localStorage.key(i);
        const value = localStorage.getItem(key);
        if (key && value) {
          info[key] = value.length;
        }
      }
      return info;
    } catch (error) {
      return { error: error.message };
    }
  }

  /**
   * 備份資料
   */
  backupData() {
    this.emit('backup-data-requested');
  }

  /**
   * 還原資料
   */
  restoreData() {
    this.emit('restore-data-requested');
  }

  /**
   * 更新套用按鈕狀態
   */
  updateApplyButton() {
    this.elements.applyBtn.disabled = !this.state.isDirty;
    this.elements.applyBtn.textContent = this.state.isDirty ? '套用變更' : '套用';
  }

  /**
   * 設定驗證規則
   */
  setupValidationRules() {
    return {
      fontSize: { min: 12, max: 18 },
      editorFontSize: { min: 10, max: 24 },
      lineHeight: { min: 1.2, max: 2.0 },
      tabSize: { values: [2, 4, 8] },
      autoSaveInterval: { min: 5, max: 300 }
    };
  }

  /**
   * 驗證設定值
   * @param {string} name - 設定名稱
   * @param {*} value - 設定值
   * @returns {boolean}
   */
  validateSetting(name, value) {
    const rule = this.validationRules[name];
    if (!rule) return true;

    if (rule.min !== undefined && value < rule.min) return false;
    if (rule.max !== undefined && value > rule.max) return false;
    if (rule.values && !rule.values.includes(value)) return false;

    return true;
  }

  /**
   * 顯示設定面板
   */
  show() {
    this.state.isVisible = true;
    this.elements.container.classList.add('visible');
    this.emit('panel-shown');
  }

  /**
   * 隱藏設定面板
   */
  hide() {
    if (this.state.isDirty) {
      if (confirm('您有未儲存的變更，確定要關閉嗎？')) {
        this.discardChanges();
      } else {
        return;
      }
    }

    this.state.isVisible = false;
    this.elements.container.classList.remove('visible');
    this.emit('panel-hidden');
  }

  /**
   * 捨棄變更
   */
  discardChanges() {
    this.state.pendingChanges = {};
    this.state.isDirty = false;
    this.updateApplyButton();
    this.render();
  }

  /**
   * 切換顯示/隱藏
   */
  toggle() {
    if (this.state.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * 獲取當前設定
   * @returns {Object}
   */
  getSettings() {
    return { ...this.state.settings };
  }

  /**
   * 更新設定
   * @param {Object} newSettings - 新設定
   */
  updateSettings(newSettings) {
    Object.assign(this.state.settings, newSettings);
    this.saveSettings();
    this.render();
  }

  /**
   * 創建 DOM 元素
   * @param {string} tag - 標籤名稱
   * @param {Object} attributes - 屬性
   * @returns {HTMLElement}
   */
  createElement(tag, attributes = {}) {
    const element = document.createElement(tag);
    
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === 'className') {
        element.className = value;
      } else if (key === 'textContent' || key === 'innerHTML') {
        element[key] = value;
      } else {
        element.setAttribute(key, value);
      }
    });
    
    return element;
  }

  /**
   * 事件發射器
   * @param {string} eventName - 事件名稱
   * @param {*} data - 事件資料
   */
  emit(eventName, data = {}) {
    const event = new CustomEvent(eventName, { detail: data });
    this.elements.container.dispatchEvent(event);
  }

  /**
   * 事件監聽器
   * @param {string} eventName - 事件名稱
   * @param {Function} handler - 處理函式
   */
  on(eventName, handler) {
    this.elements.container.addEventListener(eventName, handler);
    this.eventHandlers.set(eventName, handler);
  }

  /**
   * 移除事件監聽器
   * @param {string} eventName - 事件名稱
   * @param {Function} handler - 處理函式
   */
  off(eventName, handler) {
    this.elements.container.removeEventListener(eventName, handler);
    this.eventHandlers.delete(eventName);
  }

  /**
   * 銷毀設定面板
   */
  destroy() {
    try {
      // 清理事件監聽器
      this.eventHandlers.forEach((handler, eventName) => {
        this.elements.container.removeEventListener(eventName, handler);
      });
      this.eventHandlers.clear();

      // 移除 DOM 元素
      if (this.elements.container && this.elements.container.parentNode) {
        this.elements.container.parentNode.removeChild(this.elements.container);
      }

      // 清理狀態
      this.state = {};
      this.elements = {};
    } catch (error) {
      console.error('銷毀 SettingsPanel 時發生錯誤:', error);
    }
  }
}

// 匯出模組
export default SettingsPanel;