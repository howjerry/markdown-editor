/**
 * 通用工具函式測試
 * 測試所有工具函式的功能和邊界情況
 */

const utils = require('../../../src/shared/utils');
const { TAG_CONFIG } = require('../../../src/shared/constants');

describe('通用工具函式測試', () => {
  describe('StringUtils', () => {
    describe('countWords 方法', () => {
      test('應該正確計算英文單詞數', () => {
        expect(utils.StringUtils.countWords('Hello world')).toBe(2);
        expect(utils.StringUtils.countWords('The quick brown fox')).toBe(4);
      });

      test('應該正確計算中文字數', () => {
        expect(utils.StringUtils.countWords('你好世界')).toBe(4);
        expect(utils.StringUtils.countWords('這是一個測試')).toBe(6);
      });

      test('應該正確計算混合文字', () => {
        expect(utils.StringUtils.countWords('Hello 世界')).toBe(3);
        expect(utils.StringUtils.countWords('This is 一個 test')).toBe(5);
      });

      test('應該移除 Markdown 語法後計算', () => {
        expect(utils.StringUtils.countWords('# 標題')).toBe(2);
        expect(utils.StringUtils.countWords('**粗體** 文字')).toBe(4);
        expect(utils.StringUtils.countWords('*斜體* 文字')).toBe(4);
        expect(utils.StringUtils.countWords('~~刪除~~ 文字')).toBe(4);
        expect(utils.StringUtils.countWords('`程式碼` 文字')).toBe(5);
        expect(utils.StringUtils.countWords('[連結](url) 文字')).toBe(4);
      });

      test('應該處理邊界情況', () => {
        expect(utils.StringUtils.countWords('')).toBe(0);
        expect(utils.StringUtils.countWords(null)).toBe(0);
        expect(utils.StringUtils.countWords(undefined)).toBe(0);
        expect(utils.StringUtils.countWords(123)).toBe(0);
      });
    });

    describe('calculateReadingTime 方法', () => {
      test('應該計算閱讀時間', () => {
        expect(utils.StringUtils.calculateReadingTime('Hello world')).toBe(1);
        expect(utils.StringUtils.calculateReadingTime('A '.repeat(200))).toBe(1);
        expect(utils.StringUtils.calculateReadingTime('A '.repeat(400))).toBe(2);
      });

      test('應該支援自訂閱讀速度', () => {
        const text = 'A '.repeat(100);
        expect(utils.StringUtils.calculateReadingTime(text, 100)).toBe(1);
        expect(utils.StringUtils.calculateReadingTime(text, 50)).toBe(2);
      });

      test('最小閱讀時間應該是 1 分鐘', () => {
        expect(utils.StringUtils.calculateReadingTime('Hello')).toBe(1);
        expect(utils.StringUtils.calculateReadingTime('')).toBe(1);
      });
    });

    describe('countCharacters 方法', () => {
      test('應該正確計算字元數', () => {
        expect(utils.StringUtils.countCharacters('Hello')).toBe(5);
        expect(utils.StringUtils.countCharacters('你好')).toBe(2);
        expect(utils.StringUtils.countCharacters('Hello 世界')).toBe(8);
      });

      test('應該處理邊界情況', () => {
        expect(utils.StringUtils.countCharacters('')).toBe(0);
        expect(utils.StringUtils.countCharacters(null)).toBe(0);
        expect(utils.StringUtils.countCharacters(undefined)).toBe(0);
      });
    });

    describe('countLines 方法', () => {
      test('應該正確計算行數', () => {
        expect(utils.StringUtils.countLines('Hello')).toBe(1);
        expect(utils.StringUtils.countLines('Hello\nWorld')).toBe(2);
        expect(utils.StringUtils.countLines('Line1\nLine2\nLine3')).toBe(3);
      });

      test('應該處理邊界情況', () => {
        expect(utils.StringUtils.countLines('')).toBe(1);
        expect(utils.StringUtils.countLines(null)).toBe(1);
        expect(utils.StringUtils.countLines(undefined)).toBe(1);
      });
    });

    describe('extractTags 方法', () => {
      test('應該正確提取標籤', () => {
        expect(utils.StringUtils.extractTags('#標籤1 #標籤2')).toEqual(['標籤1', '標籤2']);
        expect(utils.StringUtils.extractTags('文字 #測試 更多文字')).toEqual(['測試']);
      });

      test('應該移除重複標籤', () => {
        expect(utils.StringUtils.extractTags('#重複 #重複')).toEqual(['重複']);
      });

      test('應該限制標籤長度和數量', () => {
        const longTag = 'a'.repeat(100);
        expect(utils.StringUtils.extractTags(`#${longTag}`)).toEqual([]);
        
        const manyTags = Array.from({ length: 30 }, (_, i) => `#標籤${i}`).join(' ');
        const extracted = utils.StringUtils.extractTags(manyTags);
        expect(extracted.length).toBeLessThanOrEqual(TAG_CONFIG.MAX_TAGS_PER_NOTE);
      });

      test('應該處理邊界情況', () => {
        expect(utils.StringUtils.extractTags('')).toEqual([]);
        expect(utils.StringUtils.extractTags(null)).toEqual([]);
        expect(utils.StringUtils.extractTags('沒有標籤')).toEqual([]);
      });
    });

    describe('truncate 方法', () => {
      test('應該正確截斷文字', () => {
        expect(utils.StringUtils.truncate('Hello World', 5)).toBe('He...');
        expect(utils.StringUtils.truncate('Hello', 10)).toBe('Hello');
      });

      test('應該支援自訂後綴', () => {
        expect(utils.StringUtils.truncate('Hello World', 8, '---')).toBe('Hello---');
      });

      test('應該處理邊界情況', () => {
        expect(utils.StringUtils.truncate('', 10)).toBe('');
        expect(utils.StringUtils.truncate(null, 10)).toBe('');
        expect(utils.StringUtils.truncate(undefined, 10)).toBe('');
      });
    });

    describe('sanitizeFilename 方法', () => {
      test('應該移除非法字元', () => {
        expect(utils.StringUtils.sanitizeFilename('file<name>')).toBe('filename');
        expect(utils.StringUtils.sanitizeFilename('file:name')).toBe('filename');
        expect(utils.StringUtils.sanitizeFilename('file/name')).toBe('filename');
      });

      test('應該處理空格', () => {
        expect(utils.StringUtils.sanitizeFilename('file   name')).toBe('file name');
      });

      test('應該限制長度', () => {
        const longName = 'a'.repeat(300);
        const result = utils.StringUtils.sanitizeFilename(longName);
        expect(result.length).toBeLessThanOrEqual(255);
      });

      test('應該處理邊界情況', () => {
        expect(utils.StringUtils.sanitizeFilename('')).toBe('untitled');
        expect(utils.StringUtils.sanitizeFilename(null)).toBe('untitled');
        expect(utils.StringUtils.sanitizeFilename('<<<>>>')).toBe('untitled');
      });
    });
  });

  describe('DateUtils', () => {
    describe('formatDate 方法', () => {
      test('應該格式化日期物件', () => {
        const date = new Date('2023-01-15T10:30:45.000Z');
        const result = utils.DateUtils.formatDate(date);
        expect(result).toMatch(/2023-01-15 \d{2}:30:45/);
      });

      test('應該格式化 ISO 字串', () => {
        const isoString = '2023-01-15T10:30:45.000Z';
        const result = utils.DateUtils.formatDate(isoString);
        expect(result).toMatch(/2023-01-15 \d{2}:30:45/);
      });

      test('應該支援自訂格式', () => {
        const date = new Date('2023-01-15T10:30:45.000Z');
        expect(utils.DateUtils.formatDate(date, 'YYYY-MM-DD')).toMatch(/2023-01-15/);
        expect(utils.DateUtils.formatDate(date, 'HH:mm')).toMatch(/\d{2}:30/);
      });

      test('應該處理無效日期', () => {
        expect(utils.DateUtils.formatDate('invalid')).toBe('');
        expect(utils.DateUtils.formatDate(null)).toBe('');
        expect(utils.DateUtils.formatDate(undefined)).toBe('');
      });
    });

    describe('getRelativeTime 方法', () => {
      test('應該返回相對時間', () => {
        const now = new Date();
        const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);
        const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
        const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

        expect(utils.DateUtils.getRelativeTime(oneMinuteAgo)).toBe('1 分鐘前');
        expect(utils.DateUtils.getRelativeTime(oneHourAgo)).toBe('1 小時前');
        expect(utils.DateUtils.getRelativeTime(oneDayAgo)).toBe('1 天前');
      });

      test('應該處理剛才的情況', () => {
        const now = new Date();
        const justNow = new Date(now.getTime() - 30 * 1000);
        expect(utils.DateUtils.getRelativeTime(justNow)).toBe('剛才');
      });

      test('應該處理無效日期', () => {
        expect(utils.DateUtils.getRelativeTime('invalid')).toBe('');
        expect(utils.DateUtils.getRelativeTime(null)).toBe('');
      });
    });

    describe('isToday 方法', () => {
      test('應該正確判斷是否為今天', () => {
        const today = new Date();
        const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);

        expect(utils.DateUtils.isToday(today)).toBe(true);
        expect(utils.DateUtils.isToday(yesterday)).toBe(false);
      });

      test('應該處理字串日期', () => {
        const today = new Date().toISOString();
        expect(utils.DateUtils.isToday(today)).toBe(true);
      });

      test('應該處理無效日期', () => {
        expect(utils.DateUtils.isToday('invalid')).toBe(false);
        expect(utils.DateUtils.isToday(null)).toBe(false);
      });
    });
  });

  describe('PathUtils', () => {
    describe('getUserDataPath 方法', () => {
      test('應該建立使用者資料路徑', () => {
        const path = utils.PathUtils.getUserDataPath();
        expect(path).toContain('MarkdownEditor');
      });

      test('應該支援子路徑', () => {
        const path = utils.PathUtils.getUserDataPath('config', 'settings.json');
        expect(path).toContain('config');
        expect(path).toContain('settings.json');
      });
    });

    describe('getSafePath 方法', () => {
      test('應該返回安全路徑', () => {
        const result = utils.PathUtils.getSafePath('/base', 'file.txt');
        expect(result).toBeTruthy();
      });

      test('應該拒絕不安全的路徑', () => {
        expect(utils.PathUtils.getSafePath('/base', '../../../etc/passwd')).toBeNull();
        expect(utils.PathUtils.getSafePath('/base', '/absolute/path')).toBeNull();
      });

      test('應該處理無效輸入', () => {
        expect(utils.PathUtils.getSafePath('', 'file.txt')).toBeNull();
        expect(utils.PathUtils.getSafePath('/base', '')).toBeNull();
        expect(utils.PathUtils.getSafePath(null, 'file.txt')).toBeNull();
      });
    });

    describe('getFileExtension 方法', () => {
      test('應該返回檔案副檔名', () => {
        expect(utils.PathUtils.getFileExtension('file.txt')).toBe('.txt');
        expect(utils.PathUtils.getFileExtension('document.PDF')).toBe('.pdf');
        expect(utils.PathUtils.getFileExtension('archive.tar.gz')).toBe('.gz');
      });

      test('應該處理沒有副檔名的檔案', () => {
        expect(utils.PathUtils.getFileExtension('README')).toBe('');
        expect(utils.PathUtils.getFileExtension('')).toBe('');
      });

      test('應該處理無效輸入', () => {
        expect(utils.PathUtils.getFileExtension(null)).toBe('');
        expect(utils.PathUtils.getFileExtension(undefined)).toBe('');
      });
    });

    describe('getFileBasename 方法', () => {
      test('應該返回不含副檔名的檔案名', () => {
        expect(utils.PathUtils.getFileBasename('file.txt')).toBe('file');
        expect(utils.PathUtils.getFileBasename('document.PDF')).toBe('document');
        expect(utils.PathUtils.getFileBasename('archive.tar.gz')).toBe('archive.tar');
      });

      test('應該處理無效輸入', () => {
        expect(utils.PathUtils.getFileBasename('')).toBe('');
        expect(utils.PathUtils.getFileBasename(null)).toBe('');
      });
    });
  });

  describe('PerformanceUtils', () => {
    describe('debounce 方法', () => {
      jest.useFakeTimers();

      afterEach(() => {
        jest.clearAllTimers();
      });

      test('應該防抖函式呼叫', () => {
        const mockFn = jest.fn();
        const debouncedFn = utils.PerformanceUtils.debounce(mockFn, 100);

        debouncedFn();
        debouncedFn();
        debouncedFn();

        expect(mockFn).not.toHaveBeenCalled();

        jest.advanceTimersByTime(100);
        expect(mockFn).toHaveBeenCalledTimes(1);
      });

      test('應該傳遞參數', () => {
        const mockFn = jest.fn();
        const debouncedFn = utils.PerformanceUtils.debounce(mockFn, 100);

        debouncedFn('arg1', 'arg2');
        jest.advanceTimersByTime(100);

        expect(mockFn).toHaveBeenCalledWith('arg1', 'arg2');
      });
    });

    describe('throttle 方法', () => {
      jest.useFakeTimers();

      test('應該節流函式呼叫', () => {
        const mockFn = jest.fn();
        const throttledFn = utils.PerformanceUtils.throttle(mockFn, 100);

        throttledFn();
        throttledFn();
        throttledFn();

        expect(mockFn).toHaveBeenCalledTimes(1);

        jest.advanceTimersByTime(100);
        throttledFn();

        expect(mockFn).toHaveBeenCalledTimes(2);
      });
    });

    describe('processBatch 方法', () => {
      test('應該批次處理項目', async () => {
        const items = [1, 2, 3, 4, 5];
        const processor = jest.fn().mockImplementation(x => Promise.resolve(x * 2));

        const results = await utils.PerformanceUtils.processBatch(items, processor, 2);

        expect(results).toEqual([2, 4, 6, 8, 10]);
        expect(processor).toHaveBeenCalledTimes(5);
      });

      test('應該處理空陣列', async () => {
        const processor = jest.fn();
        const results = await utils.PerformanceUtils.processBatch([], processor);

        expect(results).toEqual([]);
        expect(processor).not.toHaveBeenCalled();
      });
    });
  });

  describe('ValidationUtils', () => {
    describe('isValidEmail 方法', () => {
      test('應該驗證有效的電子郵件', () => {
        const validEmails = [
          'test@example.com',
          'user.name@domain.co.uk',
          'test123@test-domain.org'
        ];

        validEmails.forEach(email => {
          expect(utils.ValidationUtils.isValidEmail(email)).toBe(true);
        });
      });

      test('應該拒絕無效的電子郵件', () => {
        const invalidEmails = [
          'invalid-email',
          '@domain.com',
          'test@',
          'test..test@domain.com',
          '',
          null,
          undefined
        ];

        invalidEmails.forEach(email => {
          expect(utils.ValidationUtils.isValidEmail(email)).toBe(false);
        });
      });
    });

    describe('isValidUrl 方法', () => {
      test('應該驗證有效的 URL', () => {
        const validUrls = [
          'https://example.com',
          'http://test.org',
          'https://subdomain.example.com/path?query=value'
        ];

        validUrls.forEach(url => {
          expect(utils.ValidationUtils.isValidUrl(url)).toBe(true);
        });
      });

      test('應該拒絕無效的 URL', () => {
        const invalidUrls = [
          'not-a-url',
          'ftp://example.com', // 技術上有效，但 new URL() 可能不支援
          '',
          null,
          undefined
        ];

        invalidUrls.forEach(url => {
          expect(utils.ValidationUtils.isValidUrl(url)).toBe(false);
        });
      });
    });

    describe('isEmpty 方法', () => {
      test('應該檢測空字串', () => {
        expect(utils.ValidationUtils.isEmpty('')).toBe(true);
        expect(utils.ValidationUtils.isEmpty('   ')).toBe(true);
        expect(utils.ValidationUtils.isEmpty('\t\n')).toBe(true);
      });

      test('應該檢測非空字串', () => {
        expect(utils.ValidationUtils.isEmpty('hello')).toBe(false);
        expect(utils.ValidationUtils.isEmpty(' a ')).toBe(false);
      });

      test('應該處理非字串輸入', () => {
        expect(utils.ValidationUtils.isEmpty(null)).toBe(true);
        expect(utils.ValidationUtils.isEmpty(undefined)).toBe(true);
        expect(utils.ValidationUtils.isEmpty(123)).toBe(true);
      });
    });

    describe('isEmptyObject 方法', () => {
      test('應該檢測空物件', () => {
        expect(utils.ValidationUtils.isEmptyObject({})).toBe(true);
        expect(utils.ValidationUtils.isEmptyObject(null)).toBe(true);
        expect(utils.ValidationUtils.isEmptyObject(undefined)).toBe(true);
      });

      test('應該檢測非空物件', () => {
        expect(utils.ValidationUtils.isEmptyObject({ a: 1 })).toBe(false);
        expect(utils.ValidationUtils.isEmptyObject('not object')).toBe(true);
      });
    });
  });

  describe('FormatUtils', () => {
    describe('formatFileSize 方法', () => {
      test('應該格式化檔案大小', () => {
        expect(utils.FormatUtils.formatFileSize(0)).toBe('0 B');
        expect(utils.FormatUtils.formatFileSize(1024)).toBe('1 KB');
        expect(utils.FormatUtils.formatFileSize(1024 * 1024)).toBe('1 MB');
        expect(utils.FormatUtils.formatFileSize(1024 * 1024 * 1024)).toBe('1 GB');
      });

      test('應該支援小數位數', () => {
        expect(utils.FormatUtils.formatFileSize(1536, 1)).toBe('1.5 KB');
        expect(utils.FormatUtils.formatFileSize(1536, 0)).toBe('2 KB');
      });

      test('應該處理無效輸入', () => {
        expect(utils.FormatUtils.formatFileSize(null)).toBe('0 B');
        expect(utils.FormatUtils.formatFileSize(undefined)).toBe('0 B');
        expect(utils.FormatUtils.formatFileSize('not number')).toBe('0 B');
      });
    });

    describe('formatNumber 方法', () => {
      test('應該格式化數字', () => {
        expect(utils.FormatUtils.formatNumber(1000)).toBe('1,000');
        expect(utils.FormatUtils.formatNumber(1234567)).toBe('1,234,567');
      });

      test('應該處理無效輸入', () => {
        expect(utils.FormatUtils.formatNumber('not number')).toBe('0');
        expect(utils.FormatUtils.formatNumber(null)).toBe('0');
      });
    });

    describe('formatPercentage 方法', () => {
      test('應該格式化百分比', () => {
        expect(utils.FormatUtils.formatPercentage(0.5)).toBe('50.0%');
        expect(utils.FormatUtils.formatPercentage(0.123)).toBe('12.3%');
        expect(utils.FormatUtils.formatPercentage(1)).toBe('100.0%');
      });

      test('應該支援小數位數', () => {
        expect(utils.FormatUtils.formatPercentage(0.123, 2)).toBe('12.30%');
        expect(utils.FormatUtils.formatPercentage(0.123, 0)).toBe('12%');
      });

      test('應該處理無效輸入', () => {
        expect(utils.FormatUtils.formatPercentage('not number')).toBe('0%');
        expect(utils.FormatUtils.formatPercentage(null)).toBe('0%');
      });
    });
  });

  describe('模組匯出', () => {
    test('應該匯出所有工具函式群組', () => {
      const expectedExports = [
        'StringUtils', 'DateUtils', 'PathUtils',
        'PerformanceUtils', 'ValidationUtils', 'FormatUtils'
      ];

      expectedExports.forEach(exportName => {
        expect(utils).toHaveProperty(exportName);
        expect(typeof utils[exportName]).toBe('object');
      });
    });
  });
});