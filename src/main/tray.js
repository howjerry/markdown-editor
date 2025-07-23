/*
---
task_id: "6.1"
status: "Completed"
next_task: "6.2"
documentation_status: "Completed"  
documentation_next_task: "6.2"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * TrayManager 類別
 * 管理系統托盤功能，包括托盤圖示、右鍵選單、視窗控制等
 * 提供快速存取應用程式和常用功能的便捷方式
 */

const { Tray, Menu, nativeImage, dialog, shell, app, BrowserWindow } = require('electron');
const path = require('path');
const { APP_INFO } = require(path.join(__dirname, '../shared/constants'));

class TrayManager {
  constructor(mainWindow) {
    this.tray = null;
    this.mainWindow = mainWindow;
    this.contextMenu = null;
    this.isQuitting = false;
    
    // 托盤圖示路徑
    this.iconPath = this.getTrayIconPath();
    
    // 托盤提示文字
    this.tooltipText = APP_INFO.NAME;
    
    // 托盤狀態
    this.isVisible = false;
    this.hasUnreadNotifications = false;
    
    // 最近打開的筆記 (用於快速存取)
    this.recentNotes = [];
    this.maxRecentNotes = 5;
    
    console.log('TrayManager 已初始化');
  }

  /**
   * 建立系統托盤
   */
  create() {
    try {
      // 載入托盤圖示
      const icon = nativeImage.createFromPath(this.iconPath);
      
      // 建立托盤實例
      this.tray = new Tray(icon);
      
      // 設定托盤提示文字
      this.tray.setToolTip(this.tooltipText);
      
      // 建立右鍵選單
      this.buildContextMenu();
      
      // 設定事件監聽器
      this.setupEventListeners();
      
      this.isVisible = true;
      console.log('系統托盤建立成功');
      
      return true;
    } catch (error) {
      console.error('建立系統托盤失敗:', error);
      return false;
    }
  }

  /**
   * 取得托盤圖示路徑
   * @returns {string} 圖示檔案路徑
   */
  getTrayIconPath() {
    const platform = process.platform;
    
    // 根據平台選擇適當的圖示
    let iconName;
    if (platform === 'win32') {
      iconName = 'tray-icon.ico';
    } else if (platform === 'darwin') {
      iconName = 'tray-iconTemplate.png'; // macOS 建議使用 Template 後綴
    } else {
      iconName = 'tray-icon.png'; // Linux
    }
    
    // 預設圖示路徑 (如果沒有找到專用圖示，使用應用程式圖示)
    const defaultPath = path.join(__dirname, '../../assets/icons', iconName);
    const fallbackPath = path.join(__dirname, '../../assets/icons/app-icon.png');
    
    // 檢查檔案是否存在，不存在則使用後備圖示
    try {
      require('fs').accessSync(defaultPath);
      return defaultPath;
    } catch (error) {
      console.warn(`托盤圖示 ${iconName} 不存在，使用後備圖示`);
      return fallbackPath;
    }
  }

  /**
   * 建立右鍵選單
   */
  buildContextMenu() {
    const template = [
      {
        label: '顯示主視窗',
        click: () => this.showMainWindow()
      },
      {
        label: '隱藏主視窗',
        click: () => this.hideMainWindow()
      },
      { type: 'separator' },
      {
        label: '新增筆記',
        accelerator: 'CmdOrCtrl+N',
        click: () => this.createNewNote()
      },
      {
        label: '開啟筆記',
        accelerator: 'CmdOrCtrl+O',
        click: () => this.openNote()
      },
      { type: 'separator' },
      {
        label: '最近的筆記',
        submenu: this.buildRecentNotesMenu()
      },
      { type: 'separator' },
      {
        label: '偏好設定',
        accelerator: 'CmdOrCtrl+,',
        click: () => this.openPreferences()
      },
      {
        label: '關於',
        click: () => this.showAbout()
      },
      { type: 'separator' },
      {
        label: '結束應用程式',
        accelerator: 'CmdOrCtrl+Q',
        click: () => this.quitApplication()
      }
    ];
    
    this.contextMenu = Menu.buildFromTemplate(template);
    this.tray.setContextMenu(this.contextMenu);
    
    console.log('托盤右鍵選單已建立');
  }

  /**
   * 建立最近筆記選單
   * @returns {Array} 選單項目陣列
   */
  buildRecentNotesMenu() {
    if (this.recentNotes.length === 0) {
      return [
        {
          label: '無最近筆記',
          enabled: false
        }
      ];
    }
    
    const recentMenu = this.recentNotes.map(note => ({
      label: note.title || '未命名筆記',
      click: () => this.openRecentNote(note.id)
    }));
    
    // 添加清除最近筆記選項
    recentMenu.push(
      { type: 'separator' },
      {
        label: '清除最近筆記',
        click: () => this.clearRecentNotes()
      }
    );
    
    return recentMenu;
  }

  /**
   * 設定事件監聽器
   */
  setupEventListeners() {
    if (!this.tray) return;
    
    // 左鍵點擊托盤圖示
    this.tray.on('click', (event, bounds) => {
      // 在 Windows 和 Linux 上，左鍵點擊切換視窗顯示/隱藏
      if (process.platform !== 'darwin') {
        this.toggleMainWindow();
      }
    });
    
    // 雙擊托盤圖示
    this.tray.on('double-click', () => {
      this.showMainWindow();
    });
    
    // 右鍵點擊 (在某些平台上)
    this.tray.on('right-click', () => {
      this.tray.popUpContextMenu();
    });
    
    // 監聽主視窗事件
    if (this.mainWindow) {
      // 視窗關閉時隱藏到托盤而不是退出
      this.mainWindow.on('close', (event) => {
        if (!this.isQuitting) {
          event.preventDefault();
          this.hideMainWindow();
          this.showTrayNotification('應用程式已最小化到系統托盤', '點擊托盤圖示可重新開啟');
        }
      });
      
      // 視窗最小化時
      this.mainWindow.on('minimize', () => {
        if (process.platform === 'darwin') {
          // macOS 上最小化到 Dock
          this.mainWindow.hide();
        } else {
          // 其他平台隱藏到托盤
          this.hideMainWindow();
        }
      });
      
      // 視窗顯示時更新托盤選單
      this.mainWindow.on('show', () => {
        this.updateContextMenu();
      });
      
      // 視窗隱藏時更新托盤選單
      this.mainWindow.on('hide', () => {
        this.updateContextMenu();
      });
    }
    
    console.log('托盤事件監聽器已設定');
  }

  /**
   * 顯示主視窗
   */
  showMainWindow() {
    if (this.mainWindow) {
      if (this.mainWindow.isMinimized()) {
        this.mainWindow.restore();
      }
      
      this.mainWindow.show();
      this.mainWindow.focus();
      
      // 在 macOS 上，恢復應用程式到 Dock
      if (process.platform === 'darwin') {
        app.dock.show();
      }
      
      console.log('主視窗已顯示');
    }
  }

  /**
   * 隱藏主視窗
   */
  hideMainWindow() {
    if (this.mainWindow) {
      this.mainWindow.hide();
      
      // 在 macOS 上，從 Dock 隱藏應用程式
      if (process.platform === 'darwin') {
        app.dock.hide();
      }
      
      console.log('主視窗已隱藏');
    }
  }

  /**
   * 切換主視窗顯示狀態
   */
  toggleMainWindow() {
    if (this.mainWindow) {
      if (this.mainWindow.isVisible() && !this.mainWindow.isMinimized()) {
        this.hideMainWindow();
      } else {
        this.showMainWindow();
      }
    }
  }

  /**
   * 建立新筆記
   */
  createNewNote() {
    this.showMainWindow();
    
    // 發送建立新筆記的訊息到渲染程序
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('tray-create-note');
    }
    
    console.log('從托盤建立新筆記');
  }

  /**
   * 開啟筆記
   */
  openNote() {
    this.showMainWindow();
    
    // 發送開啟筆記的訊息到渲染程序
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('tray-open-note');
    }
    
    console.log('從托盤開啟筆記');
  }

  /**
   * 開啟最近的筆記
   * @param {string} noteId - 筆記 ID
   */
  openRecentNote(noteId) {
    this.showMainWindow();
    
    // 發送開啟特定筆記的訊息到渲染程序
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('tray-open-recent-note', noteId);
    }
    
    console.log('從托盤開啟最近筆記:', noteId);
  }

  /**
   * 開啟偏好設定
   */
  openPreferences() {
    this.showMainWindow();
    
    // 發送開啟設定的訊息到渲染程序
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('tray-open-preferences');
    }
    
    console.log('從托盤開啟偏好設定');
  }

  /**
   * 顯示關於對話框
   */
  showAbout() {
    const aboutInfo = {
      type: 'info',
      title: `關於 ${APP_INFO.NAME}`,
      message: APP_INFO.NAME,
      detail: `版本: ${APP_INFO.VERSION}\n${APP_INFO.DESCRIPTION}\n\n作者: ${APP_INFO.AUTHOR}`,
      buttons: ['確定'],
      icon: nativeImage.createFromPath(this.iconPath)
    };
    
    dialog.showMessageBox(this.mainWindow, aboutInfo);
    console.log('顯示關於對話框');
  }

  /**
   * 結束應用程式
   */
  quitApplication() {
    const response = dialog.showMessageBoxSync(this.mainWindow, {
      type: 'question',
      title: '結束應用程式',
      message: '確定要結束應用程式嗎？',
      detail: '所有未儲存的變更將會遺失。',
      buttons: ['結束', '取消'],
      defaultId: 1,
      cancelId: 1
    });
    
    if (response === 0) {
      this.isQuitting = true;
      app.quit();
      console.log('應用程式即將結束');
    }
  }

  /**
   * 顯示托盤通知
   * @param {string} title - 通知標題
   * @param {string} body - 通知內容
   * @param {Object} options - 額外選項
   */
  showTrayNotification(title, body, options = {}) {
    if (!this.tray) return;
    
    try {
      this.tray.displayBalloon({
        icon: this.iconPath,
        title: title,
        content: body,
        ...options
      });
      
      console.log('托盤通知已顯示:', title);
    } catch (error) {
      console.error('顯示托盤通知失敗:', error);
    }
  }

  /**
   * 更新托盤圖示
   * @param {string} iconPath - 新的圖示路徑
   */
  updateTrayIcon(iconPath) {
    if (!this.tray) return;
    
    try {
      const icon = nativeImage.createFromPath(iconPath);
      this.tray.setImage(icon);
      this.iconPath = iconPath;
      
      console.log('托盤圖示已更新');
    } catch (error) {
      console.error('更新托盤圖示失敗:', error);
    }
  }

  /**
   * 設定托盤提示文字
   * @param {string} text - 提示文字
   */
  setTooltip(text) {
    if (!this.tray) return;
    
    this.tray.setToolTip(text);
    this.tooltipText = text;
    
    console.log('托盤提示文字已更新:', text);
  }

  /**
   * 設定未讀通知狀態
   * @param {boolean} hasUnread - 是否有未讀通知
   */
  setUnreadNotifications(hasUnread) {
    this.hasUnreadNotifications = hasUnread;
    
    // 根據未讀狀態更新圖示或提示文字
    if (hasUnread) {
      this.setTooltip(`${this.tooltipText} - 有新通知`);
    } else {
      this.setTooltip(APP_INFO.NAME);
    }
  }

  /**
   * 更新最近筆記列表
   * @param {Array} notes - 最近筆記陣列
   */
  updateRecentNotes(notes) {
    this.recentNotes = notes.slice(0, this.maxRecentNotes);
    this.updateContextMenu();
    
    console.log('最近筆記列表已更新');
  }

  /**
   * 清除最近筆記
   */
  clearRecentNotes() {
    this.recentNotes = [];
    this.updateContextMenu();
    
    console.log('最近筆記已清除');
  }

  /**
   * 更新右鍵選單
   */
  updateContextMenu() {
    if (!this.tray) return;
    
    this.buildContextMenu();
    console.log('托盤右鍵選單已更新');
  }

  /**
   * 設定主視窗引用
   * @param {BrowserWindow} mainWindow - 主視窗實例
   */
  setMainWindow(mainWindow) {
    this.mainWindow = mainWindow;
    this.setupEventListeners();
    
    console.log('主視窗引用已設定');
  }

  /**
   * 檢查托盤是否可用
   * @returns {boolean} 托盤是否可用
   */
  isAvailable() {
    return Tray.isSupported();
  }

  /**
   * 取得托盤狀態
   * @returns {Object} 托盤狀態資訊
   */
  getStatus() {
    return {
      isVisible: this.isVisible,
      isSupported: this.isAvailable(),
      hasUnreadNotifications: this.hasUnreadNotifications,
      recentNotesCount: this.recentNotes.length,
      tooltipText: this.tooltipText
    };
  }

  /**
   * 銷毀托盤
   */
  destroy() {
    if (this.tray) {
      this.tray.destroy();
      this.tray = null;
      this.isVisible = false;
      
      console.log('系統托盤已銷毀');
    }
  }
}

module.exports = TrayManager;