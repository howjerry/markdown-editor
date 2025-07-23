# Markdown Editor Desktop

> 極簡優雅的桌面 Markdown 編輯器，專注於寫作體驗

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Node](https://img.shields.io/badge/node-%3E%3D16.0.0-green.svg)
![Electron](https://img.shields.io/badge/electron-28.x-blue.svg)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)

## ✨ 特色功能

- 🎯 **極簡設計** - 專注於寫作，無干擾的優雅介面
- ⚡ **實時預覽** - 邊寫邊看，Markdown 內容即時渲染
- 📁 **智能管理** - 強大的筆記分類和搜尋功能
- 🏷️ **標籤系統** - 使用標籤靈活組織您的筆記
- 💾 **本地儲存** - 資料完全掌控，支援自動備份
- 🔄 **跨平台** - Windows、macOS、Linux 三平台原生支援
- 🚀 **高效能** - 快速啟動，流暢操作體驗
- 🎨 **自訂主題** - 支援明暗主題切換

## 🚀 快速開始 (30 秒安裝)

### 下載安裝 (用戶)

**自動檢測下載：** [點此下載](https://github.com/username/markdown-editor-desktop/releases/latest)

| 平台 | 安裝檔案 | 大小 | 下載連結 |
|------|----------|------|----------|
| Windows | `.exe` 安裝程式 | ~120MB | [Windows x64](https://github.com/username/markdown-editor-desktop/releases/latest) |
| macOS | `.dmg` 磁碟映像 | ~115MB | [Intel](https://github.com/username/markdown-editor-desktop/releases/latest) / [Apple Silicon](https://github.com/username/markdown-editor-desktop/releases/latest) |
| Linux | `.AppImage` 便攜版 | ~130MB | [Linux x64](https://github.com/username/markdown-editor-desktop/releases/latest) |

### 開發者安裝 (一鍵建置)

```bash
# 1. 複製專案
git clone https://github.com/username/markdown-editor-desktop.git
cd markdown-editor-desktop

# 2. 一鍵安裝和建置
npm run setup
```

**其他方式：**
```bash
# Windows 批次檔案
setup.bat

# Unix Shell 腳本
./setup.sh

# 手動安裝
npm install && npm run build
```

## 📸 螢幕截圖

<details>
<summary>點擊查看截圖</summary>

| 主介面 | 編輯模式 |
|--------|----------|
| ![主介面](docs/images/main-interface.png) | ![編輯模式](docs/images/editor-mode.png) |

| 設定頁面 | 暗色主題 |
|----------|----------|
| ![設定](docs/images/settings.png) | ![暗色主題](docs/images/dark-theme.png) |

</details>

## 🛠️ 開發環境

### 系統需求

- **Node.js** ≥ 16.0.0 (推薦 18.0.0+)
- **npm** ≥ 8.0.0
- **Git** ≥ 2.20.0

### 平台特定工具

| 平台 | 需要工具 |
|------|----------|
| **Windows** | Visual Studio Build Tools |
| **macOS** | Xcode Command Line Tools |
| **Linux** | build-essential, libnss3-dev |

### 環境檢測

```bash
# 檢查開發環境
npm run setup:env

# 或直接執行
node tools/env-checker.js
```

## 🏗️ 開發指令

### 基本指令

```bash
# 開發模式 (熱重載)
npm run dev

# 建置當前平台
npm run build

# 執行測試
npm test

# 代碼檢查
npm run lint
```

### 進階指令

```bash
# 優化建置 (快取 + 壓縮)
npm run build:optimized

# 本地 CI/CD 測試
npm run ci:local

# 詳細測試輸出
npm run ci:verbose

# 清理建置快取
npm run clean
```

### 特定平台建置

```bash
npm run build:win     # Windows 安裝檔
npm run build:mac     # macOS DMG
npm run build:linux   # Linux AppImage
npm run build:all     # 所有平台 (需額外設定)
```

## 📁 專案架構

```
markdown-editor-desktop/
├── 🚀 快速開始
│   ├── setup.js          # 主要安裝腳本
│   ├── setup.bat         # Windows 批次檔
│   └── setup.sh          # Unix Shell 腳本
├── 🛠️ 開發工具
│   ├── tools/
│   │   ├── env-checker.js     # 環境檢測
│   │   ├── build-optimizer.js # 建置優化
│   │   └── local-ci.js        # 本地 CI/CD
├── 📦 源代碼
│   ├── src/
│   │   ├── main/         # Electron 主程序
│   │   ├── renderer/     # 前端渲染程序
│   │   └── shared/       # 共用模組
├── 🧪 測試
│   ├── tests/
│   │   ├── unit/         # 單元測試
│   │   ├── integration/  # 整合測試
│   │   └── e2e/          # 端對端測試
├── 📚 文件
│   ├── docs/             # 完整文件
│   ├── DEVELOPER_SETUP.md # 開發者指南
│   └── README.md         # 本文件
└── ⚙️ 配置
    ├── package.json      # 專案配置
    ├── electron.config.js # 建置配置
    └── vite.config.js    # 前端建置
```

## 🧪 測試系統

### 本地 CI/CD

```bash
# 執行完整 CI 流程
npm run ci:local

# 跳過 E2E 測試
npm run ci:local -- --skip-e2e

# 指定平台測試
npm run ci:local -- --platform linux

# 詳細輸出
npm run ci:verbose
```

### 測試類型

- ✅ **單元測試** - 個別模組功能測試
- ✅ **整合測試** - 模組間互動測試  
- ✅ **E2E 測試** - 完整使用者流程測試
- ✅ **效能測試** - 啟動速度和記憶體使用
- ✅ **跨平台測試** - 多平台相容性驗證

### 測試覆蓋率

| 模組 | 覆蓋率 | 狀態 |
|------|--------|------|
| 主程序 | 85%+ | ✅ |
| 渲染程序 | 80%+ | ✅ |
| 共用模組 | 90%+ | ✅ |
| **總體** | **85%+** | **✅** |

## 📊 效能指標

| 指標 | 目標值 | 實際值 | 狀態 |
|------|--------|--------|------|
| 啟動時間 | < 3秒 | ~2.1秒 | ✅ |
| 記憶體使用 | < 150MB | ~120MB | ✅ |
| 包大小 | < 150MB | ~115MB | ✅ |
| 檔案載入 | < 1秒 | ~0.5秒 | ✅ |

## 🔄 自動更新

- **智能檢測** - 根據網路和系統狀況自動檢查
- **背景下載** - 在合適時機下載更新
- **一鍵安裝** - 重啟即完成更新
- **版本管理** - 支援跳過和延遲更新

## 🎨 自訂選項

### 主題設定
- 🌞 **明亮模式** - 經典白底設計
- 🌙 **暗黑模式** - 護眼深色主題  
- 🎯 **自動切換** - 跟隨系統主題

### 編輯器設定
- 字體大小、行高調整
- 語法高亮顏色方案
- 快速鍵自定義
- 自動儲存間隔

## 🤝 參與貢獻

我們歡迎所有形式的貢獻！

### 快速參與

```bash
# 1. Fork 專案
# 2. 建立功能分支
git checkout -b feature/amazing-feature

# 3. 提交變更
git commit -m 'feat: add amazing feature'

# 4. 推送分支
git push origin feature/amazing-feature

# 5. 建立 Pull Request
```

### 貢獻類型

- 🐛 **回報錯誤** - [建立 Issue](https://github.com/username/markdown-editor-desktop/issues/new)
- 💡 **功能建議** - [功能請求](https://github.com/username/markdown-editor-desktop/issues/new?template=feature_request.md)
- 📝 **改進文件** - 直接提交 PR
- 🌍 **翻譯協助** - 支援多語言界面
- 🧪 **測試協助** - 回報相容性問題

### 開發規範

- **代碼風格** - ESLint + Prettier
- **提交訊息** - [Conventional Commits](https://conventionalcommits.org/)
- **測試覆蓋** - 新功能須包含測試
- **文件更新** - API 變更須更新文件

## 📞 取得協助

### 文件資源

- 📖 [詳細文件](docs/) - 完整使用和開發指南
- 🚀 [快速開始](DEVELOPER_SETUP.md) - 開發者安裝指南
- 🎯 [API 文件](docs/api/) - 詳細 API 說明
- 🔧 [故障排除](docs/troubleshooting.md) - 常見問題解決

### 社群支援

- 💬 [GitHub Discussions](https://github.com/username/markdown-editor-desktop/discussions) - 問題討論
- 🐛 [Issues 追蹤](https://github.com/username/markdown-editor-desktop/issues) - 錯誤回報
- 📧 [聯絡我們](mailto:support@markdowneditor.com) - 直接聯繫

### 常見問題

<details>
<summary><strong>Q: 如何匯入現有的 Markdown 檔案？</strong></summary>

A: 使用「檔案」→「匯入資料夾」功能，或直接拖拽檔案到應用程式視窗。
</details>

<details>
<summary><strong>Q: 支援哪些 Markdown 語法？</strong></summary>

A: 支援 GitHub Flavored Markdown (GFM)，包括表格、代碼高亮、工作清單等。
</details>

<details>
<summary><strong>Q: 如何備份我的筆記？</strong></summary>

A: 筆記以標準 Markdown 格式儲存在本地，可直接複製資料夾備份，或使用雲端同步。
</details>

<details>
<summary><strong>Q: 建置失敗怎麼辦？</strong></summary>

A: 執行以下命令自動診斷和修復：
```bash
# 自動修復依賴問題 (Rollup, esbuild, 等)
npm run fix:deps

# 檢查環境配置
npm run setup:env

# 完全清理重裝
npm run clean:all
```
詳細解決方案請參考 [故障排除指南](docs/TROUBLESHOOTING.md)。
</details>

<details>
<summary><strong>Q: Rollup 模組找不到錯誤？</strong></summary>

A: 這是常見的 npm 可選依賴問題，執行自動修復：
```bash
npm run fix:deps
```
如果仍有問題，請參考 [Rollup 問題解決方案](docs/TROUBLESHOOTING.md#-rollup-原生依賴錯誤)。
</details>

## 📄 授權協議

本專案採用 [MIT 授權協議](LICENSE)。

```
MIT License

Copyright (c) 2024 Markdown Editor Team

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

[完整授權條款請參見 LICENSE 檔案]
```

## 🙏 致謝

特別感謝以下開源專案：

- [Electron](https://electronjs.org/) - 跨平台桌面應用框架
- [Vite](https://vitejs.dev/) - 現代前端建置工具
- [Marked](https://marked.js.org/) - Markdown 解析器
- [Prism.js](https://prismjs.com/) - 語法高亮
- [Jest](https://jestjs.io/) - JavaScript 測試框架

---

## ⭐ 支持專案

如果這個專案對您有幫助，請給我們一顆星星！

[![GitHub stars](https://img.shields.io/github/stars/username/markdown-editor-desktop.svg?style=social&label=Star)](https://github.com/username/markdown-editor-desktop)

**讓我們一起打造更好的 Markdown 編輯體驗！** 🎉