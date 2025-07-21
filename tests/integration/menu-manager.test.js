/**
 * MenuManager 整合測試
 * 驗證應用程式選單系統的整合性
 */

const MenuManager = require('../../src/main/menu');
const { Menu, dialog, shell, app, ipcMain, BrowserWindow } = require('electron');

// Mock Electron modules
jest.mock('electron', () => ({
  Menu: {
    buildFromTemplate: jest.fn(() => ({
      items: []
    })),
    setApplicationMenu: jest.fn()
  },
  dialog: {
    showMessageBox: jest.fn(),
    showMessageBoxSync: jest.fn(() => 0),
    showOpenDialog: jest.fn(() => Promise.resolve({ canceled: false, filePaths: ['/test/file.md'] }))
  },
  shell: {
    openExternal: jest.fn()
  },
  app: {
    quit: jest.fn()
  },
  ipcMain: {
    on: jest.fn(),
    removeAllListeners: jest.fn()
  },
  BrowserWindow: jest.fn().mockImplementation(() => ({
    webContents: {
      send: jest.fn(),
      toggleDevTools: jest.fn(),
      print: jest.fn()
    },
    reload: jest.fn()
  }))
}));

// Mock constants
jest.mock('../../src/shared/constants', () => ({
  APP_INFO: {
    NAME: 'Test Markdown Editor',
    VERSION: '1.0.0',
    DESCRIPTION: 'Test Description',
    AUTHOR: 'Test Author'
  }
}));

describe('MenuManager 整合測試', () => {
  let menuManager;
  let mockMainWindow;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // 建立模擬主視窗
    mockMainWindow = new BrowserWindow();
    
    // 建立 MenuManager 實例
    menuManager = new MenuManager(mockMainWindow);
  });
  
  afterEach(() => {
    if (menuManager) {
      menuManager.destroy();
    }
  });
  
  describe('選單建立和初始化', () => {
    test('應該成功建立應用程式選單', () => {
      const result = menuManager.create();
      
      expect(result).toBe(true);
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
      expect(Menu.setApplicationMenu).toHaveBeenCalled();
    });
    
    test('應該設定 IPC 監聽器', () => {
      menuManager.create();
      
      expect(ipcMain.on).toHaveBeenCalledWith('menu-update-editor-state', expect.any(Function));
      expect(ipcMain.on).toHaveBeenCalledWith('menu-update-note-state', expect.any(Function));
      expect(ipcMain.on).toHaveBeenCalledWith('menu-update-recent-notes', expect.any(Function));
    });
    
    test('應該根據平台建立不同的選單結構', () => {
      // 備份原始平台
      const originalPlatform = process.platform;
      
      try {
        // 測試 macOS
        Object.defineProperty(process, 'platform', { value: 'darwin' });
        const macosManager = new MenuManager(mockMainWindow);
        macosManager.create();
        
        const macosTemplate = Menu.buildFromTemplate.mock.calls[0][0];
        expect(macosTemplate[0].label).toBe('Test Markdown Editor'); // 應用程式選單
        
        // 測試 Windows/Linux
        Object.defineProperty(process, 'platform', { value: 'win32' });
        const windowsManager = new MenuManager(mockMainWindow);
        windowsManager.create();
        
        const windowsTemplate = Menu.buildFromTemplate.mock.calls[1][0];
        expect(windowsTemplate[0].label).toBe('檔案'); // 檔案選單
      } finally {
        // 還原平台
        Object.defineProperty(process, 'platform', { value: originalPlatform });
      }
    });
  });
  
  describe('選單模板建立', () => {
    test('buildMenuTemplate 應該返回完整的選單結構', () => {
      const template = menuManager.buildMenuTemplate();
      
      expect(template).toBeInstanceOf(Array);
      expect(template.length).toBeGreaterThan(0);
      
      // 檢查必要的選單項目
      const menuLabels = template.map(item => item.label);
      expect(menuLabels).toContain('檔案');
      expect(menuLabels).toContain('編輯');
      expect(menuLabels).toContain('檢視');
      expect(menuLabels).toContain('格式');
      expect(menuLabels).toContain('工具');
      expect(menuLabels).toContain('說明');
    });
    
    test('buildFileMenu 應該包含所有檔案操作', () => {
      const fileMenu = menuManager.buildFileMenu();
      
      expect(fileMenu.label).toBe('檔案');
      expect(fileMenu.submenu).toBeInstanceOf(Array);
      
      const fileMenuItems = fileMenu.submenu.map(item => item.label);
      expect(fileMenuItems).toContain('新增筆記');
      expect(fileMenuItems).toContain('開啟筆記...');
      expect(fileMenuItems).toContain('儲存');
      expect(fileMenuItems).toContain('匯入...');
      expect(fileMenuItems).toContain('匯出...');
    });
    
    test('buildEditMenu 應該包含所有編輯操作', () => {
      const editMenu = menuManager.buildEditMenu();
      
      expect(editMenu.label).toBe('編輯');
      expect(editMenu.submenu).toBeInstanceOf(Array);
      
      const editMenuItems = editMenu.submenu.map(item => item.label);
      expect(editMenuItems).toContain('復原');
      expect(editMenuItems).toContain('重做');
      expect(editMenuItems).toContain('剪下');
      expect(editMenuItems).toContain('複製');
      expect(editMenuItems).toContain('貼上');
      expect(editMenuItems).toContain('尋找');
    });
    
    test('buildViewMenu 應該包含所有檢視選項', () => {
      const viewMenu = menuManager.buildViewMenu();
      
      expect(viewMenu.label).toBe('檢視');
      expect(viewMenu.submenu).toBeInstanceOf(Array);
      
      const viewMenuItems = viewMenu.submenu.map(item => item.label);
      expect(viewMenuItems).toContain('編輯器檢視');
      expect(viewMenuItems).toContain('顯示工具列');
      expect(viewMenuItems).toContain('主題');
      expect(viewMenuItems).toContain('縮放');
    });
    
    test('buildFormatMenu 應該包含所有格式操作', () => {
      const formatMenu = menuManager.buildFormatMenu();
      
      expect(formatMenu.label).toBe('格式');
      expect(formatMenu.submenu).toBeInstanceOf(Array);
      
      const formatMenuItems = formatMenu.submenu.map(item => item.label);
      expect(formatMenuItems).toContain('標題');
      expect(formatMenuItems).toContain('粗體');
      expect(formatMenuItems).toContain('斜體');
      expect(formatMenuItems).toContain('連結');
      expect(formatMenuItems).toContain('表格');
    });
  });
  
  describe('狀態管理', () => {
    beforeEach(() => {
      menuManager.create();
    });
    
    test('updateEditorState 應該更新編輯器狀態', () => {
      const editorState = {
        canUndo: true,
        canRedo: false,
        hasSelection: true
      };
      
      menuManager.updateEditorState(editorState);
      
      expect(menuManager.canUndo).toBe(true);
      expect(menuManager.canRedo).toBe(false);
      expect(menuManager.hasSelection).toBe(true);
    });
    
    test('updateNoteState 應該更新筆記狀態', () => {
      const noteState = {
        currentNoteId: 'test-note-123'
      };
      
      menuManager.updateNoteState(noteState);
      
      expect(menuManager.currentNoteId).toBe('test-note-123');
    });
    
    test('updateRecentNotes 應該更新最近筆記列表', () => {
      const recentNotes = [
        { id: '1', title: '筆記1' },
        { id: '2', title: '筆記2' }
      ];
      
      menuManager.updateRecentNotes(recentNotes);
      
      expect(menuManager.recentNotes).toEqual(recentNotes);
    });
    
    test('rebuildMenu 應該重建選單', () => {
      const buildCallCount = Menu.buildFromTemplate.mock.calls.length;
      
      menuManager.rebuildMenu();
      
      expect(Menu.buildFromTemplate.mock.calls.length).toBe(buildCallCount + 1);
      expect(Menu.setApplicationMenu).toHaveBeenCalled();
    });
  });
  
  describe('檔案操作', () => {
    beforeEach(() => {
      menuManager.create();
    });
    
    test('createNewNote 應該發送建立新筆記訊息', () => {
      menuManager.createNewNote();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-create-note');
    });
    
    test('openNote 應該發送開啟筆記訊息', () => {
      menuManager.openNote();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-open-note');
    });
    
    test('saveNote 應該發送儲存筆記訊息', () => {
      menuManager.saveNote();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-save-note');
    });
    
    test('saveNoteAs 應該發送另存新檔訊息', () => {
      menuManager.saveNoteAs();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-save-note-as');
    });
    
    test('importFromMarkdown 應該顯示檔案對話框並發送匯入訊息', async () => {
      await menuManager.importFromMarkdown();
      
      expect(dialog.showOpenDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          title: '匯入 Markdown 檔案',
          filters: expect.arrayContaining([
            expect.objectContaining({
              name: 'Markdown 檔案',
              extensions: ['md', 'markdown', 'txt']
            })
          ])
        })
      );
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith(
        'menu-import-markdown',
        '/test/file.md'
      );
    });
  });
  
  describe('編輯操作', () => {
    beforeEach(() => {
      menuManager.create();
    });
    
    test('undo 應該發送復原訊息', () => {
      menuManager.undo();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-undo');
    });
    
    test('redo 應該發送重做訊息', () => {
      menuManager.redo();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-redo');
    });
    
    test('showSearch 應該發送顯示搜尋訊息', () => {
      menuManager.showSearch();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-show-search');
    });
    
    test('showReplace 應該發送顯示取代訊息', () => {
      menuManager.showReplace();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-show-replace');
    });
    
    test('findNext 應該發送尋找下一個訊息', () => {
      menuManager.findNext();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-find-next');
    });
    
    test('findPrevious 應該發送尋找上一個訊息', () => {
      menuManager.findPrevious();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-find-previous');
    });
  });
  
  describe('檢視操作', () => {
    beforeEach(() => {
      menuManager.create();
    });
    
    test('setViewMode 應該發送設定檢視模式訊息', () => {
      menuManager.setViewMode('split');
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-set-view-mode', 'split');
    });
    
    test('toggleToolbar 應該發送切換工具列訊息', () => {
      menuManager.toggleToolbar(false);
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-toggle-toolbar', false);
    });
    
    test('toggleSidebar 應該發送切換側邊欄訊息', () => {
      menuManager.toggleSidebar(true);
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-toggle-sidebar', true);
    });
    
    test('setTheme 應該發送設定主題訊息', () => {
      menuManager.setTheme('dark');
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-set-theme', 'dark');
    });
    
    test('zoomIn 應該發送放大訊息', () => {
      menuManager.zoomIn();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-zoom-in');
    });
    
    test('zoomOut 應該發送縮小訊息', () => {
      menuManager.zoomOut();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-zoom-out');
    });
    
    test('resetZoom 應該發送重設縮放訊息', () => {
      menuManager.resetZoom();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-reset-zoom');
    });
    
    test('reload 應該重新整理視窗', () => {
      menuManager.reload();
      
      expect(mockMainWindow.reload).toHaveBeenCalled();
    });
    
    test('toggleDevTools 應該切換開發者工具', () => {
      menuManager.toggleDevTools();
      
      expect(mockMainWindow.webContents.toggleDevTools).toHaveBeenCalled();
    });
  });
  
  describe('格式操作', () => {
    beforeEach(() => {
      menuManager.create();
    });
    
    test('insertHeading 應該發送插入標題訊息', () => {
      menuManager.insertHeading(2);
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-insert-heading', 2);
    });
    
    test('insertFormat 應該發送插入格式訊息', () => {
      menuManager.insertFormat('**', '**');
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith(
        'menu-insert-format',
        { before: '**', after: '**' }
      );
    });
    
    test('insertLink 應該發送插入連結訊息', () => {
      menuManager.insertLink();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-insert-link');
    });
    
    test('insertImage 應該發送插入圖片訊息', () => {
      menuManager.insertImage();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-insert-image');
    });
    
    test('insertList 應該發送插入清單訊息', () => {
      menuManager.insertList('ordered');
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-insert-list', 'ordered');
    });
    
    test('insertCodeBlock 應該發送插入程式碼區塊訊息', () => {
      menuManager.insertCodeBlock();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-insert-code-block');
    });
    
    test('insertTable 應該發送插入表格訊息', () => {
      menuManager.insertTable();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-insert-table');
    });
  });
  
  describe('應用程式操作', () => {
    beforeEach(() => {
      menuManager.create();
    });
    
    test('openPreferences 應該發送開啟偏好設定訊息', () => {
      menuManager.openPreferences();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-open-preferences');
    });
    
    test('showAbout 應該顯示關於對話框', () => {
      menuManager.showAbout();
      
      expect(dialog.showMessageBox).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          type: 'info',
          title: '關於 Test Markdown Editor',
          message: 'Test Markdown Editor'
        })
      );
    });
    
    test('quitApplication 確認後應該結束應用程式', () => {
      // 模擬用戶確認結束
      dialog.showMessageBoxSync.mockReturnValue(0);
      
      menuManager.quitApplication();
      
      expect(app.quit).toHaveBeenCalled();
    });
    
    test('quitApplication 取消時不應該結束應用程式', () => {
      // 模擬用戶取消
      dialog.showMessageBoxSync.mockReturnValue(1);
      
      menuManager.quitApplication();
      
      expect(app.quit).not.toHaveBeenCalled();
    });
  });
  
  describe('匯入匯出操作', () => {
    beforeEach(() => {
      menuManager.create();
    });
    
    test('exportAsMarkdown 應該發送匯出 Markdown 訊息', () => {
      menuManager.exportAsMarkdown();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-export-markdown');
    });
    
    test('exportAsHtml 應該發送匯出 HTML 訊息', () => {
      menuManager.exportAsHtml();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-export-html');
    });
    
    test('exportAsPdf 應該發送匯出 PDF 訊息', () => {
      menuManager.exportAsPdf();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-export-pdf');
    });
    
    test('printNote 應該列印筆記', () => {
      menuManager.printNote();
      
      expect(mockMainWindow.webContents.print).toHaveBeenCalled();
    });
  });
  
  describe('工具操作', () => {
    beforeEach(() => {
      menuManager.create();
    });
    
    test('showWordCount 應該發送顯示字數統計訊息', () => {
      menuManager.showWordCount();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-show-word-count');
    });
    
    test('showDocumentStats 應該發送顯示文件統計訊息', () => {
      menuManager.showDocumentStats();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-show-document-stats');
    });
    
    test('toggleSpellCheck 應該發送切換拼字檢查訊息', () => {
      menuManager.toggleSpellCheck(true);
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-toggle-spell-check', true);
    });
  });
  
  describe('說明操作', () => {
    beforeEach(() => {
      menuManager.create();
    });
    
    test('openMarkdownGuide 應該開啟外部連結', () => {
      menuManager.openMarkdownGuide();
      
      expect(shell.openExternal).toHaveBeenCalledWith('https://www.markdownguide.org/basic-syntax/');
    });
    
    test('showShortcuts 應該發送顯示快捷鍵訊息', () => {
      menuManager.showShortcuts();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-show-shortcuts');
    });
    
    test('checkForUpdates 應該發送檢查更新訊息', () => {
      menuManager.checkForUpdates();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-check-updates');
    });
    
    test('openFeedback 應該開啟意見回饋連結', () => {
      menuManager.openFeedback();
      
      expect(shell.openExternal).toHaveBeenCalledWith('https://github.com/your-repo/markdown-editor/issues');
    });
  });
  
  describe('設定操作', () => {
    beforeEach(() => {
      menuManager.create();
    });
    
    test('importSettings 應該顯示檔案對話框並發送匯入設定訊息', async () => {
      dialog.showOpenDialog.mockResolvedValue({
        canceled: false,
        filePaths: ['/test/settings.json']
      });
      
      await menuManager.importSettings();
      
      expect(dialog.showOpenDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          title: '匯入設定檔',
          filters: expect.arrayContaining([
            expect.objectContaining({
              name: 'JSON 檔案',
              extensions: ['json']
            })
          ])
        })
      );
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith(
        'menu-import-settings',
        '/test/settings.json'
      );
    });
    
    test('exportSettings 應該發送匯出設定訊息', () => {
      menuManager.exportSettings();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-export-settings');
    });
    
    test('resetSettings 確認後應該發送重設設定訊息', () => {
      // 模擬用戶確認重設
      dialog.showMessageBoxSync.mockReturnValue(0);
      
      menuManager.resetSettings();
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('menu-reset-settings');
    });
    
    test('resetSettings 取消時不應該發送重設設定訊息', () => {
      // 模擬用戶取消
      dialog.showMessageBoxSync.mockReturnValue(1);
      
      menuManager.resetSettings();
      
      expect(mockMainWindow.webContents.send).not.toHaveBeenCalledWith('menu-reset-settings');
    });
  });
  
  describe('配置和清理', () => {
    test('setMainWindow 應該設定新的主視窗引用', () => {
      const newWindow = new BrowserWindow();
      
      menuManager.setMainWindow(newWindow);
      
      expect(menuManager.mainWindow).toBe(newWindow);
    });
    
    test('destroy 應該正確清理選單資源', () => {
      menuManager.create();
      
      menuManager.destroy();
      
      expect(ipcMain.removeAllListeners).toHaveBeenCalledWith('menu-update-editor-state');
      expect(ipcMain.removeAllListeners).toHaveBeenCalledWith('menu-update-note-state');
      expect(ipcMain.removeAllListeners).toHaveBeenCalledWith('menu-update-recent-notes');
      expect(menuManager.menu).toBe(null);
      expect(menuManager.mainWindow).toBe(null);
    });
  });
  
  describe('錯誤處理', () => {
    test('選單建立失敗時應該返回 false', () => {
      // 模擬 Menu.buildFromTemplate 拋出錯誤
      Menu.buildFromTemplate.mockImplementationOnce(() => {
        throw new Error('Menu creation failed');
      });
      
      const result = menuManager.create();
      
      expect(result).toBe(false);
    });
    
    test('重建選單失敗時應該處理錯誤', () => {
      menuManager.create();
      
      // 模擬重建時拋出錯誤
      Menu.buildFromTemplate.mockImplementationOnce(() => {
        throw new Error('Menu rebuild failed');
      });
      
      // 不應該拋出錯誤
      expect(() => {
        menuManager.rebuildMenu();
      }).not.toThrow();
    });
    
    test('沒有主視窗時操作不應該拋出錯誤', () => {
      menuManager.mainWindow = null;
      
      expect(() => {
        menuManager.createNewNote();
        menuManager.reload();
        menuManager.toggleDevTools();
      }).not.toThrow();
    });
  });
  
  describe('IPC 事件處理', () => {
    test('應該正確處理編輯器狀態更新事件', () => {
      menuManager.create();
      
      // 獲取 IPC 監聽器
      const updateEditorStateListener = ipcMain.on.mock.calls.find(
        call => call[0] === 'menu-update-editor-state'
      )[1];
      
      const mockState = { canUndo: true, canRedo: false, hasSelection: true };
      
      updateEditorStateListener(null, mockState);
      
      expect(menuManager.canUndo).toBe(true);
      expect(menuManager.canRedo).toBe(false);
      expect(menuManager.hasSelection).toBe(true);
    });
    
    test('應該正確處理筆記狀態更新事件', () => {
      menuManager.create();
      
      // 獲取 IPC 監聽器
      const updateNoteStateListener = ipcMain.on.mock.calls.find(
        call => call[0] === 'menu-update-note-state'
      )[1];
      
      const mockNoteState = { currentNoteId: 'test-note-456' };
      
      updateNoteStateListener(null, mockNoteState);
      
      expect(menuManager.currentNoteId).toBe('test-note-456');
    });
    
    test('應該正確處理最近筆記更新事件', () => {
      menuManager.create();
      
      // 獲取 IPC 監聽器
      const updateRecentNotesListener = ipcMain.on.mock.calls.find(
        call => call[0] === 'menu-update-recent-notes'
      )[1];
      
      const mockRecentNotes = [
        { id: '1', title: '測試筆記1' },
        { id: '2', title: '測試筆記2' }
      ];
      
      updateRecentNotesListener(null, mockRecentNotes);
      
      expect(menuManager.recentNotes).toEqual(mockRecentNotes);
    });
  });
});