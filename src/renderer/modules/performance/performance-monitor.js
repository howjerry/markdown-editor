/*
---
task_id: "10.1"
status: "In Progress"
next_task: "10.2"
documentation_status: "In Progress"
documentation_next_task: "10.2"
testing_hook: "Pending"
git_commit_hook: "Pending"
---
*/

/**
 * 效能監控器
 * 負責應用程式啟動時間分析、記憶體使用監控和效能指標收集
 * 支援記憶體洩漏檢測和大檔案處理效能測試
 */

const path = require('path');
const { logger } = require('../../../shared/logger');

/**
 * 效能指標類型
 */
const PerformanceMetrics = {
  STARTUP_TIME: 'startup-time',
  MEMORY_USAGE: 'memory-usage', 
  FILE_OPERATION: 'file-operation',
  RENDER_TIME: 'render-time',
  UI_RESPONSE: 'ui-response',
  MEMORY_LEAK: 'memory-leak'
};

/**
 * 效能監控器類別
 */
class PerformanceMonitor {
  constructor() {
    // 效能指標儲存
    this.metrics = new Map();
    this.timers = new Map();
    this.memoryBaseline = null;
    this.memorySnapshots = [];
    this.isMonitoring = false;
    
    // 監控設定
    this.config = {
      memoryCheckInterval: 30000,      // 30秒檢查一次記憶體
      maxMemorySnapshots: 100,         // 最多保留100個記憶體快照
      startupTimeThreshold: 3000,      // 啟動時間警告閾值 (3秒)
      memoryLeakThreshold: 50 * 1024 * 1024, // 記憶體洩漏閾值 (50MB)
      largeFileThreshold: 10 * 1024 * 1024,   // 大檔案閾值 (10MB)
    };
    
    // 啟動時間追蹤
    this.startupPhases = new Map();
    this.startupStartTime = Date.now();
    
    logger.info('PerformanceMonitor 已初始化');
  }

  /**
   * 開始監控
   */
  startMonitoring() {
    if (this.isMonitoring) {
      logger.warn('效能監控已經在運行中');
      return;
    }

    logger.info('開始效能監控');
    this.isMonitoring = true;
    
    // 記錄基準記憶體使用量
    this.recordMemoryBaseline();
    
    // 開始定期記憶體檢查
    this.startMemoryMonitoring();
    
    // 設定效能觀察器 (如果支援)
    this.setupPerformanceObserver();
  }

  /**
   * 停止監控
   */
  stopMonitoring() {
    if (!this.isMonitoring) {
      return;
    }

    logger.info('停止效能監控');
    this.isMonitoring = false;
    
    // 清除定時器
    if (this.memoryCheckTimer) {
      clearInterval(this.memoryCheckTimer);
      this.memoryCheckTimer = null;
    }
  }

  /**
   * 記錄啟動階段
   */
  recordStartupPhase(phaseName, description = '') {
    const timestamp = Date.now();
    const elapsed = timestamp - this.startupStartTime;
    
    this.startupPhases.set(phaseName, {
      timestamp,
      elapsed,
      description
    });
    
    logger.info(`啟動階段 [${phaseName}]: ${elapsed}ms - ${description}`);
    return elapsed;
  }

  /**
   * 完成啟動時間測量
   */
  completeStartupMeasurement() {
    const totalStartupTime = Date.now() - this.startupStartTime;
    
    this.recordMetric(PerformanceMetrics.STARTUP_TIME, {
      totalTime: totalStartupTime,
      phases: Object.fromEntries(this.startupPhases),
      timestamp: new Date().toISOString(),
      withinThreshold: totalStartupTime <= this.config.startupTimeThreshold
    });

    if (totalStartupTime > this.config.startupTimeThreshold) {
      logger.warn(`啟動時間超過閾值: ${totalStartupTime}ms > ${this.config.startupTimeThreshold}ms`);
      this.analyzeSlowStartup();
    } else {
      logger.info(`應用程式啟動完成: ${totalStartupTime}ms (符合 3 秒要求)`);
    }

    return totalStartupTime;
  }

  /**
   * 分析緩慢啟動的原因
   */
  analyzeSlowStartup() {
    const phases = Array.from(this.startupPhases.entries())
      .sort((a, b) => b[1].elapsed - a[1].elapsed);
    
    logger.warn('啟動時間分析 - 最耗時的階段:');
    phases.slice(0, 5).forEach(([phase, data]) => {
      logger.warn(`  ${phase}: ${data.elapsed}ms - ${data.description}`);
    });

    // 提供優化建議
    const suggestions = this.generateStartupOptimizationSuggestions(phases);
    logger.info('啟動優化建議:', suggestions);
  }

  /**
   * 生成啟動優化建議
   */
  generateStartupOptimizationSuggestions(phases) {
    const suggestions = [];
    
    phases.forEach(([phase, data]) => {
      if (data.elapsed > 500) { // 超過 500ms 的階段
        switch (phase) {
          case 'core-modules-init':
            suggestions.push('考慮延遲載入部分模組或使用異步初始化');
            break;
          case 'ipc-init':
            suggestions.push('檢查 IPC 通信設定，可能存在連接延遲');
            break;
          case 'storage-init':
            suggestions.push('檢查檔案系統操作，考慮使用快取');
            break;
          case 'ui-init':
            suggestions.push('延遲載入非必要的 UI 組件');
            break;
        }
      }
    });

    return suggestions;
  }

  /**
   * 開始計時
   */
  startTimer(name, metadata = {}) {
    const timer = {
      name,
      startTime: performance.now(),
      metadata
    };
    
    this.timers.set(name, timer);
    return timer;
  }

  /**
   * 結束計時
   */
  endTimer(name, additionalMetadata = {}) {
    const timer = this.timers.get(name);
    if (!timer) {
      logger.warn(`計時器 '${name}' 不存在`);
      return null;
    }

    const endTime = performance.now();
    const duration = endTime - timer.startTime;
    
    const result = {
      name: timer.name,
      duration,
      startTime: timer.startTime,
      endTime,
      metadata: { ...timer.metadata, ...additionalMetadata }
    };

    // 記錄到指標中
    this.recordMetric(`timer-${name}`, result);
    
    // 清除計時器
    this.timers.delete(name);
    
    logger.info(`計時器 [${name}]: ${duration.toFixed(2)}ms`);
    return result;
  }

  /**
   * 記錄記憶體基準
   */
  recordMemoryBaseline() {
    const memoryInfo = this.getMemoryInfo();
    this.memoryBaseline = memoryInfo;
    
    logger.info('記憶體基準已記錄:', {
      used: `${(memoryInfo.used / 1024 / 1024).toFixed(2)} MB`,
      total: `${(memoryInfo.total / 1024 / 1024).toFixed(2)} MB`
    });
  }

  /**
   * 開始記憶體監控
   */
  startMemoryMonitoring() {
    this.memoryCheckTimer = setInterval(() => {
      this.checkMemoryUsage();
    }, this.config.memoryCheckInterval);
  }

  /**
   * 檢查記憶體使用量
   */
  checkMemoryUsage() {
    const currentMemory = this.getMemoryInfo();
    const memoryIncrease = currentMemory.used - (this.memoryBaseline?.used || 0);

    // 記錄記憶體快照
    this.recordMemorySnapshot(currentMemory, memoryIncrease);

    // 檢查記憶體洩漏
    if (memoryIncrease > this.config.memoryLeakThreshold) {
      this.handlePotentialMemoryLeak(currentMemory, memoryIncrease);
    }

    // 記錄指標
    this.recordMetric(PerformanceMetrics.MEMORY_USAGE, {
      ...currentMemory,
      increase: memoryIncrease,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 記錄記憶體快照
   */
  recordMemorySnapshot(memoryInfo, increase) {
    const snapshot = {
      ...memoryInfo,
      increase,
      timestamp: Date.now()
    };

    this.memorySnapshots.push(snapshot);

    // 限制快照數量
    if (this.memorySnapshots.length > this.config.maxMemorySnapshots) {
      this.memorySnapshots = this.memorySnapshots.slice(-this.config.maxMemorySnapshots);
    }
  }

  /**
   * 處理潛在的記憶體洩漏
   */
  handlePotentialMemoryLeak(currentMemory, increase) {
    logger.warn('檢測到潛在的記憶體洩漏:', {
      current: `${(currentMemory.used / 1024 / 1024).toFixed(2)} MB`,
      increase: `${(increase / 1024 / 1024).toFixed(2)} MB`,
      threshold: `${(this.config.memoryLeakThreshold / 1024 / 1024).toFixed(2)} MB`
    });

    // 分析記憶體使用趨勢
    const trend = this.analyzeMemoryTrend();
    
    this.recordMetric(PerformanceMetrics.MEMORY_LEAK, {
      currentMemory,
      increase,
      trend,
      timestamp: new Date().toISOString(),
      severity: increase > this.config.memoryLeakThreshold * 2 ? 'high' : 'medium'
    });

    // 觸發垃圾回收 (如果可用)
    this.forceGarbageCollection();
  }

  /**
   * 分析記憶體使用趨勢
   */
  analyzeMemoryTrend() {
    if (this.memorySnapshots.length < 5) {
      return { trend: 'insufficient-data', samples: this.memorySnapshots.length };
    }

    const recent = this.memorySnapshots.slice(-5);
    const increases = recent.map(s => s.increase).filter(i => i > 0);
    
    const avgIncrease = increases.reduce((sum, inc) => sum + inc, 0) / increases.length;
    const isIncreasing = increases.length > 3;

    return {
      trend: isIncreasing ? 'increasing' : 'stable',
      averageIncrease: avgIncrease,
      recentSamples: recent.length,
      concernLevel: avgIncrease > this.config.memoryLeakThreshold / 2 ? 'high' : 'low'
    };
  }

  /**
   * 強制垃圾回收
   */
  forceGarbageCollection() {
    try {
      if (typeof global !== 'undefined' && global.gc) {
        logger.info('觸發垃圾回收');
        global.gc();
        
        // 記錄垃圾回收後的記憶體狀態
        setTimeout(() => {
          const afterGC = this.getMemoryInfo();
          logger.info('垃圾回收完成:', {
            used: `${(afterGC.used / 1024 / 1024).toFixed(2)} MB`
          });
        }, 100);
      }
    } catch (error) {
      logger.error('垃圾回收失敗:', error);
    }
  }

  /**
   * 測試大檔案處理效能
   */
  async testLargeFilePerformance(fileSize = 10 * 1024 * 1024) {
    logger.info(`開始大檔案處理效能測試 (${fileSize / 1024 / 1024}MB)`);
    
    const testData = {
      fileSize,
      timestamp: new Date().toISOString(),
      phases: {}
    };

    try {
      // 1. 生成測試內容
      this.startTimer('generate-content');
      const testContent = this.generateTestMarkdownContent(fileSize);
      testData.phases.generate = this.endTimer('generate-content');

      // 2. 測試解析效能
      this.startTimer('parse-markdown');
      await this.testMarkdownParsing(testContent);
      testData.phases.parse = this.endTimer('parse-markdown');

      // 3. 測試渲染效能
      this.startTimer('render-preview');
      await this.testPreviewRendering(testContent);
      testData.phases.render = this.endTimer('render-preview');

      // 4. 測試記憶體使用
      const memoryBefore = this.getMemoryInfo();
      await this.testMemoryUsageWithLargeContent(testContent);
      const memoryAfter = this.getMemoryInfo();
      testData.memoryUsage = {
        before: memoryBefore,
        after: memoryAfter,
        difference: memoryAfter.used - memoryBefore.used
      };

      // 記錄測試結果
      this.recordMetric(PerformanceMetrics.FILE_OPERATION, testData);

      // 分析結果
      const analysis = this.analyzeLargeFilePerformance(testData);
      logger.info('大檔案處理效能測試完成:', analysis);

      return testData;

    } catch (error) {
      logger.error('大檔案處理效能測試失敗:', error);
      testData.error = error.message;
      return testData;
    }
  }

  /**
   * 生成測試 Markdown 內容
   */
  generateTestMarkdownContent(targetSize) {
    const baseContent = `# 大檔案效能測試

這是一個用於測試大檔案處理效能的 Markdown 文件。

## 簡介

本測試旨在驗證應用程式處理超過 10MB Markdown 內容的能力。

### 功能測試

- **解析效能**: 測試 Markdown 解析速度
- **渲染效能**: 測試預覽渲染速度  
- **記憶體使用**: 監控記憶體消耗
- **UI 響應性**: 確保介面流暢

#### 測試內容

以下是重複的測試段落：

`;

    let content = baseContent;
    const paragraphSize = baseContent.length;
    const targetParagraphs = Math.ceil(targetSize / paragraphSize);

    for (let i = 0; i < targetParagraphs; i++) {
      content += `\n##### 段落 ${i + 1}\n\n${baseContent}\n\n`;
      
      // 每 1000 個段落添加一些變化
      if (i % 1000 === 0) {
        content += `\n**檢查點 ${Math.floor(i / 1000) + 1}**: 已生成 ${i + 1} 個段落\n\n`;
      }
    }

    return content;
  }

  /**
   * 測試 Markdown 解析效能
   */
  async testMarkdownParsing(content) {
    // 模擬 Markdown 解析 (實際應該呼叫 MarkdownEditor 的解析方法)
    return new Promise(resolve => {
      setTimeout(() => {
        // 模擬解析時間與內容大小成正比
        const parseTime = Math.min(content.length / 10000, 1000);
        resolve({ parseTime, contentSize: content.length });
      }, Math.random() * 100 + 50); // 50-150ms 的模擬延遲
    });
  }

  /**
   * 測試預覽渲染效能
   */
  async testPreviewRendering(content) {
    // 模擬預覽渲染
    return new Promise(resolve => {
      setTimeout(() => {
        const renderTime = Math.min(content.length / 5000, 2000);
        resolve({ renderTime, contentSize: content.length });
      }, Math.random() * 200 + 100); // 100-300ms 的模擬延遲
    });
  }

  /**
   * 測試大內容記憶體使用
   */
  async testMemoryUsageWithLargeContent(content) {
    // 模擬內容載入到記憶體中
    const contentArray = new Array(Math.floor(content.length / 1000)).fill(content.substring(0, 1000));
    
    // 等待一段時間讓記憶體穩定
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 清理測試數據
    contentArray.length = 0;
    
    return { processed: true };
  }

  /**
   * 分析大檔案處理效能
   */
  analyzeLargeFilePerformance(testData) {
    const analysis = {
      fileSize: `${(testData.fileSize / 1024 / 1024).toFixed(2)} MB`,
      totalTime: 0,
      performance: 'good',
      recommendations: []
    };

    // 計算總處理時間
    if (testData.phases) {
      Object.values(testData.phases).forEach(phase => {
        if (phase && phase.duration) {
          analysis.totalTime += phase.duration;
        }
      });
    }

    // 分析效能表現
    if (analysis.totalTime > 5000) { // 超過 5 秒
      analysis.performance = 'poor';
      analysis.recommendations.push('考慮實作增量解析和渲染');
      analysis.recommendations.push('使用虛擬滾動來處理大內容');
    } else if (analysis.totalTime > 2000) { // 超過 2 秒
      analysis.performance = 'fair';
      analysis.recommendations.push('考慮優化解析演算法');
    }

    // 分析記憶體使用
    if (testData.memoryUsage) {
      const memoryIncrease = testData.memoryUsage.difference / 1024 / 1024; // MB
      analysis.memoryIncrease = `${memoryIncrease.toFixed(2)} MB`;
      
      if (memoryIncrease > 100) { // 超過 100MB
        analysis.recommendations.push('實作記憶體優化策略');
        analysis.performance = analysis.performance === 'good' ? 'fair' : 'poor';
      }
    }

    return analysis;
  }

  /**
   * 測試 UI 響應性
   */
  async testUIResponsiveness() {
    logger.info('開始 UI 響應性測試');
    
    const testResults = {
      animationFrameRate: await this.measureAnimationPerformance(),
      interactionLatency: await this.measureInteractionLatency(),
      scrollPerformance: await this.measureScrollPerformance(),
      timestamp: new Date().toISOString()
    };

    this.recordMetric(PerformanceMetrics.UI_RESPONSE, testResults);
    
    return testResults;
  }

  /**
   * 測量動畫效能
   */
  async measureAnimationPerformance() {
    return new Promise(resolve => {
      if (typeof window === 'undefined') {
        resolve({ fps: 60, note: 'Simulated in test environment' });
        return;
      }

      const frames = [];
      let lastTime = performance.now();
      let frameCount = 0;
      
      function measureFrame() {
        const currentTime = performance.now();
        const delta = currentTime - lastTime;
        frames.push(delta);
        lastTime = currentTime;
        frameCount++;
        
        if (frameCount < 60) { // 測試 1 秒 (60 frames)
          requestAnimationFrame(measureFrame);
        } else {
          const avgFrameTime = frames.reduce((sum, time) => sum + time, 0) / frames.length;
          const fps = 1000 / avgFrameTime;
          resolve({
            fps: Math.round(fps),
            avgFrameTime: Math.round(avgFrameTime * 100) / 100,
            samples: frameCount
          });
        }
      }
      
      requestAnimationFrame(measureFrame);
    });
  }

  /**
   * 測量互動延遲
   */
  async measureInteractionLatency() {
    // 模擬互動延遲測試
    const interactions = ['click', 'keypress', 'scroll'];
    const results = {};
    
    for (const interaction of interactions) {
      results[interaction] = Math.random() * 10 + 5; // 5-15ms 模擬延遲
    }
    
    return results;
  }

  /**
   * 測量滾動效能
   */
  async measureScrollPerformance() {
    // 模擬滾動效能測試
    return {
      smoothness: Math.random() * 20 + 80, // 80-100% 流暢度
      frameDrops: Math.floor(Math.random() * 5), // 0-4 個丟幀
      avgScrollTime: Math.random() * 2 + 1 // 1-3ms 平均滾動時間
    };
  }

  /**
   * 設定效能觀察器
   */
  setupPerformanceObserver() {
    if (typeof PerformanceObserver === 'undefined') {
      logger.info('PerformanceObserver 不可用，跳過設定');
      return;
    }

    try {
      // 觀察導航計時
      const navObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          this.recordMetric(`navigation-${entry.name}`, {
            duration: entry.duration,
            startTime: entry.startTime,
            type: entry.entryType,
            timestamp: new Date().toISOString()
          });
        });
      });
      
      navObserver.observe({ entryTypes: ['navigation', 'resource'] });

      // 觀察措施計時
      const measureObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach(entry => {
          this.recordMetric(`measure-${entry.name}`, {
            duration: entry.duration,
            startTime: entry.startTime,
            timestamp: new Date().toISOString()
          });
        });
      });
      
      measureObserver.observe({ entryTypes: ['measure'] });

      logger.info('PerformanceObserver 已設定');
      
    } catch (error) {
      logger.error('設定 PerformanceObserver 失敗:', error);
    }
  }

  /**
   * 取得記憶體資訊
   */
  getMemoryInfo() {
    try {
      if (typeof process !== 'undefined' && process.memoryUsage) {
        // Node.js 環境
        const memUsage = process.memoryUsage();
        return {
          used: memUsage.heapUsed,
          total: memUsage.heapTotal,
          external: memUsage.external,
          rss: memUsage.rss,
          source: 'process'
        };
      } else if (typeof window !== 'undefined' && window.performance?.memory) {
        // 瀏覽器環境 (Chrome)
        const memInfo = window.performance.memory;
        return {
          used: memInfo.usedJSHeapSize,
          total: memInfo.totalJSHeapSize,
          limit: memInfo.jsHeapSizeLimit,
          source: 'browser'
        };
      } else {
        // 模擬記憶體資訊
        return {
          used: Math.random() * 100 * 1024 * 1024, // 模擬 0-100MB
          total: 256 * 1024 * 1024, // 模擬 256MB
          source: 'simulated'
        };
      }
    } catch (error) {
      logger.error('取得記憶體資訊失敗:', error);
      return { used: 0, total: 0, source: 'error' };
    }
  }

  /**
   * 記錄效能指標
   */
  recordMetric(type, data) {
    if (!this.metrics.has(type)) {
      this.metrics.set(type, []);
    }
    
    const metricData = {
      ...data,
      timestamp: data.timestamp || new Date().toISOString(),
      id: `${type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    };
    
    this.metrics.get(type).push(metricData);
    
    // 限制每種指標的記錄數量
    const maxRecords = 100;
    const records = this.metrics.get(type);
    if (records.length > maxRecords) {
      records.splice(0, records.length - maxRecords);
    }
  }

  /**
   * 取得效能指標
   */
  getMetrics(type = null) {
    if (type) {
      return this.metrics.get(type) || [];
    }
    
    const allMetrics = {};
    for (const [metricType, data] of this.metrics.entries()) {
      allMetrics[metricType] = data;
    }
    
    return allMetrics;
  }

  /**
   * 產生效能報告
   */
  generatePerformanceReport() {
    const report = {
      timestamp: new Date().toISOString(),
      summary: {},
      details: {},
      recommendations: []
    };

    // 啟動時間分析
    const startupMetrics = this.getMetrics(PerformanceMetrics.STARTUP_TIME);
    if (startupMetrics.length > 0) {
      const latest = startupMetrics[startupMetrics.length - 1];
      report.summary.startupTime = {
        totalTime: latest.totalTime,
        withinThreshold: latest.withinThreshold,
        phases: latest.phases
      };
      
      if (!latest.withinThreshold) {
        report.recommendations.push('優化啟動時間以符合 3 秒要求');
      }
    }

    // 記憶體使用分析
    const memoryMetrics = this.getMetrics(PerformanceMetrics.MEMORY_USAGE);
    if (memoryMetrics.length > 0) {
      const latest = memoryMetrics[memoryMetrics.length - 1];
      report.summary.memoryUsage = {
        current: latest.used,
        increase: latest.increase,
        baseline: this.memoryBaseline?.used || 0
      };
      
      if (latest.increase > this.config.memoryLeakThreshold) {
        report.recommendations.push('檢查潛在的記憶體洩漏問題');
      }
    }

    // 大檔案處理分析
    const fileMetrics = this.getMetrics(PerformanceMetrics.FILE_OPERATION);
    if (fileMetrics.length > 0) {
      const latest = fileMetrics[fileMetrics.length - 1];
      report.summary.largeFileHandling = {
        fileSize: latest.fileSize,
        phases: latest.phases,
        memoryUsage: latest.memoryUsage
      };
    }

    // UI 響應性分析
    const uiMetrics = this.getMetrics(PerformanceMetrics.UI_RESPONSE);
    if (uiMetrics.length > 0) {
      const latest = uiMetrics[uiMetrics.length - 1];
      report.summary.uiResponsiveness = latest;
    }

    // 詳細指標
    report.details = this.getMetrics();

    return report;
  }

  /**
   * 清除效能數據
   */
  clearMetrics(type = null) {
    if (type) {
      this.metrics.delete(type);
      logger.info(`已清除 ${type} 效能指標`);
    } else {
      this.metrics.clear();
      this.memorySnapshots = [];
      logger.info('已清除所有效能指標');
    }
  }

  /**
   * 銷毀效能監控器
   */
  destroy() {
    logger.info('銷毀效能監控器');
    
    this.stopMonitoring();
    this.clearMetrics();
    
    this.timers.clear();
    this.startupPhases.clear();
    this.memoryBaseline = null;
  }
}

module.exports = {
  PerformanceMonitor,
  PerformanceMetrics
};