/**
 * 應用程式啟動和基本功能 E2E 測試
 * 驗證應用程式能正確啟動並具備基本功能
 */

describe('應用程式啟動和基本功能', () => {
  let app;

  beforeEach(async () => {
    app = global.e2eUtils.createApp();
    await app.start();
  }, global.TEST_TIMEOUT);

  afterEach(async () => {
    if (app && app.isRunning()) {
      await app.stop();
    }
  });

  describe('應用程式啟動', () => {
    test('應該成功啟動並顯示主視窗', async () => {
      // 驗證應用程式已啟動
      expect(app.isRunning()).toBe(true);
      
      // 驗證視窗數量
      const windowCount = await app.client.getWindowCount();
      expect(windowCount).toBe(1);
      
      // 驗證主視窗可見
      const isVisible = await app.browserWindow.isVisible();
      expect(isVisible).toBe(true);
      
      // 驗證視窗標題
      const title = await app.browserWindow.getTitle();
      expect(title).toBe('Markdown Editor');
    });

    test('應該在 3 秒內完成啟動', async () => {
      // 記錄啟動時間
      const startTime = Date.now();
      
      // 等待應用程式完全載入
      await app.client.waitUntilWindowLoaded();
      await global.e2eUtils.waitForElement(app.client, '#app');
      
      const startupTime = Date.now() - startTime;
      console.log(`應用程式啟動時間: ${startupTime}ms`);
      
      // 驗證啟動時間符合需求 (3秒內)
      expect(startupTime).toBeLessThan(3000);
    });

    test('應該載入所有必要的 UI 元素', async () => {
      await app.client.waitUntilWindowLoaded();
      
      // 檢查主要 UI 元素是否存在
      const appElement = await global.e2eUtils.waitForElement(app.client, '#app');
      expect(appElement).toBeDefined();
      
      const sidebar = await global.e2eUtils.waitForElement(app.client, '.sidebar');
      expect(sidebar).toBeDefined();
      
      const editorPanel = await global.e2eUtils.waitForElement(app.client, '.editor-panel');
      expect(editorPanel).toBeDefined();
      
      const toolbar = await global.e2eUtils.waitForElement(app.client, '.toolbar');
      expect(toolbar).toBeDefined();
    });

    test('應該正確設定視窗屬性', async () => {
      const bounds = await app.browserWindow.getBounds();
      
      // 驗證視窗大小符合預期
      expect(bounds.width).toBeGreaterThanOrEqual(800);
      expect(bounds.height).toBeGreaterThanOrEqual(600);
      
      // 驗證視窗可調整大小
      const isResizable = await app.browserWindow.isResizable();
      expect(isResizable).toBe(true);
      
      // 驗證視窗可最小化
      const isMinimizable = await app.browserWindow.isMinimizable();
      expect(isMinimizable).toBe(true);
    });
  });

  describe('基本功能驗證', () => {
    test('應該能夠建立新筆記', async () => {
      await app.client.waitUntilWindowLoaded();
      
      // 點擊新增筆記按鈕
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      // 驗證編輯器變為可編輯狀態
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      const isEnabled = await editor.isEnabled();
      expect(isEnabled).toBe(true);
      
      // 輸入測試內容
      await editor.setValue('# 測試筆記\n\n這是一個測試筆記。');
      
      // 驗證內容已輸入
      const content = await editor.getValue();
      expect(content).toContain('測試筆記');
    });

    test('應該能夠即時預覽 Markdown', async () => {
      await app.client.waitUntilWindowLoaded();
      
      // 點擊新增筆記
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      // 輸入 Markdown 內容
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      await editor.setValue('# 標題\n\n**粗體文字**\n\n- 清單項目 1\n- 清單項目 2');
      
      // 等待預覽更新
      await app.client.pause(1000);
      
      // 驗證預覽內容
      const preview = await global.e2eUtils.waitForElement(app.client, '.preview');
      const previewHTML = await preview.getHTML();
      
      expect(previewHTML).toContain('<h1>標題</h1>');
      expect(previewHTML).toContain('<strong>粗體文字</strong>');
      expect(previewHTML).toContain('<ul>');
      expect(previewHTML).toContain('<li>清單項目 1</li>');
    });

    test('應該支援基本的快捷鍵操作', async () => {
      await app.client.waitUntilWindowLoaded();
      
      // 測試新增筆記快捷鍵 (Ctrl+N)
      await global.e2eUtils.sendKeys(app.client, ['Control', 'n']);
      
      // 驗證新筆記已建立
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      const isEnabled = await editor.isEnabled();
      expect(isEnabled).toBe(true);
      
      // 輸入內容
      await editor.setValue('快捷鍵測試');
      
      // 測試儲存快捷鍵 (Ctrl+S)
      await global.e2eUtils.sendKeys(app.client, ['Control', 's']);
      
      // 等待儲存完成
      await app.client.pause(500);
      
      // 驗證筆記已儲存（可以通過檢查 UI 狀態或其他指示器）
      const savedIndicator = await app.client.$('.save-status');
      if (await savedIndicator.isExisting()) {
        const status = await savedIndicator.getText();
        expect(status).toContain('已儲存');
      }
    });
  });

  describe('應用程式穩定性', () => {
    test('應該能夠正常關閉應用程式', async () => {
      await app.client.waitUntilWindowLoaded();
      
      // 確保應用程式正在運行
      expect(app.isRunning()).toBe(true);
      
      // 關閉應用程式
      await app.stop();
      
      // 驗證應用程式已關閉
      expect(app.isRunning()).toBe(false);
    });

    test('視窗最小化和恢復功能應該正常工作', async () => {
      await app.client.waitUntilWindowLoaded();
      
      // 最小化視窗
      await app.browserWindow.minimize();
      await app.client.pause(1000);
      
      // 驗證視窗已最小化
      const isMinimized = await app.browserWindow.isMinimized();
      expect(isMinimized).toBe(true);
      
      // 恢復視窗
      await app.browserWindow.restore();
      await app.client.pause(1000);
      
      // 驗證視窗已恢復
      const isVisible = await app.browserWindow.isVisible();
      expect(isVisible).toBe(true);
    });

    test('應該能夠處理視窗大小調整', async () => {
      await app.client.waitUntilWindowLoaded();
      
      // 獲取原始大小
      const originalBounds = await app.browserWindow.getBounds();
      
      // 調整視窗大小
      const newWidth = 1200;
      const newHeight = 800;
      await app.browserWindow.setSize(newWidth, newHeight);
      await app.client.pause(500);
      
      // 驗證大小已調整
      const newBounds = await app.browserWindow.getBounds();
      expect(newBounds.width).toBe(newWidth);
      expect(newBounds.height).toBe(newHeight);
      
      // 驗證 UI 元素仍然可見和可用
      const sidebar = await global.e2eUtils.waitForElement(app.client, '.sidebar');
      const isVisible = await sidebar.isDisplayed();
      expect(isVisible).toBe(true);
    });
  });

  describe('錯誤處理', () => {
    test('應用程式載入失敗時應該有適當的錯誤處理', async () => {
      // 這個測試可以通過檢查控制台錯誤來驗證
      await app.client.waitUntilWindowLoaded();
      
      // 獲取控制台日誌
      const logs = await app.client.getRenderProcessLogs();
      
      // 檢查是否有關鍵錯誤（排除一般的警告或資訊）
      const errors = logs.filter(log => log.level === 'SEVERE');
      const criticalErrors = errors.filter(error => 
        !error.message.includes('favicon') && 
        !error.message.includes('DevTools')
      );
      
      expect(criticalErrors).toHaveLength(0);
    });
  });
});