/*
---
task_id: "6.3"
status: "Completed"
next_task: "6.4"
documentation_status: "Completed"  
documentation_next_task: "6.4"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * IPCManager 類別
 * 管理主程序和渲染程序間的 IPC 通信
 * 提供檔案操作、視窗控制等通信介面，包含錯誤處理和安全機制
 */

const { ipcMain, dialog, shell } = require('electron');
const fs = require('fs').promises;
const path = require('path');
const { APP_INFO } = require(path.join(__dirname, '../shared/constants'));
const { errorHandler, ErrorTypes } = require(path.join(__dirname, '../shared/error-handler'));
const { logger } = require(path.join(__dirname, '../shared/logger'));

class IPCManager {
  constructor(mainWindow, trayManager = null, menuManager = null, updater = null) {
    this.mainWindow = mainWindow;
    this.trayManager = trayManager;
    this.menuManager = menuManager;
    this.updater = updater;
    
    // IPC 通道註冊狀態
    this.registeredChannels = new Set();
    
    // 通信安全設定
    this.maxPayloadSize = 10 * 1024 * 1024; // 10MB
    this.rateLimitMap = new Map(); // 頻率限制
    this.rateLimitWindow = 1000; // 1秒
    this.maxRequestsPerWindow = 100;
    
    logger.info('IPCManager 已初始化');
  }

  /**
   * 初始化所有 IPC 通信通道
   */
  initialize() {
    try {
      this.registerFileOperations();
      this.registerWindowOperations();
      this.registerNoteOperations();
      this.registerThemeOperations();
      this.registerSettingsOperations();
      this.registerMenuOperations();
      this.registerTrayOperations();
      this.registerDialogOperations();
      this.registerSystemOperations();
      this.registerUpdateOperations();
      this.registerErrorHandling();
      
      logger.info('IPC 通信通道初始化完成');
      return true;
    } catch (error) {
      logger.error('IPC 通信通道初始化失敗:', error);
      return false;
    }
  }

  /**
   * 註冊檔案操作通道
   */
  registerFileOperations() {
    // 讀取檔案
    this.registerChannel('file-read', async (event, filePath) => {
      try {
        this.validateFilePath(filePath);
        const content = await fs.readFile(filePath, 'utf8');
        return { success: true, content };
      } catch (error) {
        logger.error('讀取檔案失敗:', error);
        await errorHandler.handleError(error, {
          type: ErrorTypes.FILESYSTEM,
          context: { operation: 'readFile', path: filePath }
        });
        return { success: false, error: error.message };
      }
    });

    // 寫入檔案
    this.registerChannel('file-write', async (event, filePath, content) => {
      try {
        this.validateFilePath(filePath);
        this.validatePayloadSize(content);
        
        await fs.writeFile(filePath, content, 'utf8');
        return { success: true };
      } catch (error) {
        logger.error('寫入檔案失敗:', error);
        await errorHandler.handleError(error, {
          type: ErrorTypes.FILESYSTEM,
          context: { operation: 'writeFile', path: filePath }
        });
        return { success: false, error: error.message };
      }
    });

    // 檢查檔案是否存在
    this.registerChannel('file-exists', async (event, filePath) => {
      try {
        this.validateFilePath(filePath);
        await fs.access(filePath);
        return { success: true, exists: true };
      } catch (error) {
        return { success: true, exists: false };
      }
    });

    // 建立目錄
    this.registerChannel('file-mkdir', async (event, dirPath) => {
      try {
        this.validateFilePath(dirPath);
        await fs.mkdir(dirPath, { recursive: true });
        return { success: true };
      } catch (error) {
        logger.error('建立目錄失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 刪除檔案
    this.registerChannel('file-delete', async (event, filePath) => {
      try {
        this.validateFilePath(filePath);
        await fs.unlink(filePath);
        return { success: true };
      } catch (error) {
        logger.error('刪除檔案失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 列出目錄內容
    this.registerChannel('file-list-dir', async (event, dirPath) => {
      try {
        this.validateFilePath(dirPath);
        const items = await fs.readdir(dirPath, { withFileTypes: true });
        
        const result = items.map(item => ({
          name: item.name,
          isDirectory: item.isDirectory(),
          isFile: item.isFile()
        }));
        
        return { success: true, items: result };
      } catch (error) {
        logger.error('列出目錄失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 獲取檔案統計資訊
    this.registerChannel('file-stat', async (event, filePath) => {
      try {
        this.validateFilePath(filePath);
        const stats = await fs.stat(filePath);
        
        return {
          success: true,
          stats: {
            size: stats.size,
            isFile: stats.isFile(),
            isDirectory: stats.isDirectory(),
            createdAt: stats.birthtime,
            modifiedAt: stats.mtime
          }
        };
      } catch (error) {
        logger.error('獲取檔案統計失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('檔案操作 IPC 通道已註冊');
  }

  /**
   * 註冊視窗操作通道
   */
  registerWindowOperations() {
    // 最小化視窗
    this.registerChannel('window-minimize', (event) => {
      try {
        if (this.mainWindow) {
          this.mainWindow.minimize();
        }
        return { success: true };
      } catch (error) {
        logger.error('最小化視窗失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 最大化視窗
    this.registerChannel('window-maximize', (event) => {
      try {
        if (this.mainWindow) {
          if (this.mainWindow.isMaximized()) {
            this.mainWindow.unmaximize();
          } else {
            this.mainWindow.maximize();
          }
        }
        return { success: true };
      } catch (error) {
        logger.error('最大化視窗失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 關閉視窗
    this.registerChannel('window-close', (event) => {
      try {
        if (this.mainWindow) {
          this.mainWindow.close();
        }
        return { success: true };
      } catch (error) {
        logger.error('關閉視窗失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 獲取視窗狀態
    this.registerChannel('window-get-state', (event) => {
      try {
        if (this.mainWindow) {
          const bounds = this.mainWindow.getBounds();
          return {
            success: true,
            state: {
              x: bounds.x,
              y: bounds.y,
              width: bounds.width,
              height: bounds.height,
              isMaximized: this.mainWindow.isMaximized(),
              isMinimized: this.mainWindow.isMinimized(),
              isVisible: this.mainWindow.isVisible(),
              isFocused: this.mainWindow.isFocused()
            }
          };
        }
        return { success: false, error: 'No main window available' };
      } catch (error) {
        logger.error('獲取視窗狀態失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 設定視窗邊界
    this.registerChannel('window-set-bounds', (event, bounds) => {
      try {
        if (this.mainWindow) {
          this.mainWindow.setBounds(bounds);
        }
        return { success: true };
      } catch (error) {
        logger.error('設定視窗邊界失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 聚焦視窗
    this.registerChannel('window-focus', (event) => {
      try {
        if (this.mainWindow) {
          this.mainWindow.focus();
        }
        return { success: true };
      } catch (error) {
        logger.error('聚焦視窗失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('視窗操作 IPC 通道已註冊');
  }

  /**
   * 註冊筆記操作通道
   */
  registerNoteOperations() {
    // 通知筆記狀態變更
    this.registerChannel('note-state-changed', (event, noteState) => {
      try {
        // 更新選單狀態
        if (this.menuManager) {
          this.menuManager.updateNoteState(noteState);
        }
        
        // 更新托盤狀態
        if (this.trayManager) {
          if (noteState.recentNotes) {
            this.trayManager.updateRecentNotes(noteState.recentNotes);
          }
        }
        
        return { success: true };
      } catch (error) {
        logger.error('處理筆記狀態變更失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 通知編輯器狀態變更
    this.registerChannel('editor-state-changed', (event, editorState) => {
      try {
        // 更新選單狀態
        if (this.menuManager) {
          this.menuManager.updateEditorState(editorState);
        }
        
        return { success: true };
      } catch (error) {
        logger.error('處理編輯器狀態變更失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 自動儲存筆記
    this.registerChannel('note-auto-save', async (event, noteData) => {
      try {
        this.validatePayloadSize(JSON.stringify(noteData));
        
        // 這裡可以實作自動儲存邏輯
        // 例如儲存到暫存檔案或通知其他模組
        
        return { success: true, timestamp: new Date().toISOString() };
      } catch (error) {
        logger.error('自動儲存筆記失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('筆記操作 IPC 通道已註冊');
  }

  /**
   * 註冊主題操作通道
   */
  registerThemeOperations() {
    // 設定主題
    this.registerChannel('theme-set', (event, theme) => {
      try {
        // 驗證主題值
        const validThemes = ['light', 'dark', 'auto'];
        if (!validThemes.includes(theme)) {
          throw new Error('Invalid theme value');
        }
        
        // 通知所有視窗主題變更
        if (this.mainWindow) {
          this.mainWindow.webContents.send('theme-changed', theme);
        }
        
        return { success: true, theme };
      } catch (error) {
        logger.error('設定主題失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 獲取系統主題
    this.registerChannel('theme-get-system', (event) => {
      try {
        const { nativeTheme } = require('electron');
        return {
          success: true,
          theme: nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
        };
      } catch (error) {
        logger.error('獲取系統主題失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('主題操作 IPC 通道已註冊');
  }

  /**
   * 註冊設定操作通道
   */
  registerSettingsOperations() {
    // 獲取應用程式資訊
    this.registerChannel('app-get-info', (event) => {
      try {
        return {
          success: true,
          info: APP_INFO
        };
      } catch (error) {
        logger.error('獲取應用程式資訊失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 獲取應用程式版本
    this.registerChannel('app-get-version', (event) => {
      try {
        const { app } = require('electron');
        return {
          success: true,
          version: app.getVersion(),
          electronVersion: process.versions.electron || 'unknown',
          nodeVersion: process.versions.node || 'unknown'
        };
      } catch (error) {
        logger.error('獲取應用程式版本失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 獲取用戶資料目錄
    this.registerChannel('app-get-user-data-path', (event) => {
      try {
        const { app } = require('electron');
        return {
          success: true,
          path: app.getPath('userData')
        };
      } catch (error) {
        logger.error('獲取用戶資料目錄失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('設定操作 IPC 通道已註冊');
  }

  /**
   * 註冊選單操作通道
   */
  registerMenuOperations() {
    // 更新選單狀態
    this.registerChannel('menu-update-state', (event, state) => {
      try {
        if (this.menuManager) {
          if (state.editorState) {
            this.menuManager.updateEditorState(state.editorState);
          }
          if (state.noteState) {
            this.menuManager.updateNoteState(state.noteState);
          }
          if (state.recentNotes) {
            this.menuManager.updateRecentNotes(state.recentNotes);
          }
        }
        return { success: true };
      } catch (error) {
        logger.error('更新選單狀態失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('選單操作 IPC 通道已註冊');
  }

  /**
   * 註冊托盤操作通道
   */
  registerTrayOperations() {
    // 顯示托盤通知
    this.registerChannel('tray-show-notification', (event, title, body, options = {}) => {
      try {
        if (this.trayManager) {
          this.trayManager.showTrayNotification(title, body, options);
        }
        return { success: true };
      } catch (error) {
        logger.error('顯示托盤通知失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 設定未讀通知狀態
    this.registerChannel('tray-set-unread', (event, hasUnread) => {
      try {
        if (this.trayManager) {
          this.trayManager.setUnreadNotifications(hasUnread);
        }
        return { success: true };
      } catch (error) {
        logger.error('設定托盤未讀狀態失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 更新最近筆記
    this.registerChannel('tray-update-recent-notes', (event, recentNotes) => {
      try {
        if (this.trayManager) {
          this.trayManager.updateRecentNotes(recentNotes);
        }
        return { success: true };
      } catch (error) {
        logger.error('更新托盤最近筆記失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('托盤操作 IPC 通道已註冊');
  }

  /**
   * 註冊對話框操作通道
   */
  registerDialogOperations() {
    // 顯示儲存對話框
    this.registerChannel('dialog-show-save', async (event, options) => {
      try {
        const result = await dialog.showSaveDialog(this.mainWindow, options);
        return { success: true, result };
      } catch (error) {
        logger.error('顯示儲存對話框失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 顯示開啟對話框
    this.registerChannel('dialog-show-open', async (event, options) => {
      try {
        const result = await dialog.showOpenDialog(this.mainWindow, options);
        return { success: true, result };
      } catch (error) {
        logger.error('顯示開啟對話框失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 顯示訊息對話框
    this.registerChannel('dialog-show-message', async (event, options) => {
      try {
        const result = await dialog.showMessageBox(this.mainWindow, options);
        return { success: true, result };
      } catch (error) {
        logger.error('顯示訊息對話框失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 顯示錯誤對話框
    this.registerChannel('dialog-show-error', (event, title, content) => {
      try {
        dialog.showErrorBox(title, content);
        return { success: true };
      } catch (error) {
        logger.error('顯示錯誤對話框失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('對話框操作 IPC 通道已註冊');
  }

  /**
   * 註冊系統操作通道
   */
  registerSystemOperations() {
    // 開啟外部連結
    this.registerChannel('system-open-external', async (event, url) => {
      try {
        // 驗證 URL 安全性
        this.validateUrl(url);
        await shell.openExternal(url);
        return { success: true };
      } catch (error) {
        logger.error('開啟外部連結失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 在檔案管理器中顯示檔案
    this.registerChannel('system-show-item-in-folder', (event, fullPath) => {
      try {
        this.validateFilePath(fullPath);
        shell.showItemInFolder(fullPath);
        return { success: true };
      } catch (error) {
        logger.error('在檔案管理器中顯示檔案失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 獲取系統資訊
    this.registerChannel('system-get-info', (event) => {
      try {
        return {
          success: true,
          info: {
            platform: process.platform,
            arch: process.arch,
            version: process.version,
            electronVersion: process.versions.electron,
            chromeVersion: process.versions.chrome,
            nodeVersion: process.versions.node
          }
        };
      } catch (error) {
        logger.error('獲取系統資訊失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('系統操作 IPC 通道已註冊');
  }

  /**
   * 註冊更新操作通道
   */
  registerUpdateOperations() {
    // 檢查更新
    this.registerChannel('update-check', async (event) => {
      try {
        if (!this.updater) {
          return { success: false, error: '更新系統未初始化' };
        }
        
        const result = await this.updater.checkForUpdates();
        return { success: true, result };
      } catch (error) {
        logger.error('檢查更新失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 獲取更新狀態
    this.registerChannel('update-get-status', (event) => {
      try {
        if (!this.updater) {
          return { success: false, error: '更新系統未初始化' };
        }
        
        const status = this.updater.getStatus();
        return { success: true, status };
      } catch (error) {
        logger.error('獲取更新狀態失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 下載更新
    this.registerChannel('update-download', async (event) => {
      try {
        if (!this.updater) {
          return { success: false, error: '更新系統未初始化' };
        }
        
        await this.updater.downloadUpdate();
        return { success: true };
      } catch (error) {
        logger.error('下載更新失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 安裝更新
    this.registerChannel('update-install', (event) => {
      try {
        if (!this.updater) {
          return { success: false, error: '更新系統未初始化' };
        }
        
        this.updater.quitAndInstall();
        return { success: true };
      } catch (error) {
        logger.error('安裝更新失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 設定自動更新
    this.registerChannel('update-set-auto', (event, enabled) => {
      try {
        if (!this.updater) {
          return { success: false, error: '更新系統未初始化' };
        }
        
        // 根據設定啟用或停用定期檢查
        if (enabled) {
          this.updater.startPeriodicCheck();
        } else {
          this.updater.stopPeriodicCheck();
        }
        
        return { success: true, enabled };
      } catch (error) {
        logger.error('設定自動更新失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 設定更新檢查間隔
    this.registerChannel('update-set-interval', (event, hours) => {
      try {
        if (!this.updater) {
          return { success: false, error: '更新系統未初始化' };
        }
        
        // 驗證小時數
        if (typeof hours !== 'number' || hours < 1 || hours > 168) {
          return { success: false, error: '更新間隔必須在 1-168 小時之間' };
        }
        
        this.updater.setCheckInterval(hours);
        return { success: true, interval: hours };
      } catch (error) {
        logger.error('設定更新檢查間隔失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('更新操作 IPC 通道已註冊');
  }

  /**
   * 註冊錯誤處理通道
   */
  registerErrorHandling() {
    // 處理渲染程序錯誤
    this.registerChannel('error-report', (event, errorData) => {
      try {
        logger.error('渲染程序錯誤報告:', errorData);
        
        // 可以在這裡實作錯誤日誌記錄
        // 例如寫入錯誤日誌檔案或發送到錯誤追蹤服務
        
        return { success: true, timestamp: new Date().toISOString() };
      } catch (error) {
        logger.error('處理錯誤報告失敗:', error);
        return { success: false, error: error.message };
      }
    });

    // 處理未捕獲的異常
    this.registerChannel('error-unhandled', (event, errorData) => {
      try {
        logger.error('未捕獲的渲染程序異常:', errorData);
        
        // 記錄嚴重錯誤
        this.logCriticalError(errorData);
        
        return { success: true };
      } catch (error) {
        logger.error('處理未捕獲異常失敗:', error);
        return { success: false, error: error.message };
      }
    });

    logger.info('錯誤處理 IPC 通道已註冊');
  }

  /**
   * 註冊 IPC 通道
   * @param {string} channel - 通道名稱
   * @param {Function} handler - 處理函式
   */
  registerChannel(channel, handler) {
    if (this.registeredChannels.has(channel)) {
      logger.warn(`IPC 通道 ${channel} 已存在，將覆蓋現有處理器`);
    }

    // 包裝處理器以加入安全檢查和錯誤處理
    const wrappedHandler = async (event, ...args) => {
      try {
        // 頻率限制檢查
        if (!this.checkRateLimit(event.sender)) {
          logger.warn('IPC 請求頻率超限');
          return { success: false, error: 'Rate limit exceeded' };
        }

        // 執行原始處理器
        const result = await handler(event, ...args);
        return result;
      } catch (error) {
        logger.error(`IPC 通道 ${channel} 處理錯誤:`, error);
        return { success: false, error: error.message };
      }
    };

    ipcMain.handle(channel, wrappedHandler);
    this.registeredChannels.add(channel);
    
    logger.info(`IPC 通道已註冊: ${channel}`);
  }

  /**
   * 檢查頻率限制
   * @param {WebContents} sender - 發送者
   * @returns {boolean} 是否允許請求
   */
  checkRateLimit(sender) {
    const senderId = sender.id;
    const now = Date.now();
    
    if (!this.rateLimitMap.has(senderId)) {
      this.rateLimitMap.set(senderId, { count: 1, windowStart: now });
      return true;
    }
    
    const senderData = this.rateLimitMap.get(senderId);
    
    // 檢查是否在同一時間窗口內
    if (now - senderData.windowStart < this.rateLimitWindow) {
      senderData.count++;
      if (senderData.count > this.maxRequestsPerWindow) {
        return false;
      }
    } else {
      // 開始新的時間窗口
      senderData.count = 1;
      senderData.windowStart = now;
    }
    
    return true;
  }

  /**
   * 驗證檔案路徑安全性
   * @param {string} filePath - 檔案路徑
   */
  validateFilePath(filePath) {
    if (!filePath || typeof filePath !== 'string') {
      throw new Error('Invalid file path');
    }

    // 檢查路徑遍歷攻擊
    if (filePath.includes('..') || filePath.includes('//')) {
      throw new Error('Potentially unsafe file path');
    }

    // 檢查絕對路徑
    if (!path.isAbsolute(filePath)) {
      throw new Error('File path must be absolute');
    }
  }

  /**
   * 驗證 URL 安全性
   * @param {string} url - URL
   */
  validateUrl(url) {
    if (!url || typeof url !== 'string') {
      throw new Error('Invalid URL');
    }

    try {
      const parsedUrl = new URL(url);
      
      // 只允許 http 和 https 協議
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('Only HTTP and HTTPS protocols are allowed');
      }
    } catch (error) {
      if (error.message.includes('HTTP')) {
        throw error;
      }
      throw new Error('Invalid URL format');
    }
  }

  /**
   * 驗證負載大小
   * @param {string} payload - 負載內容
   */
  validatePayloadSize(payload) {
    if (typeof payload === 'string') {
      const size = Buffer.byteLength(payload, 'utf8');
      if (size > this.maxPayloadSize) {
        throw new Error(`Payload size ${size} exceeds maximum ${this.maxPayloadSize}`);
      }
    }
  }

  /**
   * 記錄嚴重錯誤
   * @param {Object} errorData - 錯誤資料
   */
  logCriticalError(errorData) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      type: 'critical',
      error: errorData,
      process: 'renderer'
    };
    
    logger.error('嚴重錯誤:', logEntry);
    
    // 可以在這裡實作寫入錯誤日誌檔案的邏輯
  }

  /**
   * 發送訊息到渲染程序
   * @param {string} channel - 通道名稱
   * @param {...any} args - 參數
   */
  sendToRenderer(channel, ...args) {
    try {
      if (this.mainWindow && this.mainWindow.webContents) {
        this.mainWindow.webContents.send(channel, ...args);
        return true;
      }
      return false;
    } catch (error) {
      logger.error('發送訊息到渲染程序失敗:', error);
      return false;
    }
  }

  /**
   * 廣播訊息到所有視窗
   * @param {string} channel - 通道名稱
   * @param {...any} args - 參數
   */
  broadcast(channel, ...args) {
    try {
      const { BrowserWindow } = require('electron');
      const windows = BrowserWindow.getAllWindows();
      
      windows.forEach(window => {
        if (window.webContents) {
          window.webContents.send(channel, ...args);
        }
      });
      
      return true;
    } catch (error) {
      logger.error('廣播訊息失敗:', error);
      return false;
    }
  }

  /**
   * 設定主視窗引用
   * @param {BrowserWindow} mainWindow - 主視窗實例
   */
  setMainWindow(mainWindow) {
    this.mainWindow = mainWindow;
    logger.info('IPC 管理器主視窗引用已設定');
  }

  /**
   * 設定托盤管理器引用
   * @param {TrayManager} trayManager - 托盤管理器實例
   */
  setTrayManager(trayManager) {
    this.trayManager = trayManager;
    logger.info('IPC 管理器托盤管理器引用已設定');
  }

  /**
   * 設定選單管理器引用
   * @param {MenuManager} menuManager - 選單管理器實例
   */
  setMenuManager(menuManager) {
    this.menuManager = menuManager;
    logger.info('IPC 管理器選單管理器引用已設定');
  }

  /**
   * 設定更新器引用
   * @param {AutoUpdater} updater - 更新器實例
   */
  setUpdater(updater) {
    this.updater = updater;
    logger.info('IPC 管理器更新器引用已設定');
  }

  /**
   * 獲取 IPC 通信統計資訊
   * @returns {Object} 統計資訊
   */
  getStats() {
    return {
      registeredChannels: Array.from(this.registeredChannels),
      channelCount: this.registeredChannels.size,
      rateLimitEntries: this.rateLimitMap.size,
      maxPayloadSize: this.maxPayloadSize,
      rateLimitWindow: this.rateLimitWindow,
      maxRequestsPerWindow: this.maxRequestsPerWindow
    };
  }

  /**
   * 清理資源
   */
  destroy() {
    try {
      // 移除所有 IPC 監聽器
      this.registeredChannels.forEach(channel => {
        ipcMain.removeAllListeners(channel);
      });
      
      // 清理內部狀態
      this.registeredChannels.clear();
      this.rateLimitMap.clear();
      
      this.mainWindow = null;
      this.trayManager = null;
      this.menuManager = null;
      
      logger.info('IPC 管理器已銷毀');
    } catch (error) {
      logger.error('銷毀 IPC 管理器失敗:', error);
    }
  }
}

module.exports = IPCManager;