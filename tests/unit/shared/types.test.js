/**
 * 共用資料類型定義測試
 * 測試資料結構驗證和輔助函式
 */

const types = require('../../../src/shared/types');

describe('共用資料類型測試', () => {
  describe('isValidNote 方法', () => {
    test('應該驗證有效的筆記物件', () => {
      const validNote = {
        id: 'test-id',
        title: '測試筆記',
        content: '測試內容',
        tags: ['測試', '標籤'],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        metadata: {
          wordCount: 100,
          readingTime: 5,
          lastCursorPosition: 0,
          characterCount: 200,
          lineCount: 10,
          extractedTags: ['測試']
        }
      };

      expect(types.isValidNote(validNote)).toBe(true);
    });

    test('應該拒絕無效的筆記物件', () => {
      const invalidNotes = [
        null,
        undefined,
        {},
        { id: 'test' }, // 缺少必要欄位
        {
          id: 123, // 錯誤的類型
          title: '測試',
          content: '內容',
          tags: [],
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z',
          metadata: {}
        },
        {
          id: 'test',
          title: '測試',
          content: '內容',
          tags: 'not-array', // 錯誤的類型
          createdAt: '2023-01-01T00:00:00.000Z',
          updatedAt: '2023-01-01T00:00:00.000Z',
          metadata: {}
        }
      ];

      invalidNotes.forEach(note => {
        expect(types.isValidNote(note)).toBe(false);
      });
    });
  });

  describe('isValidNoteMetadata 方法', () => {
    test('應該驗證有效的筆記元資料', () => {
      const validMetadata = {
        wordCount: 100,
        readingTime: 5,
        lastCursorPosition: 0,
        characterCount: 200,
        lineCount: 10,
        extractedTags: ['測試']
      };

      expect(types.isValidNoteMetadata(validMetadata)).toBe(true);
    });

    test('應該拒絕無效的筆記元資料', () => {
      const invalidMetadata = [
        null,
        undefined,
        {},
        {
          wordCount: '100', // 錯誤的類型
          readingTime: 5,
          lastCursorPosition: 0
        },
        {
          wordCount: 100,
          readingTime: 'five', // 錯誤的類型
          lastCursorPosition: 0
        },
        {
          wordCount: 100,
          readingTime: 5,
          lastCursorPosition: 'zero' // 錯誤的類型
        }
      ];

      invalidMetadata.forEach(metadata => {
        expect(types.isValidNoteMetadata(metadata)).toBe(false);
      });
    });
  });

  describe('isValidAppSettings 方法', () => {
    test('應該驗證有效的應用程式設定', () => {
      const validSettings = {
        theme: 'light',
        fontSize: 16,
        fontFamily: 'Arial',
        autoSave: true,
        autoSaveInterval: 1000
      };

      expect(types.isValidAppSettings(validSettings)).toBe(true);
    });

    test('應該拒絕無效的應用程式設定', () => {
      const invalidSettings = [
        null,
        undefined,
        {},
        {
          theme: 'invalid-theme', // 無效的主題
          fontSize: 16,
          fontFamily: 'Arial',
          autoSave: true,
          autoSaveInterval: 1000
        },
        {
          theme: 'light',
          fontSize: '16', // 錯誤的類型
          fontFamily: 'Arial',
          autoSave: true,
          autoSaveInterval: 1000
        },
        {
          theme: 'light',
          fontSize: 16,
          fontFamily: 123, // 錯誤的類型
          autoSave: true,
          autoSaveInterval: 1000
        }
      ];

      invalidSettings.forEach(settings => {
        expect(types.isValidAppSettings(settings)).toBe(false);
      });
    });

    test('應該支援所有有效的主題', () => {
      const validThemes = ['light', 'dark', 'auto'];
      
      validThemes.forEach(theme => {
        const settings = {
          theme,
          fontSize: 16,
          fontFamily: 'Arial',
          autoSave: true,
          autoSaveInterval: 1000
        };
        
        expect(types.isValidAppSettings(settings)).toBe(true);
      });
    });
  });

  describe('createDefaultNote 方法', () => {
    test('應該建立預設筆記物件', () => {
      const note = types.createDefaultNote();

      expect(note).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          title: '無標題筆記',
          content: '',
          tags: [],
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
          metadata: expect.objectContaining({
            wordCount: 0,
            readingTime: 0,
            lastCursorPosition: 0,
            characterCount: 0,
            lineCount: 1,
            extractedTags: []
          })
        })
      );

      expect(types.isValidNote(note)).toBe(true);
    });

    test('應該允許覆寫屬性', () => {
      const overrides = {
        title: '自訂標題',
        content: '自訂內容',
        tags: ['自訂標籤']
      };

      const note = types.createDefaultNote(overrides);

      expect(note.title).toBe('自訂標題');
      expect(note.content).toBe('自訂內容');
      expect(note.tags).toEqual(['自訂標籤']);
      expect(types.isValidNote(note)).toBe(true);
    });

    test('建立的筆記 ID 應該是唯一的', () => {
      const note1 = types.createDefaultNote();
      const note2 = types.createDefaultNote();

      expect(note1.id).not.toBe(note2.id);
    });
  });

  describe('createDefaultAppSettings 方法', () => {
    test('應該建立預設應用程式設定', () => {
      const settings = types.createDefaultAppSettings();

      expect(settings).toEqual(
        expect.objectContaining({
          theme: 'auto',
          fontSize: 16,
          fontFamily: expect.any(String),
          autoSave: true,
          autoSaveInterval: 1000,
          windowState: expect.objectContaining({
            width: 1400,
            height: 900,
            x: 100,
            y: 100,
            maximized: false,
            fullscreen: false
          }),
          shortcuts: {},
          editor: expect.objectContaining({
            lineNumbers: true,
            wordWrap: true,
            tabSize: 2,
            insertSpaces: true,
            minimap: false,
            cursorStyle: 'line',
            highlightCurrentLine: true,
            renderWhitespace: false
          }),
          ui: expect.objectContaining({
            showToolbar: true,
            showSidebar: true,
            showStatusBar: true,
            sidebarPosition: 'left',
            sidebarWidth: 300,
            compactMode: false,
            language: 'zh-TW'
          })
        })
      );

      expect(types.isValidAppSettings(settings)).toBe(true);
    });

    test('應該允許覆寫屬性', () => {
      const overrides = {
        theme: 'dark',
        fontSize: 18,
        autoSave: false
      };

      const settings = types.createDefaultAppSettings(overrides);

      expect(settings.theme).toBe('dark');
      expect(settings.fontSize).toBe(18);
      expect(settings.autoSave).toBe(false);
      expect(types.isValidAppSettings(settings)).toBe(true);
    });
  });

  describe('generateId 方法', () => {
    test('應該產生字串 ID', () => {
      const id = types.generateId();

      expect(typeof id).toBe('string');
      expect(id.length).toBeGreaterThan(0);
    });

    test('應該產生唯一的 ID', () => {
      const ids = new Set();
      
      for (let i = 0; i < 100; i++) {
        const id = types.generateId();
        expect(ids.has(id)).toBe(false);
        ids.add(id);
      }
    });

    test('產生的 ID 應該只包含有效字元', () => {
      const id = types.generateId();
      const validPattern = /^[a-z0-9]+$/;

      expect(validPattern.test(id)).toBe(true);
    });
  });

  describe('資料結構完整性', () => {
    test('預設筆記應該包含所有必要欄位', () => {
      const note = types.createDefaultNote();
      const requiredFields = [
        'id', 'title', 'content', 'tags', 
        'createdAt', 'updatedAt', 'metadata'
      ];

      requiredFields.forEach(field => {
        expect(note).toHaveProperty(field);
      });
    });

    test('預設設定應該包含所有必要欄位', () => {
      const settings = types.createDefaultAppSettings();
      const requiredFields = [
        'theme', 'fontSize', 'fontFamily', 'autoSave', 
        'autoSaveInterval', 'windowState', 'shortcuts', 
        'editor', 'ui'
      ];

      requiredFields.forEach(field => {
        expect(settings).toHaveProperty(field);
      });
    });

    test('筆記元資料應該包含所有必要欄位', () => {
      const note = types.createDefaultNote();
      const requiredMetadataFields = [
        'wordCount', 'readingTime', 'lastCursorPosition',
        'characterCount', 'lineCount', 'extractedTags'
      ];

      requiredMetadataFields.forEach(field => {
        expect(note.metadata).toHaveProperty(field);
      });
    });
  });
});