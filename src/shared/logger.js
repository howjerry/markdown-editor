/**
 * 日誌記錄系統
 * 提供統一的日誌記錄功能，支援不同層級、格式化和輸出目標
 */

const fs = require('fs');
const path = require('path');
const { app } = require('electron');

// 日誌層級定義
const LogLevel = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
  NONE: 4
};

// 日誌層級名稱
const LogLevelNames = {
  [LogLevel.DEBUG]: 'DEBUG',
  [LogLevel.INFO]: 'INFO',
  [LogLevel.WARN]: 'WARN',
  [LogLevel.ERROR]: 'ERROR'
};

// 日誌顏色（用於控制台輸出）
const LogColors = {
  [LogLevel.DEBUG]: '\x1b[36m', // Cyan
  [LogLevel.INFO]: '\x1b[32m',  // Green
  [LogLevel.WARN]: '\x1b[33m',  // Yellow
  [LogLevel.ERROR]: '\x1b[31m', // Red
  RESET: '\x1b[0m'
};

class Logger {
  constructor(options = {}) {
    this.options = {
      level: options.level !== undefined ? options.level : LogLevel.INFO,
      enableConsole: options.enableConsole !== false,
      enableFile: options.enableFile !== false,
      maxFileSize: options.maxFileSize || 10 * 1024 * 1024, // 10MB
      maxFiles: options.maxFiles || 5,
      logDir: options.logDir || this.getDefaultLogDir(),
      format: options.format || 'json',
      timestamp: options.timestamp !== false
    };
    
    this.isMainProcess = typeof window === 'undefined';
    this.logQueue = [];
    this.isWriting = false;
    
    // 初始化日誌目錄
    this.initializeLogDirectory();
    
    // 設定日誌檔案路徑
    this.currentLogFile = this.getCurrentLogFile();
    
    // 定期檢查檔案大小
    this.setupFileRotation();
  }
  
  /**
   * 取得預設日誌目錄
   */
  getDefaultLogDir() {
    if (this.isMainProcess && app && app.getPath) {
      return path.join(app.getPath('userData'), 'logs');
    }
    // 渲染程序使用臨時目錄
    return path.join(process.cwd(), 'logs');
  }
  
  /**
   * 初始化日誌目錄
   */
  initializeLogDirectory() {
    if (this.options.enableFile && this.isMainProcess) {
      try {
        if (!fs.existsSync(this.options.logDir)) {
          fs.mkdirSync(this.options.logDir, { recursive: true });
        }
      } catch (error) {
        console.error('無法建立日誌目錄:', error);
        this.options.enableFile = false;
      }
    }
  }
  
  /**
   * 取得當前日誌檔案路徑
   */
  getCurrentLogFile() {
    const date = new Date();
    const filename = `app-${date.toISOString().split('T')[0]}.log`;
    return path.join(this.options.logDir, filename);
  }
  
  /**
   * 設定檔案輪替
   */
  setupFileRotation() {
    if (this.options.enableFile && this.isMainProcess) {
      // 每小時檢查一次檔案大小
      setInterval(() => {
        this.checkFileRotation();
      }, 60 * 60 * 1000);
    }
  }
  
  /**
   * 檢查並執行檔案輪替
   */
  async checkFileRotation() {
    try {
      const stats = await fs.promises.stat(this.currentLogFile);
      
      if (stats.size > this.options.maxFileSize) {
        await this.rotateLogFile();
      }
    } catch (error) {
      // 檔案可能不存在，忽略錯誤
    }
  }
  
  /**
   * 執行日誌檔案輪替
   */
  async rotateLogFile() {
    const timestamp = Date.now();
    const rotatedFile = `${this.currentLogFile}.${timestamp}`;
    
    try {
      // 重命名當前檔案
      await fs.promises.rename(this.currentLogFile, rotatedFile);
      
      // 清理舊檔案
      await this.cleanupOldLogs();
      
      this.info('日誌檔案已輪替', { 
        oldFile: this.currentLogFile, 
        newFile: rotatedFile 
      });
    } catch (error) {
      console.error('日誌輪替失敗:', error);
    }
  }
  
  /**
   * 清理舊的日誌檔案
   */
  async cleanupOldLogs() {
    try {
      const files = await fs.promises.readdir(this.options.logDir);
      const logFiles = files
        .filter(f => f.endsWith('.log') || f.includes('.log.'))
        .map(f => ({
          name: f,
          path: path.join(this.options.logDir, f)
        }));
      
      // 按修改時間排序
      const fileStats = await Promise.all(
        logFiles.map(async (file) => {
          const stats = await fs.promises.stat(file.path);
          return { ...file, mtime: stats.mtime };
        })
      );
      
      fileStats.sort((a, b) => b.mtime - a.mtime);
      
      // 刪除超過限制的檔案
      const filesToDelete = fileStats.slice(this.options.maxFiles);
      
      for (const file of filesToDelete) {
        await fs.promises.unlink(file.path);
        this.debug('刪除舊日誌檔案', { file: file.name });
      }
    } catch (error) {
      console.error('清理日誌檔案失敗:', error);
    }
  }
  
  /**
   * 記錄日誌的核心方法
   */
  log(level, message, data = {}) {
    // 檢查日誌層級
    if (level < this.options.level) {
      return;
    }
    
    // 建立日誌項目
    const logEntry = this.createLogEntry(level, message, data);
    
    // 輸出到控制台
    if (this.options.enableConsole) {
      this.logToConsole(logEntry);
    }
    
    // 輸出到檔案
    if (this.options.enableFile && this.isMainProcess) {
      this.logToFile(logEntry);
    }
    
    // 在渲染程序中，發送到主程序
    if (!this.isMainProcess && this.options.enableFile) {
      this.sendToMainProcess(logEntry);
    }
  }
  
  /**
   * 建立日誌項目
   */
  createLogEntry(level, message, data = {}) {
    const entry = {
      level: LogLevelNames[level],
      message,
      timestamp: this.options.timestamp ? new Date().toISOString() : undefined,
      pid: process.pid,
      process: this.isMainProcess ? 'main' : 'renderer'
    };
    
    // 添加額外資料
    if (data && Object.keys(data).length > 0) {
      entry.data = data;
    }
    
    // 添加錯誤堆疊
    if (data instanceof Error) {
      entry.error = {
        message: data.message,
        stack: data.stack,
        code: data.code
      };
    }
    
    return entry;
  }
  
  /**
   * 輸出到控制台
   */
  logToConsole(logEntry) {
    const color = LogColors[LogLevel[logEntry.level]] || '';
    const reset = LogColors.RESET;
    const timestamp = logEntry.timestamp ? `[${logEntry.timestamp}] ` : '';
    
    let output = `${color}${timestamp}[${logEntry.level}]${reset} ${logEntry.message}`;
    
    if (logEntry.data) {
      if (this.options.format === 'json') {
        output += '\n' + JSON.stringify(logEntry.data, null, 2);
      } else {
        output += ' ' + this.formatData(logEntry.data);
      }
    }
    
    // 根據層級選擇控制台方法
    const consoleMethod = {
      'DEBUG': 'debug',
      'INFO': 'info',
      'WARN': 'warn',
      'ERROR': 'error'
    }[logEntry.level] || 'log';
    
    console[consoleMethod](output);
  }
  
  /**
   * 格式化資料為簡單文字
   */
  formatData(data) {
    if (typeof data === 'string') {
      return data;
    }
    
    if (data instanceof Error) {
      return `${data.message}\n${data.stack}`;
    }
    
    try {
      return Object.entries(data)
        .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
        .join(' ');
    } catch (error) {
      return String(data);
    }
  }
  
  /**
   * 輸出到檔案
   */
  async logToFile(logEntry) {
    // 添加到佇列
    this.logQueue.push(logEntry);
    
    // 如果沒有正在寫入，開始寫入
    if (!this.isWriting) {
      await this.flushLogQueue();
    }
  }
  
  /**
   * 清空日誌佇列
   */
  async flushLogQueue() {
    if (this.logQueue.length === 0 || this.isWriting) {
      return;
    }
    
    this.isWriting = true;
    const entries = [...this.logQueue];
    this.logQueue = [];
    
    try {
      // 格式化日誌行
      const lines = entries.map(entry => {
        if (this.options.format === 'json') {
          return JSON.stringify(entry) + '\n';
        } else {
          return this.formatLogLine(entry) + '\n';
        }
      });
      
      // 寫入檔案
      await fs.promises.appendFile(this.currentLogFile, lines.join(''));
    } catch (error) {
      console.error('寫入日誌檔案失敗:', error);
      // 將失敗的項目放回佇列
      this.logQueue.unshift(...entries);
    } finally {
      this.isWriting = false;
      
      // 如果還有項目，繼續寫入
      if (this.logQueue.length > 0) {
        setImmediate(() => this.flushLogQueue());
      }
    }
  }
  
  /**
   * 格式化日誌行（文字格式）
   */
  formatLogLine(entry) {
    const parts = [];
    
    if (entry.timestamp) {
      parts.push(`[${entry.timestamp}]`);
    }
    
    parts.push(`[${entry.level}]`);
    parts.push(`[${entry.process}:${entry.pid}]`);
    parts.push(entry.message);
    
    if (entry.data) {
      parts.push(this.formatData(entry.data));
    }
    
    return parts.join(' ');
  }
  
  /**
   * 發送日誌到主程序
   */
  sendToMainProcess(logEntry) {
    try {
      const { ipcRenderer } = require('electron');
      ipcRenderer.send('log-message', logEntry);
    } catch (error) {
      console.error('無法發送日誌到主程序:', error);
    }
  }
  
  /**
   * 日誌方法
   */
  debug(message, data) {
    this.log(LogLevel.DEBUG, message, data);
  }
  
  info(message, data) {
    this.log(LogLevel.INFO, message, data);
  }
  
  warn(message, data) {
    this.log(LogLevel.WARN, message, data);
  }
  
  error(message, data) {
    this.log(LogLevel.ERROR, message, data);
  }
  
  /**
   * 設定日誌層級
   */
  setLevel(level) {
    if (typeof level === 'string') {
      level = LogLevel[level.toUpperCase()];
    }
    
    if (level !== undefined) {
      this.options.level = level;
      this.info('日誌層級已變更', { level: LogLevelNames[level] });
    }
  }
  
  /**
   * 建立子記錄器
   */
  child(context = {}) {
    const childLogger = Object.create(this);
    childLogger.context = { ...this.context, ...context };
    
    // 覆寫 log 方法以包含上下文
    childLogger.log = function(level, message, data = {}) {
      Logger.prototype.log.call(this, level, message, {
        ...this.context,
        ...data
      });
    };
    
    return childLogger;
  }
  
  /**
   * 清空日誌檔案
   */
  async clearLogs() {
    try {
      const files = await fs.promises.readdir(this.options.logDir);
      const logFiles = files.filter(f => f.endsWith('.log'));
      
      for (const file of logFiles) {
        await fs.promises.unlink(path.join(this.options.logDir, file));
      }
      
      this.info('日誌檔案已清空');
    } catch (error) {
      this.error('清空日誌檔案失敗', error);
    }
  }
  
  /**
   * 取得日誌檔案列表
   */
  async getLogFiles() {
    try {
      const files = await fs.promises.readdir(this.options.logDir);
      const logFiles = files
        .filter(f => f.endsWith('.log'))
        .map(f => path.join(this.options.logDir, f));
      
      const fileInfo = await Promise.all(
        logFiles.map(async (file) => {
          const stats = await fs.promises.stat(file);
          return {
            path: file,
            name: path.basename(file),
            size: stats.size,
            modified: stats.mtime
          };
        })
      );
      
      return fileInfo.sort((a, b) => b.modified - a.modified);
    } catch (error) {
      this.error('取得日誌檔案列表失敗', error);
      return [];
    }
  }
  
  /**
   * 關閉記錄器
   */
  async close() {
    // 清空剩餘的日誌
    if (this.logQueue.length > 0) {
      await this.flushLogQueue();
    }
    
    this.info('日誌記錄器已關閉');
  }
}

// 建立預設記錄器實例
const logger = new Logger({
  level: process.env.NODE_ENV === 'development' ? LogLevel.DEBUG : LogLevel.INFO,
  enableConsole: true,
  enableFile: true,
  format: process.env.NODE_ENV === 'development' ? 'text' : 'json'
});

// 匯出
module.exports = {
  Logger,
  logger,
  LogLevel,
  LogLevelNames
};