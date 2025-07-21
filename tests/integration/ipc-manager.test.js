/**
 * IPCManager 整合測試
 * 驗證主程序和渲染程序間 IPC 通信的穩定性
 */

const IPCManager = require('../../src/main/ipc');
const { ipcMain, dialog, shell, BrowserWindow } = require('electron');
const fs = require('fs').promises;
const path = require('path');

// Mock Electron modules
jest.mock('electron', () => ({
  ipcMain: {
    handle: jest.fn(),
    removeAllListeners: jest.fn()
  },
  dialog: {
    showSaveDialog: jest.fn(() => Promise.resolve({ canceled: false, filePath: '/test/save.md' })),
    showOpenDialog: jest.fn(() => Promise.resolve({ canceled: false, filePaths: ['/test/open.md'] })),
    showMessageBox: jest.fn(() => Promise.resolve({ response: 0 })),
    showErrorBox: jest.fn()
  },
  shell: {
    openExternal: jest.fn(() => Promise.resolve()),
    showItemInFolder: jest.fn()
  },
  BrowserWindow: {
    getAllWindows: jest.fn(() => [
      { webContents: { send: jest.fn() } }
    ])
  },
  nativeTheme: {
    shouldUseDarkColors: false
  },
  app: {
    getVersion: jest.fn(() => '1.0.0'),
    getPath: jest.fn(() => '/test/userData')
  }
}));

// Mock fs promises
jest.mock('fs', () => ({
  promises: {
    readFile: jest.fn(() => Promise.resolve('test content')),
    writeFile: jest.fn(() => Promise.resolve()),
    access: jest.fn(() => Promise.resolve()),
    mkdir: jest.fn(() => Promise.resolve()),
    unlink: jest.fn(() => Promise.resolve()),
    readdir: jest.fn(() => Promise.resolve([
      { name: 'file1.txt', isDirectory: () => false, isFile: () => true },
      { name: 'dir1', isDirectory: () => true, isFile: () => false }
    ])),
    stat: jest.fn(() => Promise.resolve({
      size: 1024,
      isFile: () => true,
      isDirectory: () => false,
      birthtime: new Date('2023-01-01'),
      mtime: new Date('2023-01-02')
    }))
  }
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

describe('IPCManager 整合測試', () => {
  let ipcManager;
  let mockMainWindow;
  let mockTrayManager;
  let mockMenuManager;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // 建立模擬物件
    mockMainWindow = {
      minimize: jest.fn(),
      maximize: jest.fn(),
      unmaximize: jest.fn(),
      close: jest.fn(),
      getBounds: jest.fn(() => ({ x: 100, y: 100, width: 800, height: 600 })),
      setBounds: jest.fn(),
      focus: jest.fn(),
      isMaximized: jest.fn(() => false),
      isMinimized: jest.fn(() => false),
      isVisible: jest.fn(() => true),
      isFocused: jest.fn(() => true),
      webContents: {
        send: jest.fn()
      }
    };
    
    mockTrayManager = {
      showTrayNotification: jest.fn(),
      setUnreadNotifications: jest.fn(),
      updateRecentNotes: jest.fn()
    };
    
    mockMenuManager = {
      updateNoteState: jest.fn(),
      updateEditorState: jest.fn(),
      updateRecentNotes: jest.fn()
    };
    
    // 建立 IPCManager 實例
    ipcManager = new IPCManager(mockMainWindow, mockTrayManager, mockMenuManager);
  });
  
  afterEach(() => {
    if (ipcManager) {
      ipcManager.destroy();
    }
  });
  
  describe('初始化和設定', () => {
    test('應該成功初始化所有 IPC 通道', () => {
      const result = ipcManager.initialize();
      
      expect(result).toBe(true);
      expect(ipcMain.handle).toHaveBeenCalledTimes(ipcManager.registeredChannels.size);
    });
    
    test('應該註冊所有必要的通道', () => {
      ipcManager.initialize();
      
      const expectedChannels = [
        'file-read', 'file-write', 'file-exists', 'file-mkdir', 'file-delete',
        'window-minimize', 'window-maximize', 'window-close', 'window-get-state',
        'note-state-changed', 'editor-state-changed',
        'theme-set', 'theme-get-system',
        'app-get-info', 'app-get-version',
        'dialog-show-save', 'dialog-show-open',
        'system-open-external', 'system-get-info',
        'error-report'
      ];
      
      expectedChannels.forEach(channel => {
        expect(ipcManager.registeredChannels.has(channel)).toBe(true);
      });
    });
    
    test('setMainWindow 應該設定主視窗引用', () => {
      const newWindow = { test: 'window' };
      ipcManager.setMainWindow(newWindow);
      
      expect(ipcManager.mainWindow).toBe(newWindow);
    });
    
    test('setTrayManager 應該設定托盤管理器引用', () => {
      const newTrayManager = { test: 'tray' };
      ipcManager.setTrayManager(newTrayManager);
      
      expect(ipcManager.trayManager).toBe(newTrayManager);
    });
    
    test('setMenuManager 應該設定選單管理器引用', () => {
      const newMenuManager = { test: 'menu' };
      ipcManager.setMenuManager(newMenuManager);
      
      expect(ipcManager.menuManager).toBe(newMenuManager);
    });
  });
  
  describe('檔案操作通道', () => {
    beforeEach(() => {
      ipcManager.initialize();
    });
    
    test('file-read 應該讀取檔案內容', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-read')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '/test/file.txt');
      
      expect(fs.readFile).toHaveBeenCalledWith('/test/file.txt', 'utf8');
      expect(result).toEqual({ success: true, content: 'test content' });
    });
    
    test('file-write 應該寫入檔案內容', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-write')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '/test/file.txt', 'new content');
      
      expect(fs.writeFile).toHaveBeenCalledWith('/test/file.txt', 'new content', 'utf8');
      expect(result).toEqual({ success: true });
    });
    
    test('file-exists 應該檢查檔案是否存在', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-exists')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '/test/file.txt');
      
      expect(fs.access).toHaveBeenCalledWith('/test/file.txt');
      expect(result).toEqual({ success: true, exists: true });
    });
    
    test('file-mkdir 應該建立目錄', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-mkdir')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '/test/newdir');
      
      expect(fs.mkdir).toHaveBeenCalledWith('/test/newdir', { recursive: true });
      expect(result).toEqual({ success: true });
    });
    
    test('file-delete 應該刪除檔案', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-delete')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '/test/file.txt');
      
      expect(fs.unlink).toHaveBeenCalledWith('/test/file.txt');
      expect(result).toEqual({ success: true });
    });
    
    test('file-list-dir 應該列出目錄內容', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-list-dir')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '/test/dir');
      
      expect(fs.readdir).toHaveBeenCalledWith('/test/dir', { withFileTypes: true });
      expect(result.success).toBe(true);
      expect(result.items).toHaveLength(2);
    });
    
    test('file-stat 應該獲取檔案統計資訊', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-stat')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '/test/file.txt');
      
      expect(fs.stat).toHaveBeenCalledWith('/test/file.txt');
      expect(result.success).toBe(true);
      expect(result.stats.size).toBe(1024);
    });
  });
  
  describe('視窗操作通道', () => {
    beforeEach(() => {
      ipcManager.initialize();
    });
    
    test('window-minimize 應該最小化視窗', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'window-minimize')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(mockMainWindow.minimize).toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });
    
    test('window-maximize 應該最大化視窗', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'window-maximize')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(mockMainWindow.maximize).toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });
    
    test('window-close 應該關閉視窗', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'window-close')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(mockMainWindow.close).toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });
    
    test('window-get-state 應該獲取視窗狀態', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'window-get-state')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(mockMainWindow.getBounds).toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect(result.state).toEqual({
        x: 100,
        y: 100,
        width: 800,
        height: 600,
        isMaximized: false,
        isMinimized: false,
        isVisible: true,
        isFocused: true
      });
    });
    
    test('window-set-bounds 應該設定視窗邊界', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'window-set-bounds')[1];
      const mockEvent = { sender: { id: 1 } };
      const bounds = { x: 200, y: 200, width: 1000, height: 700 };
      
      const result = await handler(mockEvent, bounds);
      
      expect(mockMainWindow.setBounds).toHaveBeenCalledWith(bounds);
      expect(result).toEqual({ success: true });
    });
    
    test('window-focus 應該聚焦視窗', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'window-focus')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(mockMainWindow.focus).toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });
  });
  
  describe('筆記操作通道', () => {
    beforeEach(() => {
      ipcManager.initialize();
    });
    
    test('note-state-changed 應該更新筆記狀態', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'note-state-changed')[1];
      const mockEvent = { sender: { id: 1 } };
      const noteState = { currentNoteId: 'test-123', recentNotes: [] };
      
      const result = await handler(mockEvent, noteState);
      
      expect(mockMenuManager.updateNoteState).toHaveBeenCalledWith(noteState);
      expect(mockTrayManager.updateRecentNotes).toHaveBeenCalledWith([]);
      expect(result).toEqual({ success: true });
    });
    
    test('editor-state-changed 應該更新編輯器狀態', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'editor-state-changed')[1];
      const mockEvent = { sender: { id: 1 } };
      const editorState = { canUndo: true, canRedo: false };
      
      const result = await handler(mockEvent, editorState);
      
      expect(mockMenuManager.updateEditorState).toHaveBeenCalledWith(editorState);
      expect(result).toEqual({ success: true });
    });
    
    test('note-auto-save 應該處理自動儲存', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'note-auto-save')[1];
      const mockEvent = { sender: { id: 1 } };
      const noteData = { id: 'test-123', content: 'Test content' };
      
      const result = await handler(mockEvent, noteData);
      
      expect(result.success).toBe(true);
      expect(result.timestamp).toBeDefined();
    });
  });
  
  describe('主題操作通道', () => {
    beforeEach(() => {
      ipcManager.initialize();
    });
    
    test('theme-set 應該設定主題', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'theme-set')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, 'dark');
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('theme-changed', 'dark');
      expect(result).toEqual({ success: true, theme: 'dark' });
    });
    
    test('theme-set 應該拒絕無效主題值', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'theme-set')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, 'invalid-theme');
      
      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid theme value');
    });
    
    test('theme-get-system 應該獲取系統主題', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'theme-get-system')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(result).toEqual({ success: true, theme: 'light' });
    });
  });
  
  describe('設定操作通道', () => {
    beforeEach(() => {
      ipcManager.initialize();
    });
    
    test('app-get-info 應該返回應用程式資訊', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'app-get-info')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(result.success).toBe(true);
      expect(result.info.NAME).toBe('Test Markdown Editor');
    });
    
    test('app-get-version 應該返回版本資訊', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'app-get-version')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(result.success).toBe(true);
      expect(result.version).toBe('1.0.0');
      expect(result.electronVersion).toBeDefined();
      expect(result.nodeVersion).toBeDefined();
    });
    
    test('app-get-user-data-path 應該返回用戶資料路徑', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'app-get-user-data-path')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(result.success).toBe(true);
      expect(result.path).toBe('/test/userData');
    });
  });
  
  describe('托盤操作通道', () => {
    beforeEach(() => {
      ipcManager.initialize();
    });
    
    test('tray-show-notification 應該顯示托盤通知', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'tray-show-notification')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '測試標題', '測試內容', {});
      
      expect(mockTrayManager.showTrayNotification).toHaveBeenCalledWith('測試標題', '測試內容', {});
      expect(result).toEqual({ success: true });
    });
    
    test('tray-set-unread 應該設定未讀狀態', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'tray-set-unread')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, true);
      
      expect(mockTrayManager.setUnreadNotifications).toHaveBeenCalledWith(true);
      expect(result).toEqual({ success: true });
    });
    
    test('tray-update-recent-notes 應該更新最近筆記', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'tray-update-recent-notes')[1];
      const mockEvent = { sender: { id: 1 } };
      const recentNotes = [{ id: '1', title: '測試筆記' }];
      
      const result = await handler(mockEvent, recentNotes);
      
      expect(mockTrayManager.updateRecentNotes).toHaveBeenCalledWith(recentNotes);
      expect(result).toEqual({ success: true });
    });
  });
  
  describe('對話框操作通道', () => {
    beforeEach(() => {
      ipcManager.initialize();
    });
    
    test('dialog-show-save 應該顯示儲存對話框', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'dialog-show-save')[1];
      const mockEvent = { sender: { id: 1 } };
      const options = { title: '儲存檔案' };
      
      const result = await handler(mockEvent, options);
      
      expect(dialog.showSaveDialog).toHaveBeenCalledWith(mockMainWindow, options);
      expect(result.success).toBe(true);
    });
    
    test('dialog-show-open 應該顯示開啟對話框', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'dialog-show-open')[1];
      const mockEvent = { sender: { id: 1 } };
      const options = { title: '開啟檔案' };
      
      const result = await handler(mockEvent, options);
      
      expect(dialog.showOpenDialog).toHaveBeenCalledWith(mockMainWindow, options);
      expect(result.success).toBe(true);
    });
    
    test('dialog-show-message 應該顯示訊息對話框', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'dialog-show-message')[1];
      const mockEvent = { sender: { id: 1 } };
      const options = { type: 'info', message: '測試訊息' };
      
      const result = await handler(mockEvent, options);
      
      expect(dialog.showMessageBox).toHaveBeenCalledWith(mockMainWindow, options);
      expect(result.success).toBe(true);
    });
    
    test('dialog-show-error 應該顯示錯誤對話框', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'dialog-show-error')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '錯誤標題', '錯誤內容');
      
      expect(dialog.showErrorBox).toHaveBeenCalledWith('錯誤標題', '錯誤內容');
      expect(result).toEqual({ success: true });
    });
  });
  
  describe('系統操作通道', () => {
    beforeEach(() => {
      ipcManager.initialize();
    });
    
    test('system-open-external 應該開啟外部連結', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'system-open-external')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, 'https://example.com');
      
      expect(shell.openExternal).toHaveBeenCalledWith('https://example.com');
      expect(result).toEqual({ success: true });
    });
    
    test('system-show-item-in-folder 應該在檔案管理器中顯示檔案', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'system-show-item-in-folder')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '/test/file.txt');
      
      expect(shell.showItemInFolder).toHaveBeenCalledWith('/test/file.txt');
      expect(result).toEqual({ success: true });
    });
    
    test('system-get-info 應該返回系統資訊', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'system-get-info')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(result.success).toBe(true);
      expect(result.info.platform).toBeDefined();
      expect(result.info.arch).toBeDefined();
      expect(result.info.version).toBeDefined();
    });
  });
  
  describe('錯誤處理通道', () => {
    beforeEach(() => {
      ipcManager.initialize();
    });
    
    test('error-report 應該處理錯誤報告', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'error-report')[1];
      const mockEvent = { sender: { id: 1 } };
      const errorData = { message: '測試錯誤', stack: 'error stack' };
      
      const result = await handler(mockEvent, errorData);
      
      expect(result.success).toBe(true);
      expect(result.timestamp).toBeDefined();
    });
    
    test('error-unhandled 應該處理未捕獲異常', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'error-unhandled')[1];
      const mockEvent = { sender: { id: 1 } };
      const errorData = { message: '未捕獲異常', stack: 'error stack' };
      
      const result = await handler(mockEvent, errorData);
      
      expect(result).toEqual({ success: true });
    });
  });
  
  describe('安全驗證', () => {
    beforeEach(() => {
      ipcManager.initialize();
    });
    
    test('應該拒絕包含路徑遍歷的檔案路徑', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-read')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '/test/../../../etc/passwd');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('unsafe');
    });
    
    test('應該拒絕非絕對路徑', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-read')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, 'relative/path.txt');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('absolute');
    });
    
    test('應該拒絕非 HTTP/HTTPS 的 URL', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'system-open-external')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, 'file:///etc/passwd');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('HTTP');
    });
    
    test('應該實施頻率限制', async () => {
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-read')[1];
      const mockEvent = { sender: { id: 1 } };
      
      // 發送大量請求
      const promises = [];
      for (let i = 0; i < 150; i++) {
        promises.push(handler(mockEvent, '/test/file.txt'));
      }
      
      const results = await Promise.all(promises);
      
      // 應該有一些請求被頻率限制拒絕
      const rejectedRequests = results.filter(result => 
        !result.success && result.error === 'Rate limit exceeded'
      );
      
      expect(rejectedRequests.length).toBeGreaterThan(0);
    });
  });
  
  describe('通信功能', () => {
    test('sendToRenderer 應該發送訊息到渲染程序', () => {
      const result = ipcManager.sendToRenderer('test-channel', 'test-data');
      
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('test-channel', 'test-data');
      expect(result).toBe(true);
    });
    
    test('sendToRenderer 沒有主視窗時應該返回 false', () => {
      ipcManager.mainWindow = null;
      
      const result = ipcManager.sendToRenderer('test-channel', 'test-data');
      
      expect(result).toBe(false);
    });
    
    test('broadcast 應該廣播訊息到所有視窗', () => {
      const result = ipcManager.broadcast('test-channel', 'test-data');
      
      expect(BrowserWindow.getAllWindows).toHaveBeenCalled();
      expect(result).toBe(true);
    });
  });
  
  describe('統計和管理', () => {
    test('getStats 應該返回統計資訊', () => {
      ipcManager.initialize();
      
      const stats = ipcManager.getStats();
      
      expect(stats.registeredChannels).toBeInstanceOf(Array);
      expect(stats.channelCount).toBeGreaterThan(0);
      expect(stats.rateLimitEntries).toBeDefined();
      expect(stats.maxPayloadSize).toBeDefined();
    });
    
    test('registerChannel 應該警告重複註冊', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();
      
      ipcManager.registerChannel('test-channel', () => {});
      ipcManager.registerChannel('test-channel', () => {}); // 重複註冊
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('IPC 通道 test-channel 已存在')
      );
      
      consoleSpy.mockRestore();
    });
  });
  
  describe('資源清理', () => {
    test('destroy 應該正確清理所有資源', () => {
      ipcManager.initialize();
      const channelCount = ipcManager.registeredChannels.size;
      
      ipcManager.destroy();
      
      expect(ipcMain.removeAllListeners).toHaveBeenCalledTimes(channelCount);
      expect(ipcManager.registeredChannels.size).toBe(0);
      expect(ipcManager.rateLimitMap.size).toBe(0);
      expect(ipcManager.mainWindow).toBe(null);
      expect(ipcManager.trayManager).toBe(null);
      expect(ipcManager.menuManager).toBe(null);
    });
  });
  
  describe('錯誤處理', () => {
    test('初始化失敗時應該返回 false', () => {
      // 模擬註冊通道拋出錯誤
      const originalRegister = ipcManager.registerChannel;
      ipcManager.registerChannel = jest.fn(() => {
        throw new Error('Registration failed');
      });
      
      const result = ipcManager.initialize();
      
      expect(result).toBe(false);
      
      // 還原原始方法
      ipcManager.registerChannel = originalRegister;
    });
    
    test('通道處理器錯誤應該被捕獲', async () => {
      ipcManager.registerChannel('test-error-channel', () => {
        throw new Error('Handler error');
      });
      
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'test-error-channel')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent);
      
      expect(result.success).toBe(false);
      expect(result.error).toBe('Handler error');
    });
    
    test('檔案操作錯誤應該被正確處理', async () => {
      // 先確保 IPC 管理器已初始化
      const testIpcManager = new IPCManager(mockMainWindow, mockTrayManager, mockMenuManager);
      testIpcManager.initialize();
      
      fs.readFile.mockRejectedValueOnce(new Error('File not found'));
      
      const handler = ipcMain.handle.mock.calls.find(call => call[0] === 'file-read')[1];
      const mockEvent = { sender: { id: 1 } };
      
      const result = await handler(mockEvent, '/test/nonexistent.txt');
      
      expect(result.success).toBe(false);
      expect(result.error).toBe('File not found');
      
      testIpcManager.destroy();
    });
  });
});