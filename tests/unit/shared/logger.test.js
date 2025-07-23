/**
 * 日誌記錄系統單元測試
 * 測試日誌層級、格式化、輸出目標和檔案管理功能
 */

const fs = require('fs');
const path = require('path');
const { Logger, LogLevel, LogLevelNames } = require('../../../src/shared/logger');

// Mock dependencies
jest.mock('fs', () => ({
  existsSync: jest.fn(),
  mkdirSync: jest.fn(),
  promises: {
    stat: jest.fn(),
    rename: jest.fn(),
    readdir: jest.fn(),
    unlink: jest.fn(),
    appendFile: jest.fn()
  }
}));

jest.mock('electron', () => ({
  app: {
    getPath: jest.fn(() => '/mock/user/data')
  },
  ipcRenderer: {
    send: jest.fn()
  }
}));

// 確保 setImmediate 存在
if (typeof setImmediate === 'undefined') {
  global.setImmediate = (fn) => setTimeout(fn, 0);
  global.clearImmediate = (id) => clearTimeout(id);
}

// Mock console methods - 保存原始 console 方法
const originalConsole = {
  debug: console.debug,
  info: console.info,
  warn: console.warn,
  error: console.error
};

beforeEach(() => {
  // 為每個測試重新設置 console mock
  console.debug = jest.fn();
  console.info = jest.fn();
  console.warn = jest.fn();
  console.error = jest.fn();
});

afterEach(() => {
  // 恢復原始 console 方法
  console.debug = originalConsole.debug;
  console.info = originalConsole.info;
  console.warn = originalConsole.warn;
  console.error = originalConsole.error;
});

describe('Logger', () => {
  let logger;
  
  beforeEach(() => {
    jest.clearAllMocks();
    fs.existsSync.mockReturnValue(true);
  });
  
  describe('初始化', () => {
    test('應該使用預設選項建立 Logger', () => {
      logger = new Logger();
      
      expect(logger.options.level).toBe(LogLevel.INFO);
      expect(logger.options.enableConsole).toBe(true);
      expect(logger.options.enableFile).toBe(true);
      expect(logger.options.maxFileSize).toBe(10 * 1024 * 1024);
      expect(logger.options.maxFiles).toBe(5);
    });
    
    test('應該接受自訂選項', () => {
      logger = new Logger({
        level: 0, // LogLevel.DEBUG 的值
        enableConsole: false,
        enableFile: false,
        maxFileSize: 5 * 1024 * 1024,
        maxFiles: 3
      });
      
      expect(logger.options.level).toBe(0); // LogLevel.DEBUG
      expect(logger.options.enableConsole).toBe(false);
      expect(logger.options.enableFile).toBe(false);
      expect(logger.options.maxFileSize).toBe(5 * 1024 * 1024);
      expect(logger.options.maxFiles).toBe(3);
    });
    
    test('應該初始化日誌目錄', () => {
      fs.existsSync.mockReturnValue(false);
      
      // 創建一個主程序的 logger
      const originalWindow = global.window;
      delete global.window;
      
      logger = new Logger({ enableFile: true });
      
      expect(fs.mkdirSync).toHaveBeenCalledWith(
        expect.stringContaining('logs'),
        { recursive: true }
      );
      
      // 恢復 window
      global.window = originalWindow;
    });
    
    test('目錄建立失敗應該停用檔案輸出', () => {
      fs.existsSync.mockReturnValue(false);
      fs.mkdirSync.mockImplementation(() => {
        throw new Error('權限不足');
      });
      
      // 創建一個主程序的 logger
      const originalWindow = global.window;
      delete global.window;
      
      logger = new Logger({ enableFile: true });
      
      expect(logger.options.enableFile).toBe(false);
      
      // 恢復 window
      global.window = originalWindow;
    });
  });
  
  describe('日誌層級', () => {
    beforeEach(() => {
      logger = new Logger({ level: 1 }); // LogLevel.INFO
    });
    
    test('應該記錄相同或更高層級的日誌', () => {
      logger.info('資訊訊息');
      logger.warn('警告訊息');
      logger.error('錯誤訊息');
      
      expect(console.info).toHaveBeenCalled();
      expect(console.warn).toHaveBeenCalled();
      expect(console.error).toHaveBeenCalled();
    });
    
    test('應該忽略較低層級的日誌', () => {
      logger.debug('除錯訊息');
      
      expect(console.debug).not.toHaveBeenCalled();
    });
    
    test('應該能夠動態設定日誌層級', () => {
      logger.setLevel(0); // LogLevel.DEBUG
      logger.debug('除錯訊息');
      
      expect(console.debug).toHaveBeenCalled();
    });
    
    test('應該接受字串設定日誌層級', () => {
      logger.setLevel('DEBUG');
      expect(logger.options.level).toBe(0); // LogLevel.DEBUG
      
      logger.setLevel('error');
      expect(logger.options.level).toBe(3); // LogLevel.ERROR
    });
  });
  
  describe('日誌格式化', () => {
    beforeEach(() => {
      logger = new Logger({ 
        level: 0, // LogLevel.DEBUG
        timestamp: true,
        format: 'json'
      });
    });
    
    test('應該建立正確的日誌項目', () => {
      const entry = logger.createLogEntry(1, '測試訊息', { key: 'value' }); // LogLevel.INFO
      
      expect(entry.level).toBe('INFO');
      expect(entry.message).toBe('測試訊息');
      expect(entry.timestamp).toBeDefined();
      expect(entry.data).toEqual({ key: 'value' });
      expect(entry.pid).toBe(process.pid);
    });
    
    test('應該處理錯誤物件', () => {
      const error = new Error('測試錯誤');
      error.code = 'TEST_ERROR';
      
      const entry = logger.createLogEntry(3, '發生錯誤', error); // LogLevel.ERROR
      
      expect(entry.error).toBeDefined();
      expect(entry.error.message).toBe('測試錯誤');
      expect(entry.error.code).toBe('TEST_ERROR');
      expect(entry.error.stack).toBeDefined();
    });
    
    test('無時間戳記選項應該省略時間戳記', () => {
      logger.options.timestamp = false;
      const entry = logger.createLogEntry(1, '測試'); // LogLevel.INFO
      
      expect(entry.timestamp).toBeUndefined();
    });
  });
  
  describe('控制台輸出', () => {
    beforeEach(() => {
      // 清除之前的 mock 調用
      jest.clearAllMocks();
      
      logger = new Logger({ 
        level: 0, // LogLevel.DEBUG
        enableConsole: true,
        format: 'json'
      });
    });
    
    test('應該輸出到正確的控制台方法', () => {
      // 確保控制台輸出被啟用
      logger.options.enableConsole = true;
      
      logger.debug('除錯');
      logger.info('資訊');
      logger.warn('警告');
      logger.error('錯誤');
      
      expect(console.debug).toHaveBeenCalled();
      expect(console.info).toHaveBeenCalled();
      expect(console.warn).toHaveBeenCalled();
      expect(console.error).toHaveBeenCalled();
    });
    
    test('應該格式化資料為 JSON', () => {
      logger.info('測試', { key: 'value', number: 123 });
      
      expect(console.info).toHaveBeenCalledWith(
        expect.stringContaining('測試')
      );
      expect(console.info).toHaveBeenCalledWith(
        expect.stringContaining('"key": "value"')
      );
    });
    
    test('應該使用文字格式', () => {
      logger.options.format = 'text';
      logger.info('測試', { key: 'value' });
      
      const logOutput = console.info.mock.calls[0][0];
      expect(logOutput).toContain('key="value"');
    });
    
    test('停用控制台輸出時不應該輸出', () => {
      logger.options.enableConsole = false;
      logger.info('測試');
      
      expect(console.info).not.toHaveBeenCalled();
    });
  });
  
  describe('檔案輸出', () => {
    beforeEach(() => {
      logger = new Logger({ 
        enableFile: true,
        format: 'json'
      });
      logger.isMainProcess = true;
    });
    
    test('應該將日誌添加到佇列', async () => {
      // 模擬正在寫入狀態，這樣日誌會被添加到佇列但不會立即清空
      logger.options.enableFile = true;
      logger.isMainProcess = true;
      logger.isWriting = true; // 設定為正在寫入狀態
      
      logger.info('測試訊息');
      
      // 給一點時間讓非同步操作完成
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(logger.logQueue.length).toBeGreaterThan(0);
      
      // 重置寫入狀態
      logger.isWriting = false;
    });
    
    test('應該清空日誌佇列並寫入檔案', async () => {
      logger.logQueue = [
        { level: 'INFO', message: '訊息1' },
        { level: 'ERROR', message: '訊息2' }
      ];
      
      await logger.flushLogQueue();
      
      expect(fs.promises.appendFile).toHaveBeenCalled();
      expect(logger.logQueue.length).toBe(0);
    });
    
    test('寫入失敗應該將項目放回佇列', async () => {
      fs.promises.appendFile.mockRejectedValueOnce(new Error('寫入失敗'));
      logger.logQueue = [{ level: 'INFO', message: '測試' }];
      
      await logger.flushLogQueue();
      
      expect(logger.logQueue.length).toBe(1);
    });
    
    test('應該格式化為 JSON 行', async () => {
      logger.logQueue = [{ level: 'INFO', message: '測試' }];
      
      await logger.flushLogQueue();
      
      const writtenData = fs.promises.appendFile.mock.calls[0][1];
      expect(writtenData).toContain('{"level":"INFO","message":"測試"}');
    });
    
    test('應該格式化為文字行', async () => {
      logger.options.format = 'text';
      logger.logQueue = [
        { 
          level: 'INFO', 
          message: '測試',
          timestamp: '2023-01-01T00:00:00.000Z',
          process: 'main',
          pid: 12345
        }
      ];
      
      await logger.flushLogQueue();
      
      const writtenData = fs.promises.appendFile.mock.calls[0][1];
      expect(writtenData).toContain('[2023-01-01T00:00:00.000Z]');
      expect(writtenData).toContain('[INFO]');
      expect(writtenData).toContain('測試');
    });
  });
  
  describe('檔案輪替', () => {
    beforeEach(() => {
      logger = new Logger({ enableFile: true });
      logger.isMainProcess = true;
    });
    
    test('應該檢查檔案大小並執行輪替', async () => {
      fs.promises.stat.mockResolvedValueOnce({
        size: 15 * 1024 * 1024 // 15MB
      });
      
      await logger.checkFileRotation();
      
      expect(fs.promises.rename).toHaveBeenCalled();
    });
    
    test('檔案不存在時應該忽略', async () => {
      fs.promises.stat.mockRejectedValueOnce(new Error('ENOENT'));
      
      await logger.checkFileRotation();
      
      expect(fs.promises.rename).not.toHaveBeenCalled();
    });
    
    test('應該清理舊的日誌檔案', async () => {
      fs.promises.readdir.mockResolvedValueOnce([
        'app-2023-01-01.log',
        'app-2023-01-02.log',
        'app-2023-01-03.log',
        'app-2023-01-04.log',
        'app-2023-01-05.log',
        'app-2023-01-06.log'
      ]);
      
      fs.promises.stat.mockImplementation((filePath) => 
        Promise.resolve({
          mtime: new Date(2023, 0, parseInt(filePath.match(/(\d{2})\.log/)[1]))
        })
      );
      
      logger.options.maxFiles = 3;
      await logger.cleanupOldLogs();
      
      // 應該刪除最舊的 3 個檔案
      expect(fs.promises.unlink).toHaveBeenCalledTimes(3);
    });
  });
  
  describe('子記錄器', () => {
    beforeEach(() => {
      logger = new Logger();
    });
    
    test('應該建立包含上下文的子記錄器', () => {
      const child = logger.child({ module: 'test-module' });
      
      child.info('測試訊息', { extra: 'data' });
      
      const logCall = console.info.mock.calls[0][0];
      expect(logCall).toContain('測試訊息');
    });
    
    test('子記錄器應該繼承父記錄器設定', () => {
      logger.options.level = LogLevel.ERROR;
      const child = logger.child({ module: 'test' });
      
      child.info('這不應該被記錄');
      child.error('這應該被記錄');
      
      expect(console.info).not.toHaveBeenCalled();
      expect(console.error).toHaveBeenCalled();
    });
  });
  
  describe('渲染程序支援', () => {
    let rendererLogger;
    
    beforeEach(() => {
      rendererLogger = new Logger();
      rendererLogger.isMainProcess = false;
    });
    
    test('應該發送日誌到主程序', () => {
      const { ipcRenderer } = require('electron');
      
      rendererLogger.sendToMainProcess({
        level: 'INFO',
        message: '測試'
      });
      
      expect(ipcRenderer.send).toHaveBeenCalledWith('log-message', {
        level: 'INFO',
        message: '測試'
      });
    });
    
    test('IPC 失敗應該記錄錯誤', () => {
      const { ipcRenderer } = require('electron');
      ipcRenderer.send.mockImplementation(() => {
        throw new Error('IPC 失敗');
      });
      
      rendererLogger.sendToMainProcess({
        level: 'INFO',
        message: '測試'
      });
      
      expect(console.error).toHaveBeenCalledWith(
        '無法發送日誌到主程序:',
        expect.any(Error)
      );
    });
  });
  
  describe('日誌管理', () => {
    beforeEach(() => {
      logger = new Logger();
      logger.isMainProcess = true;
    });
    
    test('應該取得日誌檔案列表', async () => {
      fs.promises.readdir.mockResolvedValueOnce([
        'app-2023-01-01.log',
        'app-2023-01-02.log',
        'other-file.txt'
      ]);
      
      fs.promises.stat.mockResolvedValue({
        size: 1024,
        mtime: new Date()
      });
      
      const files = await logger.getLogFiles();
      
      expect(files.length).toBe(2);
      expect(files[0].name).toContain('.log');
    });
    
    test('應該清空所有日誌檔案', async () => {
      fs.promises.readdir.mockResolvedValueOnce([
        'app-2023-01-01.log',
        'app-2023-01-02.log'
      ]);
      
      await logger.clearLogs();
      
      expect(fs.promises.unlink).toHaveBeenCalledTimes(2);
    });
    
    test('應該關閉記錄器並清空佇列', async () => {
      logger.logQueue = [{ level: 'INFO', message: '最後訊息' }];
      logger.isMainProcess = true;
      
      await logger.close();
      
      expect(fs.promises.appendFile).toHaveBeenCalled();
      // 檢查是否有包含特定文字的調用，而不是精確匹配
      const calls = console.info.mock.calls;
      const hasCloseMessage = calls.some(call => 
        call[0] && call[0].includes && call[0].includes('日誌記錄器已關閉')
      );
      expect(hasCloseMessage).toBe(true);
    });
  });
});