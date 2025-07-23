# 用戶體驗最佳的安裝策略規劃

## 概述
為桌面版 Markdown 編輯器設計一個用戶友善、安全可靠的安裝體驗，支援多平台、多種安裝方式，並提供優秀的首次使用引導。

## 目標用戶分析

### 主要用戶類型
1. **一般用戶**：希望簡單快速安裝，不需要技術背景
2. **開發者**：可能偏好命令列安裝，重視便攜版本
3. **企業用戶**：需要批量部署、安全驗證
4. **筆記愛好者**：重視資料遷移和同步功能

### 用戶需求分析
- 🎯 **簡單性**：一鍵安裝，最少步驟
- 🔒 **安全性**：數位簽名，官方渠道驗證
- 🚀 **速度**：快速下載和安裝
- 📱 **相容性**：支援多種系統版本
- 🔄 **更新**：無感自動更新
- 📦 **選擇性**：多種安裝方式滿足不同需求

---

## 多平台安裝方案

### Windows 平台

#### 1. NSIS 安裝程式（推薦）
```javascript
// electron.config.js - Windows NSIS 優化配置
nsis: {
  oneClick: false,                    // 允許用戶選擇安裝位置
  allowElevation: true,               // 支援提升權限
  allowToChangeInstallationDirectory: true,
  installerIcon: 'build/icons/icon.ico',
  uninstallerIcon: 'build/icons/icon.ico',
  installerHeaderIcon: 'build/icons/icon.ico',
  
  // 快捷方式設定
  createDesktopShortcut: true,
  createStartMenuShortcut: true,
  shortcutName: 'Markdown Editor',
  
  // 安裝選項
  perMachine: false,                  // 預設用戶安裝
  multiLanguageInstaller: true,       // 多語言支援
  installerLanguages: ['zh_TW', 'en_US', 'zh_CN'],
  
  // 自訂安裝頁面
  include: 'build/installer.nsh',     // 自訂 NSIS 腳本
  
  // 檔案關聯設定
  deleteAppDataOnUninstall: false,   // 保留用戶資料
  
  // 完成頁面設定
  runAfterFinish: true,              // 安裝後啟動應用程式
  
  // 安全設定
  warningsAsErrors: false,
  unicode: true
}
```

**特色**：
- 🎯 引導式安裝介面
- 📁 可選擇安裝位置
- 🔗 自動建立桌面和開始選單快捷方式
- 🗂️ 自動關聯 .md 檔案
- 🌐 多語言支援（繁中、英文、簡中）

#### 2. 便攜版本（Portable）
```javascript
portable: {
  artifactName: '${productName}-${version}-portable.${ext}',
  unpackDirName: '${productName}-${version}',
  requestExecutionLevel: 'user'
}
```

**特色**：
- 📦 免安裝，解壓即用
- 💾 設定和資料存在應用程式目錄
- 🔄 適合 USB 隨身碟使用

### macOS 平台

#### 1. DMG 磁碟映像（推薦）
```javascript
mac: {
  category: 'public.app-category.productivity',
  icon: 'build/icons/icon.icns',
  hardenedRuntime: true,              // 強化安全執行
  gatekeeperAssess: false,
  entitlements: 'build/entitlements.mac.plist',
  notarize: {                         // 公證設定
    teamId: 'YOUR_TEAM_ID',
    appleId: 'developer@example.com',
    appleIdPassword: '@keychain:AC_PASSWORD'
  },
  target: [
    { target: 'dmg', arch: ['x64', 'arm64'] },  // 支援 Intel 和 Apple Silicon
    { target: 'zip', arch: ['x64', 'arm64'] }
  ]
},

dmg: {
  title: '安裝 ${productName}',
  icon: 'build/icons/icon.icns',
  background: 'build/dmg-background.png',
  window: {
    width: 660,
    height: 400
  },
  contents: [
    { x: 410, y: 150, type: 'link', path: '/Applications' },
    { x: 130, y: 150, type: 'file' }
  ],
  additionalDMGOptions: {
    window: { position: { x: 400, y: 100 } }
  }
}
```

**特色**：
- 🎨 美觀的拖拽安裝介面
- 🔒 Apple 官方公證和簽名
- 🍎 原生 macOS 安裝體驗
- 📱 支援 Intel 和 Apple Silicon

#### 2. Mac App Store（未來考慮）
- 🏪 官方商店分發
- 🔄 自動更新
- ⭐ 用戶評價和推薦

### Linux 平台

#### 1. AppImage（推薦）
```javascript
appImage: {
  artifactName: '${productName}-${version}.${ext}',
  synopsis: '極簡 Markdown 筆記編輯器',
  description: '提供實時預覽、筆記管理、搜尋功能的 Markdown 編輯器',
  category: 'Office'
}
```

**特色**：
- 📦 單一檔案，免安裝
- 🔄 跨發行版相容
- 🚀 執行權限即可使用

#### 2. Debian 套件（.deb）
```javascript
deb: {
  packageCategory: 'editors',
  priority: 'optional',
  depends: ['libnss3', 'libatk-bridge2.0-0', 'libdrm2'],
  recommends: ['fonts-wqy-zenhei'],
  synopsis: '極簡 Markdown 筆記編輯器',
  description: `一個功能完整的 Markdown 編輯器
   提供實時預覽、筆記管理、搜尋功能
   適合寫作、筆記、文檔編寫等用途`,
  maintainer: 'Markdown Editor Team <support@example.com>'
}
```

#### 3. RPM 套件（.rpm）
```javascript
rpm: {
  packageCategory: 'Applications/Editors',
  vendor: 'Markdown Editor Team',
  license: 'MIT',
  synopsis: '極簡 Markdown 筆記編輯器'
}
```

#### 4. Snap 套件（未來考慮）
- 🏪 Ubuntu Software 商店
- 🔄 自動更新
- 🔒 沙盒安全

---

## 下載和分發策略

### 官方網站下載頁面設計

#### 智能平台檢測
```javascript
// 自動檢測用戶平台並推薦最佳安裝方式
function detectPlatformAndRecommend() {
  const platform = navigator.platform.toLowerCase();
  const userAgent = navigator.userAgent.toLowerCase();
  
  if (platform.includes('win')) {
    return {
      primary: 'windows-installer',
      secondary: ['windows-portable'],
      recommendation: 'NSIS 安裝程式'
    };
  } else if (platform.includes('mac')) {
    const isAppleSilicon = userAgent.includes('arm64');
    return {
      primary: 'mac-dmg',
      arch: isAppleSilicon ? 'arm64' : 'x64',
      recommendation: 'DMG 磁碟映像'
    };
  } else if (platform.includes('linux')) {
    return {
      primary: 'linux-appimage',
      secondary: ['linux-deb', 'linux-rpm'],
      recommendation: 'AppImage 便攜版'
    };
  }
}
```

#### 下載頁面佈局
```html
<!-- 下載頁面設計模板 -->
<div class="download-section">
  <!-- 主要下載按鈕 -->
  <div class="primary-download">
    <button class="download-btn primary">
      <i class="download-icon"></i>
      <span>下載適用於 Windows 的安裝程式</span>
      <small>版本 1.0.0 • 45.2 MB</small>
    </button>
  </div>
  
  <!-- 其他選項 -->
  <div class="alternative-downloads">
    <h3>其他下載選項</h3>
    <div class="download-grid">
      <div class="download-option">
        <h4>Windows 便攜版</h4>
        <p>免安裝，解壓即用</p>
        <a href="#" class="download-link">下載 (38.1 MB)</a>
      </div>
      
      <div class="download-option">
        <h4>所有版本</h4>
        <p>查看完整版本歷史</p>
        <a href="#" class="download-link">查看發佈頁面</a>
      </div>
    </div>
  </div>
</div>
```

### GitHub Releases 自動化

#### 建立發佈工作流
```yaml
# .github/workflows/release.yml
name: Release
on:
  push:
    tags: [ 'v*' ]

jobs:
  release:
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [macos-latest, ubuntu-latest, windows-latest]
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
          
      - name: Install dependencies
        run: npm ci
        
      - name: Build application
        run: npm run build
        
      - name: Build packages (macOS)
        if: matrix.os == 'macos-latest'
        env:
          CSC_LINK: ${{ secrets.CSC_LINK }}
          CSC_KEY_PASSWORD: ${{ secrets.CSC_KEY_PASSWORD }}
          APPLE_ID: ${{ secrets.APPLE_ID }}
          APPLE_ID_PASSWORD: ${{ secrets.APPLE_ID_PASSWORD }}
          APPLE_TEAM_ID: ${{ secrets.APPLE_TEAM_ID }}
        run: npm run pack:mac
        
      - name: Build packages (Linux)
        if: matrix.os == 'ubuntu-latest'
        run: npm run pack:linux
        
      - name: Build packages (Windows)
        if: matrix.os == 'windows-latest'
        env:
          CSC_LINK: ${{ secrets.CSC_LINK }}
          CSC_KEY_PASSWORD: ${{ secrets.CSC_KEY_PASSWORD }}
        run: npm run pack:win
        
      - name: Upload Release Assets
        uses: softprops/action-gh-release@v1
        with:
          files: |
            dist/packages/*.exe
            dist/packages/*.dmg
            dist/packages/*.zip
            dist/packages/*.AppImage
            dist/packages/*.deb
            dist/packages/*.rpm
          generate_release_notes: true
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

### 替代分發渠道

#### 套件管理器支援
```bash
# Homebrew (macOS)
brew install --cask markdown-editor

# Chocolatey (Windows)
choco install markdown-editor

# Winget (Windows)
winget install MarkdownEditor.MarkdownEditor

# Flatpak (Linux)
flatpak install flathub com.markdowneditor.MarkdownEditor

# AUR (Arch Linux)
yay -S markdown-editor
```

---

## 安裝程式優化

### 自訂 NSIS 腳本
```nsis
; build/installer.nsh - 自訂安裝程式行為
!include "MUI2.nsh"
!include "FileFunc.nsh"

; 自訂頁面
!define MUI_WELCOMEPAGE_TITLE "歡迎安裝 Markdown Editor"
!define MUI_WELCOMEPAGE_TEXT "這將引導您完成 Markdown Editor 的安裝程序。$\r$\n$\r$\n建議您在繼續之前關閉其他應用程式。"

; 檢查現有版本
Section "MainSection" SEC01
  ; 檢查是否已安裝
  ReadRegStr $R0 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\{AppId}" "UninstallString"
  StrCmp $R0 "" done
  
  MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION \
  "已檢測到 Markdown Editor 的舊版本。$\n$\n點擊 '確定' 移除舊版本或點擊 '取消' 停止安裝。" \
  /SD IDCANCEL IDCANCEL cancel IDOK uninstall

uninstall:
  ; 執行卸載程序
  ExecWait '$R0 /S _?=$INSTDIR'
  Delete $R0
  RMDir $INSTDIR

cancel:
  Abort

done:
SectionEnd

; 建立檔案關聯
Section "FileAssoc" SEC02
  WriteRegStr HKCR ".md" "" "MarkdownEditor"
  WriteRegStr HKCR ".markdown" "" "MarkdownEditor"
  WriteRegStr HKCR "MarkdownEditor\shell\open\command" "" "$INSTDIR\${PRODUCT_NAME}.exe %1"
  WriteRegStr HKCR "MarkdownEditor\DefaultIcon" "" "$INSTDIR\resources\app\build\icons\document.ico"
SectionEnd

; 安裝後操作
Function .onInstSuccess
  ; 詢問是否立即啟動
  MessageBox MB_YESNO "安裝完成！是否立即啟動 Markdown Editor？" IDNO NoLaunch
    Exec "$INSTDIR\${PRODUCT_NAME}.exe"
  NoLaunch:
FunctionEnd
```

### macOS 公證流程
```javascript
// build/notarize.js - macOS 公證自動化
const { notarize } = require('electron-notarize');

exports.default = async function notarizing(context) {
  const { electronPlatformName, appOutDir } = context;
  if (electronPlatformName !== 'darwin') {
    return;
  }

  const appName = context.packager.appInfo.productFilename;

  return await notarize({
    appBundleId: 'com.markdowneditor.desktop',
    appPath: `${appOutDir}/${appName}.app`,
    appleId: process.env.APPLE_ID,
    appleIdPassword: process.env.APPLE_ID_PASSWORD,
    teamId: process.env.APPLE_TEAM_ID,
  });
};
```

---

## 首次使用體驗

### 歡迎引導設計

#### 1. 歡迎畫面
```javascript
// src/renderer/modules/onboarding/welcome.js
class WelcomeScreen {
  constructor() {
    this.steps = [
      {
        title: '歡迎使用 Markdown Editor',
        content: '讓我們快速了解基本功能',
        image: 'assets/onboarding/welcome.png'
      },
      {
        title: '資料位置設定',
        content: '選擇筆記儲存位置',
        component: 'DataLocationSetup'
      },
      {
        title: '匯入現有筆記',
        content: '從其他應用或瀏覽器匯入筆記',
        component: 'ImportNotes'
      },
      {
        title: '基本功能介紹',
        content: '了解編輯器的核心功能',
        component: 'FeatureTour'
      }
    ];
  }

  async start() {
    const settings = await this.settingsManager.get('onboarding');
    if (settings.completed) return;

    return new Promise((resolve) => {
      this.showWelcomeModal(resolve);
    });
  }

  showWelcomeModal(onComplete) {
    const modal = document.createElement('div');
    modal.className = 'onboarding-modal';
    modal.innerHTML = this.generateStepHTML(0);
    
    document.body.appendChild(modal);
    this.bindEvents(modal, onComplete);
  }
}
```

#### 2. 資料遷移引導
```javascript
// src/renderer/modules/onboarding/migration.js
class MigrationGuide {
  async checkForExistingData() {
    const sources = [
      { 
        name: 'LocalStorage', 
        check: () => this.checkLocalStorage(),
        description: '瀏覽器版本的筆記資料'
      },
      { 
        name: 'Typora', 
        check: () => this.checkTypora(),
        description: 'Typora 筆記檔案'
      },
      { 
        name: 'Mark Text', 
        check: () => this.checkMarkText(),
        description: 'Mark Text 筆記檔案'
      },
      { 
        name: 'Obsidian', 
        check: () => this.checkObsidian(),
        description: 'Obsidian 筆記庫'
      }
    ];

    const availableSources = [];
    for (const source of sources) {
      const result = await source.check();
      if (result.found) {
        availableSources.push({ ...source, data: result });
      }
    }

    return availableSources;
  }

  async showMigrationOptions(sources) {
    if (sources.length === 0) return;

    return new Promise((resolve) => {
      const dialog = this.createMigrationDialog(sources, resolve);
      document.body.appendChild(dialog);
    });
  }
}
```

#### 3. 功能導覽
```javascript
// src/renderer/modules/onboarding/feature-tour.js
class FeatureTour {
  constructor() {
    this.highlights = [
      {
        element: '#markdown-input',
        title: 'Markdown 編輯區',
        description: '在這裡輸入 Markdown 內容，支援語法高亮',
        position: 'right'
      },
      {
        element: '#preview-pane',
        title: '實時預覽',
        description: '即時查看 Markdown 渲染效果',
        position: 'left'
      },
      {
        element: '.editor-toolbar',
        title: '工具列',
        description: '快速插入格式化內容',
        position: 'bottom'
      },
      {
        element: '#notes-grid',
        title: '筆記管理',
        description: '所有筆記的縮覽和管理',
        position: 'top'
      }
    ];
  }

  start() {
    return new Promise((resolve) => {
      this.showHighlight(0, resolve);
    });
  }

  showHighlight(index, onComplete) {
    if (index >= this.highlights.length) {
      onComplete();
      return;
    }

    const highlight = this.highlights[index];
    const overlay = this.createHighlightOverlay(highlight);
    
    overlay.addEventListener('next', () => {
      overlay.remove();
      this.showHighlight(index + 1, onComplete);
    });
  }
}
```

### 設定精靈
```javascript
// src/renderer/modules/onboarding/setup-wizard.js
class SetupWizard {
  async run() {
    const preferences = {
      theme: await this.askThemePreference(),
      shortcuts: await this.askShortcutPreference(),
      autoSave: await this.askAutoSavePreference(),
      dataLocation: await this.askDataLocation()
    };

    await this.settingsManager.setMultiple(preferences);
    await this.settingsManager.set('onboarding.completed', true);
    
    return preferences;
  }

  async askThemePreference() {
    return new Promise((resolve) => {
      const dialog = this.createThemeDialog(resolve);
      document.body.appendChild(dialog);
    });
  }

  async askDataLocation() {
    const defaultPath = this.platformDetector.getDefaultDocumentStorageDirectory();
    
    return new Promise((resolve) => {
      const dialog = this.createLocationDialog(defaultPath, resolve);
      document.body.appendChild(dialog);
    });
  }
}
```

---

## 自動更新機制優化

### 更新策略
```javascript
// src/main/updater-enhanced.js
class EnhancedUpdater extends AutoUpdater {
  constructor() {
    super();
    this.updateSchedule = {
      check: 'daily',        // 每日檢查
      download: 'wifi',      // 僅 WiFi 下載
      install: 'idle'        // 閒置時安裝
    };
  }

  async checkForUpdatesIntelligently() {
    // 檢查網路狀況
    const networkInfo = await this.getNetworkInfo();
    if (networkInfo.metered) {
      this.showUpdateNotification('有可用更新，但偵測到計量網路連線');
      return;
    }

    // 檢查系統資源
    const systemInfo = this.platformDetector.getSystemInfo();
    if (systemInfo.freeMemory < 100 * 1024 * 1024) { // 100MB
      this.scheduleUpdateForLater('系統記憶體不足，將稍後更新');
      return;
    }

    // 執行更新檢查
    return this.checkForUpdatesAndNotify();
  }

  showUpdateDialog(updateInfo) {
    const dialog = new BrowserWindow({
      width: 500,
      height: 400,
      modal: true,
      resizable: false,
      title: '軟體更新',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    const updateHTML = this.generateUpdateHTML(updateInfo);
    dialog.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(updateHTML)}`);
  }

  generateUpdateHTML(updateInfo) {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <title>軟體更新</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
            .update-dialog { padding: 20px; }
            .version-info { background: #f5f5f5; padding: 15px; border-radius: 8px; }
            .changelog { max-height: 200px; overflow-y: auto; }
            .buttons { text-align: right; margin-top: 20px; }
            .btn { margin-left: 10px; padding: 8px 16px; }
          </style>
        </head>
        <body>
          <div class="update-dialog">
            <h2>有新版本可用</h2>
            <div class="version-info">
              <p><strong>目前版本：</strong> ${this.currentVersion}</p>
              <p><strong>新版本：</strong> ${updateInfo.version}</p>
              <p><strong>檔案大小：</strong> ${this.formatBytes(updateInfo.size)}</p>
            </div>
            
            <h3>更新內容</h3>
            <div class="changelog">
              ${this.parseReleaseNotes(updateInfo.releaseNotes)}
            </div>
            
            <div class="buttons">
              <button class="btn" onclick="window.close()">稍後提醒</button>
              <button class="btn" onclick="skipVersion()">略過此版本</button>
              <button class="btn primary" onclick="startUpdate()">立即更新</button>
            </div>
          </div>
        </body>
      </html>
    `;
  }
}
```

### 更新進度介面
```javascript
// 更新進度視窗
class UpdateProgressWindow {
  constructor() {
    this.window = new BrowserWindow({
      width: 400,
      height: 200,
      resizable: false,
      minimizable: false,
      maximizable: false,
      closable: false,
      alwaysOnTop: true,
      title: '正在更新 Markdown Editor'
    });
  }

  show(progress) {
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { 
              font-family: system-ui; 
              padding: 30px; 
              text-align: center;
              background: #fff;
            }
            .progress-container { 
              margin: 20px 0; 
            }
            .progress-bar {
              width: 100%;
              height: 8px;
              background: #e0e0e0;
              border-radius: 4px;
              overflow: hidden;
            }
            .progress-fill {
              height: 100%;
              background: #007AFF;
              width: ${progress.percent}%;
              transition: width 0.3s ease;
            }
            .progress-text { 
              margin-top: 10px; 
              color: #666; 
            }
          </style>
        </head>
        <body>
          <h2>正在下載更新</h2>
          <div class="progress-container">
            <div class="progress-bar">
              <div class="progress-fill"></div>
            </div>
            <div class="progress-text">
              ${progress.transferred} / ${progress.total} 
              (${Math.round(progress.percent)}%)
            </div>
          </div>
          <p>請稍候，下載完成後將自動安裝</p>
        </body>
      </html>
    `;

    this.window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  }
}
```

---

## 安全性考量

### 程式碼簽名
```javascript
// 簽名配置
const signingConfig = {
  // Windows 簽名
  win: {
    certificateFile: 'certificates/windows-cert.p12',
    certificatePassword: process.env.CSC_KEY_PASSWORD,
    signingHashAlgorithms: ['sha256'],
    timestampServer: 'http://timestamp.digicert.com'
  },
  
  // macOS 簽名
  mac: {
    identity: 'Developer ID Application: Your Name (TEAM_ID)',
    hardenedRuntime: true,
    entitlements: 'build/entitlements.mac.plist',
    entitlementsInherit: 'build/entitlements.mac.inherit.plist'
  }
};
```

### 安全驗證
```javascript
// src/main/security-validator.js
class SecurityValidator {
  static async validateInstaller(filePath) {
    // 驗證檔案完整性
    const hash = await this.calculateFileHash(filePath);
    const expectedHash = await this.getExpectedHash();
    
    if (hash !== expectedHash) {
      throw new Error('安裝檔案完整性驗證失敗');
    }

    // 驗證數位簽名
    if (process.platform === 'win32') {
      const isValidSignature = await this.verifyWindowsSignature(filePath);
      if (!isValidSignature) {
        throw new Error('安裝檔案簽名驗證失敗');
      }
    }

    return true;
  }

  static async verifyUpdateSource(updateInfo) {
    // 驗證更新來源
    const trustedHosts = [
      'github.com',
      'releases.markdowneditor.com'
    ];

    const updateUrl = new URL(updateInfo.url);
    if (!trustedHosts.includes(updateUrl.hostname)) {
      throw new Error('不受信任的更新來源');
    }

    return true;
  }
}
```

---

## 用戶支援和文件

### 安裝說明文件結構
```
docs/installation/
├── README.md                    # 總覽
├── windows.md                   # Windows 安裝指南
├── macos.md                     # macOS 安裝指南
├── linux.md                     # Linux 安裝指南
├── troubleshooting.md           # 常見問題
├── upgrade.md                   # 升級指南
├── uninstall.md                 # 卸載指南
└── portable.md                  # 便攜版使用指南
```

### 常見問題預防
```javascript
// src/main/installation-helper.js
class InstallationHelper {
  static async runPreInstallationChecks() {
    const checks = [
      this.checkSystemRequirements(),
      this.checkDiskSpace(),
      this.checkPermissions(),
      this.checkExistingInstallation(),
      this.checkConflictingSoftware()
    ];

    const results = await Promise.allSettled(checks);
    const issues = results
      .filter(result => result.status === 'rejected')
      .map(result => result.reason);

    if (issues.length > 0) {
      this.showPreInstallationWarnings(issues);
    }

    return issues.length === 0;
  }

  static async checkSystemRequirements() {
    const requirements = {
      minRam: 2 * 1024 * 1024 * 1024,  // 2GB
      minDisk: 200 * 1024 * 1024,      // 200MB
      supportedOS: {
        win32: ['10', '11'],
        darwin: ['10.15', '11', '12', '13'],
        linux: true  // 大部分現代 Linux 發行版
      }
    };

    const system = this.platformDetector.getSystemInfo();
    
    if (system.totalMemory < requirements.minRam) {
      throw new Error('系統記憶體不足（需要至少 2GB）');
    }

    // 更多檢查...
  }
}
```

### 錯誤回報機制
```javascript
// src/shared/installation-reporter.js
class InstallationReporter {
  static async reportInstallationIssue(error, context) {
    const report = {
      timestamp: new Date().toISOString(),
      error: {
        message: error.message,
        stack: error.stack,
        code: error.code
      },
      context: {
        platform: this.platformDetector.getPlatform(),
        version: process.versions,
        system: this.platformDetector.getSystemInfo()
      },
      installationStep: context.step,
      userAgent: navigator.userAgent
    };

    // 傳送到錯誤收集服務（匿名）
    await this.sendAnonymousReport(report);
  }

  static generateDiagnosticInfo() {
    return {
      platform: this.platformDetector.getCompatibilityReport(),
      permissions: this.checkPermissions(),
      diskSpace: this.checkDiskSpace(),
      networkConnectivity: this.checkNetwork(),
      installedSoftware: this.scanConflictingSoftware()
    };
  }
}
```

---

## 成效測量和優化

### 安裝成功率監控
```javascript
// 安裝遙測（匿名且用戶可選擇關閉）
class InstallationTelemetry {
  static async trackInstallationStart() {
    if (!this.isTelemetryEnabled()) return;

    await this.send('installation_started', {
      platform: this.platformDetector.getPlatform(),
      installer_type: this.getInstallerType(),
      timestamp: Date.now()
    });
  }

  static async trackInstallationComplete() {
    if (!this.isTelemetryEnabled()) return;

    await this.send('installation_completed', {
      duration: Date.now() - this.installStartTime,
      success: true
    });
  }

  static async trackInstallationError(error) {
    if (!this.isTelemetryEnabled()) return;

    await this.send('installation_error', {
      error_type: error.constructor.name,
      error_message: error.message,
      step: this.currentInstallStep
    });
  }
}
```

### A/B 測試框架
```javascript
// 不同安裝流程的 A/B 測試
class InstallationExperiments {
  static getExperimentVariant() {
    const userId = this.getAnonymousUserId();
    const hash = this.hashString(userId);
    
    return {
      onboarding_flow: hash % 2 === 0 ? 'simple' : 'detailed',
      default_install_location: hash % 3 === 0 ? 'program_files' : 'user_folder',
      post_install_actions: hash % 4 === 0 ? 'auto_launch' : 'manual_launch'
    };
  }
}
```

---

## 實施計劃

### 第一階段：基礎安裝包
- ✅ Windows NSIS 安裝程式
- ✅ macOS DMG 映像檔
- ✅ Linux AppImage 便攜版
- ✅ 基本的自動更新機制

### 第二階段：用戶體驗優化
- 🔄 首次使用引導系統
- 🔄 智能資料遷移
- 🔄 安裝前系統檢查
- 🔄 美化安裝界面

### 第三階段：分發渠道擴展
- 📋 套件管理器支援
- 📋 應用商店上架
- 📋 企業部署方案
- 📋 CDN 加速下載

### 第四階段：進階功能
- 📋 差異更新機制
- 📋 多語言安裝程式
- 📋 安裝分析和優化
- 📋 企業級管理工具

---

## 總結

這個安裝策略規劃提供了：

1. **多樣化的安裝選項**：滿足不同用戶需求
2. **優秀的首次體驗**：引導用戶快速上手
3. **安全可靠的分發**：數位簽名和來源驗證
4. **智能的更新機制**：無感且可控的自動更新
5. **完善的支援體系**：文件、問題診斷、錯誤回報

通過這個全面的安裝策略，可以確保用戶獲得最佳的軟體安裝和使用體驗，同時為產品的成功推廣奠定堅實基礎。