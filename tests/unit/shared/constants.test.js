/**
 * 應用程式常數定義測試
 * 驗證所有常數的存在性和合理性
 */

const constants = require('../../../src/shared/constants');

describe('應用程式常數測試', () => {
  describe('APP_INFO 常數', () => {
    test('應該包含所有應用程式基本資訊', () => {
      expect(constants.APP_INFO).toEqual(
        expect.objectContaining({
          NAME: expect.any(String),
          VERSION: expect.any(String),
          DESCRIPTION: expect.any(String),
          AUTHOR: expect.any(String),
          HOMEPAGE: expect.any(String)
        })
      );
    });

    test('版本號應該符合語義化版本格式', () => {
      const versionPattern = /^\d+\.\d+\.\d+$/;
      expect(versionPattern.test(constants.APP_INFO.VERSION)).toBe(true);
    });

    test('首頁 URL 應該是有效的 URL', () => {
      expect(() => new URL(constants.APP_INFO.HOMEPAGE)).not.toThrow();
    });
  });

  describe('PATHS 常數', () => {
    test('應該包含所有路徑常數', () => {
      const expectedPaths = [
        'USER_DATA_DIR', 'CONFIG_DIR', 'NOTES_DIR', 'BACKUPS_DIR',
        'EXPORTS_DIR', 'TEMP_DIR', 'SETTINGS_FILE', 'WINDOW_STATE_FILE',
        'NOTES_INDEX_FILE', 'BACKUP_FILE_PREFIX', 'BACKUP_FILE_EXTENSION'
      ];

      expectedPaths.forEach(path => {
        expect(constants.PATHS).toHaveProperty(path);
        expect(typeof constants.PATHS[path]).toBe('string');
      });
    });

    test('檔案擴展名應該以點號開頭', () => {
      expect(constants.PATHS.BACKUP_FILE_EXTENSION).toMatch(/^\./);
    });
  });

  describe('WINDOW_CONFIG 常數', () => {
    test('應該包含視窗配置常數', () => {
      expect(constants.WINDOW_CONFIG).toEqual(
        expect.objectContaining({
          DEFAULT_WIDTH: expect.any(Number),
          DEFAULT_HEIGHT: expect.any(Number),
          MIN_WIDTH: expect.any(Number),
          MIN_HEIGHT: expect.any(Number),
          MAX_WIDTH_RATIO: expect.any(Number),
          MAX_HEIGHT_RATIO: expect.any(Number),
          TITLE_BAR_STYLE: expect.any(Object)
        })
      );
    });

    test('視窗尺寸應該合理', () => {
      expect(constants.WINDOW_CONFIG.DEFAULT_WIDTH).toBeGreaterThan(0);
      expect(constants.WINDOW_CONFIG.DEFAULT_HEIGHT).toBeGreaterThan(0);
      expect(constants.WINDOW_CONFIG.MIN_WIDTH).toBeGreaterThan(0);
      expect(constants.WINDOW_CONFIG.MIN_HEIGHT).toBeGreaterThan(0);
      expect(constants.WINDOW_CONFIG.MIN_WIDTH).toBeLessThanOrEqual(
        constants.WINDOW_CONFIG.DEFAULT_WIDTH
      );
      expect(constants.WINDOW_CONFIG.MIN_HEIGHT).toBeLessThanOrEqual(
        constants.WINDOW_CONFIG.DEFAULT_HEIGHT
      );
    });

    test('比例值應該在 0 到 1 之間', () => {
      expect(constants.WINDOW_CONFIG.MAX_WIDTH_RATIO).toBeGreaterThan(0);
      expect(constants.WINDOW_CONFIG.MAX_WIDTH_RATIO).toBeLessThanOrEqual(1);
      expect(constants.WINDOW_CONFIG.MAX_HEIGHT_RATIO).toBeGreaterThan(0);
      expect(constants.WINDOW_CONFIG.MAX_HEIGHT_RATIO).toBeLessThanOrEqual(1);
    });
  });

  describe('EDITOR_CONFIG 常數', () => {
    test('應該包含編輯器配置常數', () => {
      expect(constants.EDITOR_CONFIG).toEqual(
        expect.objectContaining({
          DEFAULT_FONT_FAMILY: expect.any(String),
          DEFAULT_FONT_SIZE: expect.any(Number),
          MIN_FONT_SIZE: expect.any(Number),
          MAX_FONT_SIZE: expect.any(Number),
          DEFAULT_TAB_SIZE: expect.any(Number),
          MIN_TAB_SIZE: expect.any(Number),
          MAX_TAB_SIZE: expect.any(Number),
          AUTO_SAVE_INTERVAL: expect.any(Number),
          MIN_AUTO_SAVE_INTERVAL: expect.any(Number),
          MAX_AUTO_SAVE_INTERVAL: expect.any(Number),
          CURSOR_STYLES: expect.any(Array),
          VIEW_MODES: expect.any(Array)
        })
      );
    });

    test('字體大小範圍應該合理', () => {
      expect(constants.EDITOR_CONFIG.MIN_FONT_SIZE).toBeGreaterThan(0);
      expect(constants.EDITOR_CONFIG.MAX_FONT_SIZE).toBeGreaterThan(
        constants.EDITOR_CONFIG.MIN_FONT_SIZE
      );
      expect(constants.EDITOR_CONFIG.DEFAULT_FONT_SIZE).toBeGreaterThanOrEqual(
        constants.EDITOR_CONFIG.MIN_FONT_SIZE
      );
      expect(constants.EDITOR_CONFIG.DEFAULT_FONT_SIZE).toBeLessThanOrEqual(
        constants.EDITOR_CONFIG.MAX_FONT_SIZE
      );
    });

    test('自動儲存間隔應該合理', () => {
      expect(constants.EDITOR_CONFIG.AUTO_SAVE_INTERVAL).toBeGreaterThanOrEqual(
        constants.EDITOR_CONFIG.MIN_AUTO_SAVE_INTERVAL
      );
      expect(constants.EDITOR_CONFIG.AUTO_SAVE_INTERVAL).toBeLessThanOrEqual(
        constants.EDITOR_CONFIG.MAX_AUTO_SAVE_INTERVAL
      );
    });

    test('游標樣式陣列應該包含有效選項', () => {
      const expectedStyles = ['line', 'block', 'underline'];
      expect(constants.EDITOR_CONFIG.CURSOR_STYLES).toEqual(
        expect.arrayContaining(expectedStyles)
      );
    });

    test('檢視模式陣列應該包含有效選項', () => {
      const expectedModes = ['edit', 'preview', 'split'];
      expect(constants.EDITOR_CONFIG.VIEW_MODES).toEqual(
        expect.arrayContaining(expectedModes)
      );
    });
  });

  describe('THEME_CONFIG 常數', () => {
    test('應該包含主題配置常數', () => {
      expect(constants.THEME_CONFIG).toEqual(
        expect.objectContaining({
          THEMES: expect.any(Array),
          DEFAULT_THEME: expect.any(String),
          CSS_VARIABLES: expect.any(Object)
        })
      );
    });

    test('主題陣列應該包含基本主題', () => {
      const expectedThemes = ['light', 'dark', 'auto'];
      expect(constants.THEME_CONFIG.THEMES).toEqual(
        expect.arrayContaining(expectedThemes)
      );
    });

    test('預設主題應該在可用主題中', () => {
      expect(constants.THEME_CONFIG.THEMES).toContain(
        constants.THEME_CONFIG.DEFAULT_THEME
      );
    });
  });

  describe('LANGUAGE_CONFIG 常數', () => {
    test('應該包含語言配置常數', () => {
      expect(constants.LANGUAGE_CONFIG).toEqual(
        expect.objectContaining({
          SUPPORTED_LANGUAGES: expect.any(Array),
          DEFAULT_LANGUAGE: expect.any(String),
          LANGUAGE_NAMES: expect.any(Object)
        })
      );
    });

    test('預設語言應該在支援語言中', () => {
      expect(constants.LANGUAGE_CONFIG.SUPPORTED_LANGUAGES).toContain(
        constants.LANGUAGE_CONFIG.DEFAULT_LANGUAGE
      );
    });

    test('語言名稱對應應該包含所有支援的語言', () => {
      constants.LANGUAGE_CONFIG.SUPPORTED_LANGUAGES.forEach(lang => {
        expect(constants.LANGUAGE_CONFIG.LANGUAGE_NAMES).toHaveProperty(lang);
      });
    });
  });

  describe('FILE_CONFIG 常數', () => {
    test('應該包含檔案配置常數', () => {
      expect(constants.FILE_CONFIG).toEqual(
        expect.objectContaining({
          SUPPORTED_FORMATS: expect.any(Object),
          MAX_FILE_SIZE: expect.any(Number),
          MAX_NOTE_SIZE: expect.any(Number),
          DEFAULT_ENCODING: expect.any(String),
          MIME_TYPES: expect.any(Object)
        })
      );
    });

    test('檔案大小限制應該合理', () => {
      expect(constants.FILE_CONFIG.MAX_FILE_SIZE).toBeGreaterThan(0);
      expect(constants.FILE_CONFIG.MAX_NOTE_SIZE).toBeGreaterThan(0);
      expect(constants.FILE_CONFIG.MAX_NOTE_SIZE).toBeLessThanOrEqual(
        constants.FILE_CONFIG.MAX_FILE_SIZE
      );
    });

    test('支援的格式應該包含匯入和匯出', () => {
      expect(constants.FILE_CONFIG.SUPPORTED_FORMATS).toHaveProperty('IMPORT');
      expect(constants.FILE_CONFIG.SUPPORTED_FORMATS).toHaveProperty('EXPORT');
      expect(Array.isArray(constants.FILE_CONFIG.SUPPORTED_FORMATS.IMPORT)).toBe(true);
      expect(Array.isArray(constants.FILE_CONFIG.SUPPORTED_FORMATS.EXPORT)).toBe(true);
    });
  });

  describe('TAG_CONFIG 常數', () => {
    test('應該包含標籤配置常數', () => {
      expect(constants.TAG_CONFIG).toEqual(
        expect.objectContaining({
          TAG_PATTERN: expect.any(RegExp),
          TAG_PREFIX: expect.any(String),
          MAX_TAG_LENGTH: expect.any(Number),
          MAX_TAGS_PER_NOTE: expect.any(Number),
          RESERVED_TAGS: expect.any(Array)
        })
      );
    });

    test('標籤限制應該合理', () => {
      expect(constants.TAG_CONFIG.MAX_TAG_LENGTH).toBeGreaterThan(0);
      expect(constants.TAG_CONFIG.MAX_TAGS_PER_NOTE).toBeGreaterThan(0);
    });

    test('保留標籤應該是字串陣列', () => {
      expect(Array.isArray(constants.TAG_CONFIG.RESERVED_TAGS)).toBe(true);
      constants.TAG_CONFIG.RESERVED_TAGS.forEach(tag => {
        expect(typeof tag).toBe('string');
      });
    });
  });

  describe('PERFORMANCE_CONFIG 常數', () => {
    test('應該包含效能配置常數', () => {
      expect(constants.PERFORMANCE_CONFIG).toEqual(
        expect.objectContaining({
          VIRTUAL_LIST_ITEM_HEIGHT: expect.any(Number),
          VIRTUAL_LIST_BUFFER_SIZE: expect.any(Number),
          DEBOUNCE_DELAYS: expect.any(Object),
          MAX_MEMORY_USAGE: expect.any(Number),
          MAX_RENDERED_NOTES: expect.any(Number),
          PREVIEW_UPDATE_DELAY: expect.any(Number)
        })
      );
    });

    test('效能參數應該為正數', () => {
      expect(constants.PERFORMANCE_CONFIG.VIRTUAL_LIST_ITEM_HEIGHT).toBeGreaterThan(0);
      expect(constants.PERFORMANCE_CONFIG.VIRTUAL_LIST_BUFFER_SIZE).toBeGreaterThan(0);
      expect(constants.PERFORMANCE_CONFIG.MAX_MEMORY_USAGE).toBeGreaterThan(0);
      expect(constants.PERFORMANCE_CONFIG.MAX_RENDERED_NOTES).toBeGreaterThan(0);
      expect(constants.PERFORMANCE_CONFIG.PREVIEW_UPDATE_DELAY).toBeGreaterThan(0);
    });

    test('防抖延遲應該包含常用事件', () => {
      const expectedDelays = ['SEARCH', 'AUTO_SAVE', 'WINDOW_RESIZE', 'INPUT'];
      expectedDelays.forEach(delay => {
        expect(constants.PERFORMANCE_CONFIG.DEBOUNCE_DELAYS).toHaveProperty(delay);
        expect(constants.PERFORMANCE_CONFIG.DEBOUNCE_DELAYS[delay]).toBeGreaterThan(0);
      });
    });
  });

  describe('SHORTCUTS_CONFIG 常數', () => {
    test('應該包含快捷鍵配置常數', () => {
      expect(constants.SHORTCUTS_CONFIG).toEqual(
        expect.objectContaining({
          DEFAULT_SHORTCUTS: expect.any(Object),
          MODIFIERS: expect.any(Array),
          SPECIAL_KEYS: expect.any(Array)
        })
      );
    });

    test('預設快捷鍵應該包含常用功能', () => {
      const expectedShortcuts = [
        'NEW_NOTE', 'SAVE_NOTE', 'COPY', 'PASTE', 'UNDO', 'REDO',
        'FIND', 'BOLD', 'ITALIC', 'TOGGLE_PREVIEW'
      ];
      
      expectedShortcuts.forEach(shortcut => {
        expect(constants.SHORTCUTS_CONFIG.DEFAULT_SHORTCUTS).toHaveProperty(shortcut);
      });
    });

    test('修飾鍵陣列應該包含標準修飾鍵', () => {
      const expectedModifiers = ['Ctrl', 'Cmd', 'Alt', 'Shift'];
      expect(constants.SHORTCUTS_CONFIG.MODIFIERS).toEqual(
        expect.arrayContaining(expectedModifiers)
      );
    });
  });

  describe('ERROR_CODES 常數', () => {
    test('應該包含錯誤代碼常數', () => {
      expect(constants.ERROR_CODES).toEqual(
        expect.objectContaining({
          GENERAL: expect.any(Object),
          FILE_SYSTEM: expect.any(Object),
          DATA: expect.any(Object),
          NETWORK: expect.any(Object)
        })
      );
    });

    test('錯誤代碼應該是字串', () => {
      Object.values(constants.ERROR_CODES).forEach(category => {
        Object.values(category).forEach(code => {
          expect(typeof code).toBe('string');
          expect(code.length).toBeGreaterThan(0);
        });
      });
    });
  });

  describe('EVENTS 常數', () => {
    test('應該包含事件名稱常數', () => {
      expect(constants.EVENTS).toEqual(
        expect.objectContaining({
          APP: expect.any(Object),
          WINDOW: expect.any(Object),
          NOTE: expect.any(Object),
          EDITOR: expect.any(Object),
          SETTINGS: expect.any(Object)
        })
      );
    });

    test('事件名稱應該遵循命名規範', () => {
      Object.values(constants.EVENTS).forEach(category => {
        Object.values(category).forEach(event => {
          expect(typeof event).toBe('string');
          expect(event).toMatch(/^[a-z-]+:[a-z-]+$/);
        });
      });
    });
  });

  describe('LOG_CONFIG 常數', () => {
    test('應該包含日誌配置常數', () => {
      expect(constants.LOG_CONFIG).toEqual(
        expect.objectContaining({
          LEVELS: expect.any(Object),
          DEFAULT_LEVEL: expect.any(String),
          MAX_LOG_FILE_SIZE: expect.any(Number),
          MAX_LOG_FILES: expect.any(Number),
          TIMESTAMP_FORMAT: expect.any(String)
        })
      );
    });

    test('預設日誌等級應該在可用等級中', () => {
      const availableLevels = Object.values(constants.LOG_CONFIG.LEVELS);
      expect(availableLevels).toContain(constants.LOG_CONFIG.DEFAULT_LEVEL);
    });

    test('日誌檔案限制應該合理', () => {
      expect(constants.LOG_CONFIG.MAX_LOG_FILE_SIZE).toBeGreaterThan(0);
      expect(constants.LOG_CONFIG.MAX_LOG_FILES).toBeGreaterThan(0);
    });
  });

  describe('常數匯出', () => {
    test('應該匯出所有主要常數群組', () => {
      const expectedExports = [
        'APP_INFO', 'PATHS', 'WINDOW_CONFIG', 'EDITOR_CONFIG',
        'THEME_CONFIG', 'LANGUAGE_CONFIG', 'FILE_CONFIG',
        'SEARCH_CONFIG', 'TAG_CONFIG', 'BACKUP_CONFIG',
        'PERFORMANCE_CONFIG', 'SHORTCUTS_CONFIG', 'ERROR_CODES',
        'EVENTS', 'LOG_CONFIG'
      ];

      expectedExports.forEach(exportName => {
        expect(constants).toHaveProperty(exportName);
      });
    });

    test('匯出的常數應該是物件', () => {
      Object.values(constants).forEach(constantGroup => {
        expect(typeof constantGroup).toBe('object');
        expect(constantGroup).not.toBeNull();
      });
    });
  });
});