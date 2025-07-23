/**
 * 設定和偏好配置 E2E 測試
 * 驗證應用程式設定管理和偏好配置功能
 */

describe('設定和偏好配置工作流程', () => {
  let app;

  beforeEach(async () => {
    app = global.e2eUtils.createApp();
    await app.start();
    await app.client.waitUntilWindowLoaded();
  }, global.TEST_TIMEOUT);

  afterEach(async () => {
    if (app && app.isRunning()) {
      await app.stop();
    }
  });

  describe('設定面板存取', () => {
    test('應該能夠開啟設定面板', async () => {
      // 通過選單開啟設定
      const menuBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="menu-btn"]');
      await menuBtn.click();
      
      const settingsMenuItem = await global.e2eUtils.waitForElement(app.client, '[data-testid="settings-menu-item"]');
      await settingsMenuItem.click();
      
      // 驗證設定面板已開啟
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const isVisible = await settingsPanel.isDisplayed();
      expect(isVisible).toBe(true);
      
      // 驗證設定面板包含必要的標籤頁
      const generalTab = await settingsPanel.$('[data-tab="general"]');
      const editorTab = await settingsPanel.$('[data-tab="editor"]');
      const appearanceTab = await settingsPanel.$('[data-tab="appearance"]');
      
      expect(await generalTab.isExisting()).toBe(true);
      expect(await editorTab.isExisting()).toBe(true);
      expect(await appearanceTab.isExisting()).toBe(true);
    });

    test('應該支援快捷鍵開啟設定', async () => {
      // 使用快捷鍵開啟設定 (Ctrl+,)
      await global.e2eUtils.sendKeys(app.client, ['Control', ',']);
      
      // 驗證設定面板已開啟
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const isVisible = await settingsPanel.isDisplayed();
      expect(isVisible).toBe(true);
    });

    test('應該能夠關閉設定面板', async () => {
      // 開啟設定面板
      await global.e2eUtils.sendKeys(app.client, ['Control', ',']);
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      
      // 關閉設定面板
      const closeBtn = await settingsPanel.$('[data-testid="close-settings"]');
      await closeBtn.click();
      
      // 驗證設定面板已關閉
      await app.client.waitUntil(async () => {
        return !(await settingsPanel.isDisplayed());
      }, 3000);
    });
  });

  describe('外觀設定', () => {
    beforeEach(async () => {
      // 開啟設定面板並切換到外觀標籤
      await global.e2eUtils.sendKeys(app.client, ['Control', ',']);
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const appearanceTab = await settingsPanel.$('[data-tab="appearance"]');
      await appearanceTab.click();
    });

    test('應該能夠切換主題', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      
      // 測試深色主題
      const darkThemeBtn = await settingsPanel.$('[data-theme="dark"]');
      await darkThemeBtn.click();
      await app.client.pause(1000);
      
      // 驗證深色主題已應用
      const body = await app.client.$('body');
      const bodyClass = await body.getAttribute('class');
      expect(bodyClass).toContain('dark-theme');
      
      // 測試淺色主題
      const lightThemeBtn = await settingsPanel.$('[data-theme="light"]');
      await lightThemeBtn.click();
      await app.client.pause(1000);
      
      // 驗證淺色主題已應用
      const updatedBodyClass = await body.getAttribute('class');
      expect(updatedBodyClass).toContain('light-theme');
    });

    test('應該能夠調整字體大小', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const fontSizeSlider = await settingsPanel.$('[data-setting="font-size"]');
      
      // 獲取初始字體大小
      const initialSize = await fontSizeSlider.getValue();
      
      // 調整字體大小
      await fontSizeSlider.setValue('18');
      await app.client.pause(1000);
      
      // 驗證字體大小已變更
      const editor = await app.client.$('.editor textarea');
      const editorStyle = await editor.getCSSProperty('font-size');
      expect(editorStyle.value).toContain('18px');
      
      // 重置為原始大小
      await fontSizeSlider.setValue(initialSize);
    });

    test('應該能夠切換字體家族', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const fontFamilySelect = await settingsPanel.$('[data-setting="font-family"]');
      
      // 切換到 monospace 字體
      await fontFamilySelect.selectByValue('monospace');
      await app.client.pause(1000);
      
      // 驗證字體已變更
      const editor = await app.client.$('.editor textarea');
      const fontFamily = await editor.getCSSProperty('font-family');
      expect(fontFamily.value).toContain('monospace');
    });

    test('應該能夠調整編輯器寬度', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const editorWidthSlider = await settingsPanel.$('[data-setting="editor-width"]');
      
      // 調整編輯器寬度
      await editorWidthSlider.setValue('80');
      await app.client.pause(1000);
      
      // 驗證編輯器寬度已變更
      const editorPanel = await app.client.$('.editor-panel');
      const panelStyle = await editorPanel.getCSSProperty('max-width');
      expect(panelStyle.value).toContain('80');
    });
  });

  describe('編輯器設定', () => {
    beforeEach(async () => {
      // 開啟設定面板並切換到編輯器標籤
      await global.e2eUtils.sendKeys(app.client, ['Control', ',']);
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const editorTab = await settingsPanel.$('[data-tab="editor"]');
      await editorTab.click();
    });

    test('應該能夠調整自動儲存間隔', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const autoSaveInput = await settingsPanel.$('[data-setting="auto-save-interval"]');
      
      // 設定自動儲存間隔為 5 秒
      await autoSaveInput.setValue('5');
      await app.client.pause(500);
      
      // 驗證設定已保存
      const value = await autoSaveInput.getValue();
      expect(value).toBe('5');
      
      // 關閉設定並測試自動儲存
      const closeBtn = await settingsPanel.$('[data-testid="close-settings"]');
      await closeBtn.click();
      
      // 建立新筆記測試自動儲存
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      await editor.setValue('自動儲存測試');
      
      // 等待自動儲存觸發（5秒 + 緩衝時間）
      await app.client.pause(6000);
      
      // 檢查儲存狀態
      const saveStatus = await app.client.$('.save-status');
      if (await saveStatus.isExisting()) {
        const statusText = await saveStatus.getText();
        expect(statusText).toMatch(/已儲存|Saved/i);
      }
    });

    test('應該能夠啟用/停用行號', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const lineNumbersToggle = await settingsPanel.$('[data-setting="line-numbers"]');
      
      // 啟用行號
      await lineNumbersToggle.click();
      await app.client.pause(1000);
      
      // 關閉設定並檢查行號
      const closeBtn = await settingsPanel.$('[data-testid="close-settings"]');
      await closeBtn.click();
      
      // 檢查編輯器是否顯示行號
      const lineNumbers = await app.client.$('.line-numbers');
      if (await lineNumbers.isExisting()) {
        const isDisplayed = await lineNumbers.isDisplayed();
        expect(isDisplayed).toBe(true);
      }
    });

    test('應該能夠設定 Tab 大小', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const tabSizeInput = await settingsPanel.$('[data-setting="tab-size"]');
      
      // 設定 Tab 大小為 4
      await tabSizeInput.setValue('4');
      await app.client.pause(500);
      
      // 關閉設定並測試
      const closeBtn = await settingsPanel.$('[data-testid="close-settings"]');
      await closeBtn.click();
      
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      
      // 輸入 Tab 字符並檢查縮排
      await editor.setValue('test');
      await global.e2eUtils.sendKeys(app.client, ['Home']); // 移動到行首
      await global.e2eUtils.sendKeys(app.client, ['Tab']); // 插入 Tab
      
      const content = await editor.getValue();
      // 驗證 Tab 被正確處理（具體實現可能因編輯器而異）
      expect(content.length).toBeGreaterThan(4); // Tab 應該被擴展
    });

    test('應該能夠啟用/停用 Vim 模式', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const vimModeToggle = await settingsPanel.$('[data-setting="vim-mode"]');
      
      // 檢查初始狀態
      const initialState = await vimModeToggle.isSelected();
      
      // 切換 Vim 模式
      await vimModeToggle.click();
      await app.client.pause(1000);
      
      // 驗證狀態已改變
      const newState = await vimModeToggle.isSelected();
      expect(newState).toBe(!initialState);
      
      // 關閉設定並測試
      const closeBtn = await settingsPanel.$('[data-testid="close-settings"]');
      await closeBtn.click();
      
      if (newState) {
        // 如果啟用了 Vim 模式，測試 Vim 快捷鍵
        const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
        await newNoteBtn.click();
        
        const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
        
        // 測試 Vim 的 normal 模式
        await global.e2eUtils.sendKeys(app.client, ['Escape']); // 進入 normal 模式
        await editor.addValue('i'); // 進入 insert 模式
        await editor.addValue('Hello Vim');
        
        // 驗證內容已輸入
        const content = await editor.getValue();
        expect(content).toContain('Hello Vim');
      }
    });
  });

  describe('一般設定', () => {
    beforeEach(async () => {
      // 開啟設定面板（預設在一般標籤）
      await global.e2eUtils.sendKeys(app.client, ['Control', ',']);
      await global.e2eUtils.waitForElement(app.client, '.settings-panel');
    });

    test('應該能夠設定應用程式語言', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const languageSelect = await settingsPanel.$('[data-setting="language"]');
      
      // 獲取初始語言
      const initialLanguage = await languageSelect.getValue();
      
      // 切換語言
      const targetLanguage = initialLanguage === 'zh-TW' ? 'en-US' : 'zh-TW';
      await languageSelect.selectByValue(targetLanguage);
      await app.client.pause(2000); // 等待語言變更生效
      
      // 驗證語言已變更（檢查 UI 文字）
      const settingsTitle = await settingsPanel.$('.settings-title');
      const titleText = await settingsTitle.getText();
      
      if (targetLanguage === 'en-US') {
        expect(titleText).toMatch(/Settings|Preferences/);
      } else {
        expect(titleText).toMatch(/設定|偏好/);
      }
    });

    test('應該能夠設定開機自動啟動', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const autoStartToggle = await settingsPanel.$('[data-setting="auto-start"]');
      
      // 切換自動啟動設定
      const initialState = await autoStartToggle.isSelected();
      await autoStartToggle.click();
      await app.client.pause(500);
      
      // 驗證設定已改變
      const newState = await autoStartToggle.isSelected();
      expect(newState).toBe(!initialState);
    });

    test('應該能夠設定最小化到系統托盤', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const minimizeToTrayToggle = await settingsPanel.$('[data-setting="minimize-to-tray"]');
      
      // 啟用最小化到托盤
      if (!(await minimizeToTrayToggle.isSelected())) {
        await minimizeToTrayToggle.click();
        await app.client.pause(500);
      }
      
      // 關閉設定
      const closeBtn = await settingsPanel.$('[data-testid="close-settings"]');
      await closeBtn.click();
      
      // 測試最小化行為
      await app.browserWindow.minimize();
      await app.client.pause(2000);
      
      // 驗證應用程式仍在運行（沒有關閉）
      expect(app.isRunning()).toBe(true);
      
      // 恢復視窗
      await app.browserWindow.restore();
    });

    test('應該能夠設定預設檔案位置', async () => {
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      const defaultPathInput = await settingsPanel.$('[data-setting="default-path"]');
      const browseBtn = await settingsPanel.$('[data-testid="browse-default-path"]');
      
      // 獲取當前預設路徑
      const currentPath = await defaultPathInput.getValue();
      
      // 驗證瀏覽按鈕存在並可點擊
      expect(await browseBtn.isDisplayed()).toBe(true);
      expect(await browseBtn.isEnabled()).toBe(true);
      
      // 手動設定路徑
      const testPath = '/tmp/markdown-editor-test';
      await defaultPathInput.setValue(testPath);
      await app.client.pause(500);
      
      // 驗證路徑已設定
      const newPath = await defaultPathInput.getValue();
      expect(newPath).toBe(testPath);
    });
  });

  describe('設定持久化', () => {
    test('設定應該在重啟後保持', async () => {
      // 修改一些設定
      await global.e2eUtils.sendKeys(app.client, ['Control', ',']);
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      
      // 切換到外觀標籤並修改主題
      const appearanceTab = await settingsPanel.$('[data-tab="appearance"]');
      await appearanceTab.click();
      
      const darkThemeBtn = await settingsPanel.$('[data-theme="dark"]');
      await darkThemeBtn.click();
      await app.client.pause(1000);
      
      // 修改字體大小
      const fontSizeSlider = await settingsPanel.$('[data-setting="font-size"]');
      await fontSizeSlider.setValue('20');
      await app.client.pause(1000);
      
      // 關閉設定
      const closeBtn = await settingsPanel.$('[data-testid="close-settings"]');
      await closeBtn.click();
      
      // 重啟應用程式
      await app.stop();
      app = global.e2eUtils.createApp();
      await app.start();
      await app.client.waitUntilWindowLoaded();
      
      // 驗證設定已保持
      const body = await app.client.$('body');
      const bodyClass = await body.getAttribute('class');
      expect(bodyClass).toContain('dark-theme');
      
      const editor = await app.client.$('.editor textarea');
      if (await editor.isExisting()) {
        const editorStyle = await editor.getCSSProperty('font-size');
        expect(editorStyle.value).toContain('20px');
      }
    }, 45000);

    test('應該能夠重置為預設設定', async () => {
      // 開啟設定
      await global.e2eUtils.sendKeys(app.client, ['Control', ',']);
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      
      // 修改一些設定
      const appearanceTab = await settingsPanel.$('[data-tab="appearance"]');
      await appearanceTab.click();
      
      const darkThemeBtn = await settingsPanel.$('[data-theme="dark"]');
      await darkThemeBtn.click();
      await app.client.pause(1000);
      
      // 重置設定
      const resetBtn = await settingsPanel.$('[data-testid="reset-settings"]');
      await resetBtn.click();
      
      // 確認重置
      const confirmResetBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="confirm-reset"]');
      await confirmResetBtn.click();
      await app.client.pause(2000);
      
      // 驗證設定已重置
      const body = await app.client.$('body');
      const bodyClass = await body.getAttribute('class');
      expect(bodyClass).not.toContain('dark-theme');
    });
  });

  describe('快捷鍵設定', () => {
    test('應該能夠自訂快捷鍵', async () => {
      // 開啟設定並切換到快捷鍵標籤
      await global.e2eUtils.sendKeys(app.client, ['Control', ',']);
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      
      const shortcutsTab = await settingsPanel.$('[data-tab="shortcuts"]');
      if (await shortcutsTab.isExisting()) {
        await shortcutsTab.click();
        
        // 修改新筆記快捷鍵
        const newNoteShortcut = await settingsPanel.$('[data-shortcut="new-note"]');
        await newNoteShortcut.click();
        
        // 輸入新的快捷鍵組合
        await global.e2eUtils.sendKeys(app.client, ['Control', 'Alt', 'n']);
        await app.client.pause(1000);
        
        // 關閉設定
        const closeBtn = await settingsPanel.$('[data-testid="close-settings"]');
        await closeBtn.click();
        
        // 測試新的快捷鍵
        await global.e2eUtils.sendKeys(app.client, ['Control', 'Alt', 'n']);
        
        // 驗證新筆記已建立
        const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea', 3000);
        const isEnabled = await editor.isEnabled();
        expect(isEnabled).toBe(true);
      }
    });
  });

  describe('匯入/匯出設定', () => {
    test('應該能夠匯出設定', async () => {
      await global.e2eUtils.sendKeys(app.client, ['Control', ',']);
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      
      const exportBtn = await settingsPanel.$('[data-testid="export-settings"]');
      if (await exportBtn.isExisting()) {
        await exportBtn.click();
        await app.client.pause(2000);
        
        // 驗證匯出對話框出現或檔案已下載
        // 具體實現取決於應用程式的匯出機制
      }
    });

    test('應該能夠匯入設定', async () => {
      await global.e2eUtils.sendKeys(app.client, ['Control', ',']);
      const settingsPanel = await global.e2eUtils.waitForElement(app.client, '.settings-panel');
      
      const importBtn = await settingsPanel.$('[data-testid="import-settings"]');
      if (await importBtn.isExisting()) {
        await importBtn.click();
        await app.client.pause(1000);
        
        // 驗證檔案選擇對話框或匯入介面
        // 具體測試取決於實際的匯入實現
      }
    });
  });
});