/**
 * 統一錯誤處理系統
 * 提供應用程式層級的錯誤處理、分類、記錄和恢復機制
 */

const path = require('path');
const { logger } = require('./logger');
const { ipcRenderer, ipcMain } = require('electron');

// 錯誤類型定義
const ErrorTypes = {
  FILESYSTEM: 'FILESYSTEM',
  NETWORK: 'NETWORK',
  DATABASE: 'DATABASE',
  VALIDATION: 'VALIDATION',
  PERMISSION: 'PERMISSION',
  APPLICATION: 'APPLICATION',
  UNEXPECTED: 'UNEXPECTED'
};

// 錯誤嚴重程度
const ErrorSeverity = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL'
};

// 自訂錯誤類別
class AppError extends Error {
  constructor(message, type = ErrorTypes.APPLICATION, severity = ErrorSeverity.MEDIUM, details = {}) {
    super(message);
    this.name = 'AppError';
    this.type = type;
    this.severity = severity;
    this.details = details;
    this.timestamp = new Date().toISOString();
    
    // 保留堆疊追蹤
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

class ErrorHandler {
  constructor() {
    this.errorHistory = [];
    this.maxHistorySize = 100;
    this.recoveryStrategies = new Map();
    this.isMainProcess = typeof window === 'undefined';
    
    // 初始化恢復策略
    this.initializeRecoveryStrategies();
    
    // 設定全域錯誤處理器
    this.setupGlobalHandlers();
  }
  
  /**
   * 初始化錯誤恢復策略
   */
  initializeRecoveryStrategies() {
    // 檔案系統錯誤恢復策略
    this.recoveryStrategies.set(ErrorTypes.FILESYSTEM, {
      ENOENT: async (error, context) => {
        logger.info('嘗試建立遺失的目錄或檔案', { path: context.path });
        // 通知主程序建立目錄
        if (!this.isMainProcess && context.path) {
          return await ipcRenderer.invoke('fs-ensure-dir', context.path);
        }
      },
      EACCES: async (error, context) => {
        logger.warn('權限不足，提示使用者', { path: context.path });
        // 顯示權限請求對話框
        if (!this.isMainProcess) {
          return await ipcRenderer.invoke('show-permission-dialog', {
            path: context.path,
            operation: context.operation
          });
        }
      },
      ENOSPC: async (error, context) => {
        logger.error('磁碟空間不足');
        // 提示使用者清理空間或選擇其他位置
        if (!this.isMainProcess) {
          return await ipcRenderer.invoke('show-storage-dialog', {
            required: context.requiredSpace
          });
        }
      }
    });
    
    // 網路錯誤恢復策略
    this.recoveryStrategies.set(ErrorTypes.NETWORK, {
      ETIMEDOUT: async (error, context) => {
        logger.info('網路逾時，嘗試重試', { url: context.url });
        // 實作重試邏輯
        return await this.retryOperation(context.operation, context.retries || 3);
      },
      ENOTFOUND: async (error, context) => {
        logger.error('無法連接到伺服器', { host: context.host });
        // 進入離線模式
        return { offline: true };
      }
    });
  }
  
  /**
   * 設定全域錯誤處理器
   */
  setupGlobalHandlers() {
    if (this.isMainProcess) {
      // 主程序錯誤處理
      process.on('uncaughtException', (error) => {
        this.handleError(error, {
          type: ErrorTypes.UNEXPECTED,
          severity: ErrorSeverity.CRITICAL,
          source: 'uncaughtException'
        });
      });
      
      process.on('unhandledRejection', (reason, promise) => {
        this.handleError(new Error(reason), {
          type: ErrorTypes.UNEXPECTED,
          severity: ErrorSeverity.HIGH,
          source: 'unhandledRejection',
          promise
        });
      });
    } else {
      // 渲染程序錯誤處理
      window.addEventListener('error', (event) => {
        this.handleError(event.error || new Error(event.message), {
          type: ErrorTypes.APPLICATION,
          severity: ErrorSeverity.HIGH,
          source: 'windowError',
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno
        });
      });
      
      window.addEventListener('unhandledrejection', (event) => {
        this.handleError(new Error(event.reason), {
          type: ErrorTypes.UNEXPECTED,
          severity: ErrorSeverity.HIGH,
          source: 'unhandledRejection'
        });
      });
    }
  }
  
  /**
   * 處理錯誤的主要方法
   * @param {Error} error - 錯誤物件
   * @param {Object} context - 錯誤上下文
   * @returns {Promise<any>} - 恢復結果
   */
  async handleError(error, context = {}) {
    // 建立錯誤資訊物件
    const errorInfo = this.createErrorInfo(error, context);
    
    // 記錄錯誤
    this.logError(errorInfo);
    
    // 儲存到歷史記錄
    this.addToHistory(errorInfo);
    
    // 嘗試恢復
    const recovered = await this.attemptRecovery(errorInfo);
    
    // 如果恢復失敗，顯示錯誤訊息給使用者
    if (!recovered) {
      await this.showUserError(errorInfo);
    }
    
    // 發送錯誤報告（如果是嚴重錯誤）
    if (errorInfo.severity === ErrorSeverity.CRITICAL || 
        errorInfo.severity === ErrorSeverity.HIGH) {
      await this.reportError(errorInfo);
    }
    
    return recovered;
  }
  
  /**
   * 建立錯誤資訊物件
   */
  createErrorInfo(error, context) {
    const type = context.type || this.detectErrorType(error);
    const severity = context.severity || this.detectErrorSeverity(error, type);
    
    return {
      id: this.generateErrorId(),
      message: error.message,
      type,
      severity,
      code: error.code,
      stack: error.stack,
      context,
      timestamp: new Date().toISOString(),
      environment: {
        platform: process.platform,
        version: process.versions,
        isMainProcess: this.isMainProcess
      }
    };
  }
  
  /**
   * 檢測錯誤類型
   */
  detectErrorType(error) {
    if (error.code && ['ENOENT', 'EACCES', 'ENOSPC'].includes(error.code)) {
      return ErrorTypes.FILESYSTEM;
    }
    if (error.code && ['ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'].includes(error.code)) {
      return ErrorTypes.NETWORK;
    }
    if (error.name === 'ValidationError') {
      return ErrorTypes.VALIDATION;
    }
    if (error.name === 'PermissionError') {
      return ErrorTypes.PERMISSION;
    }
    return ErrorTypes.APPLICATION;
  }
  
  /**
   * 檢測錯誤嚴重程度
   */
  detectErrorSeverity(error, type) {
    // 檔案系統和網路錯誤通常不太嚴重
    if (type === ErrorTypes.FILESYSTEM || type === ErrorTypes.NETWORK) {
      return ErrorSeverity.MEDIUM;
    }
    
    // 權限錯誤可能比較嚴重
    if (type === ErrorTypes.PERMISSION) {
      return ErrorSeverity.HIGH;
    }
    
    // 未預期的錯誤視為嚴重
    if (type === ErrorTypes.UNEXPECTED) {
      return ErrorSeverity.CRITICAL;
    }
    
    return ErrorSeverity.MEDIUM;
  }
  
  /**
   * 記錄錯誤
   */
  logError(errorInfo) {
    const logMethod = {
      [ErrorSeverity.LOW]: 'debug',
      [ErrorSeverity.MEDIUM]: 'warn',
      [ErrorSeverity.HIGH]: 'error',
      [ErrorSeverity.CRITICAL]: 'error'
    }[errorInfo.severity] || 'error';
    
    logger[logMethod]('發生錯誤', {
      id: errorInfo.id,
      message: errorInfo.message,
      type: errorInfo.type,
      severity: errorInfo.severity,
      code: errorInfo.code,
      context: errorInfo.context
    });
    
    // 如果是開發環境，也輸出堆疊追蹤
    if (process.env.NODE_ENV === 'development') {
      logger.debug('錯誤堆疊', { stack: errorInfo.stack });
    }
  }
  
  /**
   * 嘗試錯誤恢復
   */
  async attemptRecovery(errorInfo) {
    const strategies = this.recoveryStrategies.get(errorInfo.type);
    if (!strategies) {
      logger.debug('沒有可用的恢復策略', { type: errorInfo.type });
      return false;
    }
    
    const strategy = strategies[errorInfo.code];
    if (!strategy) {
      logger.debug('沒有針對此錯誤碼的恢復策略', { code: errorInfo.code });
      return false;
    }
    
    try {
      logger.info('嘗試錯誤恢復', { 
        type: errorInfo.type, 
        code: errorInfo.code 
      });
      
      const result = await strategy(errorInfo, errorInfo.context);
      
      if (result) {
        logger.info('錯誤恢復成功', { id: errorInfo.id });
        return result;
      }
    } catch (recoveryError) {
      logger.error('錯誤恢復失敗', { 
        originalError: errorInfo.id,
        recoveryError: recoveryError.message 
      });
    }
    
    return false;
  }
  
  /**
   * 顯示使用者友善的錯誤訊息
   */
  async showUserError(errorInfo) {
    const userMessage = this.getUserFriendlyMessage(errorInfo);
    
    if (this.isMainProcess) {
      // 主程序：使用對話框
      const { dialog } = require('electron');
      dialog.showErrorBox('發生錯誤', userMessage);
    } else {
      // 渲染程序：發送到主程序顯示
      await ipcRenderer.invoke('show-error-dialog', {
        title: '發生錯誤',
        message: userMessage,
        detail: errorInfo.message,
        buttons: this.getErrorButtons(errorInfo)
      });
    }
  }
  
  /**
   * 取得使用者友善的錯誤訊息
   */
  getUserFriendlyMessage(errorInfo) {
    const messages = {
      [ErrorTypes.FILESYSTEM]: {
        ENOENT: '找不到指定的檔案或目錄。',
        EACCES: '沒有足夠的權限存取此檔案。',
        ENOSPC: '磁碟空間不足，無法完成操作。'
      },
      [ErrorTypes.NETWORK]: {
        ETIMEDOUT: '網路連線逾時，請檢查您的網路連線。',
        ENOTFOUND: '無法連接到伺服器，請稍後再試。'
      },
      [ErrorTypes.VALIDATION]: '輸入的資料格式不正確，請檢查後重試。',
      [ErrorTypes.PERMISSION]: '您沒有執行此操作的權限。',
      [ErrorTypes.APPLICATION]: '應用程式發生錯誤，請重新啟動後再試。',
      [ErrorTypes.UNEXPECTED]: '發生未預期的錯誤，請聯絡技術支援。'
    };
    
    if (messages[errorInfo.type]) {
      if (typeof messages[errorInfo.type] === 'object') {
        return messages[errorInfo.type][errorInfo.code] || 
               '操作失敗，請稍後再試。';
      }
      return messages[errorInfo.type];
    }
    
    return '發生錯誤，請稍後再試。';
  }
  
  /**
   * 取得錯誤對話框按鈕
   */
  getErrorButtons(errorInfo) {
    const buttons = ['確定'];
    
    // 根據錯誤類型添加額外按鈕
    if (errorInfo.type === ErrorTypes.FILESYSTEM && errorInfo.code === 'EACCES') {
      buttons.push('更改權限');
    }
    
    if (errorInfo.type === ErrorTypes.NETWORK) {
      buttons.push('重試');
    }
    
    if (errorInfo.severity === ErrorSeverity.CRITICAL) {
      buttons.push('重新啟動');
    }
    
    return buttons;
  }
  
  /**
   * 重試操作
   */
  async retryOperation(operation, maxRetries = 3, delay = 1000) {
    for (let i = 0; i < maxRetries; i++) {
      try {
        logger.debug(`重試操作 (${i + 1}/${maxRetries})`);
        const result = await operation();
        return result;
      } catch (error) {
        if (i === maxRetries - 1) {
          throw error;
        }
        await new Promise(resolve => setTimeout(resolve, delay * (i + 1)));
      }
    }
  }
  
  /**
   * 報告錯誤
   */
  async reportError(errorInfo) {
    try {
      if (!this.isMainProcess) {
        // 發送到主程序
        await ipcRenderer.invoke('error-report', errorInfo);
      } else {
        // 主程序直接處理
        logger.error('錯誤報告', errorInfo);
        
        // TODO: 實作錯誤報告上傳功能
        // 可以整合 Sentry、Bugsnag 等錯誤追蹤服務
      }
    } catch (reportError) {
      logger.error('無法報告錯誤', { error: reportError.message });
    }
  }
  
  /**
   * 添加到錯誤歷史記錄
   */
  addToHistory(errorInfo) {
    this.errorHistory.unshift(errorInfo);
    
    // 限制歷史記錄大小
    if (this.errorHistory.length > this.maxHistorySize) {
      this.errorHistory = this.errorHistory.slice(0, this.maxHistorySize);
    }
  }
  
  /**
   * 取得錯誤歷史記錄
   */
  getErrorHistory(filter = {}) {
    let history = [...this.errorHistory];
    
    if (filter.type) {
      history = history.filter(e => e.type === filter.type);
    }
    
    if (filter.severity) {
      history = history.filter(e => e.severity === filter.severity);
    }
    
    if (filter.since) {
      const sinceDate = new Date(filter.since);
      history = history.filter(e => new Date(e.timestamp) >= sinceDate);
    }
    
    return history;
  }
  
  /**
   * 清除錯誤歷史
   */
  clearErrorHistory() {
    this.errorHistory = [];
    logger.info('錯誤歷史已清除');
  }
  
  /**
   * 產生唯一的錯誤 ID
   */
  generateErrorId() {
    return `ERR-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
  
  /**
   * 註冊自訂恢復策略
   */
  registerRecoveryStrategy(errorType, errorCode, strategy) {
    if (!this.recoveryStrategies.has(errorType)) {
      this.recoveryStrategies.set(errorType, {});
    }
    
    this.recoveryStrategies.get(errorType)[errorCode] = strategy;
    logger.debug('註冊恢復策略', { type: errorType, code: errorCode });
  }
}

// 建立單例實例
const errorHandler = new ErrorHandler();

// 匯出
module.exports = {
  ErrorHandler,
  errorHandler,
  AppError,
  ErrorTypes,
  ErrorSeverity
};