# 故障排除指南

本文檔提供 Markdown Editor 桌面版常見問題的解決方案。

## 🚨 緊急修復

如果遇到任何建置或依賴問題，請先嘗試以下快速修復：

```bash
# 1. 自動診斷和修復
npm run fix:deps

# 2. 如果仍有問題，完全清理重裝
npm run clean:all
```

---

## 📦 依賴安裝問題

### ❌ Rollup 原生依賴錯誤

**錯誤訊息：**
```
Error: Cannot find module @rollup/rollup-win32-x64-msvc
Error: Cannot find module @rollup/rollup-darwin-x64
Error: Cannot find module @rollup/rollup-linux-x64-gnu
```

**原因分析：**
這是 npm 處理可選依賴的已知 bug（[npm/cli#4828](https://github.com/npm/cli/issues/4828)）。Rollup 的平台特定原生模組沒有正確安裝。

**解決方案：**

#### 🔧 方案 1: 自動修復（推薦）
```bash
# 執行專用修復工具 - 自動檢測和修復 Rollup、esbuild 等問題
npm run fix:deps

# 或直接執行
node tools/dependency-fixer.js
```

**支援的自動修復：**
- ✅ Rollup 平台特定模組 (`@rollup/rollup-{platform}-{arch}`)
- ✅ esbuild 平台特定模組 (`@esbuild/{platform}-{arch}`)
- ✅ 可選依賴安裝問題
- ✅ 檔案權限問題
- ✅ 原生模組編譯問題

#### 🔧 方案 2: 手動安裝平台模組
```bash
# Windows (根據架構選擇)
npm install @rollup/rollup-win32-x64-msvc --save-optional --force
# 或 32 位元
npm install @rollup/rollup-win32-ia32-msvc --save-optional --force

# macOS
npm install @rollup/rollup-darwin-x64 --save-optional --force
# Apple Silicon
npm install @rollup/rollup-darwin-arm64 --save-optional --force

# Linux
npm install @rollup/rollup-linux-x64-gnu --save-optional --force
# ARM64
npm install @rollup/rollup-linux-arm64-gnu --save-optional --force
```

#### 🔧 方案 3: 清理重裝
```bash
# 清除所有快取和模組
npm cache clean --force
rm -rf node_modules package-lock.json
rm -rf .build-cache

# 重新安裝
npm install --force

# 如果還是失敗，嘗試使用 yarn
yarn install
```

#### 🔧 方案 4: 修改 package.json（臨時方案）
在 `package.json` 中添加平台特定依賴到 `devDependencies`：
```json
{
  "devDependencies": {
    "@rollup/rollup-win32-x64-msvc": "^4.9.1",
    "@rollup/rollup-darwin-x64": "^4.9.1",
    "@rollup/rollup-linux-x64-gnu": "^4.9.1"
  }
}
```

---

### ❌ npm 安裝權限錯誤

**錯誤訊息：**
```
EACCES: permission denied, mkdir '/usr/local/lib/node_modules'
```

**解決方案：**

#### Windows:
```powershell
# 方法 1: 以管理員身份執行
# 右鍵點選 "命令提示字元" 或 "PowerShell" → "以管理員身份執行"
npm install --force

# 方法 2: 修復 npm cache 權限 (以管理員身份執行)
takeown /f "C:\Users\%USERNAME%\.npm" /r /d y
icacls "C:\Users\%USERNAME%\.npm" /grant "%USERNAME%":F /t

# 方法 3: 清理並重新建立 npm cache
npm cache clean --force
npm cache verify

# 方法 4: 使用不同的 cache 目錄
npm config set cache "C:\npm-cache" --global
```

#### macOS/Linux:
```bash
# 不要使用 sudo npm install！
# 修復 npm 權限
sudo chown -R $(whoami) $(npm config get prefix)/{lib/node_modules,bin,share}

# 或者設定 npm 的全域安裝目錄
mkdir ~/.npm-global
npm config set prefix '~/.npm-global'
export PATH=~/.npm-global/bin:$PATH
```

---

### ❌ 原生模組編譯失敗

**錯誤訊息：**
```
gyp ERR! build error
gyp ERR! stack Error: `make` failed with exit code: 2
node-gyp rebuild failed
```

**解決方案：**

#### Windows:
```powershell
# 安裝 Visual Studio Build Tools
npm install --global windows-build-tools

# 或使用 Chocolatey
choco install visualstudio2022buildtools

# 設定 MSBuild 版本
npm config set msvs_version 2022
```

#### macOS:
```bash
# 安裝 Xcode Command Line Tools
xcode-select --install

# 如果已安裝但有問題，重設
sudo xcode-select --reset
sudo xcodebuild -license accept
```

#### Linux (Ubuntu/Debian):
```bash
# 安裝編譯工具
sudo apt update
sudo apt install -y build-essential python3-dev

# 安裝 Electron 所需套件
sudo apt install -y libnss3-dev libatk-bridge2.0-dev libdrm2 libxss1 libgtk-3-dev
```

---

## 🏗️ 建置問題

### ❌ Vite 建置失敗

**錯誤訊息：**
```
Failed to resolve entry for package
Could not resolve dependency
<script src="app.js"> can't be bundled without type="module" attribute
```

**解決方案：**
```bash
# 1. 修復模組載入問題
# 確保 HTML 中的 script 標籤包含 type="module"
# <script type="module" src="app.js"></script>

# 2. 清除 Vite 快取
rm -rf node_modules/.vite
rm -rf src/renderer/dist

# 3. 重新建置
npm run build:renderer
```

**相關修復：**
- 將 CommonJS (`require`/`module.exports`) 轉換為 ES 模組 (`import`/`export`)
- 更新 HTML 中的 script 標籤添加 `type="module"` 屬性
- 修復 Vite 配置中的路徑解析問題

---

### ❌ Electron Builder 錯誤

**錯誤訊息：**
```
Application entry file "src/main/index.js" in the "dist" does not exist
```

**解決方案：**
```bash
# 確保先建置渲染程序
npm run build:renderer

# 然後建置主程序
npm run build
```

---

### ❌ 程式碼簽名錯誤（macOS）

**錯誤訊息：**
```
Code signing failed
```

**解決方案：**
```bash
# 開發環境跳過程式碼簽名
export CSC_IDENTITY_AUTO_DISCOVERY=false
npm run build:mac

# 或在 package.json 中設定
{
  "build": {
    "mac": {
      "identity": null
    }
  }
}
```

---

## 🧪 測試問題

### ❌ Jest 測試失敗

**錯誤訊息：**
```
Cannot find module from test file
```

**解決方案：**
```bash
# 清除 Jest 快取
npx jest --clearCache

# 確保測試環境正確
npm run test -- --verbose
```

---

### ❌ E2E 測試失敗

**錯誤訊息：**
```
Application did not start
```

**解決方案：**
```bash
# 確保應用程式已建置
npm run build

# 檢查 Electron 版本相容性
npm ls electron spectron
```

---

## 🌐 網路和鏡像問題

### ❌ 下載超時或失敗

**錯誤訊息：**
```
Request timeout
ENOTFOUND registry.npmjs.org
```

**解決方案：**

#### 使用國內鏡像（中國用戶）:
```bash
# 設定 npm 鏡像
npm config set registry https://registry.npmmirror.com

# 設定 Electron 鏡像
npm config set electron_mirror https://npmmirror.com/mirrors/electron/
```

#### 重設網路配置:
```bash
# 清除代理設定
npm config delete proxy
npm config delete https-proxy

# 重設 DNS
ipconfig /flushdns  # Windows
sudo dscacheutil -flushcache  # macOS
```

---

## 💾 儲存和權限問題

### ❌ 無法寫入檔案

**錯誤訊息：**
```
EACCES: permission denied, open 'package-lock.json'
```

**解決方案：**
```bash
# 修復目錄權限
chmod -R 755 .
chown -R $(whoami) .

# Windows (PowerShell)
takeown /f . /r /d y
icacls . /grant $(whoami):F /t
```

---

## 📱 平台特定問題

### Windows 特有問題

#### 長路徑問題
```powershell
# 啟用長路徑支援
New-ItemProperty -Path "HKLM:SYSTEM\CurrentControlSet\Control\FileSystem" -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force
```

#### 防毒軟體干擾
```powershell
# 將專案目錄加入防毒軟體白名單
# 或暫時禁用即時保護
```

### macOS 特有問題

#### 閘道限制
```bash
# 允許執行未簽名應用
sudo spctl --master-disable

# 或針對特定應用
sudo xattr -rd com.apple.quarantine /Applications/MarkdownEditor.app
```

### Linux 特有問題

#### 缺少系統函式庫
```bash
# Ubuntu/Debian
sudo apt install -y libgconf-2-4 libxss1 libasound2-dev

# CentOS/RHEL
sudo yum install -y GConf2 alsa-lib

# Arch Linux
sudo pacman -S gconf alsa-lib
```

---

## 🔍 診斷工具

### 環境診斷
```bash
# 檢查開發環境
npm run setup:env

# 詳細系統資訊
node -p "process.platform + ' ' + process.arch"
node -p "process.versions"
```

### 依賴診斷
```bash
# 檢查依賴樹
npm ls

# 檢查過時依賴
npm outdated

# 檢查安全漏洞
npm audit

# 檢查重複依賴
npm ls --depth=0 | grep -i duplicate
```

### 建置診斷
```bash
# 詳細建置輸出
npm run build -- --verbose

# 檢查建置結果
ls -la dist/
```

---

## 📞 取得更多幫助

### 1. 自動診斷報告
```bash
# 生成完整診斷報告
npm run setup:env > diagnosis-report.txt
npm run fix:deps >> diagnosis-report.txt
```

### 2. 社群支援
- 📋 [GitHub Issues](https://github.com/username/markdown-editor-desktop/issues) - 回報錯誤
- 💬 [GitHub Discussions](https://github.com/username/markdown-editor-desktop/discussions) - 尋求協助
- 📚 [Wiki 文檔](https://github.com/username/markdown-editor-desktop/wiki) - 詳細指南

### 3. 回報問題時請提供
- 作業系統和版本
- Node.js 和 npm 版本
- 完整的錯誤訊息
- 執行 `npm run setup:env` 的輸出
- 診斷報告（如果可能）

---

## 📋 檢查清單

遇到問題時，請按順序檢查：

- [ ] ✅ Node.js 版本 >= 16.0.0
- [ ] ✅ npm 版本 >= 8.0.0
- [ ] ✅ 網路連接正常
- [ ] ✅ 磁碟空間充足
- [ ] ✅ 防毒軟體未干擾
- [ ] ✅ 已安裝平台特定工具
- [ ] ✅ 專案目錄權限正確
- [ ] ✅ 沒有特殊字元在路徑中

如果所有檢查項目都正確但仍有問題，請使用自動修復工具：
```bash
npm run fix:deps
```

---

**記住：大多數問題都可以透過自動工具解決，不要浪費時間手動除錯！** 🎯