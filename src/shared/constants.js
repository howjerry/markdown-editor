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
 * 應用程式常數定義
 * 集中管理所有常數，確保一致性和易於維護
 */

// 應用程式基本資訊
const APP_INFO = {
  NAME: 'Markdown Editor',
  VERSION: '1.0.0',
  DESCRIPTION: '極簡 Markdown 筆記編輯器桌面版',
  AUTHOR: 'Markdown Editor Team',
  HOMEPAGE: 'https://github.com/username/markdown-editor-desktop'
};

// 檔案和目錄路徑
const PATHS = {
  // 使用者資料目錄
  USER_DATA_DIR: 'MarkdownEditor',
  
  // 子目錄
  CONFIG_DIR: 'config',
  NOTES_DIR: 'notes',
  BACKUPS_DIR: 'backups',
  EXPORTS_DIR: 'exports',
  TEMP_DIR: 'temp',
  
  // 設定檔案
  SETTINGS_FILE: 'settings.json',
  WINDOW_STATE_FILE: 'window-state.json',
  NOTES_INDEX_FILE: 'index.json',
  
  // 備份檔案格式
  BACKUP_FILE_PREFIX: 'backup-',
  BACKUP_FILE_EXTENSION: '.zip'
};

// 視窗設定常數
const WINDOW_CONFIG = {
  // 預設尺寸
  DEFAULT_WIDTH: 1400,
  DEFAULT_HEIGHT: 900,
  
  // 最小尺寸
  MIN_WIDTH: 800,
  MIN_HEIGHT: 600,
  
  // 最大尺寸（相對於螢幕）
  MAX_WIDTH_RATIO: 0.9,
  MAX_HEIGHT_RATIO: 0.9,
  
  // 標題列樣式
  TITLE_BAR_STYLE: {
    DARWIN: 'hiddenInset',
    DEFAULT: 'default'
  }
};

// 編輯器設定常數
const EDITOR_CONFIG = {
  // 預設字體
  DEFAULT_FONT_FAMILY: 'SF Mono, Monaco, Inconsolata, Fira Code, monospace',
  DEFAULT_FONT_SIZE: 16,
  
  // 字體大小範圍
  MIN_FONT_SIZE: 10,
  MAX_FONT_SIZE: 32,
  
  // Tab 設定
  DEFAULT_TAB_SIZE: 2,
  MIN_TAB_SIZE: 1,
  MAX_TAB_SIZE: 8,
  
  // 自動儲存設定
  AUTO_SAVE_INTERVAL: 1000, // 毫秒
  MIN_AUTO_SAVE_INTERVAL: 500,
  MAX_AUTO_SAVE_INTERVAL: 30000,
  
  // 游標樣式
  CURSOR_STYLES: ['line', 'block', 'underline'],
  
  // 檢視模式
  VIEW_MODES: ['edit', 'preview', 'split']
};

// Markdown 設定常數
const MARKDOWN_CONFIG = {
  // 解析選項
  DEFAULT_BREAKS: true,
  DEFAULT_GFM: true,
  DEFAULT_SANITIZE: false,
  DEFAULT_SMART_LISTS: true,
  DEFAULT_SMARTYPANTS: false,
  DEFAULT_XHTML: false,
  DEFAULT_HEADER_IDS: true,
  DEFAULT_MANGLE: false,
  DEFAULT_PEDANTIC: false,
  
  // 語法高亮選項
  DEFAULT_HIGHLIGHT: true,
  DEFAULT_THEME: 'default',
  DEFAULT_LINE_NUMBERS: false,
  
  // 功能開關
  ENABLE_TABLES: true,
  ENABLE_TASK_LISTS: true,
  ENABLE_MATH: false,
  ENABLE_MERMAID: false,
  
  // 快取設定
  PARSE_CACHE_SIZE: 50,
  HIGHLIGHT_CACHE_SIZE: 100,
  
  // 支援的程式語言
  SUPPORTED_LANGUAGES: [
    'javascript', 'typescript', 'jsx', 'tsx',
    'python', 'java', 'csharp', 'cpp', 'c',
    'go', 'rust', 'php', 'ruby', 'swift', 'kotlin',
    'css', 'scss', 'html', 'xml', 'json', 'yaml',
    'markdown', 'bash', 'sql'
  ],
  
  // CSS 類別
  CSS_CLASSES: {
    CODE_BLOCK: 'code-block',
    INLINE_CODE: 'inline-code',
    MARKDOWN_LINK: 'markdown-link',
    MARKDOWN_IMAGE: 'markdown-image',
    MARKDOWN_TABLE: 'markdown-table',
    TABLE_WRAPPER: 'table-wrapper',
    TASK_LIST_ITEM: 'task-list-item',
    TASK_CHECKBOX: 'task-checkbox',
    MARKDOWN_BLOCKQUOTE: 'markdown-blockquote',
    MARKDOWN_HR: 'markdown-hr',
    MARKDOWN_ERROR: 'markdown-error',
    BROKEN_IMAGE: 'broken-image',
    HEADING_PREFIX: 'heading-',
    MD_HEADING: 'md-heading',
    MD_HEADING_TEXT: 'md-heading-text',
    MD_BOLD: 'md-bold',
    MD_BOLD_MARKER: 'md-bold-marker',
    MD_ITALIC: 'md-italic',
    MD_ITALIC_MARKER: 'md-italic-marker',
    MD_INLINE_CODE: 'md-inline-code',
    MD_CODE_MARKER: 'md-code-marker'
  }
};

// 主題設定常數
const THEME_CONFIG = {
  // 可用主題
  THEMES: ['light', 'dark', 'auto', 'minimal'],
  
  // 預設主題
  DEFAULT_THEME: 'auto',
  
  // CSS 變數
  CSS_VARIABLES: {
    PRIMARY_COLOR: '--primary-color',
    BACKGROUND_COLOR: '--background-color',
    TEXT_COLOR: '--text-color',
    BORDER_COLOR: '--border-color',
    ACCENT_COLOR: '--accent-color'
  }
};

// 語言設定常數
const LANGUAGE_CONFIG = {
  // 支援的語言
  SUPPORTED_LANGUAGES: ['zh-TW', 'zh-CN', 'en', 'ja'],
  
  // 預設語言
  DEFAULT_LANGUAGE: 'zh-TW',
  
  // 語言名稱對應
  LANGUAGE_NAMES: {
    'zh-TW': '繁體中文',
    'zh-CN': '简体中文',
    'en': 'English',
    'ja': '日本語'
  }
};

// 檔案操作常數
const FILE_CONFIG = {
  // 支援的檔案格式
  SUPPORTED_FORMATS: {
    IMPORT: ['.md', '.txt'],
    EXPORT: ['.md', '.html', '.pdf', '.docx']
  },
  
  // 檔案大小限制
  MAX_FILE_SIZE: 50 * 1024 * 1024, // 50MB
  MAX_NOTE_SIZE: 10 * 1024 * 1024, // 10MB
  
  // 檔案編碼
  DEFAULT_ENCODING: 'utf8',
  
  // MIME 類型
  MIME_TYPES: {
    MARKDOWN: 'text/markdown',
    HTML: 'text/html',
    PDF: 'application/pdf',
    JSON: 'application/json'
  }
};

// 搜尋設定常數
const SEARCH_CONFIG = {
  // 搜尋選項
  OPTIONS: {
    CASE_SENSITIVE: 'caseSensitive',
    WHOLE_WORD: 'wholeWord',
    REGEX: 'regex'
  },
  
  // 搜尋結果限制
  MAX_RESULTS: 1000,
  MAX_MATCHES_PER_NOTE: 100,
  
  // 搜尋高亮樣式
  HIGHLIGHT_CLASS: 'search-highlight',
  CURRENT_MATCH_CLASS: 'search-current',
  
  // 搜尋引擎配置
  MIN_SEARCH_LENGTH: 2,
  DEBOUNCE_DELAY: 300,
  CACHE_SIZE: 100,
  
  // 停用詞列表
  STOP_WORDS: [
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from',
    'has', 'he', 'in', 'is', 'it', 'its', 'of', 'on', 'that', 'the',
    'to', 'was', 'will', 'with', 'you', 'your',
    '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一',
    '為', '上', '也', '很', '到', '說', '要', '去', '你', '會', '著', '沒',
    '看', '好', '自', '己', '個', '裡', '過', '來', '對', '可', '能', '下'
  ],
  
  // 匹配模式
  MATCH_MODES: {
    EXACT: 'exact',
    FUZZY: 'fuzzy',
    REGEX: 'regex'
  },
  
  // 排序方式
  SORT_OPTIONS: {
    RELEVANCE: 'relevance',
    DATE: 'date',
    TITLE: 'title'
  }
};

// 標籤設定常數
const TAG_CONFIG = {
  // 標籤格式
  TAG_PATTERN: /#([\w\u4e00-\u9fa5]+)/g,
  TAG_PREFIX: '#',
  
  // 標籤限制
  MAX_TAG_LENGTH: 50,
  MAX_TAGS_PER_NOTE: 20,
  
  // 保留標籤
  RESERVED_TAGS: ['inbox', 'archive', 'trash', 'favorite']
};

// 備份設定常數
const BACKUP_CONFIG = {
  // 自動備份間隔
  AUTO_BACKUP_INTERVAL: 24 * 60 * 60 * 1000, // 24 小時
  
  // 備份保留數量
  MAX_AUTO_BACKUPS: 7,
  MAX_MANUAL_BACKUPS: 30,
  
  // 備份檔案格式
  BACKUP_FORMAT: 'zip',
  
  // 備份類型
  BACKUP_TYPES: {
    AUTO: 'automatic',
    MANUAL: 'manual',
    EXPORT: 'export'
  }
};

// 效能設定常數
const PERFORMANCE_CONFIG = {
  // 虛擬化設定
  VIRTUAL_LIST_ITEM_HEIGHT: 60,
  VIRTUAL_LIST_BUFFER_SIZE: 10,
  
  // 防抖延遲
  DEBOUNCE_DELAYS: {
    SEARCH: 300,
    AUTO_SAVE: 1000,
    WINDOW_RESIZE: 100,
    INPUT: 150
  },
  
  // 快取設定
  SEARCH_CACHE_SIZE: 100,
  
  // 記憶體限制
  MAX_MEMORY_USAGE: 512 * 1024 * 1024, // 512MB
  
  // 渲染設定
  MAX_RENDERED_NOTES: 50,
  PREVIEW_UPDATE_DELAY: 300
};

// 快捷鍵設定常數
const SHORTCUTS_CONFIG = {
  // 預設快捷鍵
  DEFAULT_SHORTCUTS: {
    // 檔案操作
    NEW_NOTE: 'CmdOrCtrl+N',
    OPEN_NOTE: 'CmdOrCtrl+O',
    SAVE_NOTE: 'CmdOrCtrl+S',
    EXPORT_NOTE: 'CmdOrCtrl+E',
    
    // 編輯操作
    UNDO: 'CmdOrCtrl+Z',
    REDO: 'CmdOrCtrl+Y',
    CUT: 'CmdOrCtrl+X',
    COPY: 'CmdOrCtrl+C',
    PASTE: 'CmdOrCtrl+V',
    SELECT_ALL: 'CmdOrCtrl+A',
    
    // 格式化
    BOLD: 'CmdOrCtrl+B',
    ITALIC: 'CmdOrCtrl+I',
    STRIKETHROUGH: 'CmdOrCtrl+Shift+S',
    CODE: 'CmdOrCtrl+`',
    LINK: 'CmdOrCtrl+K',
    
    // 檢視
    TOGGLE_PREVIEW: 'CmdOrCtrl+P',
    TOGGLE_SIDEBAR: 'CmdOrCtrl+\\',
    ZOOM_IN: 'CmdOrCtrl+Plus',
    ZOOM_OUT: 'CmdOrCtrl+-',
    ZOOM_RESET: 'CmdOrCtrl+0',
    
    // 搜尋
    FIND: 'CmdOrCtrl+F',
    FIND_NEXT: 'F3',
    FIND_PREVIOUS: 'Shift+F3',
    REPLACE: 'CmdOrCtrl+H',
    
    // 應用程式
    MINIMIZE: 'CmdOrCtrl+M',
    CLOSE: 'CmdOrCtrl+W',
    QUIT: 'CmdOrCtrl+Q',
    PREFERENCES: 'CmdOrCtrl+,'
  },
  
  // 修飾鍵
  MODIFIERS: ['Ctrl', 'Cmd', 'Alt', 'Shift'],
  
  // 特殊鍵
  SPECIAL_KEYS: ['Tab', 'Enter', 'Escape', 'Space', 'Backspace', 'Delete']
};

// 錯誤代碼常數
const ERROR_CODES = {
  // 一般錯誤
  GENERAL: {
    UNKNOWN: 'UNKNOWN_ERROR',
    INVALID_INPUT: 'INVALID_INPUT',
    PERMISSION_DENIED: 'PERMISSION_DENIED'
  },
  
  // 檔案系統錯誤
  FILE_SYSTEM: {
    FILE_NOT_FOUND: 'FILE_NOT_FOUND',
    FILE_READ_ERROR: 'FILE_READ_ERROR',
    FILE_WRITE_ERROR: 'FILE_WRITE_ERROR',
    DISK_FULL: 'DISK_FULL',
    ACCESS_DENIED: 'ACCESS_DENIED'
  },
  
  // 資料錯誤
  DATA: {
    INVALID_FORMAT: 'INVALID_DATA_FORMAT',
    CORRUPTED_DATA: 'CORRUPTED_DATA',
    MIGRATION_FAILED: 'DATA_MIGRATION_FAILED'
  },
  
  // 網路錯誤
  NETWORK: {
    CONNECTION_FAILED: 'NETWORK_CONNECTION_FAILED',
    TIMEOUT: 'NETWORK_TIMEOUT',
    INVALID_URL: 'INVALID_URL'
  },
  
  // 搜尋錯誤
  SEARCH: {
    INDEX_ERROR: 'SEARCH_INDEX_ERROR',
    SEARCH_FAILED: 'SEARCH_FAILED',
    INVALID_QUERY: 'INVALID_SEARCH_QUERY'
  }
};

// 事件名稱常數
const EVENTS = {
  // 應用程式事件
  APP: {
    READY: 'app:ready',
    QUIT: 'app:quit',
    ACTIVATE: 'app:activate'
  },
  
  // 視窗事件
  WINDOW: {
    CREATED: 'window:created',
    CLOSED: 'window:closed',
    MINIMIZED: 'window:minimized',
    MAXIMIZED: 'window:maximized',
    RESTORED: 'window:restored'
  },
  
  // 筆記事件
  NOTE: {
    CREATED: 'note:created',
    UPDATED: 'note:updated',
    DELETED: 'note:deleted',
    OPENED: 'note:opened',
    CLOSED: 'note:closed'
  },
  
  // 編輯器事件
  EDITOR: {
    READY: 'editor:ready',
    CONTENT_CHANGED: 'editor:content-changed',
    CURSOR_MOVED: 'editor:cursor-moved',
    SELECTION_CHANGED: 'editor:selection-changed',
    SCROLL: 'editor:scroll',
    SEARCH_RESULTS: 'editor:search-results',
    SEARCH_NAVIGATE: 'editor:search-navigate',
    UNDO: 'editor:undo',
    REDO: 'editor:redo',
    STATISTICS_UPDATED: 'editor:statistics-updated',
    PREVIEW_UPDATED: 'editor:preview-updated',
    PREVIEW_RENDERED: 'editor:preview-rendered',
    SYNC_SCROLL: 'editor:sync-scroll',
    ERROR: 'editor:error',
    // 工具列事件
    BUTTON_CLICKED: 'editor:button-clicked',
    SHORTCUT_USED: 'editor:shortcut-used',
    TOOLBAR_SHOWN: 'editor:toolbar-shown',
    TOOLBAR_HIDDEN: 'editor:toolbar-hidden',
    THEME_CHANGED: 'editor:theme-changed',
    BUTTON_ADDED: 'editor:button-added',
    BUTTON_REMOVED: 'editor:button-removed',
    SHORTCUT_REGISTERED: 'editor:shortcut-registered',
    SHORTCUT_UNREGISTERED: 'editor:shortcut-unregistered',
    SHORTCUTS_TOGGLED: 'editor:shortcuts-toggled',
    BREAKPOINT_CHANGED: 'editor:breakpoint-changed',
    CONTENT_SAVED: 'editor:content-saved',
    VERSION_CREATED: 'editor:version-created',
    VERSION_RESTORED: 'editor:version-restored',
    VERSION_DELETED: 'editor:version-deleted',
    CONFLICT_DETECTED: 'editor:conflict-detected',
    CONFLICT_RESOLUTION_NEEDED: 'editor:conflict-resolution-needed',
    EXTERNAL_CHANGE_DETECTED: 'editor:external-change-detected'
  },
  
  // UI 事件
  UI: {
    THEME_CHANGED: 'ui:theme-changed',
    BREAKPOINT_CHANGED: 'ui:breakpoint-changed',
    SIDEBAR_TOGGLED: 'ui:sidebar-toggled',
    TOOLBAR_TOGGLED: 'ui:toolbar-toggled',
    ZEN_MODE_TOGGLED: 'ui:zen-mode-toggled',
    ANIMATION_TOGGLED: 'ui:animation-toggled',
    MODAL_OPENED: 'ui:modal-opened',
    MODAL_CLOSED: 'ui:modal-closed',
    LOADING_STATE_CHANGED: 'ui:loading-state-changed'
  },
  
  // 設定事件
  SETTINGS: {
    INITIALIZED: 'settings:initialized',
    CHANGED: 'settings:changed',
    BULK_CHANGED: 'settings:bulk-changed',
    RESET: 'settings:reset',
    IMPORTED: 'settings:imported',
    EXPORTED: 'settings:exported'
  }
};

// 日誌設定常數
const LOG_CONFIG = {
  // 日誌等級
  LEVELS: {
    ERROR: 'error',
    WARN: 'warn',
    INFO: 'info',
    DEBUG: 'debug'
  },
  
  // 預設日誌等級
  DEFAULT_LEVEL: 'info',
  
  // 日誌檔案大小限制
  MAX_LOG_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  MAX_LOG_FILES: 5,
  
  // 日誌格式
  TIMESTAMP_FORMAT: 'YYYY-MM-DD HH:mm:ss'
};

// 版本配置
const VERSION_CONFIG = {
  CURRENT_VERSION: '1.0.0',
  SUPPORTED_VERSIONS: ['0.9.0', '1.0.0'],
  MINIMUM_VERSION: '0.9.0',
  VERSION_FILE: 'version.json'
};

// 資料遷移配置
const MIGRATION_CONFIG = {
  // 遷移策略
  STRATEGIES: {
    NONE: 'none',
    VERSION_UPDATE: 'version_update',
    FULL_MIGRATION: 'full_migration',
    MERGE_MIGRATION: 'merge_migration'
  },
  
  // 遷移步驟
  STEPS: {
    CHECK_VERSION: 'check_version',
    BACKUP_DATA: 'backup_data',
    MIGRATE_SETTINGS: 'migrate_settings',
    MIGRATE_NOTES: 'migrate_notes',
    VERIFY_DATA: 'verify_data',
    CLEANUP: 'cleanup',
    UPDATE_VERSION: 'update_version'
  },
  
  // 估計時間（毫秒）
  ESTIMATED_TIME: {
    NONE: 0,
    VERSION_UPDATE: 5000,
    FULL_MIGRATION: 30000,
    MERGE_MIGRATION: 45000
  },
  
  // 關鍵步驟
  CRITICAL_STEPS: ['check_version', 'backup_data', 'migrate_notes'],
  
  // 備份配置
  BACKUP_DIR: 'migration_backup',
  LEGACY_DATA_FILE: 'legacy_data.json'
};

// 工具列配置
const TOOLBAR_CONFIG = {
  DEFAULT_POSITION: 'top',
  POSITIONS: ['top', 'bottom', 'floating'],
  BUTTON_SIZE: {
    SMALL: 24,
    MEDIUM: 32,
    LARGE: 40
  },
  THEMES: ['default', 'dark', 'light'],
  BREAKPOINTS: {
    MOBILE: 768,
    TABLET: 1024,
    DESKTOP: 1025
  },
  BUTTON_GROUPS: ['file', 'edit', 'format', 'insert', 'view', 'tools'],
  DEFAULT_HIDDEN_ON_MOBILE: ['format']
};

// 鍵盤配置
const KEYBOARD_CONFIG = {
  MODIFIER_KEYS: ['ctrl', 'shift', 'alt', 'meta'],
  SPECIAL_KEYS: {
    ENTER: 'Enter',
    ESCAPE: 'Escape',
    TAB: 'Tab',
    SPACE: 'Space',
    DELETE: 'Delete',
    BACKSPACE: 'Backspace',
    F1: 'F1',
    F2: 'F2',
    F3: 'F3',
    F4: 'F4',
    F5: 'F5',
    F6: 'F6',
    F7: 'F7',
    F8: 'F8',
    F9: 'F9',
    F10: 'F10',
    F11: 'F11',
    F12: 'F12'
  },
  NORMALIZATION_MAP: {
    'CommandOrControl': 'ctrl',
    'CmdOrCtrl': 'ctrl',
    'Command': 'meta',
    'Cmd': 'meta',
    'Control': 'ctrl',
    'Ctrl': 'ctrl',
    'Option': 'alt',
    'Alt': 'alt',
    'Shift': 'shift'
  }
};

// 匯出所有常數
module.exports = {
  APP_INFO,
  PATHS,
  WINDOW_CONFIG,
  EDITOR_CONFIG,
  MARKDOWN_CONFIG,
  THEME_CONFIG,
  LANGUAGE_CONFIG,
  FILE_CONFIG,
  SEARCH_CONFIG,
  TAG_CONFIG,
  BACKUP_CONFIG,
  PERFORMANCE_CONFIG,
  SHORTCUTS_CONFIG,
  TOOLBAR_CONFIG,
  KEYBOARD_CONFIG,
  ERROR_CODES,
  EVENTS,
  LOG_CONFIG,
  VERSION_CONFIG,
  MIGRATION_CONFIG
};