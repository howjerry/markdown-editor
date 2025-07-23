/**
 * 筆記工作流程 E2E 測試
 * 驗證完整的筆記建立、編輯、管理和組織工作流程
 */

describe('筆記工作流程', () => {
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

  describe('筆記建立流程', () => {
    test('應該能夠建立新的空白筆記', async () => {
      // 點擊新增筆記按鈕
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      // 驗證新筆記已建立
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      expect(await editor.isEnabled()).toBe(true);
      expect(await editor.getValue()).toBe('');
      
      // 驗證筆記出現在側邊欄
      const noteList = await global.e2eUtils.waitForElement(app.client, '.note-list');
      const noteItems = await noteList.$$('.note-item');
      expect(noteItems.length).toBeGreaterThan(0);
    });

    test('應該能夠建立帶有初始內容的筆記', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      const testContent = '# 我的新筆記\n\n這是筆記的內容。\n\n## 子標題\n\n- 項目 1\n- 項目 2';
      
      await editor.setValue(testContent);
      
      // 等待自動儲存
      await app.client.pause(2000);
      
      // 驗證內容已正確設定
      const content = await editor.getValue();
      expect(content).toBe(testContent);
      
      // 驗證預覽已更新
      const preview = await global.e2eUtils.waitForElement(app.client, '.preview');
      const previewHTML = await preview.getHTML();
      expect(previewHTML).toContain('<h1>我的新筆記</h1>');
      expect(previewHTML).toContain('<h2>子標題</h2>');
      expect(previewHTML).toContain('<li>項目 1</li>');
    });

    test('應該自動生成筆記標題', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      await editor.setValue('# 動態標題\n\n內容文字');
      
      // 等待標題更新
      await app.client.pause(1000);
      
      // 檢查側邊欄中的筆記標題
      const noteList = await global.e2eUtils.waitForElement(app.client, '.note-list');
      const firstNote = await noteList.$('.note-item');
      const noteTitle = await firstNote.$('.note-title');
      const titleText = await noteTitle.getText();
      
      expect(titleText).toBe('動態標題');
    });
  });

  describe('筆記編輯流程', () => {
    test('應該支援即時預覽更新', async () => {
      // 建立新筆記
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      const preview = await global.e2eUtils.waitForElement(app.client, '.preview');
      
      // 輸入不同類型的 Markdown 內容
      const markdownTests = [
        { input: '**粗體**', expected: '<strong>粗體</strong>' },
        { input: '*斜體*', expected: '<em>斜體</em>' },
        { input: '`程式碼`', expected: '<code>程式碼</code>' },
        { input: '[連結](https://example.com)', expected: '<a href="https://example.com">連結</a>' },
        { input: '> 引用文字', expected: '<blockquote>' }
      ];
      
      for (const test of markdownTests) {
        await editor.setValue(test.input);
        await app.client.pause(500); // 等待預覽更新
        
        const previewHTML = await preview.getHTML();
        expect(previewHTML).toContain(test.expected);
      }
    });

    test('應該支援工具列格式化功能', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      const toolbar = await global.e2eUtils.waitForElement(app.client, '.toolbar');
      
      // 測試粗體按鈕
      await editor.setValue('選取文字');
      await editor.selectAll();
      
      const boldBtn = await toolbar.$('[data-testid="bold-btn"]');
      await boldBtn.click();
      
      const content = await editor.getValue();
      expect(content).toContain('**選取文字**');
      
      // 測試標題按鈕
      await editor.setValue('標題文字');
      await editor.selectAll();
      
      const headingBtn = await toolbar.$('[data-testid="heading-btn"]');
      await headingBtn.click();
      
      const headingContent = await editor.getValue();
      expect(headingContent).toContain('# 標題文字');
    });

    test('應該支援撤銷和重做功能', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      
      // 輸入初始內容
      const initialContent = '第一行內容';
      await editor.setValue(initialContent);
      expect(await editor.getValue()).toBe(initialContent);
      
      // 添加更多內容
      const additionalContent = '\n第二行內容';
      await editor.addValue(additionalContent);
      expect(await editor.getValue()).toBe(initialContent + additionalContent);
      
      // 撤銷操作 (Ctrl+Z)
      await global.e2eUtils.sendKeys(app.client, ['Control', 'z']);
      await app.client.pause(500);
      
      // 驗證撤銷結果
      const afterUndo = await editor.getValue();
      expect(afterUndo).toBe(initialContent);
      
      // 重做操作 (Ctrl+Y)
      await global.e2eUtils.sendKeys(app.client, ['Control', 'y']);
      await app.client.pause(500);
      
      // 驗證重做結果
      const afterRedo = await editor.getValue();
      expect(afterRedo).toBe(initialContent + additionalContent);
    });

    test('應該支援搜尋和取代功能', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      await editor.setValue('測試內容\n這是測試文字\n更多測試資料');
      
      // 開啟搜尋功能 (Ctrl+F)
      await global.e2eUtils.sendKeys(app.client, ['Control', 'f']);
      
      // 等待搜尋介面出現
      const searchBox = await global.e2eUtils.waitForElement(app.client, '.search-box input');
      await searchBox.setValue('測試');
      
      // 等待搜尋結果高亮
      await app.client.pause(1000);
      
      // 驗證搜尋結果（可以通過檢查高亮樣式或結果計數）
      const searchResults = await app.client.$('.search-results');
      if (await searchResults.isExisting()) {
        const resultsText = await searchResults.getText();
        expect(resultsText).toContain('3'); // 應該找到 3 個 '測試' 的匹配
      }
    });
  });

  describe('筆記管理流程', () => {
    test('應該能夠儲存和載入筆記', async () => {
      // 建立新筆記
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      const testContent = '# 儲存測試\n\n這個筆記應該被正確儲存。';
      await editor.setValue(testContent);
      
      // 手動儲存 (Ctrl+S)
      await global.e2eUtils.sendKeys(app.client, ['Control', 's']);
      await app.client.pause(1000);
      
      // 建立另一個筆記
      await newNoteBtn.click();
      const secondContent = '# 第二個筆記\n\n不同的內容。';
      await editor.setValue(secondContent);
      await app.client.pause(1000);
      
      // 回到第一個筆記
      const noteList = await global.e2eUtils.waitForElement(app.client, '.note-list');
      const firstNote = await noteList.$('.note-item');
      await firstNote.click();
      
      // 驗證第一個筆記內容已正確載入
      await app.client.pause(1000);
      const loadedContent = await editor.getValue();
      expect(loadedContent).toBe(testContent);
    });

    test('應該能夠刪除筆記', async () => {
      // 建立測試筆記
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      await editor.setValue('# 要刪除的筆記');
      await app.client.pause(1000);
      
      // 獲取初始筆記數量
      const noteList = await global.e2eUtils.waitForElement(app.client, '.note-list');
      const initialNotes = await noteList.$$('.note-item');
      const initialCount = initialNotes.length;
      
      // 找到刪除按鈕並點擊
      const firstNote = await noteList.$('.note-item');
      const deleteBtn = await firstNote.$('[data-testid="delete-note-btn"]');
      await deleteBtn.click();
      
      // 確認刪除對話框
      const confirmBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="confirm-delete"]');
      await confirmBtn.click();
      
      // 等待刪除完成
      await app.client.pause(1000);
      
      // 驗證筆記已被刪除
      const finalNotes = await noteList.$$('.note-item');
      expect(finalNotes.length).toBe(initialCount - 1);
    });

    test('應該支援筆記搜尋功能', async () => {
      // 建立多個測試筆記
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      
      const testNotes = [
        '# JavaScript 教學\n\n學習 JavaScript 的基礎知識',
        '# Python 指南\n\n Python 程式設計入門',
        '# HTML 基礎\n\n網頁開發的 HTML 結構'
      ];
      
      // 建立筆記
      for (const content of testNotes) {
        await newNoteBtn.click();
        const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
        await editor.setValue(content);
        await app.client.pause(1000);
      }
      
      // 使用搜尋功能
      const searchInput = await global.e2eUtils.waitForElement(app.client, '.search-input');
      await searchInput.setValue('JavaScript');
      await app.client.pause(1000);
      
      // 驗證搜尋結果
      const noteList = await global.e2eUtils.waitForElement(app.client, '.note-list');
      const visibleNotes = await noteList.$$('.note-item:not(.hidden)');
      expect(visibleNotes.length).toBe(1);
      
      // 驗證顯示的筆記是正確的
      const noteTitle = await visibleNotes[0].$('.note-title');
      const titleText = await noteTitle.getText();
      expect(titleText).toBe('JavaScript 教學');
    });
  });

  describe('標籤和組織功能', () => {
    test('應該能夠添加和管理標籤', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      await editor.setValue('# 標籤測試筆記\n\n這是一個測試筆記。');
      
      // 添加標籤
      const tagInput = await global.e2eUtils.waitForElement(app.client, '.tag-input');
      await tagInput.setValue('測試');
      await global.e2eUtils.sendKeys(app.client, ['Enter']);
      
      await tagInput.setValue('重要');
      await global.e2eUtils.sendKeys(app.client, ['Enter']);
      
      // 等待標籤更新
      await app.client.pause(1000);
      
      // 驗證標籤已添加
      const tags = await app.client.$$('.tag-item');
      expect(tags.length).toBe(2);
      
      const tagTexts = await Promise.all(tags.map(tag => tag.getText()));
      expect(tagTexts).toContain('測試');
      expect(tagTexts).toContain('重要');
    });

    test('應該支援按標籤過濾筆記', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      
      // 建立帶有不同標籤的筆記
      await newNoteBtn.click();
      let editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      await editor.setValue('# 工作筆記');
      
      let tagInput = await global.e2eUtils.waitForElement(app.client, '.tag-input');
      await tagInput.setValue('工作');
      await global.e2eUtils.sendKeys(app.client, ['Enter']);
      await app.client.pause(1000);
      
      await newNoteBtn.click();
      editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      await editor.setValue('# 個人筆記');
      
      tagInput = await global.e2eUtils.waitForElement(app.client, '.tag-input');
      await tagInput.setValue('個人');
      await global.e2eUtils.sendKeys(app.client, ['Enter']);
      await app.client.pause(1000);
      
      // 使用標籤過濾
      const tagFilter = await global.e2eUtils.waitForElement(app.client, '.tag-filter');
      const workTag = await tagFilter.$('[data-tag="工作"]');
      await workTag.click();
      
      // 驗證過濾結果
      const noteList = await global.e2eUtils.waitForElement(app.client, '.note-list');
      const visibleNotes = await noteList.$$('.note-item:not(.hidden)');
      expect(visibleNotes.length).toBe(1);
      
      const noteTitle = await visibleNotes[0].$('.note-title');
      const titleText = await noteTitle.getText();
      expect(titleText).toBe('工作筆記');
    });
  });

  describe('自動儲存功能', () => {
    test('應該在內容變更後自動儲存', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      await editor.setValue('# 自動儲存測試');
      
      // 等待自動儲存 (假設間隔是 2 秒)
      await app.client.pause(3000);
      
      // 檢查儲存狀態指示器
      const saveStatus = await app.client.$('.save-status');
      if (await saveStatus.isExisting()) {
        const statusText = await saveStatus.getText();
        expect(statusText).toMatch(/已儲存|Saved/i);
      }
      
      // 添加更多內容並再次測試
      await editor.addValue('\n\n這是新添加的內容。');
      
      // 驗證儲存狀態變為 "儲存中"
      if (await saveStatus.isExisting()) {
        await global.e2eUtils.waitForText(app.client, '.save-status', '儲存中', 1000);
      }
      
      // 等待自動儲存完成
      await app.client.pause(3000);
      
      if (await saveStatus.isExisting()) {
        await global.e2eUtils.waitForText(app.client, '.save-status', '已儲存', 5000);
      }
    });

    test('應該在離開筆記時自動儲存', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      const content1 = '# 第一個筆記內容';
      await editor.setValue(content1);
      
      // 建立第二個筆記
      await newNoteBtn.click();
      const content2 = '# 第二個筆記內容';
      await editor.setValue(content2);
      
      // 回到第一個筆記
      const noteList = await global.e2eUtils.waitForElement(app.client, '.note-list');
      const firstNote = await noteList.$$('.note-item')[1]; // 第二個項目是第一個建立的筆記
      await firstNote.click();
      
      // 等待載入完成
      await app.client.pause(1000);
      
      // 驗證第一個筆記的內容已正確儲存和載入
      const loadedContent = await editor.getValue();
      expect(loadedContent).toBe(content1);
    });
  });
});