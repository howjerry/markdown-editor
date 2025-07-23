/*
---
task_id: "1.3"
status: "Completed"
next_task: "1.4"
documentation_status: "Completed"
documentation_next_task: "1.4"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * Electron 主程序入口點
 * 負責應用程式生命週期管理和主視窗建立
 */

const { app, BrowserWindow } = require('electron');
const path = require('path');
const isDev = process.env.NODE_ENV === 'development';

// 內建安全模組載入邏輯
let errorHandler, logger;

const tryRequire = (modulePath) => {
  try {
    return require(modulePath);
  } catch (error) {
    return null;
  }
};

// 嘗試載入 error-handler
const errorHandlerModule = 
  tryRequire('../shared/error-handler') ||
  tryRequire('./shared/error-handler') ||
  tryRequire(path.join(__dirname, '../shared/error-handler')) ||
  tryRequire(path.join(__dirname, './shared/error-handler')) ||
  tryRequire(path.resolve(__dirname, '../shared/error-handler'));

if (errorHandlerModule) {
  errorHandler = errorHandlerModule.errorHandler;
} else {
  // 提供預設的錯誤處理
  errorHandler = {
    handleError: (error) => {
      console.error('應用程式錯誤:', error);
    }
  };
}

// 嘗試載入 logger
const loggerModule = 
  tryRequire('../shared/logger') ||
  tryRequire('./shared/logger') ||
  tryRequire(path.join(__dirname, '../shared/logger')) ||
  tryRequire(path.join(__dirname, './shared/logger')) ||
  tryRequire(path.resolve(__dirname, '../shared/logger'));

if (loggerModule) {
  logger = loggerModule.logger;
} else {
  // 提供預設的日誌記錄
  logger = {
    info: (msg) => console.log('[INFO]', msg),
    warn: (msg) => console.warn('[WARN]', msg),
    error: (msg) => console.error('[ERROR]', msg),
    debug: (msg) => console.log('[DEBUG]', msg)
  };
}
const updater = require('./updater');
const UpdateIPCHandlers = require('./ipc/update-handlers');

/**
 * 主視窗實例
 */
let mainWindow = null;

/**
 * 更新 IPC 處理器實例
 */
let updateIPCHandlers = null;

/**
 * 建立主視窗
 */
function createMainWindow() {
  logger.info('建立主視窗');
  
  try {
    // 建立瀏覽器視窗
    mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    show: false, // 先隱藏視窗，等載入完成後顯示
    icon: getAppIcon(),
    webPreferences: {
      nodeIntegration: false, // 安全考量：關閉 Node.js 整合
      contextIsolation: true, // 安全考量：啟用上下文隔離
      enableRemoteModule: false, // 安全考量：關閉 remote 模組
      preload: path.join(__dirname, 'preload.js'), // 預載入腳本
      webSecurity: !isDev // 開發模式下關閉 web 安全性限制
    },
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default'
  });

  // 載入應用程式
  if (isDev) {
    // 開發模式：載入 Vite 開發伺服器
    mainWindow.loadURL('http://localhost:5173').catch(error => {
      logger.error('無法載入開發伺服器', error);
      errorHandler.handleError(error, {
        type: 'NETWORK',
        context: { url: 'http://localhost:5173' }
      });
    });
    mainWindow.webContents.openDevTools(); // 開啟開發者工具
  } else {
    // 生產模式：載入建置後的檔案
    const indexPath = path.join(__dirname, '../renderer/index.html');
    mainWindow.loadFile(indexPath).catch(error => {
      logger.error('無法載入應用程式檔案', error);
      errorHandler.handleError(error, {
        type: 'FILESYSTEM',
        context: { path: indexPath }
      });
    });
  }

  // 視窗事件處理
  setupMainWindowEvents();

  // 視窗準備好時顯示
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    logger.info('主視窗已顯示');
    
    // 開發模式下聚焦視窗
    if (isDev) {
      mainWindow.focus();
    }
  });
  
  } catch (error) {
    logger.error('建立主視窗失敗', error);
    errorHandler.handleError(error, {
      type: 'APPLICATION',
      context: { action: 'createMainWindow' }
    });
    throw error;
  }
}

/**
 * 設定主視窗事件處理
 */
function setupMainWindowEvents() {
  // 視窗關閉事件
  mainWindow.on('closed', () => {
    logger.info('主視窗已關閉');
    mainWindow = null;
  });

  // 防止新視窗開啟 (安全考量)
  mainWindow.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });

  // 防止導航到外部網站 (安全考量)
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('http://localhost:5173') && !url.startsWith('file://')) {
      logger.warn('阻止導航到外部網站', { url });
      event.preventDefault();
    }
  });

  // 處理證書錯誤 (僅開發模式)
  if (isDev) {
    mainWindow.webContents.on('certificate-error', (event, url, error, certificate, callback) => {
      logger.warn('忽略證書錯誤 (開發模式)', { url, error });
      event.preventDefault();
      callback(true);
    });
  }
}

/**
 * 取得應用程式圖示路徑
 */
function getAppIcon() {
  const iconPath = path.join(__dirname, '../../assets/icons');
  
  switch (process.platform) {
    case 'win32':
      return path.join(iconPath, 'icon.ico');
    case 'darwin':
      return path.join(iconPath, 'icon.icns');
    default:
      return path.join(iconPath, 'icon.png');
  }
}

/**
 * 應用程式準備就緒事件
 */
app.whenReady().then(() => {
  logger.info('應用程式已準備就緒');
  
  // 設定應用程式安全性
  setupAppSecurity();
  
  // 建立主視窗
  createMainWindow();
  
  // 初始化自動更新（僅在生產環境）
  if (!isDev) {
    try {
      updater.initialize();
      updateIPCHandlers = new UpdateIPCHandlers(updater);
      logger.info('自動更新系統已初始化');
    } catch (error) {
      logger.error('自動更新初始化失敗', error);
      // 更新失敗不應影響應用程式運行
    }
  } else {
    // 開發環境也初始化 IPC 處理器以便測試
    updateIPCHandlers = new UpdateIPCHandlers(updater);
  }

  // macOS 專用：當 dock 圖示被點擊且沒有其他視窗開啟時，重新建立視窗
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      logger.info('重新建立視窗 (macOS activate 事件)');
      createMainWindow();
    }
  });
}).catch(error => {
  logger.error('應用程式初始化失敗', error);
  errorHandler.handleError(error, {
    type: 'APPLICATION',
    severity: 'CRITICAL',
    context: { action: 'appReady' }
  });
  app.quit();
});

/**
 * 所有視窗關閉事件
 */
app.on('window-all-closed', () => {
  // macOS 系統通常會保持應用程式運行，即使所有視窗都關閉
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

/**
 * 應用程式將要退出事件
 */
app.on('before-quit', (event) => {
  // 在這裡可以進行清理工作或詢問使用者是否要儲存資料
  logger.info('應用程式即將退出');
  
  // 清理更新 IPC 處理器
  if (updateIPCHandlers) {
    updateIPCHandlers.destroy();
  }
  
  // 清空日誌佇列
  logger.close().catch(error => {
    console.error('無法正確關閉日誌系統:', error);
  });
});

/**
 * 設定應用程式安全性
 */
function setupAppSecurity() {
  logger.info('設定應用程式安全性');
  
  // 防止新視窗建立
  app.on('web-contents-created', (event, contents) => {
    contents.on('new-window', (event, navigationUrl) => {
      logger.warn('阻止新視窗建立', { url: navigationUrl });
      event.preventDefault();
    });

    contents.on('will-navigate', (event, navigationUrl) => {
      const parsedUrl = new URL(navigationUrl);
      
      // 只允許載入本地檔案或開發伺服器
      if (parsedUrl.origin !== 'http://localhost:5173' && !navigationUrl.startsWith('file://')) {
        logger.warn('阻止導航到未授權的 URL', { url: navigationUrl });
        event.preventDefault();
      }
    });
  });

  // 設定 CSP (Content Security Policy)
  app.on('web-contents-created', (event, contents) => {
    contents.on('dom-ready', () => {
      if (!isDev) {
        contents.executeJavaScript(`
          const meta = document.createElement('meta');
          meta.httpEquiv = 'Content-Security-Policy';
          meta.content = "default-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';";
          document.head.appendChild(meta);
        `);
      }
    });
  });
}

/**
 * 取得主視窗實例 (供其他模組使用)
 */
function getMainWindow() {
  return mainWindow;
}

/**
 * 應用程式是否準備就緒
 */
function isAppReady() {
  return app.isReady();
}

// 匯出函式供測試使用
module.exports = {
  createMainWindow,
  getMainWindow,
  isAppReady,
  setupAppSecurity
};