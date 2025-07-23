# Markdown Editor 打包指南

## 前置準備

### 1. 安裝依賴
```bash
npm install
```

### 2. 生成圖示檔案
目前圖示檔案為佔位檔案，需要生成實際的圖示：

#### 方法一：使用 electron-icon-builder
```bash
npm install --save-dev electron-icon-builder
npx electron-icon-builder --input=./build/icons/icon.svg --output=./build/icons
```

#### 方法二：手動生成
- Windows: 使用 icon.svg 生成 icon.ico (包含多種尺寸)
- macOS: 使用 iconutil 生成 icon.icns
- Linux: 生成各種尺寸的 PNG 檔案

詳細說明請參考 `build/icons/icon-generation-instructions.md`

### 3. DMG 背景圖
將 `build/dmg-background.svg` 轉換為 `build/dmg-background.png` (540x380 像素)

## 打包命令

### 快速打包所有平台
```bash
npm run build:all
```

### 打包特定平台
```bash
# Windows
npm run build:win

# macOS
npm run build:mac

# Linux
npm run build:linux
```

### 使用打包腳本
```bash
# 打包所有平台
node build/scripts/build-all.js

# 打包特定平台
node build/scripts/build-all.js windows
node build/scripts/build-all.js mac linux
```

## 平台特定說明

### Windows
- 輸出格式：NSIS 安裝程式 (.exe) 和便攜版 (.exe)
- 支援架構：x64 和 ia32
- 需要：icon.ico

### macOS
- 輸出格式：DMG 和 ZIP
- 支援架構：x64 和 arm64 (Apple Silicon)
- 需要：icon.icns, entitlements.mac.plist
- 注意：需要在 macOS 上打包，並可能需要開發者憑證進行簽名

### Linux
- 輸出格式：AppImage, DEB, RPM
- 支援架構：x64
- 需要：各種尺寸的 PNG 圖示

## 打包後檢查

1. **檔案輸出位置**: `dist/packages/`

2. **測試安裝程式**:
   - Windows: 執行 .exe 安裝程式
   - macOS: 掛載 .dmg 檔案並拖曳到 Applications
   - Linux: 執行 AppImage 或安裝 deb/rpm 套件

3. **功能驗證**:
   - 應用程式能正常啟動
   - 檔案關聯（.md 和 .markdown 檔案）
   - 自動更新功能
   - 系統托盤功能

## 發布流程

### GitHub Release
1. 建立新的 release tag
2. 上傳打包好的檔案
3. 自動更新將從 GitHub 獲取新版本

### 手動發布
修改 `electron.config.js` 中的 publish 設定，支援其他發布方式

## 常見問題

### 圖示檔案缺失
如果打包時提示圖示檔案缺失，請確保已生成所有必要的圖示檔案。

### macOS 簽名問題
如果在 macOS 上遇到簽名問題，可以暫時停用簽名：
```javascript
// electron.config.js
mac: {
  identity: null
}
```

### Linux 權限問題
確保 AppImage 有執行權限：
```bash
chmod +x Markdown-Editor-*.AppImage
```

## 進階設定

### 自訂打包配置
編輯 `electron.config.js` 來自訂打包選項

### 程式碼簽名
1. Windows: 需要購買程式碼簽名憑證
2. macOS: 需要 Apple Developer 帳號
3. 設定環境變數或修改 afterSign hook

### 自動化建置
可以使用 GitHub Actions 或其他 CI/CD 工具自動化打包流程