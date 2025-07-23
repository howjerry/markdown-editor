/**
 * 效能和記憶體使用 E2E 測試
 * 驗證應用程式效能需求 (Req: 6.1, 6.2, 6.4)
 */

describe('效能和記憶體測試', () => {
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

  describe('啟動效能測試 (Req: 6.1)', () => {
    test('應用程式應該在 3 秒內啟動', async () => {
      // 重新啟動應用程式以測試啟動時間
      await app.stop();
      
      const startTime = performance.now();
      app = global.e2eUtils.createApp();
      await app.start();
      await app.client.waitUntilWindowLoaded();
      
      // 等待應用程式完全載入
      await global.e2eUtils.waitForElement(app.client, '#app');
      await global.e2eUtils.waitForElement(app.client, '.sidebar');
      await global.e2eUtils.waitForElement(app.client, '.editor-panel');
      
      const startupTime = performance.now() - startTime;
      console.log(`啟動時間: ${startupTime.toFixed(2)}ms`);
      
      // 驗證符合 3 秒啟動需求
      expect(startupTime).toBeLessThan(3000);
    });

    test('首次渲染應該在合理時間內完成', async () => {
      const startTime = performance.now();
      
      // 等待所有主要 UI 元件載入
      await global.e2eUtils.waitForElement(app.client, '.sidebar');
      await global.e2eUtils.waitForElement(app.client, '.editor-panel');
      await global.e2eUtils.waitForElement(app.client, '.toolbar');
      
      const renderTime = performance.now() - startTime;
      console.log(`首次渲染時間: ${renderTime.toFixed(2)}ms`);
      
      // 首次渲染應該在 1 秒內完成
      expect(renderTime).toBeLessThan(1000);
    });

    test('主視窗顯示應該迅速', async () => {
      // 重新啟動測試
      await app.stop();
      
      const startTime = performance.now();
      app = global.e2eUtils.createApp();
      await app.start();
      
      // 等待視窗變為可見
      await app.client.waitUntil(async () => {
        return await app.browserWindow.isVisible();
      }, 5000);
      
      const visibilityTime = performance.now() - startTime;
      console.log(`視窗顯示時間: ${visibilityTime.toFixed(2)}ms`);
      
      // 視窗應該在 2 秒內顯示
      expect(visibilityTime).toBeLessThan(2000);
    });
  });

  describe('大檔案處理效能測試 (Req: 6.2)', () => {
    test('應該能夠處理 10MB+ 的 Markdown 內容', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      
      // 生成大型 Markdown 內容 (~10MB)
      const largeContentParts = [];
      const baseContent = '# 大型文件測試\n\n這是一個效能測試文件。\n\n## 重複內容\n\n';
      const listItem = '- 這是一個清單項目，用於測試大型檔案的處理效能。這段文字會被重複多次以達到所需的檔案大小。\n';
      
      // 計算需要多少次重複來達到 ~10MB
      const targetSize = 10 * 1024 * 1024; // 10MB
      const itemSize = baseContent.length + listItem.length;
      const repeatCount = Math.floor(targetSize / itemSize);
      
      console.log(`生成大型內容，目標大小: ${targetSize} bytes，重複次數: ${repeatCount}`);
      
      largeContentParts.push(baseContent);
      for (let i = 0; i < repeatCount; i++) {
        largeContentParts.push(listItem);
      }
      
      const largeContent = largeContentParts.join('');
      const actualSize = largeContent.length;
      console.log(`實際內容大小: ${actualSize} bytes (${(actualSize / 1024 / 1024).toFixed(2)} MB)`);
      
      // 測試設定大型內容的效能
      const setContentStart = performance.now();
      await editor.setValue(largeContent);
      const setContentTime = performance.now() - setContentStart;
      console.log(`設定大型內容時間: ${setContentTime.toFixed(2)}ms`);
      
      // 設定內容應該在合理時間內完成（20秒）
      expect(setContentTime).toBeLessThan(20000);
      
      // 驗證內容已正確設定
      const retrievedContent = await editor.getValue();
      expect(retrievedContent.length).toBe(largeContent.length);
      expect(retrievedContent).toContain('大型文件測試');
      
      // 測試預覽渲染效能
      const previewStart = performance.now();
      await app.client.pause(5000); // 等待預覽更新
      const preview = await global.e2eUtils.waitForElement(app.client, '.preview');
      const previewHTML = await preview.getHTML();
      const previewTime = performance.now() - previewStart;
      console.log(`預覽渲染時間: ${previewTime.toFixed(2)}ms`);
      
      // 預覽應該能夠渲染（即使可能很慢）
      expect(previewHTML).toContain('大型文件測試');
      
      // 測試滾動效能
      const scrollStart = performance.now();
      await app.client.execute(() => {
        const editor = document.querySelector('.editor textarea');
        if (editor) {
          editor.scrollTop = editor.scrollHeight / 2; // 滾動到中間
        }
      });
      await app.client.pause(1000);
      const scrollTime = performance.now() - scrollStart;
      console.log(`滾動效能時間: ${scrollTime.toFixed(2)}ms`);
      
      // 滾動應該流暢（2秒內完成）
      expect(scrollTime).toBeLessThan(2000);
    }, 60000); // 增加測試超時時間到 60 秒

    test('應該能夠處理包含大量圖片和連結的 Markdown', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      
      // 生成包含大量圖片和連結的 Markdown
      const contentParts = ['# 媒體豐富的文件\n\n'];
      
      for (let i = 0; i < 1000; i++) {
        contentParts.push(`## 第 ${i + 1} 節\n\n`);
        contentParts.push(`這是第 ${i + 1} 節的內容。[連結 ${i + 1}](https://example.com/${i})\n\n`);
        contentParts.push(`![圖片 ${i + 1}](https://via.placeholder.com/300x200?text=Image${i})\n\n`);
        contentParts.push(`\`\`\`javascript\nconsole.log('程式碼區塊 ${i + 1}');\n\`\`\`\n\n`);
      }
      
      const complexContent = contentParts.join('');
      console.log(`複雜內容大小: ${complexContent.length} bytes`);
      
      const setContentStart = performance.now();
      await editor.setValue(complexContent);
      const setContentTime = performance.now() - setContentStart;
      console.log(`設定複雜內容時間: ${setContentTime.toFixed(2)}ms`);
      
      // 複雜內容設定應該在合理時間內完成
      expect(setContentTime).toBeLessThan(10000);
      
      // 測試預覽渲染複雜內容的效能
      const previewStart = performance.now();
      await app.client.pause(5000); // 等待預覽更新
      const preview = await global.e2eUtils.waitForElement(app.client, '.preview');
      const previewTime = performance.now() - previewStart;
      console.log(`複雜預覽渲染時間: ${previewTime.toFixed(2)}ms`);
      
      // 驗證預覽包含期望的元素
      const previewHTML = await preview.getHTML();
      expect(previewHTML).toContain('媒體豐富的文件');
      expect(previewHTML).toContain('<img');
      expect(previewHTML).toContain('<a href=');
      expect(previewHTML).toContain('<pre>');
    }, 30000);
  });

  describe('記憶體使用測試 (Req: 6.4)', () => {
    test('應該監控基線記憶體使用', async () => {
      // 獲取基線記憶體使用
      const initialMemory = await app.mainProcess.execute(() => {
        return process.memoryUsage();
      });
      
      console.log('初始記憶體使用:', {
        rss: `${(initialMemory.rss / 1024 / 1024).toFixed(2)} MB`,
        heapUsed: `${(initialMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`,
        heapTotal: `${(initialMemory.heapTotal / 1024 / 1024).toFixed(2)} MB`,
        external: `${(initialMemory.external / 1024 / 1024).toFixed(2)} MB`
      });
      
      // 基線記憶體使用應該在合理範圍內（小於 200MB）
      expect(initialMemory.rss).toBeLessThan(200 * 1024 * 1024);
      expect(initialMemory.heapUsed).toBeLessThan(100 * 1024 * 1024);
    });

    test('建立多個筆記不應造成記憶體洩漏', async () => {
      // 獲取初始記憶體
      const initialMemory = await app.mainProcess.execute(() => {
        return process.memoryUsage();
      });
      
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      
      // 建立和刪除多個筆記
      for (let i = 0; i < 10; i++) {
        await newNoteBtn.click();
        await editor.setValue(`# 測試筆記 ${i}\n\n這是第 ${i} 個測試筆記。\n\n${'x'.repeat(1000)}`);
        await app.client.pause(500);
        
        // 每 5 個筆記強制垃圾回收
        if (i % 5 === 0) {
          await app.mainProcess.execute(() => {
            if (global.gc) {
              global.gc();
            }
          });
        }
      }
      
      // 獲取建立筆記後的記憶體使用
      const afterCreationMemory = await app.mainProcess.execute(() => {
        return process.memoryUsage();
      });
      
      console.log('建立筆記後記憶體使用:', {
        rss: `${(afterCreationMemory.rss / 1024 / 1024).toFixed(2)} MB`,
        heapUsed: `${(afterCreationMemory.heapUsed / 1024 / 1024).toFixed(2)} MB`
      });
      
      // 記憶體增長應該在合理範圍內
      const memoryIncrease = afterCreationMemory.heapUsed - initialMemory.heapUsed;
      const memoryIncreaseMB = memoryIncrease / 1024 / 1024;
      console.log(`記憶體增長: ${memoryIncreaseMB.toFixed(2)} MB`);
      
      // 記憶體增長不應超過 50MB（對於 10 個小筆記）
      expect(memoryIncreaseMB).toBeLessThan(50);
    }, 30000);

    test('長時間使用不應造成記憶體累積', async () => {
      const initialMemory = await app.mainProcess.execute(() => {
        return process.memoryUsage();
      });
      
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      
      // 模擬長時間使用：建立、編輯、切換筆記
      for (let cycle = 0; cycle < 5; cycle++) {
        // 建立筆記
        await newNoteBtn.click();
        await editor.setValue(`# 循環 ${cycle}\n\n內容...`);
        
        // 編輯操作
        for (let edit = 0; edit < 10; edit++) {
          await editor.addValue(`\n編輯 ${edit}: ${'測試'.repeat(100)}`);
          await app.client.pause(100);
        }
        
        // 清空編輯器（模擬刪除內容）
        await editor.setValue('# 清空測試');
        await app.client.pause(200);
        
        // 定期檢查記憶體
        if (cycle % 2 === 0) {
          const currentMemory = await app.mainProcess.execute(() => {
            return process.memoryUsage();
          });
          
          const currentIncrease = (currentMemory.heapUsed - initialMemory.heapUsed) / 1024 / 1024;
          console.log(`循環 ${cycle} 記憶體增長: ${currentIncrease.toFixed(2)} MB`);
          
          // 記憶體增長應該保持穩定，不持續上升
          expect(currentIncrease).toBeLessThan(100); // 不應超過 100MB
        }
      }
      
      // 強制垃圾回收
      await app.mainProcess.execute(() => {
        if (global.gc) {
          global.gc();
        }
      });
      
      await app.client.pause(2000); // 等待垃圾回收
      
      const finalMemory = await app.mainProcess.execute(() => {
        return process.memoryUsage();
      });
      
      const finalIncrease = (finalMemory.heapUsed - initialMemory.heapUsed) / 1024 / 1024;
      console.log(`最終記憶體增長: ${finalIncrease.toFixed(2)} MB`);
      
      // 最終記憶體增長應該在合理範圍內
      expect(finalIncrease).toBeLessThan(75);
    }, 45000);
  });

  describe('UI 響應性測試', () => {
    test('編輯器輸入應該保持流暢', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      
      // 測試快速輸入響應性
      const inputText = '這是快速輸入測試。';
      const startTime = performance.now();
      
      for (let i = 0; i < inputText.length; i++) {
        await editor.addValue(inputText[i]);
        await app.client.pause(10); // 模擬快速打字
      }
      
      const inputTime = performance.now() - startTime;
      console.log(`快速輸入時間: ${inputTime.toFixed(2)}ms`);
      
      // 驗證所有字元都已正確輸入
      const finalContent = await editor.getValue();
      expect(finalContent).toContain(inputText);
      
      // 輸入應該流暢，不會有明顯延遲
      expect(inputTime).toBeLessThan(5000);
    });

    test('預覽更新應該及時', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      await newNoteBtn.click();
      
      const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
      const preview = await global.e2eUtils.waitForElement(app.client, '.preview');
      
      const markdownContent = '# 即時預覽測試\n\n**粗體文字** 和 *斜體文字*。';
      
      const updateStart = performance.now();
      await editor.setValue(markdownContent);
      
      // 等待預覽更新
      await app.client.waitUntil(async () => {
        const previewHTML = await preview.getHTML();
        return previewHTML.includes('<h1>即時預覽測試</h1>') && 
               previewHTML.includes('<strong>粗體文字</strong>');
      }, 5000);
      
      const updateTime = performance.now() - updateStart;
      console.log(`預覽更新時間: ${updateTime.toFixed(2)}ms`);
      
      // 預覽更新應該在 2 秒內完成
      expect(updateTime).toBeLessThan(2000);
    });

    test('大量 DOM 操作不應阻塞 UI', async () => {
      const newNoteBtn = await global.e2eUtils.waitForElement(app.client, '[data-testid="new-note-btn"]');
      
      // 建立多個筆記以測試 DOM 操作效能
      const createStart = performance.now();
      
      for (let i = 0; i < 20; i++) {
        await newNoteBtn.click();
        const editor = await global.e2eUtils.waitForElement(app.client, '.editor textarea');
        await editor.setValue(`# 筆記 ${i}\n\n內容 ${i}`);
        
        // 每 5 個筆記檢查一次響應性
        if (i % 5 === 0) {
          const currentTime = performance.now();
          const elapsedTime = currentTime - createStart;
          console.log(`已建立 ${i + 1} 個筆記，耗時: ${elapsedTime.toFixed(2)}ms`);
          
          // 檢查 UI 是否仍然響應
          const noteList = await global.e2eUtils.waitForElement(app.client, '.note-list');
          const isDisplayed = await noteList.isDisplayed();
          expect(isDisplayed).toBe(true);
        }
        
        await app.client.pause(50); // 短暫暫停模擬真實使用
      }
      
      const totalTime = performance.now() - createStart;
      console.log(`建立 20 個筆記總時間: ${totalTime.toFixed(2)}ms`);
      
      // 整個過程應該在合理時間內完成
      expect(totalTime).toBeLessThan(30000); // 30 秒
      
      // 驗證所有筆記都已建立
      const noteList = await global.e2eUtils.waitForElement(app.client, '.note-list');
      const noteItems = await noteList.$$('.note-item');
      expect(noteItems.length).toBe(20);
    }, 45000);
  });
});