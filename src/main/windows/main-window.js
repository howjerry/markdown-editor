/*
---
task_id: "1.4"
status: "Completed"
next_task: "2.1"
documentation_status: "Completed"
documentation_next_task: "2.1"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * MainWindow 類別
 * 負責主視窗的建立、管理和狀態保存
 */

const { BrowserWindow, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

class MainWindow {
  constructor(options = {}) {
    // 預設視窗設定
    this.defaultOptions = {
      width: 1400,
      height: 900,
      minWidth: 800,
      minHeight: 600,
      show: false,
      titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        enableRemoteModule: false,
        webSecurity: process.env.NODE_ENV !== 'development'
      }
    };

    // 合併使用者選項
    this.options = { ...this.defaultOptions, ...options };
    
    // 視窗實例
    this.window = null;
    
    // 視窗狀態檔案路徑
    this.stateFilePath = this.getWindowStateFilePath();
    
    // 是否正在關閉
    this.isClosing = false;
  }

  /**
   * 建立主視窗
   */
  async create() {
    try {
      // 載入之前儲存的視窗狀態
      const savedState = await this.loadWindowState();
      
      // 合併視窗狀態
      const windowOptions = {
        ...this.options,
        ...savedState,
        icon: this.getAppIcon(),
        webPreferences: {
          ...this.options.webPreferences,
          preload: path.join(__dirname, '../preload.js')
        }
      };

      // 建立瀏覽器視窗
      this.window = new BrowserWindow(windowOptions);

      // 設定事件處理
      this.setupEventHandlers();

      // 載入應用程式內容
      await this.loadContent();

      // 視窗準備好時顯示
      this.window.once('ready-to-show', () => {
        this.window.show();
        
        // 如果之前是最大化狀態，恢復最大化
        if (savedState.isMaximized) {
          this.window.maximize();
        }
        
        // 開發模式下聚焦視窗
        if (process.env.NODE_ENV === 'development') {
          this.window.focus();
        }
      });

      return this.window;
    } catch (error) {
      console.error('建立主視窗時發生錯誤:', error);
      throw error;
    }
  }

  /**
   * 設定事件處理器
   */
  setupEventHandlers() {
    if (!this.window) return;

    // 視窗關閉事件
    this.window.on('close', async (event) => {
      if (!this.isClosing) {
        event.preventDefault();
        await this.handleClose();
      }
    });

    // 視窗關閉完成事件
    this.window.on('closed', () => {
      this.window = null;
    });

    // 視窗調整大小事件
    this.window.on('resize', () => {
      this.saveWindowStateDebounced();
    });

    // 視窗移動事件
    this.window.on('move', () => {
      this.saveWindowStateDebounced();
    });

    // 視窗最大化/最小化事件
    this.window.on('maximize', () => {
      this.saveWindowStateDebounced();
    });

    this.window.on('unmaximize', () => {
      this.saveWindowStateDebounced();
    });

    // 防止開啟新視窗（安全性考量）
    this.window.webContents.setWindowOpenHandler(() => {
      return { action: 'deny' };
    });

    // 防止導航到外部網站（安全性考量）
    this.window.webContents.on('will-navigate', (event, url) => {
      const allowedUrls = [
        'http://localhost:5173',
        'file://'
      ];
      
      const isAllowed = allowedUrls.some(allowedUrl => 
        url.startsWith(allowedUrl)
      );
      
      if (!isAllowed) {
        event.preventDefault();
      }
    });

    // 開發模式下處理證書錯誤
    if (process.env.NODE_ENV === 'development') {
      this.window.webContents.on('certificate-error', (event, url, error, certificate, callback) => {
        event.preventDefault();
        callback(true);
      });
    }
  }

  /**
   * 載入應用程式內容
   */
  async loadContent() {
    if (!this.window) return;

    try {
      if (process.env.NODE_ENV === 'development') {
        // 開發模式：載入 Vite 開發伺服器
        await this.window.loadURL('http://localhost:5173');
        this.window.webContents.openDevTools();
      } else {
        // 生產模式：載入建置後的檔案
        const indexPath = path.join(__dirname, '../../renderer/index.html');
        await this.window.loadFile(indexPath);
      }
    } catch (error) {
      console.error('載入應用程式內容時發生錯誤:', error);
      throw error;
    }
  }

  /**
   * 處理視窗關閉
   */
  async handleClose() {
    try {
      this.isClosing = true;
      
      // 儲存視窗狀態
      await this.saveWindowState();
      
      // 這裡可以加入其他清理工作
      // 例如：通知渲染程序儲存資料
      
      // 關閉視窗
      if (this.window) {
        this.window.destroy();
      }
    } catch (error) {
      console.error('關閉視窗時發生錯誤:', error);
      // 即使發生錯誤也要關閉視窗
      if (this.window) {
        this.window.destroy();
      }
    }
  }

  /**
   * 載入視窗狀態
   */
  async loadWindowState() {
    try {
      if (!fs.existsSync(this.stateFilePath)) {
        return this.getDefaultWindowState();
      }

      const stateJson = await fs.promises.readFile(this.stateFilePath, 'utf8');
      const state = JSON.parse(stateJson);
      
      // 驗證狀態是否有效
      if (!this.isValidWindowState(state)) {
        return this.getDefaultWindowState();
      }

      return state;
    } catch (error) {
      console.error('載入視窗狀態時發生錯誤:', error);
      return this.getDefaultWindowState();
    }
  }

  /**
   * 儲存視窗狀態
   */
  async saveWindowState() {
    if (!this.window || this.window.isDestroyed()) return;

    try {
      const bounds = this.window.getBounds();
      const state = {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        isMaximized: this.window.isMaximized(),
        isFullScreen: this.window.isFullScreen()
      };

      // 確保目錄存在
      const stateDir = path.dirname(this.stateFilePath);
      await fs.promises.mkdir(stateDir, { recursive: true });

      // 寫入狀態檔案
      await fs.promises.writeFile(
        this.stateFilePath, 
        JSON.stringify(state, null, 2)
      );
    } catch (error) {
      console.error('儲存視窗狀態時發生錯誤:', error);
    }
  }

  /**
   * 防抖儲存視窗狀態
   */
  saveWindowStateDebounced() {
    if (this.saveStateTimer) {
      clearTimeout(this.saveStateTimer);
    }
    
    this.saveStateTimer = setTimeout(() => {
      this.saveWindowState();
    }, 1000);
  }

  /**
   * 取得預設視窗狀態
   */
  getDefaultWindowState() {
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.workAreaSize;
    
    return {
      x: Math.round((width - this.options.width) / 2),
      y: Math.round((height - this.options.height) / 2),
      width: this.options.width,
      height: this.options.height,
      isMaximized: false,
      isFullScreen: false
    };
  }

  /**
   * 驗證視窗狀態是否有效
   */
  isValidWindowState(state) {
    if (!state || typeof state !== 'object') return false;
    
    const requiredProps = ['x', 'y', 'width', 'height'];
    for (const prop of requiredProps) {
      if (typeof state[prop] !== 'number') return false;
    }

    // 檢查尺寸是否合理
    if (state.width < this.options.minWidth || 
        state.height < this.options.minHeight) {
      return false;
    }

    // 檢查位置是否在螢幕範圍內
    const displays = screen.getAllDisplays();
    const isOnScreen = displays.some(display => {
      const { x, y, width, height } = display.bounds;
      return state.x >= x && state.y >= y &&
             state.x < x + width && state.y < y + height;
    });

    return isOnScreen;
  }

  /**
   * 取得視窗狀態檔案路徑
   */
  getWindowStateFilePath() {
    const userDataPath = os.homedir();
    return path.join(userDataPath, 'MarkdownEditor', 'config', 'window-state.json');
  }

  /**
   * 取得應用程式圖示路徑
   */
  getAppIcon() {
    const iconPath = path.join(__dirname, '../../../assets/icons');
    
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
   * 取得視窗實例
   */
  getWindow() {
    return this.window;
  }

  /**
   * 檢查視窗是否已建立
   */
  isCreated() {
    return this.window !== null && !this.window.isDestroyed();
  }

  /**
   * 顯示視窗
   */
  show() {
    if (this.isCreated()) {
      this.window.show();
    }
  }

  /**
   * 隱藏視窗
   */
  hide() {
    if (this.isCreated()) {
      this.window.hide();
    }
  }

  /**
   * 聚焦視窗
   */
  focus() {
    if (this.isCreated()) {
      this.window.focus();
    }
  }

  /**
   * 最小化視窗
   */
  minimize() {
    if (this.isCreated()) {
      this.window.minimize();
    }
  }

  /**
   * 最大化視窗
   */
  maximize() {
    if (this.isCreated()) {
      if (this.window.isMaximized()) {
        this.window.unmaximize();
      } else {
        this.window.maximize();
      }
    }
  }

  /**
   * 關閉視窗
   */
  close() {
    if (this.isCreated()) {
      this.window.close();
    }
  }
}

module.exports = MainWindow;