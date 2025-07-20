/*
---
task_id: "2.1"
status: "Completed"
next_task: "2.2"
documentation_status: "Completed"
documentation_next_task: "2.2"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * 共用資料類型定義
 * 定義應用程式中使用的核心資料結構
 */

/**
 * 筆記資料結構
 * 代表單一筆記的完整資訊
 * 
 * @typedef {Object} Note
 * @property {string} id - 唯一識別符
 * @property {string} title - 筆記標題
 * @property {string} content - Markdown 內容
 * @property {string[]} tags - 標籤陣列
 * @property {string} createdAt - 建立時間 (ISO string)
 * @property {string} updatedAt - 更新時間 (ISO string)
 * @property {NoteMetadata} metadata - 筆記元資料
 */

/**
 * 筆記元資料結構
 * 包含筆記的統計和輔助資訊
 * 
 * @typedef {Object} NoteMetadata
 * @property {number} wordCount - 字數統計
 * @property {number} readingTime - 預估閱讀時間（分鐘）
 * @property {number} lastCursorPosition - 最後游標位置
 * @property {number} characterCount - 字元數統計
 * @property {number} lineCount - 行數統計
 * @property {string[]} extractedTags - 從內容提取的標籤
 */

/**
 * 應用程式設定結構
 * 儲存使用者偏好和應用程式狀態
 * 
 * @typedef {Object} AppSettings
 * @property {string} theme - 主題模式 ('light' | 'dark' | 'auto')
 * @property {number} fontSize - 字體大小（像素）
 * @property {string} fontFamily - 字體家族
 * @property {boolean} autoSave - 是否啟用自動儲存
 * @property {number} autoSaveInterval - 自動儲存間隔（毫秒）
 * @property {WindowState} windowState - 視窗狀態
 * @property {Object<string, string>} shortcuts - 快捷鍵配置
 * @property {EditorSettings} editor - 編輯器設定
 * @property {UISettings} ui - 使用者介面設定
 */

/**
 * 視窗狀態結構
 * 儲存主視窗的位置和大小資訊
 * 
 * @typedef {Object} WindowState
 * @property {number} width - 視窗寬度
 * @property {number} height - 視窗高度
 * @property {number} x - 視窗 X 座標
 * @property {number} y - 視窗 Y 座標
 * @property {boolean} maximized - 是否最大化
 * @property {boolean} fullscreen - 是否全螢幕
 */

/**
 * 編輯器設定結構
 * 編輯器相關的配置選項
 * 
 * @typedef {Object} EditorSettings
 * @property {boolean} lineNumbers - 是否顯示行號
 * @property {boolean} wordWrap - 是否啟用自動換行
 * @property {number} tabSize - Tab 大小（空格數）
 * @property {boolean} insertSpaces - 是否使用空格替代 Tab
 * @property {boolean} minimap - 是否顯示迷你地圖
 * @property {string} cursorStyle - 游標樣式 ('line' | 'block' | 'underline')
 * @property {boolean} highlightCurrentLine - 是否高亮當前行
 * @property {boolean} renderWhitespace - 是否顯示空白字元
 */

/**
 * 使用者介面設定結構
 * UI 相關的配置選項
 * 
 * @typedef {Object} UISettings
 * @property {boolean} showToolbar - 是否顯示工具列
 * @property {boolean} showSidebar - 是否顯示側邊欄
 * @property {boolean} showStatusBar - 是否顯示狀態列
 * @property {string} sidebarPosition - 側邊欄位置 ('left' | 'right')
 * @property {number} sidebarWidth - 側邊欄寬度
 * @property {boolean} compactMode - 是否啟用緊湊模式
 * @property {string} language - 介面語言 ('zh-TW' | 'en' | 'ja')
 */

/**
 * 編輯器狀態結構
 * 記錄編輯器的當前狀態
 * 
 * @typedef {Object} EditorState
 * @property {string|null} currentNoteId - 當前開啟的筆記 ID
 * @property {string} viewMode - 檢視模式 ('edit' | 'preview' | 'split')
 * @property {boolean} searchVisible - 搜尋框是否可見
 * @property {boolean} toolbarVisible - 工具列是否可見
 * @property {boolean} sidebarVisible - 側邊欄是否可見
 * @property {number} cursorPosition - 游標位置
 * @property {number} scrollTop - 滾動位置
 * @property {string} searchQuery - 當前搜尋查詢
 * @property {boolean} isModified - 是否有未儲存的變更
 */

/**
 * 搜尋結果結構
 * 搜尋功能的結果資訊
 * 
 * @typedef {Object} SearchResult
 * @property {string} noteId - 筆記 ID
 * @property {string} title - 筆記標題
 * @property {SearchMatch[]} matches - 匹配結果陣列
 * @property {number} totalMatches - 總匹配數
 */

/**
 * 搜尋匹配結構
 * 單一搜尋匹配的詳細資訊
 * 
 * @typedef {Object} SearchMatch
 * @property {number} line - 行號（從 0 開始）
 * @property {number} column - 列號（從 0 開始）
 * @property {number} start - 匹配開始位置
 * @property {number} end - 匹配結束位置
 * @property {string} text - 匹配的文字
 * @property {string} context - 匹配的上下文
 */

/**
 * 檔案匯出選項結構
 * 匯出功能的配置選項
 * 
 * @typedef {Object} ExportOptions
 * @property {string} format - 匯出格式 ('markdown' | 'html' | 'pdf' | 'docx')
 * @property {boolean} includeMetadata - 是否包含元資料
 * @property {boolean} includeTableOfContents - 是否包含目錄
 * @property {string} cssTheme - CSS 主題（HTML/PDF 匯出用）
 * @property {Object} pdfOptions - PDF 特定選項
 * @property {string} outputPath - 輸出路徑
 */

/**
 * 錯誤資訊結構
 * 統一的錯誤處理格式
 * 
 * @typedef {Object} AppError
 * @property {string} code - 錯誤代碼
 * @property {string} message - 錯誤訊息
 * @property {string} details - 詳細描述
 * @property {string} timestamp - 發生時間
 * @property {string} source - 錯誤來源
 * @property {boolean} recoverable - 是否可恢復
 */

/**
 * 備份資訊結構
 * 備份功能相關的資訊
 * 
 * @typedef {Object} BackupInfo
 * @property {string} id - 備份 ID
 * @property {string} timestamp - 備份時間
 * @property {number} noteCount - 筆記數量
 * @property {number} totalSize - 總大小（位元組）
 * @property {string} path - 備份檔案路徑
 * @property {boolean} automatic - 是否為自動備份
 * @property {string} description - 備份描述
 */

// 私有函式，產生唯一 ID
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

// 匯出類型定義供其他模組使用
module.exports = {
  // 類型檢查輔助函式
  
  /**
   * 檢查物件是否符合 Note 結構
   * @param {any} obj - 要檢查的物件
   * @returns {boolean} 是否符合 Note 結構
   */
  isValidNote(obj) {
    if (!obj || typeof obj !== 'object') return false;
    
    const requiredFields = ['id', 'title', 'content', 'tags', 'createdAt', 'updatedAt', 'metadata'];
    return requiredFields.every(field => obj.hasOwnProperty(field)) &&
           typeof obj.id === 'string' &&
           typeof obj.title === 'string' &&
           typeof obj.content === 'string' &&
           Array.isArray(obj.tags) &&
           typeof obj.createdAt === 'string' &&
           typeof obj.updatedAt === 'string' &&
           module.exports.isValidNoteMetadata(obj.metadata);
  },

  /**
   * 檢查物件是否符合 NoteMetadata 結構
   * @param {any} obj - 要檢查的物件
   * @returns {boolean} 是否符合 NoteMetadata 結構
   */
  isValidNoteMetadata(obj) {
    if (!obj || typeof obj !== 'object') return false;
    
    return typeof obj.wordCount === 'number' &&
           typeof obj.readingTime === 'number' &&
           typeof obj.lastCursorPosition === 'number';
  },

  /**
   * 檢查物件是否符合 AppSettings 結構
   * @param {any} obj - 要檢查的物件
   * @returns {boolean} 是否符合 AppSettings 結構
   */
  isValidAppSettings(obj) {
    if (!obj || typeof obj !== 'object') return false;
    
    const validThemes = ['light', 'dark', 'auto'];
    return validThemes.includes(obj.theme) &&
           typeof obj.fontSize === 'number' &&
           typeof obj.fontFamily === 'string' &&
           typeof obj.autoSave === 'boolean' &&
           typeof obj.autoSaveInterval === 'number';
  },

  /**
   * 建立預設的 Note 物件
   * @param {Partial<Note>} overrides - 覆寫的屬性
   * @returns {Note} 新的 Note 物件
   */
  createDefaultNote(overrides = {}) {
    const now = new Date().toISOString();
    return {
      id: generateId(),
      title: '無標題筆記',
      content: '',
      tags: [],
      createdAt: now,
      updatedAt: now,
      metadata: {
        wordCount: 0,
        readingTime: 0,
        lastCursorPosition: 0,
        characterCount: 0,
        lineCount: 1,
        extractedTags: []
      },
      ...overrides
    };
  },

  /**
   * 建立預設的 AppSettings 物件
   * @param {Partial<AppSettings>} overrides - 覆寫的屬性
   * @returns {AppSettings} 新的 AppSettings 物件
   */
  createDefaultAppSettings(overrides = {}) {
    return {
      theme: 'auto',
      fontSize: 16,
      fontFamily: 'SF Mono, Monaco, Inconsolata, Fira Code, monospace',
      autoSave: true,
      autoSaveInterval: 1000,
      windowState: {
        width: 1400,
        height: 900,
        x: 100,
        y: 100,
        maximized: false,
        fullscreen: false
      },
      shortcuts: {},
      editor: {
        lineNumbers: true,
        wordWrap: true,
        tabSize: 2,
        insertSpaces: true,
        minimap: false,
        cursorStyle: 'line',
        highlightCurrentLine: true,
        renderWhitespace: false
      },
      ui: {
        showToolbar: true,
        showSidebar: true,
        showStatusBar: true,
        sidebarPosition: 'left',
        sidebarWidth: 300,
        compactMode: false,
        language: 'zh-TW'
      },
      ...overrides
    };
  },

  /**
   * 產生唯一 ID
   * @returns {string} 唯一識別符
   */
  generateId() {
    return generateId();
  }
};