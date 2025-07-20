# Markdown 編輯器桌面版重構設計文件

## 概述

本設計文件詳述將現有單一 HTML 檔案 Markdown 編輯器重構為跨平台桌面應用程式的技術架構。設計重點在於保持現有功能完整性的同時，建立可擴展的模組化架構，提升開發者體驗並增加桌面環境的原生功能。

### 設計目標
- 完全保留現有 UI/UX 體驗
- 建立可維護的模組化程式碼結構
- 提供穩定的本地檔案儲存機制
- 支援跨平台部署和自動更新
- 建立完整的開發工作流程

## 架構設計

### 整體架構圖

```mermaid
graph TB
    subgraph "桌面應用程式層"
        A[Electron Main Process] --> B[系統托盤]
        A --> C[選單系統]
        A --> D[檔案系統管理]
        A --> E[自動更新器]
    end
    
    subgraph "渲染程序層"
        F[Renderer Process] --> G[Vue.js/原生 JS 應用]
        G --> H[編輯器模組]
        G --> I[筆記管理模組]
        G --> J[UI 組件模組]
        G --> K[主題系統]
    end
    
    subgraph "核心模組層"
        L[資料存取層] --> M[檔案 I/O 管理]
        L --> N[資料轉換器]
        L --> O[備份管理]
        P[設定管理] --> Q[使用者偏好設定]
        P --> R[應用程式狀態]
    end
    
    subgraph "外部依賴"
        S[Marked.js]
        T[Prism.js]
        U[Lucide Icons]
    end
    
    F --> L
    F --> P
    H --> S
    H --> T
    J --> U
    A -.-> F
```

### 專案結構

```
markdown-editor-desktop/
├── package.json
├── electron.config.js
├── vite.config.js
├── .eslintrc.js
├── jest.config.js
├── README.md
├── src/
│   ├── main/                 # Electron 主程序
│   │   ├── index.js          # 主程序入口
│   │   ├── menu.js           # 應用程式選單
│   │   ├── tray.js           # 系統托盤
│   │   ├── updater.js        # 自動更新
│   │   └── windows/          # 視窗管理
│   │       └── main-window.js
│   ├── renderer/             # 渲染程序 (前端)
│   │   ├── index.html        # 主 HTML
│   │   ├── main.js           # 前端入口
│   │   ├── styles/           # 樣式檔案
│   │   │   ├── main.css
│   │   │   ├── components/
│   │   │   └── themes/
│   │   ├── modules/          # 功能模組
│   │   │   ├── editor/       # 編輯器模組
│   │   │   ├── notes/        # 筆記管理模組
│   │   │   ├── ui/           # UI 組件模組
│   │   │   └── storage/      # 儲存模組
│   │   └── utils/            # 工具函式
│   └── shared/               # 共用代碼
│       ├── constants.js
│       ├── types.js
│       └── utils.js
├── assets/                   # 靜態資源
│   ├── icons/
│   └── fonts/
├── dist/                     # 建置輸出
├── tests/                    # 測試檔案
│   ├── unit/
│   ├── integration/
│   └── e2e/
└── build/                    # 打包設定
    ├── icons/
    └── installer/
```

## 組件與介面設計

### 主要組件架構

#### 1. Electron 主程序組件

**MainWindow 類別**
```javascript
class MainWindow {
  constructor(options = {}) {
    this.window = null;
    this.options = {
      width: 1400,
      height: 900,
      minWidth: 800,
      minHeight: 600,
      ...options
    };
  }
  
  create() { /* 建立主視窗 */ }
  
  setupEventHandlers() { /* 設定事件處理 */ }
  
  handleClose() { /* 處理關閉事件 */ }
}
```

**TrayManager 類別**
```javascript
class TrayManager {
  constructor(mainWindow) {
    this.tray = null;
    this.mainWindow = mainWindow;
  }
  
  create() { /* 建立系統托盤 */ }
  
  buildContextMenu() { /* 建立右鍵選單 */ }
}
```

#### 2. 渲染程序組件

**NoteManager 模組**
```javascript
class NoteManager {
  constructor(storage) {
    this.storage = storage;
    this.notes = new Map();
    this.currentNote = null;
  }
  
  async loadNotes() { /* 載入筆記 */ }
  
  async createNote(title, content) { /* 建立筆記 */ }
  
  async updateNote(id, data) { /* 更新筆記 */ }
  
  async deleteNote(id) { /* 刪除筆記 */ }
  
  searchNotes(query) { /* 搜尋筆記 */ }
}
```

**MarkdownEditor 模組**
```javascript
class MarkdownEditor {
  constructor(container, options = {}) {
    this.container = container;
    this.textarea = null;
    this.preview = null;
    this.options = options;
    this.history = new EditHistory();
  }
  
  init() { /* 初始化編輯器 */ }
  
  setValue(content) { /* 設定內容 */ }
  
  getValue() { /* 獲取內容 */ }
  
  insertFormat(before, after) { /* 插入格式 */ }
  
  updatePreview() { /* 更新預覽 */ }
}
```

**StorageManager 模組**
```javascript
class StorageManager {
  constructor() {
    this.dataDir = this.getDataDirectory();
    this.notesDir = path.join(this.dataDir, 'notes');
  }
  
  async initializeStorage() { /* 初始化儲存 */ }
  
  async saveNote(note) { /* 儲存筆記 */ }
  
  async loadNote(id) { /* 載入筆記 */ }
  
  async loadAllNotes() { /* 載入所有筆記 */ }
  
  async migrateFromLocalStorage() { /* 從 LocalStorage 遷移 */ }
}
```

### API 介面設計

#### Electron IPC 通信介面

```javascript
// 主程序 → 渲染程序
const mainToRenderer = {
  'app-ready': () => void,
  'show-window': () => void,
  'hide-window': () => void,
  'note-saved': (noteId: string) => void,
  'note-error': (error: Error) => void
};

// 渲染程序 → 主程序
const rendererToMain = {
  'save-note': (note: Note) => Promise<boolean>,
  'load-notes': () => Promise<Note[]>,
  'export-note': (noteId: string, format: string) => Promise<string>,
  'show-save-dialog': (options: SaveDialogOptions) => Promise<string>,
  'minimize-to-tray': () => void,
  'quit-app': () => void
};
```

## 資料模型設計

### 核心資料結構

```javascript
// 筆記資料結構
interface Note {
  id: string;                    // 唯一識別符
  title: string;                 // 筆記標題
  content: string;               // Markdown 內容
  tags: string[];                // 標籤陣列
  createdAt: string;             // 建立時間 (ISO string)
  updatedAt: string;             // 更新時間 (ISO string)
  metadata: {                    // 元資料
    wordCount: number;
    readingTime: number;
    lastCursorPosition: number;
  };
}

// 應用程式設定
interface AppSettings {
  theme: 'light' | 'dark' | 'auto';
  fontSize: number;
  fontFamily: string;
  autoSave: boolean;
  autoSaveInterval: number;       // 毫秒
  windowState: {
    width: number;
    height: number;
    x: number;
    y: number;
    maximized: boolean;
  };
  shortcuts: Record<string, string>;
}

// 編輯器狀態
interface EditorState {
  currentNoteId: string | null;
  viewMode: 'edit' | 'preview' | 'split';
  searchVisible: boolean;
  toolbarVisible: boolean;
  sidebarVisible: boolean;
}
```

### 檔案儲存結構

```
用戶文件目錄/MarkdownEditor/
├── config/
│   ├── settings.json         # 應用程式設定
│   └── window-state.json     # 視窗狀態
├── notes/
│   ├── {note-id}.json        # 筆記檔案
│   └── index.json            # 筆記索引
├── backups/                  # 自動備份
│   └── {timestamp}/
└── exports/                  # 匯出檔案暫存
```

## 錯誤處理策略

### 錯誤類型分類

1. **檔案系統錯誤**
   - 權限不足
   - 磁碟空間不足
   - 檔案損毀

2. **應用程式錯誤**
   - 記憶體不足
   - 渲染錯誤
   - IPC 通信失敗

3. **使用者輸入錯誤**
   - 無效的 Markdown 語法
   - 檔案格式不支援

### 錯誤處理機制

```javascript
class ErrorHandler {
  static handleFileSystemError(error, context) {
    const errorInfo = {
      type: 'filesystem',
      message: error.message,
      context,
      timestamp: new Date().toISOString(),
      stack: error.stack
    };
    
    // 記錄錯誤
    logger.error(errorInfo);
    
    // 顯示用戶友好的錯誤訊息
    this.showUserError(this.getLocalizedMessage(error.code));
    
    // 嘗試恢復
    this.attemptRecovery(error, context);
  }
  
  static attemptRecovery(error, context) {
    switch (error.code) {
      case 'ENOENT':
        return this.createMissingDirectory(context.path);
      case 'EACCES':
        return this.requestPermissions(context.path);
      default:
        return this.fallbackToTempStorage();
    }
  }
}
```

### 資料備份與恢復

```javascript
class BackupManager {
  constructor(storage) {
    this.storage = storage;
    this.backupInterval = 5 * 60 * 1000; // 5 分鐘
  }
  
  startAutoBackup() {
    setInterval(() => {
      this.createBackup();
    }, this.backupInterval);
  }
  
  async createBackup() {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(this.storage.backupDir, timestamp);
    
    try {
      await this.storage.copyNotesToBackup(backupPath);
      await this.cleanOldBackups();
    } catch (error) {
      ErrorHandler.handleFileSystemError(error, { action: 'backup' });
    }
  }
}
```

## 測試策略

### 測試架構

```mermaid
graph TD
    A[測試策略] --> B[單元測試]
    A --> C[整合測試]
    A --> D[端對端測試]
    
    B --> B1[模組功能測試]
    B --> B2[工具函式測試]
    B --> B3[錯誤處理測試]
    
    C --> C1[IPC 通信測試]
    C --> C2[檔案系統操作測試]
    C --> C3[資料遷移測試]
    
    D --> D1[使用者工作流程測試]
    D --> D2[跨平台相容性測試]
    D --> D3[效能測試]
```

### 測試實作

**單元測試範例 (Jest)**
```javascript
// tests/unit/note-manager.test.js
describe('NoteManager', () => {
  let noteManager;
  let mockStorage;
  
  beforeEach(() => {
    mockStorage = new MockStorageManager();
    noteManager = new NoteManager(mockStorage);
  });
  
  test('should create new note with valid data', async () => {
    const note = await noteManager.createNote('Test Title', 'Test Content');
    
    expect(note.id).toBeDefined();
    expect(note.title).toBe('Test Title');
    expect(note.content).toBe('Test Content');
    expect(note.createdAt).toBeDefined();
  });
  
  test('should handle storage errors gracefully', async () => {
    mockStorage.shouldThrowError = true;
    
    await expect(noteManager.createNote('Title', 'Content'))
      .rejects
      .toThrow('Storage error');
  });
});
```

**整合測試範例 (Spectron)**
```javascript
// tests/integration/app-lifecycle.test.js
describe('Application Lifecycle', () => {
  let app;
  
  beforeEach(async () => {
    app = new Application({
      path: electronPath,
      args: [path.join(__dirname, '..', '..')]
    });
    await app.start();
  });
  
  afterEach(async () => {
    if (app && app.isRunning()) {
      await app.stop();
    }
  });
  
  test('should start and show main window', async () => {
    const windowCount = await app.client.getWindowCount();
    expect(windowCount).toBe(1);
    
    const window = app.browserWindow;
    expect(await window.isVisible()).toBe(true);
    expect(await window.getTitle()).toBe('Markdown Editor');
  });
});
```

### 效能測試策略

- **啟動時間測試**: 確保在 3 秒內完成啟動
- **記憶體使用測試**: 監控長時間運行的記憶體洩漏
- **大檔案處理測試**: 測試 10MB+ Markdown 檔案的處理能力
- **並發操作測試**: 測試同時進行多個檔案操作的穩定性

## 部署與建置配置

### 建置腳本配置

**package.json 腳本**
```json
{
  "scripts": {
    "dev": "concurrently \"vite\" \"electron .\"",
    "build": "vite build && electron-builder",
    "build:win": "electron-builder --win",
    "build:mac": "electron-builder --mac", 
    "build:linux": "electron-builder --linux",
    "test": "jest",
    "test:e2e": "jest --config=jest.e2e.config.js",
    "lint": "eslint src --ext .js,.vue",
    "lint:fix": "eslint src --ext .js,.vue --fix"
  }
}
```

**Electron Builder 配置**
```javascript
// electron.config.js
module.exports = {
  appId: 'com.example.markdown-editor',
  productName: 'Markdown Editor',
  directories: {
    output: 'dist',
    buildResources: 'build'
  },
  files: [
    'dist/**/*',
    'node_modules/**/*'
  ],
  mac: {
    category: 'public.app-category.productivity',
    target: [
      { target: 'dmg', arch: ['x64', 'arm64'] },
      { target: 'zip', arch: ['x64', 'arm64'] }
    ]
  },
  win: {
    target: [
      { target: 'nsis', arch: ['x64', 'ia32'] },
      { target: 'portable', arch: ['x64'] }
    ]
  },
  linux: {
    target: [
      { target: 'AppImage', arch: ['x64'] },
      { target: 'deb', arch: ['x64'] }
    ]
  },
  publish: {
    provider: 'github',
    owner: 'username',
    repo: 'markdown-editor'
  }
};
```

### 自動更新機制

```javascript
// src/main/updater.js
class AutoUpdater {
  constructor() {
    this.updateCheckInterval = 24 * 60 * 60 * 1000; // 24 小時
  }
  
  initialize() {
    autoUpdater.checkForUpdatesAndNotify();
    
    autoUpdater.on('update-available', () => {
      this.showUpdateAvailableDialog();
    });
    
    autoUpdater.on('update-downloaded', () => {
      this.showUpdateReadyDialog();
    });
  }
  
  showUpdateAvailableDialog() {
    const response = dialog.showMessageBoxSync({
      type: 'info',
      title: '更新可用',
      message: '發現新版本，是否要下載？',
      buttons: ['是', '否']
    });
    
    if (response === 0) {
      autoUpdater.downloadUpdate();
    }
  }
}
```

## 關鍵設計決策

### 1. 架構選擇: Electron vs 其他方案
**決策**: 選擇 Electron
**理由**: 
- 能夠重用現有的 Web 技術棧
- 豐富的生態系統和文件
- 成熟的跨平台支援
- 活躍的社群和維護

### 2. 模組化方案: 功能分離 vs 檔案分離
**決策**: 採用功能導向的模組分離
**理由**:
- 更好的可維護性
- 易於單元測試
- 支援未來功能擴充
- 清晰的責任分離

### 3. 資料儲存: 檔案系統 vs 嵌入式資料庫
**決策**: 使用檔案系統 + JSON
**理由**:
- 簡單直觀，易於備份
- 與現有 LocalStorage 格式相容
- 降低複雜度
- 支援用戶直接存取檔案

### 4. 開發工具: Webpack vs Vite
**決策**: 使用 Vite
**理由**:
- 更快的開發環境啟動速度
- 原生 ES 模組支援
- 更好的熱重載體驗
- 現代化的建置工具

這些設計決策確保了重構後的應用程式既能保持現有功能的完整性，又能為未來的擴充提供堅實的基礎。