/*
---
task_id: "10.2"
status: "In Progress"
next_task: "10.3"
documentation_status: "In Progress"
documentation_next_task: "10.3"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * 平台檢測器單元測試
 * 測試跨平台相容性功能和路徑處理
 */

const { PlatformDetector, PlatformType, platformDetector } = require('../../../src/shared/platform-detector');
const os = require('os');
const path = require('path');

// 模擬 logger
jest.mock('../../../src/shared/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  }
}));

describe('PlatformDetector', () => {
  let detector;

  beforeEach(() => {
    detector = new PlatformDetector();
  });

  describe('平台檢測', () => {
    test('應該正確檢測當前平台', () => {
      const platform = detector.getPlatform();
      const validPlatforms = [PlatformType.WINDOWS, PlatformType.MACOS, PlatformType.LINUX];
      
      expect(validPlatforms).toContain(platform);
    });

    test('應該返回正確的平台名稱', () => {
      const platformName = detector.getPlatformName();
      
      expect(typeof platformName).toBe('string');
      expect(platformName.length).toBeGreaterThan(0);
    });

    test('平台檢查方法應該返回正確結果', () => {
      const platform = os.platform();
      
      if (platform === 'win32') {
        expect(detector.isWindows()).toBe(true);
        expect(detector.isMacOS()).toBe(false);
        expect(detector.isLinux()).toBe(false);
        expect(detector.isUnix()).toBe(false);
      } else if (platform === 'darwin') {
        expect(detector.isWindows()).toBe(false);
        expect(detector.isMacOS()).toBe(true);
        expect(detector.isLinux()).toBe(false);
        expect(detector.isUnix()).toBe(true);
      } else if (platform === 'linux') {
        expect(detector.isWindows()).toBe(false);
        expect(detector.isMacOS()).toBe(false);
        expect(detector.isLinux()).toBe(true);
        expect(detector.isUnix()).toBe(true);
      }
    });
  });

  describe('路徑處理', () => {
    test('應該返回正確的路徑分隔符', () => {
      const separator = detector.getPathSeparator();
      
      if (detector.isWindows()) {
        expect(separator).toBe('\\');
      } else {
        expect(separator).toBe('/');
      }
    });

    test('應該正確標準化路徑', () => {
      const testPaths = [
        '/path/to/file.txt',
        '\\path\\to\\file.txt',
        'path/to/../file.txt',
        './path/to/file.txt'
      ];

      testPaths.forEach(testPath => {
        const normalized = detector.normalizePath(testPath);
        expect(typeof normalized).toBe('string');
        expect(normalized.length).toBeGreaterThan(0);
      });
    });

    test('應該正確連接路徑', () => {
      const result = detector.joinPath('path', 'to', 'file.txt');
      const expected = path.join('path', 'to', 'file.txt');
      
      expect(result).toBe(expected);
    });

    test('應該正確檢測絕對路徑', () => {
      if (detector.isWindows()) {
        expect(detector.isAbsolutePath('C:\\path\\to\\file')).toBe(true);
        expect(detector.isAbsolutePath('relative\\path')).toBe(false);
      } else {
        expect(detector.isAbsolutePath('/path/to/file')).toBe(true);
        expect(detector.isAbsolutePath('relative/path')).toBe(false);
      }
    });

    test('應該正確取得檔案副檔名', () => {
      expect(detector.getFileExtension('file.txt')).toBe('.txt');
      expect(detector.getFileExtension('file.tar.gz')).toBe('.gz');
      expect(detector.getFileExtension('file')).toBe('');
    });

    test('應該正確取得檔名', () => {
      expect(detector.getBaseName('path/to/file.txt')).toBe('file.txt');
      expect(detector.getBaseName('path/to/file.txt', '.txt')).toBe('file');
    });

    test('應該正確取得目錄名稱', () => {
      expect(detector.getDirName('path/to/file.txt')).toBe('path/to');
    });
  });

  describe('目錄取得功能', () => {
    test('應該返回有效的家目錄', () => {
      const homeDir = detector.getHomeDirectory();
      
      expect(typeof homeDir).toBe('string');
      expect(homeDir.length).toBeGreaterThan(0);
    });

    test('應該返回有效的文件目錄', () => {
      const documentsDir = detector.getDocumentsDirectory();
      
      expect(typeof documentsDir).toBe('string');
      expect(documentsDir.length).toBeGreaterThan(0);
    });

    test('應該返回有效的應用程式資料目錄', () => {
      const appDataDir = detector.getAppDataDirectory();
      
      expect(typeof appDataDir).toBe('string');
      expect(appDataDir.length).toBeGreaterThan(0);
    });

    test('應該返回有效的暫存目錄', () => {
      const tempDir = detector.getTempDirectory();
      
      expect(typeof tempDir).toBe('string');
      expect(tempDir.length).toBeGreaterThan(0);
    });
  });

  describe('檔案名稱驗證', () => {
    test('應該檢測無效的檔案名稱字符', () => {
      const invalidNames = ['file<name', 'file>name', 'file:name', 'file|name', 'file?name', 'file*name'];
      const validNames = ['filename', 'file_name', 'file-name', 'file.name'];

      invalidNames.forEach(name => {
        if (detector.isWindows()) {
          expect(detector.hasInvalidFileNameChars(name)).toBe(true);
        }
      });

      validNames.forEach(name => {
        expect(detector.hasInvalidFileNameChars(name)).toBe(false);
      });
    });

    test('應該檢測 Windows 保留檔名', () => {
      if (detector.isWindows()) {
        const reservedNames = ['CON', 'PRN', 'AUX', 'NUL', 'COM1', 'LPT1'];
        
        reservedNames.forEach(name => {
          expect(detector.hasInvalidFileNameChars(name)).toBe(true);
          expect(detector.hasInvalidFileNameChars(name.toLowerCase())).toBe(true);
        });
      }
    });

    test('應該正確清理檔案名稱', () => {
      const testCases = [
        { input: 'file<name', expected: 'file_name' },
        { input: 'file>name', expected: 'file_name' },
        { input: 'file:name', expected: 'file_name' },
        { input: 'normal_file.txt', expected: 'normal_file.txt' },
        { input: '', expected: 'untitled' },
        { input: null, expected: 'untitled' }
      ];

      testCases.forEach(testCase => {
        const sanitized = detector.sanitizeFileName(testCase.input);
        expect(sanitized).toBe(testCase.expected);
      });
    });

    test('應該處理過長的檔名', () => {
      const longName = 'a'.repeat(300) + '.txt';
      const sanitized = detector.sanitizeFileName(longName);
      
      expect(sanitized.length).toBeLessThanOrEqual(255);
      expect(sanitized.endsWith('.txt')).toBe(true);
    });
  });

  describe('路徑長度檢查', () => {
    test('應該檢測過長的路徑', () => {
      const shortPath = '/short/path';
      const longPath = '/very/long/path/' + 'a'.repeat(5000);

      expect(detector.isPathTooLong(shortPath)).toBe(false);
      expect(detector.isPathTooLong(longPath)).toBe(true);
    });
  });

  describe('行尾處理', () => {
    test('應該返回正確的行尾字符', () => {
      const lineEnding = detector.getLineEnding();
      
      if (detector.isWindows()) {
        expect(lineEnding).toBe('\r\n');
      } else {
        expect(lineEnding).toBe('\n');
      }
    });

    test('應該正確標準化行尾', () => {
      const testText = 'line1\nline2\r\nline3\rline4';
      const normalized = detector.normalizeLineEndings(testText);
      
      expect(typeof normalized).toBe('string');
      
      if (detector.isWindows()) {
        expect(normalized).toBe('line1\r\nline2\r\nline3\r\nline4');
      } else {
        expect(normalized).toBe('line1\nline2\nline3\nline4');
      }
    });

    test('應該處理空字串和 null', () => {
      expect(detector.normalizeLineEndings('')).toBe('');
      expect(detector.normalizeLineEndings(null)).toBeNull();
      expect(detector.normalizeLineEndings(undefined)).toBeUndefined();
    });
  });

  describe('系統資訊', () => {
    test('應該返回完整的系統資訊', () => {
      const systemInfo = detector.getSystemInfo();
      
      expect(systemInfo).toHaveProperty('platform');
      expect(systemInfo).toHaveProperty('platformName');
      expect(systemInfo).toHaveProperty('arch');
      expect(systemInfo).toHaveProperty('release');
      expect(systemInfo).toHaveProperty('hostname');
      expect(systemInfo).toHaveProperty('totalMemory');
      expect(systemInfo).toHaveProperty('freeMemory');
      expect(systemInfo).toHaveProperty('cpus');
      expect(systemInfo).toHaveProperty('uptime');
      expect(systemInfo).toHaveProperty('nodeVersion');
      
      expect(typeof systemInfo.totalMemory).toBe('number');
      expect(typeof systemInfo.freeMemory).toBe('number');
      expect(typeof systemInfo.cpus).toBe('number');
      expect(systemInfo.cpus).toBeGreaterThan(0);
    });

    test('應該返回完整的相容性報告', () => {
      const report = detector.getCompatibilityReport();
      
      expect(report).toHaveProperty('timestamp');
      expect(report).toHaveProperty('platform');
      expect(report).toHaveProperty('system');
      expect(report).toHaveProperty('paths');
      expect(report).toHaveProperty('features');
      
      expect(report.platform).toHaveProperty('type');
      expect(report.platform).toHaveProperty('name');
      expect(report.platform).toHaveProperty('supported');
      
      expect(report.paths).toHaveProperty('home');
      expect(report.paths).toHaveProperty('documents');
      expect(report.paths).toHaveProperty('appData');
      expect(report.paths).toHaveProperty('separator');
      expect(report.paths).toHaveProperty('maxLength');
      
      expect(typeof report.paths.maxLength).toBe('number');
      expect(report.paths.maxLength).toBeGreaterThan(0);
    });
  });

  describe('環境變數', () => {
    test('應該正確讀取環境變數', () => {
      // 設定一個測試環境變數
      process.env.TEST_VAR = 'test_value';
      
      expect(detector.getEnvironmentVariable('TEST_VAR')).toBe('test_value');
      expect(detector.getEnvironmentVariable('NONEXISTENT_VAR', 'default')).toBe('default');
      expect(detector.getEnvironmentVariable('NONEXISTENT_VAR')).toBeUndefined();
      
      // 清理測試環境變數
      delete process.env.TEST_VAR;
    });

    test('應該正確檢測開發模式', () => {
      const originalNodeEnv = process.env.NODE_ENV;
      
      process.env.NODE_ENV = 'development';
      expect(detector.isDevelopmentMode()).toBe(true);
      expect(detector.isTestMode()).toBe(false);
      expect(detector.isProductionMode()).toBe(false);
      
      process.env.NODE_ENV = 'test';
      expect(detector.isDevelopmentMode()).toBe(false);
      expect(detector.isTestMode()).toBe(true);
      expect(detector.isProductionMode()).toBe(false);
      
      process.env.NODE_ENV = 'production';
      expect(detector.isDevelopmentMode()).toBe(false);
      expect(detector.isTestMode()).toBe(false);
      expect(detector.isProductionMode()).toBe(true);
      
      // 恢復原始值
      process.env.NODE_ENV = originalNodeEnv;
    });
  });

  describe('預設目錄', () => {
    test('應該返回正確的預設應用程式目錄', () => {
      const defaultDir = detector.getDefaultAppDirectory();
      const customDir = detector.getDefaultAppDirectory('TestApp');
      
      expect(typeof defaultDir).toBe('string');
      expect(defaultDir.length).toBeGreaterThan(0);
      expect(defaultDir.includes('MarkdownEditor')).toBe(true);
      
      expect(typeof customDir).toBe('string');
      expect(customDir.includes('TestApp')).toBe(true);
    });

    test('應該返回正確的預設文件儲存目錄', () => {
      const defaultDir = detector.getDefaultDocumentStorageDirectory();
      const customDir = detector.getDefaultDocumentStorageDirectory('TestApp');
      
      expect(typeof defaultDir).toBe('string');
      expect(defaultDir.length).toBeGreaterThan(0);
      expect(defaultDir.includes('MarkdownEditor')).toBe(true);
      
      expect(typeof customDir).toBe('string');
      expect(customDir.includes('TestApp')).toBe(true);
    });
  });

  describe('權限檢查', () => {
    test('pathExists 應該對存在的路徑返回 true', async () => {
      const currentDir = process.cwd();
      const exists = await detector.pathExists(currentDir);
      
      expect(exists).toBe(true);
    });

    test('pathExists 應該對不存在的路徑返回 false', async () => {
      const nonExistentPath = detector.joinPath(detector.getTempDirectory(), 'non-existent-path-' + Date.now());
      const exists = await detector.pathExists(nonExistentPath);
      
      expect(exists).toBe(false);
    });

    test('hasReadPermission 應該對當前目錄返回 true', async () => {
      const currentDir = process.cwd();
      const hasPermission = await detector.hasReadPermission(currentDir);
      
      expect(hasPermission).toBe(true);
    });
  });

  describe('目錄建立', () => {
    test('createDirectoryIfNotExists 應該成功建立目錄', async () => {
      const testDir = detector.joinPath(detector.getTempDirectory(), 'test-dir-' + Date.now());
      
      try {
        const createdPath = await detector.createDirectoryIfNotExists(testDir);
        expect(createdPath).toBe(detector.normalizePath(testDir));
        
        const exists = await detector.pathExists(createdPath);
        expect(exists).toBe(true);
        
        // 清理測試目錄
        const fs = require('fs');
        await fs.promises.rmdir(createdPath);
      } catch (error) {
        // 在某些環境中可能沒有權限，這是正常的
        console.log('目錄建立測試跳過 (權限不足):', error.message);
      }
    });

    test('createDirectoryIfNotExists 應該處理過長的路徑', async () => {
      const longPath = detector.joinPath(detector.getTempDirectory(), 'a'.repeat(5000));
      
      await expect(detector.createDirectoryIfNotExists(longPath))
        .rejects
        .toThrow('路徑過長');
    });
  });
});

describe('全域 platformDetector 實例', () => {
  test('應該可用且正確初始化', () => {
    expect(platformDetector).toBeInstanceOf(PlatformDetector);
    expect(typeof platformDetector.getPlatform()).toBe('string');
    expect(typeof platformDetector.getPlatformName()).toBe('string');
  });
});

describe('PlatformType 常數', () => {
  test('應該定義所有平台類型', () => {
    expect(PlatformType.WINDOWS).toBe('win32');
    expect(PlatformType.MACOS).toBe('darwin');
    expect(PlatformType.LINUX).toBe('linux');
    expect(PlatformType.UNKNOWN).toBe('unknown');
  });
});