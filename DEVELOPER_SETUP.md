# 開發者快速安裝指南

歡迎參與 Markdown Editor 桌面版的開發！本指南將協助您快速設定開發環境並建置應用程式。

## 🚀 快速開始 (30 秒)

### 方法 1: 一鍵安裝 (推薦)

```bash
# 1. 複製專案
git clone https://github.com/username/markdown-editor-desktop.git
cd markdown-editor-desktop

# 2. 執行一鍵安裝腳本
# Windows:
setup.bat

# macOS/Linux:
./setup.sh

# 或使用 Node.js 腳本 (跨平台):
node setup.js
```

### 方法 2: 手動安裝

```bash
# 1. 安裝依賴
npm install

# 2. 建置應用程式
npm run build
```

## 📋 系統需求

### 必要需求

| 工具 | 最低版本 | 推薦版本 | 檢查命令 |
|------|----------|----------|----------|
| **Node.js** | 16.0.0 | 18.0.0+ | `node --version` |
| **npm** | 8.0.0 | 9.0.0+ | `npm --version` |
| **Git** | 2.20.0 | 2.40.0+ | `git --version` |

### 可選組件

- **Python** 3.7+ (某些 native 模組編譯需要)
- **平台特定開發工具** (見下方詳細說明)

## 🔧 平台特定設定

### Windows 開發環境

1. **安裝 Visual Studio Build Tools**
   ```powershell
   # 使用 Chocolatey (推薦)
   choco install visualstudio2022buildtools
   
   # 或下載安裝：https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022
   ```

2. **安裝 Windows SDK**
   - Visual Studio Installer 中選擇 "Windows 10/11 SDK"

3. **設定環境變數**
   ```powershell
   # 確保 MSBuild 在 PATH 中
   where msbuild
   ```

### macOS 開發環境

1. **安裝 Xcode Command Line Tools**
   ```bash
   xcode-select --install
   ```

2. **安裝 Homebrew** (可選但推薦)
   ```bash
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```

3. **使用 Homebrew 安裝工具**
   ```bash
   brew install node git python
   ```

### Linux 開發環境

#### Ubuntu/Debian
```bash
# 更新套件列表
sudo apt update

# 安裝開發工具
sudo apt install -y curl git build-essential

# 安裝 Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# 安裝 Electron 所需的系統函式庫
sudo apt install -y libnss3-dev libatk-bridge2.0-dev libdrm2 libxss1 libgtk-3-dev libxrandr2 libgconf-2-4 libxdamage1 libxcomposite1 libasound2-dev libxtst6
```

#### CentOS/RHEL/Fedora
```bash
# CentOS/RHEL
sudo yum groupinstall "Development Tools"
sudo yum install -y curl git

# Fedora
sudo dnf groupinstall "Development Tools"
sudo dnf install -y curl git nodejs npm

# 安裝 Node.js (CentOS/RHEL)
curl -fsSL https://rpm.nodesource.com/setup_18.x | sudo bash -
sudo yum install -y nodejs
```

## 🔍 環境檢測工具

在開始開發前，建議執行環境檢測工具：

```bash
node tools/env-checker.js
```

這個工具會檢查：
- ✅ Node.js 和 npm 版本
- ✅ Git 配置
- ✅ 平台特定開發工具
- ✅ 網路連接狀況
- ✅ 專案結構完整性

## 📦 建置選項

### 開發模式
```bash
# 啟動開發伺服器 (熱重載)
npm run dev

# 或分別啟動
npm run dev:vite    # 前端開發伺服器
npm run dev:electron # Electron 主程序
```

### 建置生產版本
```bash
# 建置當前平台版本
npm run build

# 建置特定平台
npm run build:win     # Windows 版本
npm run build:mac     # macOS 版本
npm run build:linux   # Linux 版本

# 建置所有平台 (需要額外配置)
npm run build:all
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
# 代碼檢查
npm run lint

# 自動修復
npm run lint:fix

# 代碼格式化
npm run format
```

## 📁 專案結構

```
markdown-editor-desktop/
├── src/                    # 源代碼
│   ├── main/              # Electron 主程序
│   │   ├── index.js       # 應用程式入口
│   │   ├── updater.js     # 自動更新
│   │   └── ...
│   ├── renderer/          # 渲染程序 (前端)
│   │   ├── index.html     # 主頁面
│   │   ├── main.js        # 前端入口
│   │   └── ...
│   └── shared/            # 共用模組
├── tests/                 # 測試檔案
├── build/                 # 建置配置
├── dist/                  # 建置輸出
├── tools/                 # 開發工具
├── docs/                  # 文件
├── setup.js              # 快速安裝腳本
├── setup.bat             # Windows 批次檔案
├── setup.sh              # Unix Shell 腳本
└── package.json          # 專案配置
```

## ⚙️ 配置檔案說明

### package.json
- 定義專案資訊、依賴和腳本
- 包含 electron-builder 建置配置

### electron.config.js
- Electron Builder 詳細配置
- 多平台安裝包設定

### vite.config.js
- 前端建置工具配置
- 開發伺服器設定

### babel.config.js
- JavaScript 轉譯配置
- 支援現代 JS 語法

### jest.config.js
- 測試框架配置
- 測試環境設定

## 🐛 常見問題排解

### 🚨 快速修復
如果遇到任何問題，首先嘗試自動診斷和修復：
```bash
# 自動修復依賴問題
npm run fix:deps

# 檢查環境配置
npm run setup:env

# 完全清理重裝
npm run clean:all
```

詳細的故障排除指南請參考：📚 [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)

### 1. Node.js 版本錯誤
```bash
# 錯誤: Node.js version 14.x.x is not supported
nvm install 18
nvm use 18
```

### 2. npm 安裝失敗
```bash
# 清除 cache 和 node_modules
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

### 3. Windows 編譯錯誤
```bash
# 確保已安裝 Visual Studio Build Tools
npm config set msvs_version 2022
npm install --global windows-build-tools
```

### 4. macOS 權限問題
```bash
# 給予執行權限
chmod +x setup.sh
sudo xcode-select --reset
```

### 5. Linux 依賴問題
```bash
# Ubuntu/Debian
sudo apt install --fix-missing
sudo apt install -y libgconf-2-4 libxss1 libasound2-dev

# 如果 Electron 下載失敗
npm config set electron_mirror https://npm.taobao.org/mirrors/electron/
```

### 6. 網路連接問題
```bash
# 使用國內 npm 鏡像
npm config set registry https://registry.npmmirror.com
npm config set electron_mirror https://npmmirror.com/mirrors/electron/
```

### 7. Rollup 原生依賴錯誤
```bash
# 自動修復（推薦）
npm run fix:deps

# 手動安裝平台模組
npm install @rollup/rollup-win32-x64-msvc --save-optional --force  # Windows
npm install @rollup/rollup-darwin-x64 --save-optional --force      # macOS
npm install @rollup/rollup-linux-x64-gnu --save-optional --force   # Linux
```

### 8. Windows npm cache 權限問題
如果在 Windows 上遇到 npm cache 權限錯誤：
```powershell
# 以管理員身份執行 PowerShell 或 Command Prompt

# 1. 重設 npm cache 權限
takeown /f "%USERPROFILE%\.npm" /r /d y
icacls "%USERPROFILE%\.npm" /grant "%USERNAME%":F /t

# 2. 清理 npm cache
npm cache clean --force
npm cache verify

# 3. 如果問題持續，更改 cache 位置
npm config set cache "C:\npm-cache" --global
mkdir C:\npm-cache
```

**注意**: 這是 Windows 系統上常見的問題，通常在：
- 使用不同使用者帳戶安裝 Node.js
- 系統升級後檔案權限變更
- 防毒軟體影響檔案存取

### 9. 建置記憶體不足
```bash
# 增加 Node.js 記憶體限制
export NODE_OPTIONS="--max-old-space-size=4096"
npm run build
```

## 🔧 開發工具推薦

### 代碼編輯器
- **VS Code** (推薦)
  - 安裝 ESLint, Prettier, Electron 擴展
- **WebStorm**
- **Sublime Text**

### 除錯工具
- Chrome DevTools (內建於 Electron)
- VS Code Debugger
- Electron DevTools Extensions

### 版本控制
- Git + GitHub Desktop
- SourceTree
- GitKraken

## 📚 開發資源

### 官方文件
- [Electron 文件](https://www.electronjs.org/docs)
- [Vite 文件](https://vitejs.dev/)
- [Jest 文件](https://jestjs.io/docs)

### 社群資源
- [專案 Wiki](https://github.com/username/markdown-editor-desktop/wiki)
- [Issues 追蹤](https://github.com/username/markdown-editor-desktop/issues)
- [討論區](https://github.com/username/markdown-editor-desktop/discussions)

## 🤝 參與貢獻

1. **Fork 專案**
2. **建立功能分支**: `git checkout -b feature/amazing-feature`
3. **提交變更**: `git commit -m 'Add amazing feature'`
4. **推送分支**: `git push origin feature/amazing-feature`
5. **建立 Pull Request**

### 提交規範
使用 [Conventional Commits](https://www.conventionalcommits.org/) 格式：
```
feat: 新增使用者登入功能
fix: 修正檔案儲存錯誤
docs: 更新 README 文件
test: 新增單元測試
```

## 📞 取得協助

如果遇到問題或需要協助：

1. 📖 查看 [FAQ 文件](docs/FAQ.md)
2. 🔍 搜尋 [既有 Issues](https://github.com/username/markdown-editor-desktop/issues)
3. 💬 在 [Discussions](https://github.com/username/markdown-editor-desktop/discussions) 發問
4. 🐛 [建立新 Issue](https://github.com/username/markdown-editor-desktop/issues/new)

---

**祝您開發愉快！** 🎉

如果本指南對您有幫助，請給專案一顆星星 ⭐️