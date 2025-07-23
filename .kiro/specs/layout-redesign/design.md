# 版面重新設計 - 設計文檔

## 概述

本設計文檔描述了 Markdown 編輯器的版面重新設計方案。此設計專注於將現有的 Electron 桌面應用程式轉換為極簡主義風格的視覺體驗，同時**嚴格保持所有現有功能不變**。設計將透過更新 CSS 樣式系統來實現，不修改任何 JavaScript 功能邏輯。

### 設計理念
- **極簡主義**：最大化內容空間，移除視覺雜訊
- **敘事導向**：創造沉浸式的單欄滾動體驗
- **高對比度**：純粹的黑白配色系統
- **流暢動畫**：細膩的過渡效果增強體驗

## 架構

### 技術架構概覽

```mermaid
graph TD
    A[Electron 主程序] --> B[渲染程序]
    B --> C[AppShell 容器]
    C --> D[Header 導覽]
    C --> E[Sidebar 側邊欄]
    C --> F[EditorPanel 編輯器]
    C --> G[Footer 狀態列]
    
    H[CSS 變數系統] --> I[主題系統]
    I --> J[淺色主題]
    I --> K[深色主題]
    I --> L[極簡主題 - 新增]
```

### 實作策略
1. **保留現有架構**：維持 Electron 應用程式的模組化結構
2. **CSS 優先**：所有視覺更新透過 CSS 實現
3. **漸進式更新**：分階段實施，確保功能完整性
4. **主題擴展**：新增極簡主題，保留原有主題選項

## 組件和介面

### 1. 設計系統更新

#### 色彩系統重新定義
```css
/* 新增極簡主題變數 */
:root[data-theme="minimal"] {
  /* 基礎色彩 - 高對比黑白 */
  --color-background: #ffffff;
  --color-surface: #ffffff;
  --color-border: #000000;
  
  /* 文字色彩 */
  --color-text-primary: #000000;
  --color-text-secondary: #333333;
  --color-text-tertiary: #666666;
  
  /* 互動色彩 - 極簡化 */
  --color-primary: #000000;
  --color-primary-hover: #333333;
  --color-primary-light: #f0f0f0;
  
  /* 移除彩色語義色彩，改用灰階 */
  --color-success: #000000;
  --color-warning: #333333;
  --color-error: #000000;
}
```

#### 間距系統優化
```css
:root[data-theme="minimal"] {
  /* 增大留白空間 */
  --spacing-content-padding: 64px;
  --spacing-section-gap: 80px;
  --spacing-paragraph: 32px;
  
  /* 編輯器特定間距 */
  --editor-line-height: 1.8;
  --editor-paragraph-spacing: 24px;
}
```

#### 動畫系統增強
```css
:root[data-theme="minimal"] {
  /* 流暢的過渡效果 */
  --transition-base: 300ms cubic-bezier(0.4, 0, 0.2, 1);
  --transition-slow: 500ms cubic-bezier(0.4, 0, 0.2, 1);
  
  /* 滾動動畫 */
  --animation-fade-in: fadeIn 800ms ease-out;
  --animation-slide-up: slideUp 600ms ease-out;
}
```

### 2. AppShell 重新設計

#### 版面結構調整
- **最大內容寬度**：1200px，水平置中
- **側邊欄行為**：
  - 桌面版：預設收合，hover 時展開
  - 行動版：全螢幕覆蓋模式
- **主要內容區**：單欄式設計，最大化垂直空間

#### 實作細節
```css
[data-theme="minimal"] .app-shell {
  --sidebar-width: 280px;
  --sidebar-collapsed-width: 60px;
  --header-height: 0; /* 隱藏頂部導覽 */
  
  display: grid;
  grid-template-columns: var(--sidebar-collapsed-width) 1fr;
  transition: grid-template-columns var(--transition-base);
}

[data-theme="minimal"] .app-shell:hover {
  grid-template-columns: var(--sidebar-width) 1fr;
}

[data-theme="minimal"] .app-main {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--spacing-content-padding);
}
```

### 3. 導覽系統（Sidebar）重新設計

#### 隱藏式漢堡選單
- 收合狀態：僅顯示圖示
- 展開動畫：滑入效果
- 內容優先：減少視覺干擾

```css
[data-theme="minimal"] .app-sidebar {
  background: var(--color-background);
  border-right: 1px solid var(--color-border);
  overflow: hidden;
  transition: all var(--transition-base);
}

[data-theme="minimal"] .sidebar-content {
  opacity: 0;
  transform: translateX(-20px);
  transition: all var(--transition-base);
}

[data-theme="minimal"] .app-shell:hover .sidebar-content {
  opacity: 1;
  transform: translateX(0);
}
```

### 4. 編輯器面板（EditorPanel）視覺優化

#### 極簡工具列
```css
[data-theme="minimal"] .editor-toolbar {
  background: transparent;
  border-bottom: 1px solid var(--color-border);
  padding: 16px 0;
}

[data-theme="minimal"] .toolbar-button {
  background: none;
  border: none;
  color: var(--color-text-secondary);
  transition: all var(--transition-base);
}

[data-theme="minimal"] .toolbar-button:hover {
  color: var(--color-text-primary);
  transform: translateY(-2px);
}
```

#### 編輯區域優化
```css
[data-theme="minimal"] .editor-content {
  font-size: 18px;
  line-height: var(--editor-line-height);
  color: var(--color-text-primary);
  padding: var(--spacing-content-padding);
}

[data-theme="minimal"] .editor-content::selection {
  background: var(--color-text-primary);
  color: var(--color-background);
}
```

### 5. 章節標記系統

#### 大號數字標示
```css
[data-theme="minimal"] .section-number {
  position: absolute;
  left: -80px;
  top: 0;
  font-size: 120px;
  font-weight: 100;
  font-family: 'Helvetica Neue', Arial, sans-serif;
  color: var(--color-text-tertiary);
  opacity: 0.1;
  transition: all var(--transition-slow);
}

[data-theme="minimal"] .section:hover .section-number {
  opacity: 0.3;
  transform: translateX(10px);
}
```

### 6. 動態效果實作

#### 滾動觸發動畫
```css
[data-theme="minimal"] .animate-on-scroll {
  opacity: 0;
  transform: translateY(30px);
  transition: all var(--transition-slow);
}

[data-theme="minimal"] .animate-on-scroll.in-view {
  opacity: 1;
  transform: translateY(0);
}
```

#### 漸進式載入
```css
[data-theme="minimal"] .content-block {
  animation: var(--animation-fade-in);
  animation-fill-mode: both;
}

[data-theme="minimal"] .content-block:nth-child(1) { animation-delay: 0ms; }
[data-theme="minimal"] .content-block:nth-child(2) { animation-delay: 100ms; }
[data-theme="minimal"] .content-block:nth-child(3) { animation-delay: 200ms; }
```

## 資料模型

### 主題系統擴展

現有的主題系統將新增 "minimal" 選項：

```javascript
// 主題設定結構（不修改邏輯，僅新增選項）
{
  theme: 'minimal' | 'light' | 'dark' | 'auto',
  // 其他現有設定保持不變
}
```

### CSS 類別命名空間

為避免影響現有功能，所有極簡主題樣式都將使用 `[data-theme="minimal"]` 選擇器：

```css
/* 確保樣式隔離 */
[data-theme="minimal"] .component {
  /* 極簡主題特定樣式 */
}
```

## 錯誤處理

### 樣式降級策略
1. **瀏覽器相容性**：使用 CSS 特性查詢確保降級
2. **動畫效能**：提供 `prefers-reduced-motion` 支援
3. **主題切換**：確保切換時無閃爍或佈局跳動

```css
/* 動畫降級 */
@media (prefers-reduced-motion: reduce) {
  [data-theme="minimal"] * {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

## 測試策略

### 視覺回歸測試
1. **截圖對比**：確保功能區域未受影響
2. **響應式測試**：驗證各種螢幕尺寸
3. **主題切換**：確保平滑過渡

### 功能保護測試
1. **快速鍵測試**：驗證所有快速鍵正常運作
2. **互動測試**：確保拖放、編輯等功能正常
3. **資料測試**：確認 LocalStorage 資料完整性

### 效能測試
1. **動畫效能**：確保 60fps 流暢度
2. **載入效能**：CSS 不應顯著增加載入時間
3. **記憶體使用**：監控動畫對記憶體的影響

## 實作計劃

### 第一階段：基礎設施
1. 創建 minimal.css 主題檔案
2. 更新 variables.css 支援極簡變數
3. 在 UIManager 中新增主題選項

### 第二階段：核心組件
1. 實作 AppShell 極簡佈局
2. 更新 Sidebar 隱藏式設計
3. 優化 EditorPanel 視覺效果

### 第三階段：動畫和細節
1. 實作滾動觸發動畫
2. 新增章節標記系統
3. 優化過渡效果

### 第四階段：測試和優化
1. 執行視覺回歸測試
2. 效能調優
3. 跨瀏覽器相容性測試

## 設計決策說明

### 為什麼選擇 CSS-only 方案？
1. **風險最小化**：不修改 JavaScript 確保功能完整性
2. **易於回退**：主題系統允許使用者切換回原主題
3. **維護性**：CSS 修改不影響應用程式邏輯

### 為什麼保留原有主題？
1. **使用者選擇**：不同使用者有不同偏好
2. **漸進式採用**：允許使用者逐步適應新設計
3. **A/B 測試**：可比較不同主題的使用者體驗

### 動畫設計考量
1. **效能優先**：使用 CSS transform 和 opacity
2. **無障礙性**：支援減少動畫偏好
3. **意義性**：動畫服務於內容，而非裝飾

## 附錄：技術參考

### CSS 架構圖
```mermaid
graph LR
    A[main.css] --> B[variables.css]
    A --> C[base.css]
    A --> D[themes/]
    D --> E[light.css]
    D --> F[dark.css]
    D --> G[minimal.css - 新增]
    A --> H[components/]
    
    G --> I[覆寫變數]
    G --> J[極簡樣式]
    G --> K[動畫定義]
```

### 瀏覽器支援
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

所有使用的 CSS 特性都有良好的瀏覽器支援，包括 CSS Grid、CSS Variables 和現代動畫 API。