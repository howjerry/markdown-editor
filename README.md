# Markdown Editor Desktop

極簡 Markdown 筆記編輯器桌面版 - 從單一 HTML 檔案重構為跨平台桌面應用程式

## 專案概述

此專案將現有的 `minimal-markdown-editor.html` 重構為可安裝的桌面應用程式，使用 Electron 框架提供跨平台支援，同時保持原有的極簡設計和完整功能。

## 技術棧

- **桌面框架**: Electron
- **建置工具**: Vite
- **Markdown 解析**: Marked.js
- **程式碼高亮**: Prism.js
- **圖示系統**: Lucide Icons
- **測試框架**: Jest
- **程式碼品質**: ESLint + Prettier

## 開發環境設定

### 系統需求

- Node.js >= 16.0.0
- npm >= 8.0.0

### 安裝依賴

```bash
npm install
```

### 開發模式

```bash
npm run dev
```

### 建置應用程式

```bash
# 建置所有平台
npm run build

# 建置特定平台
npm run build:win    # Windows
npm run build:mac    # macOS  
npm run build:linux  # Linux
```

### 測試

```bash
# 執行所有測試
npm test

# 監視模式測試
npm run test:watch

# 端對端測試
npm run test:e2e
```

### 程式碼品質

```bash
# 程式碼檢查
npm run lint

# 自動修復
npm run lint:fix

# 格式化程式碼
npm run format
```

## 專案結構

```
markdown-editor-desktop/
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
│   │   └── modules/          # 功能模組
│   │       ├── editor/       # 編輯器模組
│   │       ├── notes/        # 筆記管理模組
│   │       ├── ui/           # UI 組件模組
│   │       └── storage/      # 儲存模組
│   └── shared/               # 共用程式碼
├── tests/                    # 測試檔案
├── assets/                   # 靜態資源
└── build/                    # 建置配置
```

## 功能特色

- ✅ 跨平台桌面應用程式 (Windows, macOS, Linux)
- ✅ 本地檔案系統儲存
- ✅ 實時 Markdown 預覽
- ✅ 語法高亮和程式碼支援
- ✅ 筆記搜尋和標籤過濾
- ✅ 系統托盤整合
- ✅ 自動儲存和備份
- ✅ 極簡設計界面
- ✅ 自動更新機制

## 開發指南

詳細的開發指南和 API 文件請參考 `CLAUDE.md` 檔案。

## 授權

MIT License