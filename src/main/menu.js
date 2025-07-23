/*
---
task_id: "6.2"
status: "Completed"
next_task: "6.3"
documentation_status: "Completed"  
documentation_next_task: "6.3"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * MenuManager 類別
 * 管理應用程式原生選單系統，包括檔案操作、編輯功能、檢視選項等
 * 提供快捷鍵整合和選單狀態管理功能
 */

const { Menu, dialog, shell, app, ipcMain } = require('electron');
const path = require('path');
const { APP_INFO } = require(path.join(__dirname, '../shared/constants'));
const { errorHandler, ErrorTypes } = require(path.join(__dirname, '../shared/error-handler'));
const { logger } = require(path.join(__dirname, '../shared/logger'));

class MenuManager {
  constructor(mainWindow) {
    this.mainWindow = mainWindow;
    this.menu = null;
    this.isDarwin = process.platform === 'darwin';
    
    // 選單狀態
    this.canUndo = false;
    this.canRedo = false;
    this.hasSelection = false;
    this.currentNoteId = null;
    
    logger.info('MenuManager 已初始化');
  }

  /**
   * 建立應用程式選單
   */
  create() {
    try {
      const template = this.buildMenuTemplate();
      this.menu = Menu.buildFromTemplate(template);
      
      // 設定為應用程式選單
      Menu.setApplicationMenu(this.menu);
      
      // 設定 IPC 監聽器
      this.setupIpcListeners();
      
      logger.info('應用程式選單建立成功');
      return true;
    } catch (error) {
      logger.error('建立應用程式選單失敗:', error);
      return false;
    }
  }

  /**
   * 建立選單模板
   * @returns {Array} 選單模板陣列
   */
  buildMenuTemplate() {
    const template = [];
    
    // macOS 應用程式選單
    if (this.isDarwin) {
      template.push(this.buildAppMenu());
    }
    
    // 檔案選單
    template.push(this.buildFileMenu());
    
    // 編輯選單
    template.push(this.buildEditMenu());
    
    // 檢視選單
    template.push(this.buildViewMenu());
    
    // 格式選單
    template.push(this.buildFormatMenu());
    
    // 工具選單
    template.push(this.buildToolsMenu());
    
    // 視窗選單
    if (this.isDarwin) {
      template.push(this.buildWindowMenu());
    }
    
    // 說明選單
    template.push(this.buildHelpMenu());
    
    return template;
  }

  /**
   * 建立應用程式選單 (macOS)
   * @returns {Object} 應用程式選單項
   */
  buildAppMenu() {
    return {
      label: APP_INFO.NAME,
      submenu: [
        {
          label: `關於 ${APP_INFO.NAME}`,
          click: () => this.showAbout()
        },
        { type: 'separator' },
        {
          label: '偏好設定...',
          accelerator: 'CmdOrCtrl+,',
          click: () => this.openPreferences()
        },
        { type: 'separator' },
        {
          label: '服務',
          role: 'services',
          submenu: []
        },
        { type: 'separator' },
        {
          label: `隱藏 ${APP_INFO.NAME}`,
          accelerator: 'Command+H',
          role: 'hide'
        },
        {
          label: '隱藏其他',
          accelerator: 'Command+Shift+H',
          role: 'hideothers'
        },
        {
          label: '顯示全部',
          role: 'unhide'
        },
        { type: 'separator' },
        {
          label: `結束 ${APP_INFO.NAME}`,
          accelerator: 'Command+Q',
          click: () => this.quitApplication()
        }
      ]
    };
  }

  /**
   * 建立檔案選單
   * @returns {Object} 檔案選單項
   */
  buildFileMenu() {
    return {
      label: '檔案',
      submenu: [
        {
          label: '新增筆記',
          accelerator: 'CmdOrCtrl+N',
          click: () => this.createNewNote()
        },
        { type: 'separator' },
        {
          label: '開啟筆記...',
          accelerator: 'CmdOrCtrl+O',
          click: () => this.openNote()
        },
        {
          label: '開啟最近的',
          submenu: this.buildRecentNotesMenu()
        },
        { type: 'separator' },
        {
          label: '儲存',
          accelerator: 'CmdOrCtrl+S',
          enabled: false,
          click: () => this.saveNote()
        },
        {
          label: '另存新檔...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => this.saveNoteAs()
        },
        { type: 'separator' },
        {
          label: '匯入...',
          submenu: [
            {
              label: '從 Markdown 檔案',
              click: () => this.importFromMarkdown()
            },
            {
              label: '從 Text 檔案',
              click: () => this.importFromText()
            }
          ]
        },
        {
          label: '匯出...',
          submenu: [
            {
              label: '匯出為 Markdown',
              accelerator: 'CmdOrCtrl+E',
              enabled: false,
              click: () => this.exportAsMarkdown()
            },
            {
              label: '匯出為 HTML',
              enabled: false,
              click: () => this.exportAsHtml()
            },
            {
              label: '匯出為 PDF',
              enabled: false,
              click: () => this.exportAsPdf()
            }
          ]
        },
        { type: 'separator' },
        {
          label: '列印...',
          accelerator: 'CmdOrCtrl+P',
          enabled: false,
          click: () => this.printNote()
        },
        { type: 'separator' },
        ...(!this.isDarwin ? [
          {
            label: '偏好設定...',
            accelerator: 'CmdOrCtrl+,',
            click: () => this.openPreferences()
          },
          { type: 'separator' },
          {
            label: '結束',
            accelerator: 'CmdOrCtrl+Q',
            click: () => this.quitApplication()
          }
        ] : [])
      ]
    };
  }

  /**
   * 建立編輯選單
   * @returns {Object} 編輯選單項
   */
  buildEditMenu() {
    return {
      label: '編輯',
      submenu: [
        {
          label: '復原',
          accelerator: 'CmdOrCtrl+Z',
          enabled: this.canUndo,
          click: () => this.undo()
        },
        {
          label: '重做',
          accelerator: 'CmdOrCtrl+Shift+Z',
          enabled: this.canRedo,
          click: () => this.redo()
        },
        { type: 'separator' },
        {
          label: '剪下',
          accelerator: 'CmdOrCtrl+X',
          enabled: this.hasSelection,
          role: 'cut'
        },
        {
          label: '複製',
          accelerator: 'CmdOrCtrl+C',
          enabled: this.hasSelection,
          role: 'copy'
        },
        {
          label: '貼上',
          accelerator: 'CmdOrCtrl+V',
          role: 'paste'
        },
        {
          label: '全選',
          accelerator: 'CmdOrCtrl+A',
          role: 'selectall'
        },
        { type: 'separator' },
        {
          label: '尋找',
          accelerator: 'CmdOrCtrl+F',
          click: () => this.showSearch()
        },
        {
          label: '尋找並取代',
          accelerator: 'CmdOrCtrl+H',
          click: () => this.showReplace()
        },
        {
          label: '下一個',
          accelerator: 'F3',
          enabled: false,
          click: () => this.findNext()
        },
        {
          label: '上一個',
          accelerator: 'Shift+F3',
          enabled: false,
          click: () => this.findPrevious()
        }
      ]
    };
  }

  /**
   * 建立檢視選單
   * @returns {Object} 檢視選單項
   */
  buildViewMenu() {
    return {
      label: '檢視',
      submenu: [
        {
          label: '編輯器檢視',
          submenu: [
            {
              label: '僅編輯器',
              type: 'radio',
              checked: true,
              click: () => this.setViewMode('edit')
            },
            {
              label: '僅預覽',
              type: 'radio',
              click: () => this.setViewMode('preview')
            },
            {
              label: '分割檢視',
              type: 'radio',
              click: () => this.setViewMode('split')
            }
          ]
        },
        { type: 'separator' },
        {
          label: '顯示工具列',
          type: 'checkbox',
          checked: true,
          click: (menuItem) => this.toggleToolbar(menuItem.checked)
        },
        {
          label: '顯示側邊欄',
          type: 'checkbox',
          checked: true,
          click: (menuItem) => this.toggleSidebar(menuItem.checked)
        },
        {
          label: '顯示狀態列',
          type: 'checkbox',
          checked: true,
          click: (menuItem) => this.toggleStatusBar(menuItem.checked)
        },
        { type: 'separator' },
        {
          label: '主題',
          submenu: [
            {
              label: '淺色主題',
              type: 'radio',
              checked: true,
              click: () => this.setTheme('light')
            },
            {
              label: '深色主題',
              type: 'radio',
              click: () => this.setTheme('dark')
            },
            {
              label: '自動',
              type: 'radio',
              click: () => this.setTheme('auto')
            }
          ]
        },
        { type: 'separator' },
        {
          label: '縮放',
          submenu: [
            {
              label: '放大',
              accelerator: 'CmdOrCtrl+Plus',
              click: () => this.zoomIn()
            },
            {
              label: '縮小',
              accelerator: 'CmdOrCtrl+-',
              click: () => this.zoomOut()
            },
            {
              label: '重設縮放',
              accelerator: 'CmdOrCtrl+0',
              click: () => this.resetZoom()
            }
          ]
        },
        { type: 'separator' },
        {
          label: '重新整理',
          accelerator: 'CmdOrCtrl+R',
          click: () => this.reload()
        },
        {
          label: '開發者工具',
          accelerator: this.isDarwin ? 'Cmd+Alt+I' : 'Ctrl+Shift+I',
          click: () => this.toggleDevTools()
        }
      ]
    };
  }

  /**
   * 建立格式選單
   * @returns {Object} 格式選單項
   */
  buildFormatMenu() {
    return {
      label: '格式',
      submenu: [
        {
          label: '標題',
          submenu: [
            {
              label: '標題 1',
              accelerator: 'CmdOrCtrl+1',
              click: () => this.insertHeading(1)
            },
            {
              label: '標題 2',
              accelerator: 'CmdOrCtrl+2',
              click: () => this.insertHeading(2)
            },
            {
              label: '標題 3',
              accelerator: 'CmdOrCtrl+3',
              click: () => this.insertHeading(3)
            },
            {
              label: '標題 4',
              accelerator: 'CmdOrCtrl+4',
              click: () => this.insertHeading(4)
            },
            {
              label: '標題 5',
              accelerator: 'CmdOrCtrl+5',
              click: () => this.insertHeading(5)
            },
            {
              label: '標題 6',
              accelerator: 'CmdOrCtrl+6',
              click: () => this.insertHeading(6)
            }
          ]
        },
        { type: 'separator' },
        {
          label: '粗體',
          accelerator: 'CmdOrCtrl+B',
          click: () => this.insertFormat('**', '**')
        },
        {
          label: '斜體',
          accelerator: 'CmdOrCtrl+I',
          click: () => this.insertFormat('*', '*')
        },
        {
          label: '刪除線',
          accelerator: 'CmdOrCtrl+Shift+X',
          click: () => this.insertFormat('~~', '~~')
        },
        {
          label: '程式碼',
          accelerator: 'CmdOrCtrl+`',
          click: () => this.insertFormat('`', '`')
        },
        { type: 'separator' },
        {
          label: '連結',
          accelerator: 'CmdOrCtrl+K',
          click: () => this.insertLink()
        },
        {
          label: '圖片',
          accelerator: 'CmdOrCtrl+Shift+I',
          click: () => this.insertImage()
        },
        { type: 'separator' },
        {
          label: '無序清單',
          accelerator: 'CmdOrCtrl+Shift+8',
          click: () => this.insertList('unordered')
        },
        {
          label: '有序清單',
          accelerator: 'CmdOrCtrl+Shift+7',
          click: () => this.insertList('ordered')
        },
        {
          label: '引用',
          accelerator: 'CmdOrCtrl+Shift+.',
          click: () => this.insertFormat('> ', '')
        },
        {
          label: '程式碼區塊',
          accelerator: 'CmdOrCtrl+Shift+`',
          click: () => this.insertCodeBlock()
        },
        {
          label: '分隔線',
          click: () => this.insertFormat('\\n---\\n', '')
        },
        { type: 'separator' },
        {
          label: '表格',
          click: () => this.insertTable()
        }
      ]
    };
  }

  /**
   * 建立工具選單
   * @returns {Object} 工具選單項
   */
  buildToolsMenu() {
    return {
      label: '工具',
      submenu: [
        {
          label: '字數統計',
          click: () => this.showWordCount()
        },
        {
          label: '文件統計',
          click: () => this.showDocumentStats()
        },
        { type: 'separator' },
        {
          label: '拼字檢查',
          type: 'checkbox',
          checked: false,
          click: (menuItem) => this.toggleSpellCheck(menuItem.checked)
        },
        { type: 'separator' },
        {
          label: '匯入設定...',
          click: () => this.importSettings()
        },
        {
          label: '匯出設定...',
          click: () => this.exportSettings()
        },
        {
          label: '重設設定',
          click: () => this.resetSettings()
        }
      ]
    };
  }

  /**
   * 建立視窗選單 (macOS)
   * @returns {Object} 視窗選單項
   */
  buildWindowMenu() {
    return {
      label: '視窗',
      submenu: [
        {
          label: '最小化',
          accelerator: 'CmdOrCtrl+M',
          role: 'minimize'
        },
        {
          label: '關閉',
          accelerator: 'CmdOrCtrl+W',
          role: 'close'
        },
        { type: 'separator' },
        {
          label: '前置全部',
          role: 'front'
        }
      ]
    };
  }

  /**
   * 建立說明選單
   * @returns {Object} 說明選單項
   */
  buildHelpMenu() {
    return {
      label: '說明',
      submenu: [
        {
          label: 'Markdown 語法指南',
          click: () => this.openMarkdownGuide()
        },
        {
          label: '快捷鍵列表',
          accelerator: 'CmdOrCtrl+/',
          click: () => this.showShortcuts()
        },
        { type: 'separator' },
        {
          label: '檢查更新',
          click: () => this.checkForUpdates()
        },
        {
          label: '意見回饋',
          click: () => this.openFeedback()
        },
        { type: 'separator' },
        ...(!this.isDarwin ? [
          {
            label: `關於 ${APP_INFO.NAME}`,
            click: () => this.showAbout()
          }
        ] : [])
      ]
    };
  }

  /**
   * 建立最近筆記選單
   * @returns {Array} 最近筆記選單項目
   */
  buildRecentNotesMenu() {
    // 這裡應該從應用程式狀態獲取最近筆記
    // 暫時返回佔位項目
    return [
      {
        label: '無最近筆記',
        enabled: false
      }
    ];
  }

  /**
   * 設定 IPC 監聽器
   */
  setupIpcListeners() {
    // 監聽編輯器狀態變更
    ipcMain.on('menu-update-editor-state', (event, state) => {
      this.updateEditorState(state);
    });

    // 監聽筆記狀態變更
    ipcMain.on('menu-update-note-state', (event, noteState) => {
      this.updateNoteState(noteState);
    });

    // 監聽最近筆記更新
    ipcMain.on('menu-update-recent-notes', (event, recentNotes) => {
      this.updateRecentNotes(recentNotes);
    });

    logger.info('選單 IPC 監聽器已設定');
  }

  /**
   * 更新編輯器狀態
   * @param {Object} state - 編輯器狀態
   */
  updateEditorState(state) {
    this.canUndo = state.canUndo || false;
    this.canRedo = state.canRedo || false;
    this.hasSelection = state.hasSelection || false;
    
    // 重建選單以反映狀態變更
    this.rebuildMenu();
  }

  /**
   * 更新筆記狀態
   * @param {Object} noteState - 筆記狀態
   */
  updateNoteState(noteState) {
    this.currentNoteId = noteState.currentNoteId;
    
    // 重建選單以反映狀態變更
    this.rebuildMenu();
  }

  /**
   * 更新最近筆記
   * @param {Array} recentNotes - 最近筆記陣列
   */
  updateRecentNotes(recentNotes) {
    this.recentNotes = recentNotes || [];
    
    // 重建選單以反映變更
    this.rebuildMenu();
  }

  /**
   * 重建選單
   */
  rebuildMenu() {
    try {
      const template = this.buildMenuTemplate();
      this.menu = Menu.buildFromTemplate(template);
      Menu.setApplicationMenu(this.menu);
      
      logger.info('選單已重建');
    } catch (error) {
      logger.error('重建選單失敗:', error);
    }
  }

  // ==================== 檔案操作方法 ====================

  /**
   * 建立新筆記
   */
  createNewNote() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-create-note');
    }
    logger.info('從選單建立新筆記');
  }

  /**
   * 開啟筆記
   */
  openNote() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-open-note');
    }
    logger.info('從選單開啟筆記');
  }

  /**
   * 儲存筆記
   */
  saveNote() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-save-note');
    }
    logger.info('從選單儲存筆記');
  }

  /**
   * 另存新檔
   */
  saveNoteAs() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-save-note-as');
    }
    logger.info('從選單另存新檔');
  }

  // ==================== 編輯操作方法 ====================

  /**
   * 復原
   */
  undo() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-undo');
    }
    logger.info('從選單執行復原');
  }

  /**
   * 重做
   */
  redo() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-redo');
    }
    logger.info('從選單執行重做');
  }

  /**
   * 顯示搜尋
   */
  showSearch() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-show-search');
    }
    logger.info('從選單顯示搜尋');
  }

  /**
   * 顯示取代
   */
  showReplace() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-show-replace');
    }
    logger.info('從選單顯示取代');
  }

  /**
   * 尋找下一個
   */
  findNext() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-find-next');
    }
    logger.info('從選單尋找下一個');
  }

  /**
   * 尋找上一個
   */
  findPrevious() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-find-previous');
    }
    logger.info('從選單尋找上一個');
  }

  // ==================== 檢視操作方法 ====================

  /**
   * 設定檢視模式
   * @param {string} mode - 檢視模式 ('edit', 'preview', 'split')
   */
  setViewMode(mode) {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-set-view-mode', mode);
    }
    logger.info(`從選單設定檢視模式: ${mode}`);
  }

  /**
   * 切換工具列
   * @param {boolean} visible - 是否顯示
   */
  toggleToolbar(visible) {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-toggle-toolbar', visible);
    }
    logger.info(`從選單切換工具列: ${visible}`);
  }

  /**
   * 切換側邊欄
   * @param {boolean} visible - 是否顯示
   */
  toggleSidebar(visible) {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-toggle-sidebar', visible);
    }
    logger.info(`從選單切換側邊欄: ${visible}`);
  }

  /**
   * 切換狀態列
   * @param {boolean} visible - 是否顯示
   */
  toggleStatusBar(visible) {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-toggle-status-bar', visible);
    }
    logger.info(`從選單切換狀態列: ${visible}`);
  }

  /**
   * 設定主題
   * @param {string} theme - 主題名稱 ('light', 'dark', 'auto')
   */
  setTheme(theme) {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-set-theme', theme);
    }
    logger.info(`從選單設定主題: ${theme}`);
  }

  /**
   * 放大
   */
  zoomIn() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-zoom-in');
    }
    logger.info('從選單放大');
  }

  /**
   * 縮小
   */
  zoomOut() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-zoom-out');
    }
    logger.info('從選單縮小');
  }

  /**
   * 重設縮放
   */
  resetZoom() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-reset-zoom');
    }
    logger.info('從選單重設縮放');
  }

  /**
   * 重新整理
   */
  reload() {
    if (this.mainWindow) {
      this.mainWindow.reload();
    }
    logger.info('從選單重新整理');
  }

  /**
   * 切換開發者工具
   */
  toggleDevTools() {
    if (this.mainWindow) {
      this.mainWindow.webContents.toggleDevTools();
    }
    logger.info('從選單切換開發者工具');
  }

  // ==================== 格式操作方法 ====================

  /**
   * 插入標題
   * @param {number} level - 標題層級 (1-6)
   */
  insertHeading(level) {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-insert-heading', level);
    }
    logger.info(`從選單插入標題 ${level}`);
  }

  /**
   * 插入格式
   * @param {string} before - 前綴文字
   * @param {string} after - 後綴文字
   */
  insertFormat(before, after) {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-insert-format', { before, after });
    }
    logger.info(`從選單插入格式: ${before}...${after}`);
  }

  /**
   * 插入連結
   */
  insertLink() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-insert-link');
    }
    logger.info('從選單插入連結');
  }

  /**
   * 插入圖片
   */
  insertImage() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-insert-image');
    }
    logger.info('從選單插入圖片');
  }

  /**
   * 插入清單
   * @param {string} type - 清單類型 ('ordered', 'unordered')
   */
  insertList(type) {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-insert-list', type);
    }
    logger.info(`從選單插入${type === 'ordered' ? '有序' : '無序'}清單`);
  }

  /**
   * 插入程式碼區塊
   */
  insertCodeBlock() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-insert-code-block');
    }
    logger.info('從選單插入程式碼區塊');
  }

  /**
   * 插入表格
   */
  insertTable() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-insert-table');
    }
    logger.info('從選單插入表格');
  }

  // ==================== 應用程式操作方法 ====================

  /**
   * 開啟偏好設定
   */
  openPreferences() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-open-preferences');
    }
    logger.info('從選單開啟偏好設定');
  }

  /**
   * 顯示關於對話框
   */
  showAbout() {
    const aboutInfo = {
      type: 'info',
      title: `關於 ${APP_INFO.NAME}`,
      message: APP_INFO.NAME,
      detail: `版本: ${APP_INFO.VERSION}\\n${APP_INFO.DESCRIPTION}\\n\\n作者: ${APP_INFO.AUTHOR}`,
      buttons: ['確定']
    };
    
    dialog.showMessageBox(this.mainWindow, aboutInfo);
    logger.info('顯示關於對話框');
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
      app.quit();
      logger.info('應用程式即將結束');
    }
  }

  // ==================== 匯入匯出方法 ====================

  /**
   * 從 Markdown 檔案匯入
   */
  async importFromMarkdown() {
    const result = await dialog.showOpenDialog(this.mainWindow, {
      title: '匯入 Markdown 檔案',
      filters: [
        { name: 'Markdown 檔案', extensions: ['md', 'markdown', 'txt'] }
      ],
      properties: ['openFile']
    });
    
    if (!result.canceled && result.filePaths.length > 0) {
      const filePath = result.filePaths[0];
      if (this.mainWindow && this.mainWindow.webContents) {
        this.mainWindow.webContents.send('menu-import-markdown', filePath);
      }
      logger.info('從選單匯入 Markdown 檔案:', filePath);
    }
  }

  /**
   * 從文字檔案匯入
   */
  async importFromText() {
    const result = await dialog.showOpenDialog(this.mainWindow, {
      title: '匯入文字檔案',
      filters: [
        { name: '文字檔案', extensions: ['txt'] }
      ],
      properties: ['openFile']
    });
    
    if (!result.canceled && result.filePaths.length > 0) {
      const filePath = result.filePaths[0];
      if (this.mainWindow && this.mainWindow.webContents) {
        this.mainWindow.webContents.send('menu-import-text', filePath);
      }
      logger.info('從選單匯入文字檔案:', filePath);
    }
  }

  /**
   * 匯出為 Markdown
   */
  exportAsMarkdown() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-export-markdown');
    }
    logger.info('從選單匯出為 Markdown');
  }

  /**
   * 匯出為 HTML
   */
  exportAsHtml() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-export-html');
    }
    logger.info('從選單匯出為 HTML');
  }

  /**
   * 匯出為 PDF
   */
  exportAsPdf() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-export-pdf');
    }
    logger.info('從選單匯出為 PDF');
  }

  /**
   * 列印筆記
   */
  printNote() {
    if (this.mainWindow) {
      this.mainWindow.webContents.print();
    }
    logger.info('從選單列印筆記');
  }

  // ==================== 工具方法 ====================

  /**
   * 顯示字數統計
   */
  showWordCount() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-show-word-count');
    }
    logger.info('從選單顯示字數統計');
  }

  /**
   * 顯示文件統計
   */
  showDocumentStats() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-show-document-stats');
    }
    logger.info('從選單顯示文件統計');
  }

  /**
   * 切換拼字檢查
   * @param {boolean} enabled - 是否啟用
   */
  toggleSpellCheck(enabled) {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-toggle-spell-check', enabled);
    }
    logger.info(`從選單切換拼字檢查: ${enabled}`);
  }

  // ==================== 說明方法 ====================

  /**
   * 開啟 Markdown 語法指南
   */
  openMarkdownGuide() {
    shell.openExternal('https://www.markdownguide.org/basic-syntax/');
    logger.info('從選單開啟 Markdown 語法指南');
  }

  /**
   * 顯示快捷鍵列表
   */
  showShortcuts() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-show-shortcuts');
    }
    logger.info('從選單顯示快捷鍵列表');
  }

  /**
   * 檢查更新
   */
  checkForUpdates() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-check-updates');
    }
    logger.info('從選單檢查更新');
  }

  /**
   * 開啟意見回饋
   */
  openFeedback() {
    shell.openExternal('https://github.com/your-repo/markdown-editor/issues');
    logger.info('從選單開啟意見回饋');
  }

  // ==================== 設定方法 ====================

  /**
   * 匯入設定
   */
  async importSettings() {
    const result = await dialog.showOpenDialog(this.mainWindow, {
      title: '匯入設定檔',
      filters: [
        { name: 'JSON 檔案', extensions: ['json'] }
      ],
      properties: ['openFile']
    });
    
    if (!result.canceled && result.filePaths.length > 0) {
      const filePath = result.filePaths[0];
      if (this.mainWindow && this.mainWindow.webContents) {
        this.mainWindow.webContents.send('menu-import-settings', filePath);
      }
      logger.info('從選單匯入設定:', filePath);
    }
  }

  /**
   * 匯出設定
   */
  exportSettings() {
    if (this.mainWindow && this.mainWindow.webContents) {
      this.mainWindow.webContents.send('menu-export-settings');
    }
    logger.info('從選單匯出設定');
  }

  /**
   * 重設設定
   */
  resetSettings() {
    const response = dialog.showMessageBoxSync(this.mainWindow, {
      type: 'warning',
      title: '重設設定',
      message: '確定要重設所有設定嗎？',
      detail: '這將會恢復應用程式的預設設定，此操作無法復原。',
      buttons: ['重設', '取消'],
      defaultId: 1,
      cancelId: 1
    });
    
    if (response === 0) {
      if (this.mainWindow && this.mainWindow.webContents) {
        this.mainWindow.webContents.send('menu-reset-settings');
      }
      logger.info('從選單重設設定');
    }
  }

  /**
   * 設定主視窗引用
   * @param {BrowserWindow} mainWindow - 主視窗實例
   */
  setMainWindow(mainWindow) {
    this.mainWindow = mainWindow;
    logger.info('選單管理器主視窗引用已設定');
  }

  /**
   * 銷毀選單管理器
   */
  destroy() {
    // 移除 IPC 監聽器
    ipcMain.removeAllListeners('menu-update-editor-state');
    ipcMain.removeAllListeners('menu-update-note-state');
    ipcMain.removeAllListeners('menu-update-recent-notes');
    
    this.menu = null;
    this.mainWindow = null;
    
    logger.info('選單管理器已銷毀');
  }
}

module.exports = MenuManager;