/**
 * 端對端測試設定檔
 * 配置 Electron 應用程式的測試環境
 */

const { Application } = require('spectron');
const electronPath = require('electron');
const path = require('path');

// 全域變數
global.TEST_TIMEOUT = 30000;

// E2E 測試工具
global.e2eUtils = {
  // 建立 Electron 應用程式實例
  createApp: () => {
    return new Application({
      path: electronPath,
      args: [path.join(__dirname, '../../src/main/index.js')],
      env: {
        NODE_ENV: 'test',
        E2E_TEST: 'true'
      },
      startTimeout: 10000,
      waitTimeout: 5000
    });
  },

  // 等待元素出現
  waitForElement: async (client, selector, timeout = 5000) => {
    await client.waitUntilWindowLoaded();
    await client.waitForExist(selector, timeout);
    return client.$(selector);
  },

  // 等待元素可見
  waitForVisible: async (client, selector, timeout = 5000) => {
    await client.waitForVisible(selector, timeout);
    return client.$(selector);
  },

  // 等待文字內容
  waitForText: async (client, selector, text, timeout = 5000) => {
    await client.waitUntil(async () => {
      const element = await client.$(selector);
      const elementText = await element.getText();
      return elementText.includes(text);
    }, timeout);
  },

  // 模擬按鍵組合
  sendKeys: async (client, keys) => {
    if (Array.isArray(keys)) {
      for (const key of keys) {
        await client.keys(key);
      }
    } else {
      await client.keys(keys);
    }
  },

  // 截圖 (用於測試失敗時除錯)
  takeScreenshot: async (app, name) => {
    const screenshot = await app.browserWindow.capturePage();
    const fs = require('fs');
    const screenshotPath = path.join(__dirname, 'screenshots', `${name}.png`);
    
    // 確保目錄存在
    const dir = path.dirname(screenshotPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    fs.writeFileSync(screenshotPath, screenshot);
    console.log(`Screenshot saved: ${screenshotPath}`);
  },

  // 清理測試資料
  cleanupTestData: async () => {
    // 清理測試期間建立的檔案和設定
    const os = require('os');
    const fs = require('fs');
    const testDataPath = path.join(os.homedir(), 'MarkdownEditor-Test');
    
    if (fs.existsSync(testDataPath)) {
      fs.rmSync(testDataPath, { recursive: true, force: true });
    }
  }
};

// 測試前設定
beforeAll(async () => {
  // 清理之前的測試資料
  await global.e2eUtils.cleanupTestData();
});

// 測試後清理
afterAll(async () => {
  // 清理測試資料
  await global.e2eUtils.cleanupTestData();
});