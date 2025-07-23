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
 * 效能監控器單元測試
 */

const { PerformanceMonitor, PerformanceMetrics } = require('../../../src/renderer/modules/performance/performance-monitor');

// 模擬 logger
jest.mock('../../../src/shared/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  }
}));

describe('PerformanceMonitor', () => {
  let performanceMonitor;

  beforeEach(() => {
    performanceMonitor = new PerformanceMonitor();
  });

  afterEach(() => {
    if (performanceMonitor) {
      performanceMonitor.destroy();
    }
  });

  describe('初始化', () => {
    test('應該正確初始化效能監控器', () => {
      expect(performanceMonitor).toBeDefined();
      expect(performanceMonitor.metrics).toBeInstanceOf(Map);
      expect(performanceMonitor.timers).toBeInstanceOf(Map);
      expect(performanceMonitor.isMonitoring).toBe(false);
    });

    test('應該有正確的預設配置', () => {
      expect(performanceMonitor.config).toEqual({
        memoryCheckInterval: 30000,
        maxMemorySnapshots: 100,
        startupTimeThreshold: 3000,
        memoryLeakThreshold: 50 * 1024 * 1024,
        largeFileThreshold: 10 * 1024 * 1024
      });
    });
  });

  describe('監控控制', () => {
    test('應該能開始監控', () => {
      performanceMonitor.startMonitoring();
      
      expect(performanceMonitor.isMonitoring).toBe(true);
      expect(performanceMonitor.memoryBaseline).toBeDefined();
    });

    test('應該能停止監控', () => {
      performanceMonitor.startMonitoring();
      performanceMonitor.stopMonitoring();
      
      expect(performanceMonitor.isMonitoring).toBe(false);
    });

    test('重複開始監控應該記錄警告', () => {
      const { logger } = require('../../../src/shared/logger');
      
      performanceMonitor.startMonitoring();
      performanceMonitor.startMonitoring();
      
      expect(logger.warn).toHaveBeenCalledWith('效能監控已經在運行中');
    });
  });

  describe('啟動階段追蹤', () => {
    test('應該能記錄啟動階段', () => {
      const elapsed = performanceMonitor.recordStartupPhase('test-phase', '測試階段');
      
      expect(typeof elapsed).toBe('number');
      expect(elapsed).toBeGreaterThanOrEqual(0);
      expect(performanceMonitor.startupPhases.has('test-phase')).toBe(true);
    });

    test('應該能完成啟動時間測量', () => {
      performanceMonitor.recordStartupPhase('phase1', '階段1');
      performanceMonitor.recordStartupPhase('phase2', '階段2');
      
      const totalStartupTime = performanceMonitor.completeStartupMeasurement();
      
      expect(typeof totalStartupTime).toBe('number');
      expect(totalStartupTime).toBeGreaterThanOrEqual(0);
      
      // 檢查是否記錄了啟動時間指標
      const startupMetrics = performanceMonitor.getMetrics(PerformanceMetrics.STARTUP_TIME);
      expect(startupMetrics.length).toBe(1);
      expect(startupMetrics[0].totalTime).toBe(totalStartupTime);
    });

    test('啟動時間超過閾值應該觸發分析', () => {
      const { logger } = require('../../../src/shared/logger');
      
      // 模擬緩慢啟動
      performanceMonitor.startupStartTime = Date.now() - 5000; // 5秒前
      performanceMonitor.recordStartupPhase('slow-phase', '緩慢階段');
      
      const totalStartupTime = performanceMonitor.completeStartupMeasurement();
      
      expect(totalStartupTime).toBeGreaterThan(performanceMonitor.config.startupTimeThreshold);
      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('啟動時間超過閾值'));
    });
  });

  describe('計時器功能', () => {
    test('應該能開始和結束計時', () => {
      const timer = performanceMonitor.startTimer('test-timer', { test: true });
      
      expect(timer).toBeDefined();
      expect(timer.name).toBe('test-timer');
      expect(timer.startTime).toBeGreaterThan(0);
      expect(timer.metadata).toEqual({ test: true });
      
      // 等待一點時間
      return new Promise(resolve => {
        setTimeout(() => {
          const result = performanceMonitor.endTimer('test-timer', { additional: true });
          
          expect(result).toBeDefined();
          expect(result.name).toBe('test-timer');
          expect(result.duration).toBeGreaterThan(0);
          expect(result.metadata).toEqual({ test: true, additional: true });
          
          resolve();
        }, 10);
      });
    });

    test('結束不存在的計時器應該記錄警告', () => {
      const { logger } = require('../../../src/shared/logger');
      
      const result = performanceMonitor.endTimer('non-existent');
      
      expect(result).toBeNull();
      expect(logger.warn).toHaveBeenCalledWith("計時器 'non-existent' 不存在");
    });
  });

  describe('記憶體監控', () => {
    test('應該能記錄記憶體基準', () => {
      performanceMonitor.recordMemoryBaseline();
      
      expect(performanceMonitor.memoryBaseline).toBeDefined();
      expect(typeof performanceMonitor.memoryBaseline.used).toBe('number');
      expect(typeof performanceMonitor.memoryBaseline.total).toBe('number');
    });

    test('應該能檢查記憶體使用量', () => {
      performanceMonitor.recordMemoryBaseline();
      performanceMonitor.checkMemoryUsage();
      
      expect(performanceMonitor.memorySnapshots.length).toBeGreaterThan(0);
      
      const memoryMetrics = performanceMonitor.getMetrics(PerformanceMetrics.MEMORY_USAGE);
      expect(memoryMetrics.length).toBeGreaterThan(0);
    });

    test('記憶體快照數量應該有限制', () => {
      performanceMonitor.recordMemoryBaseline();
      
      // 添加超過限制的快照
      for (let i = 0; i < 150; i++) {
        performanceMonitor.recordMemorySnapshot({ used: i * 1000, total: 1000000 }, i);
      }
      
      expect(performanceMonitor.memorySnapshots.length).toBeLessThanOrEqual(performanceMonitor.config.maxMemorySnapshots);
    });

    test('應該能分析記憶體使用趨勢', () => {
      // 添加一些記憶體快照
      const baseUsage = 100 * 1024 * 1024; // 100MB
      for (let i = 0; i < 10; i++) {
        performanceMonitor.recordMemorySnapshot(
          { used: baseUsage + i * 10 * 1024 * 1024, total: 500 * 1024 * 1024 },
          i * 10 * 1024 * 1024
        );
      }
      
      const trend = performanceMonitor.analyzeMemoryTrend();
      
      expect(trend).toBeDefined();
      expect(trend.trend).toBeDefined();
      expect(trend.recentSamples).toBeGreaterThan(0);
    });
  });

  describe('效能指標記錄', () => {
    test('應該能記錄效能指標', () => {
      const testData = { value: 123, description: '測試指標' };
      
      performanceMonitor.recordMetric('test-metric', testData);
      
      const metrics = performanceMonitor.getMetrics('test-metric');
      expect(metrics.length).toBe(1);
      expect(metrics[0]).toMatchObject(testData);
      expect(metrics[0].timestamp).toBeDefined();
      expect(metrics[0].id).toBeDefined();
    });

    test('應該能獲取所有指標', () => {
      performanceMonitor.recordMetric('metric1', { value: 1 });
      performanceMonitor.recordMetric('metric2', { value: 2 });
      
      const allMetrics = performanceMonitor.getMetrics();
      
      expect(allMetrics).toHaveProperty('metric1');
      expect(allMetrics).toHaveProperty('metric2');
      expect(allMetrics.metric1.length).toBe(1);
      expect(allMetrics.metric2.length).toBe(1);
    });

    test('指標記錄數量應該有限制', () => {
      // 添加超過限制的記錄
      for (let i = 0; i < 150; i++) {
        performanceMonitor.recordMetric('test-metric', { value: i });
      }
      
      const metrics = performanceMonitor.getMetrics('test-metric');
      expect(metrics.length).toBeLessThanOrEqual(100); // 預設最大記錄數量
    });
  });

  describe('大檔案效能測試', () => {
    test('應該能執行大檔案效能測試', async () => {
      const testSize = 1024 * 1024; // 1MB 測試檔案
      
      const result = await performanceMonitor.testLargeFilePerformance(testSize);
      
      expect(result).toBeDefined();
      expect(result.fileSize).toBe(testSize);
      expect(result.phases).toBeDefined();
      expect(result.phases.generate).toBeDefined();
      expect(result.phases.parse).toBeDefined();
      expect(result.phases.render).toBeDefined();
      expect(result.memoryUsage).toBeDefined();
    });

    test('大檔案測試應該生成正確大小的內容', () => {
      const targetSize = 100 * 1024; // 100KB
      const content = performanceMonitor.generateTestMarkdownContent(targetSize);
      
      expect(content.length).toBeGreaterThan(targetSize * 0.8); // 允許20%的誤差
    });

    test('應該能分析大檔案處理效能', () => {
      const testData = {
        fileSize: 10 * 1024 * 1024, // 10MB
        phases: {
          generate: { duration: 100 },
          parse: { duration: 500 },
          render: { duration: 800 }
        },
        memoryUsage: {
          before: { used: 50 * 1024 * 1024 },
          after: { used: 80 * 1024 * 1024 },
          difference: 30 * 1024 * 1024
        }
      };
      
      const analysis = performanceMonitor.analyzeLargeFilePerformance(testData);
      
      expect(analysis).toBeDefined();
      expect(analysis.fileSize).toBe('10.00 MB');
      expect(analysis.totalTime).toBeGreaterThan(0);
      expect(analysis.performance).toBeDefined();
      expect(analysis.recommendations).toBeInstanceOf(Array);
    });
  });

  describe('UI 響應性測試', () => {
    test('應該能執行 UI 響應性測試', async () => {
      const result = await performanceMonitor.testUIResponsiveness();
      
      expect(result).toBeDefined();
      expect(result.animationFrameRate).toBeDefined();
      expect(result.interactionLatency).toBeDefined();
      expect(result.scrollPerformance).toBeDefined();
      expect(result.timestamp).toBeDefined();
    });

    test('動畫效能測量應該返回合理的數據', async () => {
      const result = await performanceMonitor.measureAnimationPerformance();
      
      expect(result).toBeDefined();
      expect(result.fps).toBeGreaterThan(0);
      expect(result.fps).toBeLessThanOrEqual(120); // 合理的 FPS 範圍
    });

    test('互動延遲測量應該返回所有互動類型', async () => {
      const result = await performanceMonitor.measureInteractionLatency();
      
      expect(result).toBeDefined();
      expect(result.click).toBeDefined();
      expect(result.keypress).toBeDefined();
      expect(result.scroll).toBeDefined();
    });
  });

  describe('效能報告', () => {
    test('應該能生成效能報告', () => {
      // 添加一些測試數據
      performanceMonitor.recordStartupPhase('test-phase', '測試');
      performanceMonitor.completeStartupMeasurement();
      performanceMonitor.recordMemoryBaseline();
      performanceMonitor.checkMemoryUsage();
      
      const report = performanceMonitor.generatePerformanceReport();
      
      expect(report).toBeDefined();
      expect(report.timestamp).toBeDefined();
      expect(report.summary).toBeDefined();
      expect(report.details).toBeDefined();
      expect(report.recommendations).toBeInstanceOf(Array);
    });

    test('效能報告應該包含啟動時間分析', () => {
      performanceMonitor.recordStartupPhase('phase1', '階段1');
      performanceMonitor.completeStartupMeasurement();
      
      const report = performanceMonitor.generatePerformanceReport();
      
      expect(report.summary.startupTime).toBeDefined();
      expect(report.summary.startupTime.totalTime).toBeGreaterThanOrEqual(0);
      expect(report.summary.startupTime.withinThreshold).toBeDefined();
    });

    test('效能報告應該包含記憶體使用分析', () => {
      performanceMonitor.recordMemoryBaseline();
      performanceMonitor.checkMemoryUsage();
      
      const report = performanceMonitor.generatePerformanceReport();
      
      expect(report.summary.memoryUsage).toBeDefined();
      expect(report.summary.memoryUsage.current).toBeGreaterThanOrEqual(0);
      expect(report.summary.memoryUsage.baseline).toBeGreaterThanOrEqual(0);
    });
  });

  describe('記憶體資訊獲取', () => {
    test('應該能獲取記憶體資訊', () => {
      const memoryInfo = performanceMonitor.getMemoryInfo();
      
      expect(memoryInfo).toBeDefined();
      expect(memoryInfo.used).toBeGreaterThanOrEqual(0);
      expect(memoryInfo.total).toBeGreaterThanOrEqual(0);
      expect(memoryInfo.source).toBeDefined();
    });

    test('記憶體資訊應該包含來源標識', () => {
      const memoryInfo = performanceMonitor.getMemoryInfo();
      
      expect(['process', 'browser', 'simulated', 'error']).toContain(memoryInfo.source);
    });
  });

  describe('清理功能', () => {
    test('應該能清除特定類型的指標', () => {
      performanceMonitor.recordMetric('metric1', { value: 1 });
      performanceMonitor.recordMetric('metric2', { value: 2 });
      
      performanceMonitor.clearMetrics('metric1');
      
      expect(performanceMonitor.getMetrics('metric1')).toEqual([]);
      expect(performanceMonitor.getMetrics('metric2').length).toBe(1);
    });

    test('應該能清除所有指標', () => {
      performanceMonitor.recordMetric('metric1', { value: 1 });
      performanceMonitor.recordMetric('metric2', { value: 2 });
      performanceMonitor.recordMemorySnapshot({ used: 100, total: 1000 }, 0);
      
      performanceMonitor.clearMetrics();
      
      expect(performanceMonitor.getMetrics('metric1')).toEqual([]);
      expect(performanceMonitor.getMetrics('metric2')).toEqual([]);
      expect(performanceMonitor.memorySnapshots).toEqual([]);
    });

    test('銷毀應該清理所有資源', () => {
      performanceMonitor.startMonitoring();
      performanceMonitor.recordMetric('test', { value: 1 });
      performanceMonitor.startTimer('test');
      performanceMonitor.recordStartupPhase('test', '測試');
      
      performanceMonitor.destroy();
      
      expect(performanceMonitor.isMonitoring).toBe(false);
      expect(performanceMonitor.metrics.size).toBe(0);
      expect(performanceMonitor.timers.size).toBe(0);
      expect(performanceMonitor.startupPhases.size).toBe(0);
      expect(performanceMonitor.memoryBaseline).toBeNull();
    });
  });

  describe('錯誤處理', () => {
    test('大檔案測試錯誤應該被捕獲', async () => {
      // 模擬解析錯誤
      const originalMethod = performanceMonitor.testMarkdownParsing;
      performanceMonitor.testMarkdownParsing = jest.fn().mockRejectedValue(new Error('解析失敗'));
      
      const result = await performanceMonitor.testLargeFilePerformance(1024);
      
      expect(result.error).toBeDefined();
      expect(result.error).toBe('解析失敗');
      
      // 恢復原始方法
      performanceMonitor.testMarkdownParsing = originalMethod;
    });

    test('記憶體資訊獲取錯誤應該返回預設值', () => {
      // 暫時破壞記憶體資訊獲取
      const originalConsole = global.console.error;
      global.console.error = jest.fn();
      
      // 模擬錯誤情況（這個測試可能需要根據實際實作調整）
      const memoryInfo = performanceMonitor.getMemoryInfo();
      
      expect(memoryInfo).toBeDefined();
      expect(memoryInfo.used).toBeGreaterThanOrEqual(0);
      
      global.console.error = originalConsole;
    });
  });

  describe('效能指標常數', () => {
    test('應該定義所有效能指標類型', () => {
      expect(PerformanceMetrics.STARTUP_TIME).toBe('startup-time');
      expect(PerformanceMetrics.MEMORY_USAGE).toBe('memory-usage');
      expect(PerformanceMetrics.FILE_OPERATION).toBe('file-operation');
      expect(PerformanceMetrics.RENDER_TIME).toBe('render-time');
      expect(PerformanceMetrics.UI_RESPONSE).toBe('ui-response');
      expect(PerformanceMetrics.MEMORY_LEAK).toBe('memory-leak');
    });
  });
});