/**
 * TrayManager 整合測試
 * 驗證系統托盤功能的整合性
 */

const TrayManager = require('../../src/main/tray');
const { Tray, Menu, BrowserWindow, app } = require('electron');

// Mock Electron modules
jest.mock('electron', () => ({
  Tray: jest.fn().mockImplementation(() => ({
    setToolTip: jest.fn(),
    setContextMenu: jest.fn(),
    setImage: jest.fn(),
    displayBalloon: jest.fn(),
    destroy: jest.fn(),
    on: jest.fn(),
    popUpContextMenu: jest.fn()
  })),
  Menu: {
    buildFromTemplate: jest.fn(() => ({
      items: []
    }))
  },
  nativeImage: {
    createFromPath: jest.fn(() => ({
      isEmpty: () => false
    }))
  },
  BrowserWindow: jest.fn().mockImplementation(() => ({
    isMinimized: jest.fn(() => false),
    isVisible: jest.fn(() => true),
    show: jest.fn(),
    hide: jest.fn(),
    focus: jest.fn(),
    restore: jest.fn(),
    on: jest.fn(),
    webContents: {
      send: jest.fn()
    }
  })),
  dialog: {
    showMessageBox: jest.fn(),
    showMessageBoxSync: jest.fn(() => 0)
  },
  shell: {
    openExternal: jest.fn()
  },
  app: {
    quit: jest.fn(),
    dock: {
      show: jest.fn(),
      hide: jest.fn()
    }
  }
}));

// Mock fs
jest.mock('fs', () => ({
  accessSync: jest.fn()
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

describe('TrayManager 整合測試', () => {
  let trayManager;
  let mockMainWindow;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // 建立模擬主視窗
    mockMainWindow = new BrowserWindow();
    
    // 建立 TrayManager 實例
    trayManager = new TrayManager(mockMainWindow);
    
    // Mock Tray.isSupported
    Tray.isSupported = jest.fn(() => true);
  });
  
  afterEach(() => {
    if (trayManager) {
      trayManager.destroy();
    }
  });
  
  describe('托盤建立和初始化', () => {
    test('應該成功建立系統托盤', () => {
      const result = trayManager.create();
      
      expect(result).toBe(true);
      expect(Tray).toHaveBeenCalled();
      expect(trayManager.isVisible).toBe(true);
    });
    
    test('應該正確設定托盤提示文字', () => {
      trayManager.create();
      
      expect(trayManager.tray.setToolTip).toHaveBeenCalledWith('Test Markdown Editor');
    });
    
    test('應該建立右鍵選單', () => {
      trayManager.create();
      
      expect(Menu.buildFromTemplate).toHaveBeenCalled();
      expect(trayManager.tray.setContextMenu).toHaveBeenCalled();
    });
    
    test('檢查托盤可用性', () => {
      expect(trayManager.isAvailable()).toBe(true);
    });
  });
  
  describe('視窗控制功能', () => {
    beforeEach(() => {
      trayManager.create();
    });
    
    test('showMainWindow 應該顯示和聚焦主視窗', () => {
      trayManager.showMainWindow();
      
      expect(mockMainWindow.show).toHaveBeenCalled();
      expect(mockMainWindow.focus).toHaveBeenCalled();
    });
    
    test('hideMainWindow 應該隱藏主視窗', () => {
      trayManager.hideMainWindow();
      
      expect(mockMainWindow.hide).toHaveBeenCalled();
    });
    
    test('toggleMainWindow 應該切換視窗顯示狀態', () => {
      // 模擬視窗可見
      mockMainWindow.isVisible.mockReturnValue(true);
      
      trayManager.toggleMainWindow();
      
      expect(mockMainWindow.hide).toHaveBeenCalled();
    });
    
    test('toggleMainWindow 應該顯示隱藏的視窗', () => {
      // 模擬視窗隱藏
      mockMainWindow.isVisible.mockReturnValue(false);
      
      trayManager.toggleMainWindow();
      
      expect(mockMainWindow.show).toHaveBeenCalled();
      expect(mockMainWindow.focus).toHaveBeenCalled();
    });
  });
  
  describe('筆記操作功能', () => {
    beforeEach(() => {
      trayManager.create();
    });
    
    test('createNewNote 應該顯示視窗並發送訊息', () => {
      trayManager.createNewNote();
      
      expect(mockMainWindow.show).toHaveBeenCalled();
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('tray-create-note');
    });
    
    test('openNote 應該顯示視窗並發送訊息', () => {
      trayManager.openNote();
      
      expect(mockMainWindow.show).toHaveBeenCalled();
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('tray-open-note');
    });
    
    test('openRecentNote 應該開啟特定筆記', () => {
      const noteId = 'test-note-123';
      
      trayManager.openRecentNote(noteId);
      
      expect(mockMainWindow.show).toHaveBeenCalled();
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('tray-open-recent-note', noteId);
    });
    
    test('openPreferences 應該開啟設定', () => {
      trayManager.openPreferences();
      
      expect(mockMainWindow.show).toHaveBeenCalled();
      expect(mockMainWindow.webContents.send).toHaveBeenCalledWith('tray-open-preferences');
    });
  });
  
  describe('最近筆記管理', () => {
    beforeEach(() => {
      trayManager.create();
    });
    
    test('應該正確更新最近筆記列表', () => {
      const mockNotes = [
        { id: '1', title: '筆記1' },
        { id: '2', title: '筆記2' },
        { id: '3', title: '筆記3' }
      ];
      
      trayManager.updateRecentNotes(mockNotes);
      
      expect(trayManager.recentNotes).toEqual(mockNotes);
      expect(Menu.buildFromTemplate).toHaveBeenCalledTimes(2); // 初始建立 + 更新
    });
    
    test('應該限制最近筆記數量', () => {
      const mockNotes = Array.from({ length: 10 }, (_, i) => ({
        id: `note-${i}`,
        title: `筆記 ${i}`
      }));
      
      trayManager.updateRecentNotes(mockNotes);
      
      expect(trayManager.recentNotes.length).toBe(5); // maxRecentNotes
    });
    
    test('clearRecentNotes 應該清空最近筆記', () => {
      trayManager.recentNotes = [{ id: '1', title: '測試筆記' }];
      
      trayManager.clearRecentNotes();
      
      expect(trayManager.recentNotes).toEqual([]);
    });
    
    test('buildRecentNotesMenu 應該為空列表返回佔位項目', () => {
      trayManager.recentNotes = [];
      
      const menu = trayManager.buildRecentNotesMenu();
      
      expect(menu[0].label).toBe('無最近筆記');
      expect(menu[0].enabled).toBe(false);
    });
    
    test('buildRecentNotesMenu 應該為筆記列表建立選單項目', () => {
      trayManager.recentNotes = [
        { id: '1', title: '測試筆記' }
      ];
      
      const menu = trayManager.buildRecentNotesMenu();
      
      expect(menu[0].label).toBe('測試筆記');
      expect(menu[0].click).toBeDefined();
    });
  });
  
  describe('托盤通知功能', () => {
    beforeEach(() => {
      trayManager.create();
    });
    
    test('showTrayNotification 應該顯示托盤通知', () => {
      trayManager.showTrayNotification('測試標題', '測試內容');
      
      expect(trayManager.tray.displayBalloon).toHaveBeenCalledWith({
        icon: expect.any(String),
        title: '測試標題',
        content: '測試內容'
      });
    });
    
    test('setUnreadNotifications 應該更新未讀狀態', () => {
      trayManager.setUnreadNotifications(true);
      
      expect(trayManager.hasUnreadNotifications).toBe(true);
      expect(trayManager.tray.setToolTip).toHaveBeenCalledWith('Test Markdown Editor - 有新通知');
    });
    
    test('setUnreadNotifications 關閉時應該恢復原始提示', () => {
      trayManager.setUnreadNotifications(false);
      
      expect(trayManager.hasUnreadNotifications).toBe(false);
      expect(trayManager.tray.setToolTip).toHaveBeenCalledWith('Test Markdown Editor');
    });
  });
  
  describe('托盤圖示管理', () => {
    beforeEach(() => {
      trayManager.create();
    });
    
    test('updateTrayIcon 應該更新圖示', () => {
      const newIconPath = '/path/to/new/icon.png';
      
      trayManager.updateTrayIcon(newIconPath);
      
      expect(trayManager.tray.setImage).toHaveBeenCalled();
      expect(trayManager.iconPath).toBe(newIconPath);
    });
    
    test('setTooltip 應該更新提示文字', () => {
      const newTooltip = '新的提示文字';
      
      trayManager.setTooltip(newTooltip);
      
      expect(trayManager.tray.setToolTip).toHaveBeenCalledWith(newTooltip);
      expect(trayManager.tooltipText).toBe(newTooltip);
    });
  });
  
  describe('應用程式控制', () => {
    beforeEach(() => {
      trayManager.create();
    });
    
    test('quitApplication 確認後應該結束應用程式', () => {
      // 模擬用戶確認結束
      const { dialog } = require('electron');
      dialog.showMessageBoxSync.mockReturnValue(0);
      
      trayManager.quitApplication();
      
      expect(trayManager.isQuitting).toBe(true);
      expect(app.quit).toHaveBeenCalled();
    });
    
    test('quitApplication 取消時不應該結束應用程式', () => {
      // 模擬用戶取消
      const { dialog } = require('electron');
      dialog.showMessageBoxSync.mockReturnValue(1);
      
      trayManager.quitApplication();
      
      expect(trayManager.isQuitting).toBe(false);
      expect(app.quit).not.toHaveBeenCalled();
    });
  });
  
  describe('狀態和配置', () => {
    test('getStatus 應該返回正確的狀態資訊', () => {
      trayManager.create();
      trayManager.hasUnreadNotifications = true;
      trayManager.recentNotes = [{ id: '1', title: '測試' }];
      
      const status = trayManager.getStatus();
      
      expect(status).toEqual({
        isVisible: true,
        isSupported: true,
        hasUnreadNotifications: true,
        recentNotesCount: 1,
        tooltipText: 'Test Markdown Editor'
      });
    });
    
    test('setMainWindow 應該設定新的主視窗引用', () => {
      const newWindow = new BrowserWindow();
      
      trayManager.setMainWindow(newWindow);
      
      expect(trayManager.mainWindow).toBe(newWindow);
    });
  });
  
  describe('清理和銷毀', () => {
    test('destroy 應該正確清理托盤資源', () => {
      trayManager.create();
      const originalTray = trayManager.tray;
      
      trayManager.destroy();
      
      expect(originalTray.destroy).toHaveBeenCalled();
      expect(trayManager.tray).toBe(null);
      expect(trayManager.isVisible).toBe(false);
    });
  });
  
  describe('平台特定功能', () => {
    test('getTrayIconPath 應該根據平台返回正確圖示', () => {
      // 備份原始平台
      const originalPlatform = process.platform;
      
      // 測試 Windows
      Object.defineProperty(process, 'platform', { value: 'win32' });
      expect(trayManager.getTrayIconPath()).toMatch(/\.ico$/);
      
      // 測試 macOS
      Object.defineProperty(process, 'platform', { value: 'darwin' });
      expect(trayManager.getTrayIconPath()).toMatch(/Template\.png$/);
      
      // 測試 Linux
      Object.defineProperty(process, 'platform', { value: 'linux' });
      expect(trayManager.getTrayIconPath()).toMatch(/\.png$/);
      
      // 還原平台
      Object.defineProperty(process, 'platform', { value: originalPlatform });
    });
  });
  
  describe('錯誤處理', () => {
    test('托盤建立失敗時應該返回 false', () => {
      // 模擬 Tray 建構函式拋出錯誤
      Tray.mockImplementationOnce(() => {
        throw new Error('Tray creation failed');
      });
      
      const result = trayManager.create();
      
      expect(result).toBe(false);
      expect(trayManager.isVisible).toBe(false);
    });
    
    test('顯示通知失敗時應該處理錯誤', () => {
      trayManager.create();
      
      // 模擬 displayBalloon 拋出錯誤
      trayManager.tray.displayBalloon.mockImplementationOnce(() => {
        throw new Error('Notification failed');
      });
      
      // 不應該拋出錯誤
      expect(() => {
        trayManager.showTrayNotification('測試', '測試');
      }).not.toThrow();
    });
  });
});