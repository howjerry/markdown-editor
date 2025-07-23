/**
 * Electron 主程序入口點 - 獨立版本
 * 所有依賴都內聯，避免模組路徑問題
 */

const { app, BrowserWindow, dialog, Menu } = require('electron');
const path = require('path');
const isDev = process.env.NODE_ENV === 'development';

// 內聯日誌功能
const logger = {
  info: (msg) => console.log(`[${new Date().toISOString()}] [INFO] ${msg}`),
  warn: (msg) => console.warn(`[${new Date().toISOString()}] [WARN] ${msg}`),
  error: (msg) => console.error(`[${new Date().toISOString()}] [ERROR] ${msg}`),
  debug: (msg) => {
    if (isDev) console.log(`[${new Date().toISOString()}] [DEBUG] ${msg}`);
  }
};

// 內聯錯誤處理
const errorHandler = {
  handleError: (error, context = '') => {
    logger.error(`${context}: ${error.message}`);
    if (isDev) {
      console.error(error.stack);
    }
    
    // 顯示用戶友好的錯誤對話框
    dialog.showErrorBox('應用程式錯誤', `發生錯誤: ${error.message}`);
  }
};

// 設置全域錯誤處理
process.on('uncaughtException', (error) => {
  errorHandler.handleError(error, '未捕獲的異常');
});

process.on('unhandledRejection', (reason) => {
  errorHandler.handleError(new Error(reason), '未處理的Promise拒絕');
});

/**
 * 主視窗實例
 */
let mainWindow = null;

/**
 * 創建主視窗
 */
function createMainWindow() {
  logger.info('創建主視窗');

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    show: false, // 先隱藏，載入完成後顯示
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload-standalone.js')
    },
    titleBarStyle: 'default',
    icon: path.join(__dirname, '../../build/icons/icon.png')
  });

  // 載入主應用程式頁面  
  // Electron 啟動路徑是專案根目錄，__dirname 是 src/main/
  const rendererPath = path.join(__dirname, '../renderer/index.html');
  const absoluteRendererPath = path.resolve(rendererPath);
  
  logger.info(`載入主應用程式: ${absoluteRendererPath}`);
  logger.info(`__dirname: ${__dirname}`);
  logger.info(`process.cwd(): ${process.cwd()}`);
  
  // 檢查檔案是否存在
  const fs = require('fs');
  if (fs.existsSync(absoluteRendererPath)) {
    logger.info('HTML 檔案存在，開始載入');
    mainWindow.loadFile(absoluteRendererPath);
  } else {
    logger.error(`HTML 檔案不存在: ${absoluteRendererPath}`);
    
    // 嘗試其他可能的路徑
    const altPaths = [
      path.join(process.cwd(), 'src/renderer/index.html'),
      path.join(__dirname, '../../src/renderer/index.html'),
      path.join(__dirname, 'renderer/index.html')
    ];
    
    let found = false;
    for (const altPath of altPaths) {
      logger.info(`嘗試路徑: ${altPath}`);
      if (fs.existsSync(altPath)) {
        logger.info(`找到檔案: ${altPath}`);
        mainWindow.loadFile(altPath);
        found = true;
        break;
      }
    }
    
    if (!found) {
      // 載入診斷頁面
      const debugPath = path.join(process.cwd(), 'debug.html');
      logger.info(`載入診斷頁面: ${debugPath}`);
      if (fs.existsSync(debugPath)) {
        mainWindow.loadFile(debugPath);
      } else {
        logger.error('所有路徑都找不到檔案');
      }
    }
  }

  // 視窗載入完成後顯示
  mainWindow.once('ready-to-show', () => {
    logger.info('主視窗準備顯示');
    mainWindow.show();
    
    // 總是開啟開發者工具來檢查問題
    mainWindow.webContents.openDevTools();
  });

  // 視窗關閉事件
  mainWindow.on('closed', () => {
    logger.info('主視窗已關閉');
    mainWindow = null;
  });

  // 設置基本選單
  createMenu();

  return mainWindow;
}

/**
 * 創建應用程式選單
 */
function createMenu() {
  const template = [
    {
      label: '檔案',
      submenu: [
        {
          label: '新增筆記',
          accelerator: 'CmdOrCtrl+N',
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.send('menu-new-note');
            }
          }
        },
        {
          label: '開啟檔案',
          accelerator: 'CmdOrCtrl+O',
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.send('menu-open-file');
            }
          }
        },
        {
          label: '儲存',
          accelerator: 'CmdOrCtrl+S',
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.send('menu-save');
            }
          }
        },
        { type: 'separator' },
        {
          label: '退出',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: '編輯',
      submenu: [
        { role: 'undo', label: '撤銷' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪下' },
        { role: 'copy', label: '複製' },
        { role: 'paste', label: '貼上' },
        { role: 'selectall', label: '全選' }
      ]
    },
    {
      label: '檢視',
      submenu: [
        { role: 'reload', label: '重新載入' },
        { role: 'forcereload', label: '強制重新載入' },
        { role: 'toggledevtools', label: '開發者工具' },
        { type: 'separator' },
        { role: 'resetzoom', label: '實際大小' },
        { role: 'zoomin', label: '放大' },
        { role: 'zoomout', label: '縮小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '全螢幕' }
      ]
    },
    {
      label: '視窗',
      submenu: [
        { role: 'minimize', label: '最小化' },
        { role: 'close', label: '關閉' }
      ]
    },
    {
      label: '說明',
      submenu: [
        {
          label: '關於',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: '關於 Markdown Editor',
              message: 'Markdown Editor',
              detail: '極簡的 Markdown 筆記編輯器\n版本 1.0.0'
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// 應用程式事件處理
app.whenReady().then(() => {
  logger.info('應用程式準備就緒');
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  logger.info('所有視窗已關閉');
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', (event) => {
  logger.info('應用程式即將退出');
});

// 安全設置
app.on('web-contents-created', (event, contents) => {
  contents.on('new-window', (event, navigationUrl) => {
    event.preventDefault();
    logger.warn(`嘗試開啟新視窗被阻止: ${navigationUrl}`);
  });

  contents.on('will-navigate', (event, navigationUrl) => {
    if (navigationUrl !== contents.getURL()) {
      event.preventDefault();
      logger.warn(`嘗試導航被阻止: ${navigationUrl}`);
    }
  });
});

logger.info('主程序已初始化');