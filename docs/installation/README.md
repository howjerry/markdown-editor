# 安裝指南

歡迎使用 Markdown Editor！這是一個極簡的 Markdown 筆記編輯器，支援 Windows、macOS 和 Linux 三大平台。

## 🚀 快速開始

### 自動平台檢測

我們的下載頁面會自動檢測您的作業系統並推薦最適合的安裝方式：

- **Windows 用戶**：推薦使用 NSIS 安裝程式 (.exe)
- **macOS 用戶**：推薦使用 DMG 磁碟映像 (.dmg)  
- **Linux 用戶**：推薦使用 AppImage 便攜版 (.AppImage)

### 系統需求

| 平台 | 最低需求 | 推薦配置 |
|------|----------|----------|
| **Windows** | Windows 10 (64位元) | Windows 10/11 (64位元) |
| **macOS** | macOS 10.15 Catalina | macOS 11 Big Sur 或更新 |
| **Linux** | Ubuntu 18.04 / glibc 2.28+ | 現代 Linux 發行版 |
| **記憶體** | 2GB RAM | 4GB RAM 或更多 |
| **儲存空間** | 200MB 可用空間 | 500MB 可用空間 |

## 📦 下載選項

### Windows

| 安裝方式 | 檔案類型 | 適用情境 | 下載 |
|---------|----------|----------|------|
| **標準安裝** | `.exe` | 一般使用者，推薦選擇 | [下載安裝程式](https://github.com/username/markdown-editor-desktop/releases/latest) |
| **便攜版** | `.zip` | 免安裝，USB 隨身碟使用 | [下載便攜版](https://github.com/username/markdown-editor-desktop/releases/latest) |
| **Chocolatey** | 套件管理 | 開發者偏好 | `choco install markdown-editor` |
| **Winget** | 套件管理 | Windows 11 用戶 | `winget install MarkdownEditor.MarkdownEditor` |

### macOS

| 安裝方式 | 檔案類型 | 適用情境 | 下載 |
|---------|----------|----------|------|
| **DMG 安裝** | `.dmg` | 標準安裝方式，推薦選擇 | [Intel Mac](https://github.com/username/markdown-editor-desktop/releases/latest) / [Apple Silicon](https://github.com/username/markdown-editor-desktop/releases/latest) |
| **ZIP 壓縮** | `.zip` | 進階用戶 | [下載 ZIP](https://github.com/username/markdown-editor-desktop/releases/latest) |
| **Homebrew** | 套件管理 | 開發者偏好 | `brew install --cask markdown-editor` |

### Linux

| 安裝方式 | 檔案類型 | 適用情境 | 下載 |
|---------|----------|----------|------|
| **AppImage** | `.AppImage` | 通用便攜版，推薦選擇 | [下載 AppImage](https://github.com/username/markdown-editor-desktop/releases/latest) |
| **Debian 套件** | `.deb` | Ubuntu/Debian 系統 | [下載 DEB](https://github.com/username/markdown-editor-desktop/releases/latest) |
| **RPM 套件** | `.rpm` | Red Hat/Fedora 系統 | [下載 RPM](https://github.com/username/markdown-editor-desktop/releases/latest) |
| **TAR 壓縮** | `.tar.xz` | 通用壓縮檔 | [下載 TAR](https://github.com/username/markdown-editor-desktop/releases/latest) |

## 📋 詳細安裝說明

### 🪟 Windows 安裝

1. **下載安裝程式**：選擇適合的安裝檔案
2. **執行安裝**：雙擊 `.exe` 檔案
3. **選擇語言**：支援繁體中文、簡體中文、英文
4. **同意許可**：閱讀並同意軟體許可協議
5. **選擇目錄**：可自訂安裝位置
6. **選擇組件**：
   - ✅ 核心檔案（必選）
   - ✅ 桌面快捷方式（推薦）
   - ✅ 檔案關聯（推薦，關聯 .md 檔案）
7. **完成安裝**：等待安裝完成並啟動應用程式

**便攜版使用**：
1. 下載 ZIP 檔案
2. 解壓到任意資料夾
3. 執行 `Markdown Editor.exe`

### 🍎 macOS 安裝

1. **下載 DMG**：選擇對應架構（Intel 或 Apple Silicon）
2. **開啟 DMG**：雙擊下載的 DMG 檔案
3. **拖拽安裝**：將應用程式拖拽到 Applications 資料夾
4. **首次執行**：
   - 從 Launchpad 或 Applications 啟動
   - 如出現安全提示，請前往「系統偏好設定」>「安全性與隱私」允許執行

**終端機安裝（Homebrew）**：
```bash
# 安裝 Homebrew（如果尚未安裝）
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# 安裝 Markdown Editor
brew install --cask markdown-editor
```

### 🐧 Linux 安裝

#### AppImage（推薦）

1. **下載 AppImage**：下載 `.AppImage` 檔案
2. **設定執行權限**：
   ```bash
   chmod +x Markdown-Editor-*.AppImage
   ```
3. **執行應用程式**：
   ```bash
   ./Markdown-Editor-*.AppImage
   ```

#### Debian/Ubuntu (.deb)

```bash
# 下載 DEB 套件
wget https://github.com/username/markdown-editor-desktop/releases/latest/download/markdown-editor_*_amd64.deb

# 安裝套件
sudo dpkg -i markdown-editor_*_amd64.deb

# 安裝相依性（如果需要）
sudo apt-get install -f
```

#### Red Hat/Fedora (.rpm)

```bash
# 下載 RPM 套件
wget https://github.com/username/markdown-editor-desktop/releases/latest/download/markdown-editor-*.x86_64.rpm

# 安裝套件
sudo rpm -ivh markdown-editor-*.x86_64.rpm

# 或使用 dnf
sudo dnf install ./markdown-editor-*.x86_64.rpm
```

#### Arch Linux (AUR)

```bash
# 使用 yay
yay -S markdown-editor

# 使用 paru
paru -S markdown-editor
```

## 🔧 首次啟動設定

### 歡迎引導

首次啟動時，應用程式會顯示歡迎引導畫面：

1. **歡迎頁面**：介紹應用程式功能
2. **資料位置**：選擇筆記儲存位置
   - 預設：`~/Documents/Markdown Editor/`
   - 自訂：選擇偏好的資料夾
3. **匯入資料**：從其他來源匯入筆記
   - 瀏覽器版本 LocalStorage
   - 其他 Markdown 編輯器
4. **功能導覽**：快速了解主要功能

### 資料遷移

如果您之前使用過瀏覽器版本，應用程式會自動偵測並提供匯入選項：

- **自動偵測**：檢查瀏覽器 LocalStorage 中的筆記
- **一鍵匯入**：將所有筆記轉移到檔案系統
- **保持格式**：完整保留筆記內容和標籤

### 檔案關聯

安裝後，`.md` 和 `.markdown` 檔案將自動關聯到 Markdown Editor：

- **雙擊開啟**：直接用 Markdown Editor 開啟 Markdown 檔案
- **右鍵選單**：在檔案上點右鍵選擇「使用 Markdown Editor 編輯」

## 🔄 自動更新

Markdown Editor 內建自動更新功能：

- **自動檢查**：每日檢查新版本
- **背景下載**：在 WiFi 環境下自動下載
- **通知提示**：有新版本時顯示通知
- **一鍵更新**：點擊即可安裝新版本

### 更新設定

您可以在設定中調整更新行為：

- **檢查頻率**：每日/每週/手動
- **下載條件**：僅 WiFi/任何網路
- **安裝時機**：立即/閒置時/手動

## ❓ 常見問題

### Windows

**Q: 安裝時出現「Windows 已保護您的 PC」訊息**
A: 點擊「其他資訊」，然後選擇「仍要執行」。這是因為軟體尚未取得 Microsoft 認證。

**Q: 防毒軟體提示威脅**
A: 這是誤報，您可以將安裝檔案添加到防毒軟體的白名單中。

**Q: 無法關聯 .md 檔案**
A: 以系統管理員身分重新安裝，或手動設定檔案關聯。

### macOS

**Q: 無法開啟應用程式（已損壞）**
A: 執行以下命令：
```bash
xattr -cr "/Applications/Markdown Editor.app"
```

**Q: 應用程式未經 Apple 認證**
A: 前往「系統偏好設定」>「安全性與隱私」>「一般」，點擊「仍要開啟」。

### Linux

**Q: AppImage 無法執行**
A: 確保已安裝 FUSE：
```bash
# Ubuntu/Debian
sudo apt install fuse

# Fedora
sudo dnf install fuse
```

**Q: 缺少相依性**
A: 安裝必要的函式庫：
```bash
# Ubuntu/Debian
sudo apt install libnss3 libatk-bridge2.0-0 libdrm2 libgtk-3-0

# Fedora
sudo dnf install nss atk at-spi2-atk gtk3
```

## 🛠️ 進階安裝

### 企業部署

對於企業環境，我們提供：

- **靜默安裝**：
  ```cmd
  # Windows
  Markdown-Editor-setup.exe /S /D=C:\Program Files\Markdown Editor
  ```

- **群組原則**：支援 Windows 群組原則部署
- **套件管理**：支援各平台的套件管理器

### 開發版本

如果您想使用最新的開發版本：

1. 前往 [GitHub Actions](https://github.com/username/markdown-editor-desktop/actions)
2. 選擇最新的成功建置
3. 下載對應平台的 Artifacts

### 從原始碼建置

```bash
# 複製專案
git clone https://github.com/username/markdown-editor-desktop.git
cd markdown-editor-desktop

# 安裝相依性
npm install

# 建置應用程式
npm run build

# 打包
npm run pack
```

## 📞 取得協助

如果您在安裝過程中遇到問題：

- 📚 [詳細文件](https://github.com/username/markdown-editor-desktop/wiki)
- 🐛 [回報問題](https://github.com/username/markdown-editor-desktop/issues)
- 💬 [社群討論](https://github.com/username/markdown-editor-desktop/discussions)
- 📧 [聯絡我們](mailto:support@markdowneditor.com)

---

**祝您使用愉快！** 🎉

如果 Markdown Editor 對您有幫助，請考慮在 [GitHub](https://github.com/username/markdown-editor-desktop) 上給我們一顆星星 ⭐️