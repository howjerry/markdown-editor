/**
 * 前端日誌系統
 * 提供詳細的除錯和診斷資訊
 */

class FrontendLogger {
  constructor() {
    this.logs = [];
    this.maxLogs = 1000;
    this.logLevel = 'debug'; // debug, info, warn, error
    this.startTime = Date.now();
    
    // 綁定到全域變數以便除錯
    window.logger = this;
  }

  /**
   * 記錄日誌
   */
  log(level, message, data = null) {
    const timestamp = new Date().toISOString();
    const elapsed = Date.now() - this.startTime;
    
    const logEntry = {
      timestamp,
      elapsed,
      level,
      message,
      data,
      stack: new Error().stack
    };

    // 添加到內部日誌陣列
    this.logs.push(logEntry);
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    // 輸出到控制台
    const consoleMessage = `[${elapsed}ms] [${level.toUpperCase()}] ${message}`;
    
    switch (level) {
      case 'debug':
        console.log(`%c${consoleMessage}`, 'color: #888', data);
        break;
      case 'info':
        console.log(`%c${consoleMessage}`, 'color: #0066cc', data);
        break;
      case 'warn':
        console.warn(consoleMessage, data);
        break;
      case 'error':
        console.error(consoleMessage, data);
        break;
      default:
        console.log(consoleMessage, data);
    }

    // 儲存到 localStorage
    this.saveToStorage();
  }

  debug(message, data) {
    this.log('debug', message, data);
  }

  info(message, data) {
    this.log('info', message, data);
  }

  warn(message, data) {
    this.log('warn', message, data);
  }

  error(message, data) {
    this.log('error', message, data);
  }

  /**
   * 記錄函數執行
   */
  trace(functionName, args = null) {
    this.debug(`函數執行: ${functionName}`, { arguments: args });
  }

  /**
   * 記錄 DOM 事件
   */
  event(eventType, element, data = null) {
    this.debug(`DOM 事件: ${eventType}`, {
      element: element.tagName + (element.id ? `#${element.id}` : '') + (element.className ? `.${element.className}` : ''),
      data
    });
  }

  /**
   * 記錄狀態變化
   */
  state(component, oldState, newState) {
    this.debug(`狀態變化: ${component}`, {
      old: oldState,
      new: newState
    });
  }

  /**
   * 記錄性能指標
   */
  performance(name, duration) {
    this.info(`性能指標: ${name}`, { duration: `${duration}ms` });
  }

  /**
   * 記錄用戶操作
   */
  userAction(action, details = null) {
    this.info(`用戶操作: ${action}`, details);
  }

  /**
   * 儲存日誌到 localStorage
   */
  saveToStorage() {
    try {
      const recentLogs = this.logs.slice(-100); // 只保存最近 100 條日誌
      localStorage.setItem('app-logs', JSON.stringify(recentLogs));
    } catch (error) {
      console.error('無法儲存日誌到 localStorage:', error);
    }
  }

  /**
   * 從 localStorage 載入日誌
   */
  loadFromStorage() {
    try {
      const storedLogs = localStorage.getItem('app-logs');
      if (storedLogs) {
        const logs = JSON.parse(storedLogs);
        this.logs.unshift(...logs);
      }
    } catch (error) {
      console.error('無法從 localStorage 載入日誌:', error);
    }
  }

  /**
   * 清除所有日誌
   */
  clear() {
    this.logs = [];
    localStorage.removeItem('app-logs');
    console.clear();
    this.info('日誌已清除');
  }

  /**
   * 匯出日誌
   */
  export() {
    const logData = {
      exportTime: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
      logs: this.logs
    };

    const blob = new Blob([JSON.stringify(logData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `app-logs-${new Date().toISOString().slice(0, 19)}.json`;
    a.click();
    
    URL.revokeObjectURL(url);
    this.info('日誌已匯出');
  }

  /**
   * 顯示日誌統計
   */
  stats() {
    const stats = {
      total: this.logs.length,
      errors: this.logs.filter(log => log.level === 'error').length,
      warnings: this.logs.filter(log => log.level === 'warn').length,
      info: this.logs.filter(log => log.level === 'info').length,
      debug: this.logs.filter(log => log.level === 'debug').length,
      uptime: Date.now() - this.startTime
    };

    console.table(stats);
    return stats;
  }

  /**
   * 創建日誌檢視器
   */
  createViewer() {
    const viewer = document.createElement('div');
    viewer.id = 'log-viewer';
    viewer.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      width: 400px;
      height: 300px;
      background: rgba(0, 0, 0, 0.9);
      color: #00ff00;
      font-family: 'Courier New', monospace;
      font-size: 12px;
      overflow-y: auto;
      z-index: 10000;
      border: 1px solid #333;
      padding: 10px;
      border-radius: 5px;
      display: none;
    `;

    const header = document.createElement('div');
    header.innerHTML = `
      <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
        <span>應用程式日誌</span>
        <div>
          <button onclick="logger.clear()" style="background: #333; color: #fff; border: none; padding: 2px 8px; margin-right: 5px;">清除</button>
          <button onclick="logger.export()" style="background: #333; color: #fff; border: none; padding: 2px 8px; margin-right: 5px;">匯出</button>
          <button onclick="document.getElementById('log-viewer').style.display='none'" style="background: #333; color: #fff; border: none; padding: 2px 8px;">關閉</button>
        </div>
      </div>
    `;

    const content = document.createElement('div');
    content.id = 'log-content';

    viewer.appendChild(header);
    viewer.appendChild(content);
    document.body.appendChild(viewer);

    // 快捷鍵顯示/隱藏日誌檢視器
    document.addEventListener('keydown', (e) => {
      // 詳細日誌記錄按鍵事件
      this.debug('鍵盤事件', {
        key: e.key,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
        code: e.code,
        keyCode: e.keyCode
      });
      
      if (e.ctrlKey && e.shiftKey && e.key === 'L') {
        this.info('日誌檢視器快速鍵觸發');
        e.preventDefault();
        viewer.style.display = viewer.style.display === 'none' ? 'block' : 'none';
        this.info(`日誌檢視器狀態: ${viewer.style.display}`);
        if (viewer.style.display === 'block') {
          this.updateViewer();
        }
      }
    });

    // 額外的全域鍵盤事件監聽
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'L') {
        this.info('全域日誌檢視器快速鍵觸發');
        e.preventDefault();
        e.stopPropagation();
        viewer.style.display = viewer.style.display === 'none' ? 'block' : 'none';
        if (viewer.style.display === 'block') {
          this.updateViewer();
        }
      }
    });

    this.viewer = viewer;
    this.info('日誌檢視器已創建 (按 Ctrl+Shift+L 開啟/關閉)');
  }

  /**
   * 更新日誌檢視器
   */
  updateViewer() {
    if (!this.viewer) return;

    const content = document.getElementById('log-content');
    if (!content) return;

    const recentLogs = this.logs.slice(-50); // 顯示最近 50 條日誌
    content.innerHTML = recentLogs.map(log => {
      const color = {
        debug: '#888',
        info: '#0066cc',
        warn: '#ff9900',
        error: '#ff0000'
      }[log.level] || '#fff';

      return `<div style="color: ${color}; margin-bottom: 2px;">
        [${log.elapsed}ms] [${log.level}] ${log.message}
        ${log.data ? '<br>' + JSON.stringify(log.data, null, 2) : ''}
      </div>`;
    }).join('');

    content.scrollTop = content.scrollHeight;
  }
}

// 創建全域 logger 實例
if (!window.logger) {
  window.logger = new FrontendLogger();
}

// 捕獲未處理的錯誤
window.addEventListener('error', (event) => {
  if (window.logger) {
    window.logger.error('未捕獲的錯誤', {
      message: event.message,
      filename: event.filename,
      line: event.lineno,
      column: event.colno,
      error: event.error
    });
  }
});

// 捕獲未處理的 Promise 拒絕
window.addEventListener('unhandledrejection', (event) => {
  if (window.logger) {
    window.logger.error('未處理的 Promise 拒絕', {
      reason: event.reason
    });
  }
});

if (window.logger) {
  window.logger.info('前端日誌系統初始化完成');
}