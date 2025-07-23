/*
---
task_id: "2.5.3"
status: "Completed"
next_task: "2.5.4"
documentation_status: "Completed"
documentation_next_task: "2.5.4"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * PreviewRenderer 類別
 * 負責 Markdown 即時預覽渲染和展示
 * 整合 MarkdownProcessor 提供實時 HTML 渲染功能
 */

const path = require('path');
const EventEmitter = require('events');
const MarkdownProcessor = require('./markdown-processor');

// 導入共享模組
const { 
  EDITOR_CONFIG,
  MARKDOWN_CONFIG,
  PERFORMANCE_CONFIG,
  EVENTS
} = require(path.join(__dirname, '../../shared/constants'));
const { 
  StringUtils,
  PerformanceUtils 
} = require(path.join(__dirname, '../../shared/utils'));

class PreviewRenderer extends EventEmitter {
  constructor(options = {}) {
    super();
    
    this.options = {
      // 渲染選項
      autoUpdate: true,           // 自動更新預覽
      updateDelay: 300,           // 更新延遲（毫秒）
      syncScroll: true,           // 同步滾動
      mathSupport: false,         // 數學公式支援
      mermaidSupport: false,      // 流程圖支援
      highlightCurrentLine: true, // 高亮當前行
      
      // 主題和樣式
      theme: 'default',           // 預覽主題
      customCSS: '',              // 自訂 CSS
      fontFamily: 'system-ui, sans-serif',
      fontSize: '16px',
      lineHeight: '1.6',
      maxWidth: '800px',
      
      // 安全選項
      sanitizeHTML: true,         // 清理 HTML
      allowScripts: false,        // 允許腳本執行
      allowIframes: false,        // 允許 iframe
      
      ...options
    };
    
    // 初始化 Markdown 處理器
    this.markdownProcessor = new MarkdownProcessor({
      breaks: true,
      gfm: true,
      sanitize: this.options.sanitizeHTML,
      highlight: true,
      enableTables: true,
      enableTaskLists: true,
      enableMath: this.options.mathSupport,
      enableMermaid: this.options.mermaidSupport
    });
    
    // 狀態管理
    this.isRendering = false;
    this.lastContent = '';
    this.lastScrollPosition = 0;
    this.currentLineNumber = 1;
    
    // 渲染快取
    this.renderCache = new Map();
    this.cacheSize = 30;
    
    // 滾動同步管理
    this.scrollSyncEnabled = this.options.syncScroll;
    this.editorScrollPosition = 0;
    this.previewScrollPosition = 0;
    
    // 統計資訊
    this.stats = {
      renderCount: 0,
      totalRenderTime: 0,
      cacheHits: 0,
      scrollSyncCount: 0,
      mathRenderCount: 0,
      mermaidRenderCount: 0
    };
    
    // 設定防抖函式
    this.debouncedUpdate = PerformanceUtils.debounce(
      this._performRender.bind(this),
      this.options.updateDelay
    );
    
    // 初始化事件處理
    this._setupEventHandlers();
    
    console.log('PreviewRenderer 初始化完成');
  }

  /**
   * 設定事件處理器
   */
  _setupEventHandlers() {
    // MarkdownProcessor 不是 EventEmitter，直接設定滾動同步事件
    this.on('editor-scroll', this._handleEditorScroll.bind(this));
    this.on('preview-scroll', this._handlePreviewScroll.bind(this));
  }

  /**
   * 更新預覽內容
   * @param {string} content - Markdown 內容
   * @param {Object} options - 更新選項
   */
  updateContent(content, options = {}) {
    if (!content || typeof content !== 'string') {
      this._renderEmpty();
      return;
    }
    
    // 檢查內容是否變化
    if (content === this.lastContent && !options.forceUpdate) {
      return;
    }
    
    this.lastContent = content;
    
    if (this.options.autoUpdate) {
      this.debouncedUpdate(content, options);
    } else {
      this._performRender(content, options);
    }
  }

  /**
   * 執行實際渲染
   * @param {string} content - Markdown 內容
   * @param {Object} options - 渲染選項
   */
  async _performRender(content, options = {}) {
    const startTime = performance.now();
    
    try {
      this.isRendering = true;
      this.stats.renderCount++;
      
      // 檢查快取
      const cacheKey = this._generateCacheKey(content, options);
      if (this.renderCache.has(cacheKey)) {
        this.stats.cacheHits++;
        const cachedResult = this.renderCache.get(cacheKey);
        this._displayContent(cachedResult);
        return;
      }
      
      // 渲染 Markdown
      const html = await this._renderMarkdown(content, options);
      
      // 後處理 HTML
      const processedHTML = await this._postProcessHTML(html, options);
      
      // 建立完整的 HTML 文件
      const finalHTML = this._buildFullHTML(processedHTML, options);
      
      // 快取結果
      this._cacheResult(cacheKey, finalHTML);
      
      // 顯示內容
      this._displayContent(finalHTML);
      
      // 處理特殊渲染
      if (this.options.mathSupport) {
        await this._renderMath();
      }
      
      if (this.options.mermaidSupport) {
        await this._renderMermaid();
      }
      
      // 觸發渲染完成事件
      const endTime = performance.now();
      const renderTime = endTime - startTime;
      this.stats.totalRenderTime += renderTime;
      
      this.emit(EVENTS.EDITOR.PREVIEW_RENDERED, {
        content: finalHTML,
        renderTime,
        cached: false,
        stats: this.getStats()
      });
      
      console.log(`預覽渲染完成，耗時 ${renderTime.toFixed(2)}ms`);
      
    } catch (error) {
      console.error('預覽渲染失敗:', error);
      this._renderError(error);
      this.emit(EVENTS.EDITOR.ERROR, error);
    } finally {
      this.isRendering = false;
    }
  }

  /**
   * 渲染 Markdown 為 HTML
   * @param {string} content - Markdown 內容
   * @param {Object} options - 渲染選項
   * @returns {string} HTML 字串
   */
  async _renderMarkdown(content, options) {
    // 預處理內容
    const preprocessedContent = this._preprocessContent(content, options);
    
    // 使用 MarkdownProcessor 渲染
    const html = this.markdownProcessor.parse(preprocessedContent, options);
    
    return html;
  }

  /**
   * 預處理 Markdown 內容
   * @param {string} content - 原始內容
   * @param {Object} options - 處理選項
   * @returns {string} 預處理後的內容
   */
  _preprocessContent(content, options) {
    let processed = content;
    
    // 處理當前行高亮
    if (this.options.highlightCurrentLine && options.currentLine) {
      processed = this._addLineMarkers(processed, options.currentLine);
    }
    
    // 處理數學公式
    if (this.options.mathSupport) {
      processed = this._prepareMathContent(processed);
    }
    
    // 處理 Mermaid 圖表
    if (this.options.mermaidSupport) {
      processed = this._prepareMermaidContent(processed);
    }
    
    return processed;
  }

  /**
   * 後處理 HTML 內容
   * @param {string} html - 原始 HTML
   * @param {Object} options - 處理選項
   * @returns {string} 後處理的 HTML
   */
  async _postProcessHTML(html, options) {
    let processed = html;
    
    // 安全化 HTML
    if (this.options.sanitizeHTML) {
      processed = this._sanitizeHTML(processed);
    }
    
    // 添加行號和錨點
    processed = this._addLineAnchors(processed);
    
    // 處理圖片載入
    processed = this._processImages(processed);
    
    // 處理連結
    processed = this._processLinks(processed);
    
    // 添加目錄
    if (options.generateTOC) {
      processed = this._generateTableOfContents(processed) + processed;
    }
    
    return processed;
  }

  /**
   * 建立完整的 HTML 文件
   * @param {string} content - HTML 內容
   * @param {Object} options - 建立選項
   * @returns {string} 完整的 HTML 文件
   */
  _buildFullHTML(content, options) {
    const cssLinks = this._generateCSSLinks();
    const customStyles = this._generateCustomStyles();
    const scripts = this._generateScripts();
    
    return `<!DOCTYPE html>
<html lang="zh-TW">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Markdown Preview</title>
  ${cssLinks}
  ${customStyles}
</head>
<body>
  <div class="markdown-preview" data-theme="${this.options.theme}">
    <div class="content-wrapper">
      ${content}
    </div>
  </div>
  ${scripts}
</body>
</html>`;
  }

  /**
   * 生成 CSS 連結
   * @returns {string} CSS 連結 HTML
   */
  _generateCSSLinks() {
    const baseCSS = `
    <style>
      /* 基礎樣式 */
      body {
        margin: 0;
        padding: 0;
        font-family: ${this.options.fontFamily};
        font-size: ${this.options.fontSize};
        line-height: ${this.options.lineHeight};
        background-color: var(--preview-bg, #ffffff);
        color: var(--preview-text, #333333);
      }
      
      .markdown-preview {
        max-width: ${this.options.maxWidth};
        margin: 0 auto;
        padding: 2rem;
      }
      
      .content-wrapper {
        position: relative;
      }
      
      /* 當前行高亮 */
      .current-line-highlight {
        background-color: var(--current-line-bg, #fffbdd);
        border-left: 3px solid var(--current-line-border, #f0c000);
        padding-left: 1rem;
        margin-left: -1rem;
      }
      
      /* 程式碼區塊樣式 */
      .code-block {
        background-color: var(--code-bg, #f8f8f8);
        border: 1px solid var(--code-border, #e1e1e1);
        border-radius: 4px;
        padding: 1rem;
        overflow-x: auto;
        font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Fira Code', monospace;
      }
      
      /* 表格樣式 */
      .table-wrapper {
        overflow-x: auto;
        margin: 1rem 0;
      }
      
      .markdown-table {
        width: 100%;
        border-collapse: collapse;
        border: 1px solid var(--table-border, #e1e1e1);
      }
      
      .markdown-table th,
      .markdown-table td {
        padding: 0.75rem;
        text-align: left;
        border-bottom: 1px solid var(--table-border, #e1e1e1);
      }
      
      .markdown-table th {
        background-color: var(--table-header-bg, #f8f9fa);
        font-weight: 600;
      }
      
      /* 任務列表樣式 */
      .task-list-item {
        list-style-type: none;
        position: relative;
      }
      
      .task-checkbox {
        margin-right: 0.5rem;
      }
      
      /* 圖片樣式 */
      .markdown-image {
        max-width: 100%;
        height: auto;
        border-radius: 4px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      }
      
      /* 連結樣式 */
      .markdown-link {
        color: var(--link-color, #0066cc);
        text-decoration: none;
      }
      
      .markdown-link:hover {
        text-decoration: underline;
      }
      
      /* 引用區塊樣式 */
      .markdown-blockquote {
        border-left: 4px solid var(--blockquote-border, #ddd);
        margin: 1rem 0;
        padding: 0 1rem;
        color: var(--blockquote-text, #666);
        font-style: italic;
      }
      
      /* 水平線樣式 */
      .markdown-hr {
        border: none;
        height: 1px;
        background-color: var(--hr-color, #e1e1e1);
        margin: 2rem 0;
      }
      
      /* 錯誤樣式 */
      .markdown-error {
        background-color: #ffebee;
        border: 1px solid #ffcdd2;
        border-radius: 4px;
        padding: 1rem;
        color: #c62828;
      }
      
      /* 數學公式樣式 */
      .math-formula {
        font-family: 'KaTeX', serif;
      }
      
      /* Mermaid 圖表樣式 */
      .mermaid-diagram {
        text-align: center;
        margin: 1rem 0;
      }
      
      /* 目錄樣式 */
      .table-of-contents {
        background-color: var(--toc-bg, #f8f9fa);
        border: 1px solid var(--toc-border, #e1e1e1);
        border-radius: 4px;
        padding: 1rem;
        margin-bottom: 2rem;
      }
      
      .table-of-contents h3 {
        margin-top: 0;
        color: var(--toc-heading, #333);
      }
      
      .table-of-contents ul {
        list-style-type: none;
        padding-left: 0;
      }
      
      .table-of-contents li {
        margin: 0.25rem 0;
      }
      
      .table-of-contents a {
        color: var(--toc-link, #0066cc);
        text-decoration: none;
      }
      
      .table-of-contents a:hover {
        text-decoration: underline;
      }
    </style>`;
    
    // 添加主題特定的 CSS
    const themeCSS = this._generateThemeCSS();
    
    return baseCSS + themeCSS;
  }

  /**
   * 生成主題 CSS
   * @returns {string} 主題 CSS
   */
  _generateThemeCSS() {
    if (this.options.theme === 'dark') {
      return `
      <style>
        .markdown-preview[data-theme="dark"] {
          --preview-bg: #1e1e1e;
          --preview-text: #d4d4d4;
          --current-line-bg: #2d2d30;
          --current-line-border: #f0c000;
          --code-bg: #262626;
          --code-border: #404040;
          --table-border: #404040;
          --table-header-bg: #2d2d30;
          --link-color: #4fc3f7;
          --blockquote-border: #666;
          --blockquote-text: #aaa;
          --hr-color: #404040;
          --toc-bg: #2d2d30;
          --toc-border: #404040;
          --toc-heading: #d4d4d4;
          --toc-link: #4fc3f7;
        }
      </style>`;
    }
    
    return '';
  }

  /**
   * 生成自訂樣式
   * @returns {string} 自訂樣式 HTML
   */
  _generateCustomStyles() {
    if (this.options.customCSS) {
      return `<style>${this.options.customCSS}</style>`;
    }
    return '';
  }

  /**
   * 生成腳本
   * @returns {string} 腳本 HTML
   */
  _generateScripts() {
    let scripts = '';
    
    // 數學公式渲染腳本
    if (this.options.mathSupport) {
      scripts += `
      <script src="https://cdn.jsdelivr.net/npm/katex@0.16.0/dist/katex.min.js"></script>
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.0/dist/katex.min.css">
      <script>
        document.addEventListener('DOMContentLoaded', function() {
          const mathElements = document.querySelectorAll('.math-formula');
          mathElements.forEach(element => {
            try {
              katex.render(element.textContent, element, {
                throwOnError: false,
                displayMode: element.classList.contains('display-math')
              });
            } catch (error) {
              console.warn('Math rendering error:', error);
            }
          });
        });
      </script>`;
    }
    
    // Mermaid 圖表渲染腳本
    if (this.options.mermaidSupport) {
      scripts += `
      <script src="https://cdn.jsdelivr.net/npm/mermaid@9.4.0/dist/mermaid.min.js"></script>
      <script>
        document.addEventListener('DOMContentLoaded', function() {
          mermaid.initialize({ startOnLoad: true });
        });
      </script>`;
    }
    
    // 滾動同步腳本
    if (this.options.syncScroll) {
      scripts += `
      <script>
        window.addEventListener('scroll', function() {
          const scrollPosition = window.pageYOffset || document.documentElement.scrollTop;
          if (window.parent && window.parent.handlePreviewScroll) {
            window.parent.handlePreviewScroll(scrollPosition);
          }
        });
        
        window.handleEditorScroll = function(scrollPosition) {
          const maxScroll = document.body.scrollHeight - window.innerHeight;
          const targetScroll = Math.min(scrollPosition, maxScroll);
          window.scrollTo(0, targetScroll);
        };
      </script>`;
    }
    
    return scripts;
  }

  /**
   * 顯示內容
   * @param {string} html - HTML 內容
   */
  _displayContent(html) {
    this.emit(EVENTS.EDITOR.PREVIEW_UPDATED, {
      html,
      timestamp: Date.now()
    });
  }

  /**
   * 渲染空內容
   */
  _renderEmpty() {
    const emptyHTML = this._buildFullHTML(`
      <div class="empty-preview">
        <p>開始撰寫 Markdown 內容...</p>
      </div>
    `);
    
    this._displayContent(emptyHTML);
  }

  /**
   * 渲染錯誤
   * @param {Error} error - 錯誤物件
   */
  _renderError(error) {
    const errorHTML = this._buildFullHTML(`
      <div class="markdown-error">
        <h3>預覽渲染錯誤</h3>
        <p>${StringUtils.escapeHtml(error.message)}</p>
      </div>
    `);
    
    this._displayContent(errorHTML);
  }

  // ================ 輔助方法 ================

  /**
   * 生成快取鍵
   * @param {string} content - 內容
   * @param {Object} options - 選項
   * @returns {string} 快取鍵
   */
  _generateCacheKey(content, options) {
    const optionsStr = JSON.stringify(options);
    return `${this._hashString(content)}_${this._hashString(optionsStr)}_${this.options.theme}`;
  }

  /**
   * 簡單雜湊函式
   * @param {string} str - 字串
   * @returns {string} 雜湊值
   */
  _hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  /**
   * 快取結果
   * @param {string} key - 快取鍵
   * @param {string} result - 結果
   */
  _cacheResult(key, result) {
    if (this.renderCache.size >= this.cacheSize) {
      const firstKey = this.renderCache.keys().next().value;
      this.renderCache.delete(firstKey);
    }
    this.renderCache.set(key, result);
  }

  /**
   * 添加行標記
   * @param {string} content - 內容
   * @param {number} currentLine - 當前行號
   * @returns {string} 處理後的內容
   */
  _addLineMarkers(content, currentLine) {
    const lines = content.split('\n');
    if (currentLine > 0 && currentLine <= lines.length) {
      lines[currentLine - 1] = `<div class="current-line-highlight">${lines[currentLine - 1]}</div>`;
    }
    return lines.join('\n');
  }

  /**
   * 準備數學內容
   * @param {string} content - 內容
   * @returns {string} 處理後的內容
   */
  _prepareMathContent(content) {
    // 先處理顯示數學公式 $$...$$ (必須在行內公式之前處理)
    content = content.replace(/\$\$([^$]+)\$\$/g, '<div class="math-formula display-math">$1</div>');
    
    // 處理行內數學公式 $...$
    content = content.replace(/\$([^$]+)\$/g, '<span class="math-formula">$1</span>');
    
    return content;
  }

  /**
   * 準備 Mermaid 內容
   * @param {string} content - 內容
   * @returns {string} 處理後的內容
   */
  _prepareMermaidContent(content) {
    // 處理 Mermaid 圖表
    return content.replace(/```mermaid\n([\s\S]*?)\n```/g, (match, diagram) => {
      return `<div class="mermaid-diagram">${diagram}</div>`;
    });
  }

  /**
   * 安全化 HTML
   * @param {string} html - HTML 內容
   * @returns {string} 安全的 HTML
   */
  _sanitizeHTML(html) {
    if (!this.options.allowScripts) {
      html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    }
    
    if (!this.options.allowIframes) {
      html = html.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '');
    }
    
    return html;
  }

  /**
   * 添加行錨點
   * @param {string} html - HTML 內容
   * @returns {string} 處理後的 HTML
   */
  _addLineAnchors(html) {
    // 為標題添加錨點
    return html.replace(/<h([1-6]) id="([^"]*)"([^>]*)>/g, (match, level, id, attrs) => {
      return `<h${level} id="${id}"${attrs}><a href="#${id}" class="heading-anchor">#</a>`;
    });
  }

  /**
   * 處理圖片
   * @param {string} html - HTML 內容
   * @returns {string} 處理後的 HTML
   */
  _processImages(html) {
    // 添加圖片載入錯誤處理
    return html.replace(/<img([^>]+)>/g, (match, attrs) => {
      return `<img${attrs} onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjEwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZjBmMGYwIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzk5OSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9IjAuM2VtIj7lnJblg4/ovIXovb3lpLHmlYg8L3RleHQ+PC9zdmc+'; this.alt='圖片載入失敗';">`;
    });
  }

  /**
   * 處理連結
   * @param {string} html - HTML 內容
   * @returns {string} 處理後的 HTML
   */
  _processLinks(html) {
    // 為外部連結添加安全屬性
    return html.replace(/<a\s+href="(https?:\/\/[^"]+)"([^>]*)>/g, (match, href, attrs) => {
      if (!attrs.includes('target=')) {
        attrs += ' target="_blank" rel="noopener noreferrer"';
      }
      return `<a href="${href}"${attrs}>`;
    });
  }

  /**
   * 生成目錄
   * @param {string} html - HTML 內容
   * @returns {string} 目錄 HTML
   */
  _generateTableOfContents(html) {
    const headings = [];
    const headingRegex = /<h([1-6]) id="([^"]*)"[^>]*>(.*?)<\/h[1-6]>/g;
    let match;
    
    while ((match = headingRegex.exec(html)) !== null) {
      headings.push({
        level: parseInt(match[1]),
        id: match[2],
        text: match[3].replace(/<[^>]*>/g, '')  // 移除 HTML 標籤
      });
    }
    
    if (headings.length === 0) {
      return '';
    }
    
    let tocHTML = '<div class="table-of-contents"><h3>目錄</h3><ul>';
    
    headings.forEach(heading => {
      const indent = '  '.repeat(heading.level - 1);
      tocHTML += `${indent}<li><a href="#${heading.id}">${heading.text}</a></li>`;
    });
    
    tocHTML += '</ul></div>';
    
    return tocHTML;
  }

  /**
   * 處理編輯器滾動
   * @param {number} scrollPosition - 滾動位置
   */
  _handleEditorScroll(scrollPosition) {
    if (!this.scrollSyncEnabled) return;
    
    this.editorScrollPosition = scrollPosition;
    this.stats.scrollSyncCount++;
    
    // 同步預覽滾動
    this.emit(EVENTS.EDITOR.SYNC_SCROLL, {
      source: 'editor',
      position: scrollPosition
    });
  }

  /**
   * 處理預覽滾動
   * @param {number} scrollPosition - 滾動位置
   */
  _handlePreviewScroll(scrollPosition) {
    if (!this.scrollSyncEnabled) return;
    
    this.previewScrollPosition = scrollPosition;
    
    // 同步編輯器滾動（需要計算對應位置）
    this.emit(EVENTS.EDITOR.SYNC_SCROLL, {
      source: 'preview',
      position: scrollPosition
    });
  }

  /**
   * 渲染數學公式
   */
  async _renderMath() {
    this.stats.mathRenderCount++;
    // 數學公式渲染邏輯將在前端處理
  }

  /**
   * 渲染 Mermaid 圖表
   */
  async _renderMermaid() {
    this.stats.mermaidRenderCount++;
    // Mermaid 圖表渲染邏輯將在前端處理
  }

  // ================ 公用方法 ================

  /**
   * 設定當前行號
   * @param {number} lineNumber - 行號
   */
  setCurrentLine(lineNumber) {
    this.currentLineNumber = lineNumber;
    
    if (this.options.highlightCurrentLine && this.lastContent) {
      this.updateContent(this.lastContent, { 
        currentLine: lineNumber,
        forceUpdate: true 
      });
    }
  }

  /**
   * 切換滾動同步
   * @param {boolean} enabled - 是否啟用
   */
  toggleScrollSync(enabled) {
    this.scrollSyncEnabled = enabled;
    this.options.syncScroll = enabled;
  }

  /**
   * 更新預覽選項
   * @param {Object} newOptions - 新選項
   */
  updateOptions(newOptions) {
    this.options = { ...this.options, ...newOptions };
    
    // 更新 Markdown 處理器選項
    if (newOptions.mathSupport !== undefined || 
        newOptions.mermaidSupport !== undefined ||
        newOptions.sanitizeHTML !== undefined) {
      this.markdownProcessor.updateOptions({
        enableMath: this.options.mathSupport,
        enableMermaid: this.options.mermaidSupport,
        sanitize: this.options.sanitizeHTML
      });
    }
    
    // 更新防抖延遲
    if (newOptions.updateDelay !== undefined) {
      this.debouncedUpdate = PerformanceUtils.debounce(
        this._performRender.bind(this),
        this.options.updateDelay
      );
    }
    
    // 清除快取以使新選項生效
    this.clearCache();
    
    // 重新渲染
    if (this.lastContent) {
      this.updateContent(this.lastContent, { forceUpdate: true });
    }
    
    console.log('預覽渲染器選項已更新');
  }

  /**
   * 清除快取
   */
  clearCache() {
    this.renderCache.clear();
    if (this.markdownProcessor && typeof this.markdownProcessor.clearCache === 'function') {
      this.markdownProcessor.clearCache();
    }
    console.log('預覽渲染快取已清除');
  }

  /**
   * 獲取統計資訊
   * @returns {Object} 統計資訊
   */
  getStats() {
    return {
      ...this.stats,
      renderCacheSize: this.renderCache.size,
      averageRenderTime: this.stats.renderCount > 0 ? 
        this.stats.totalRenderTime / this.stats.renderCount : 0,
      cacheHitRate: this.stats.renderCount > 0 ? 
        (this.stats.cacheHits / this.stats.renderCount) * 100 : 0,
      markdownProcessorStats: this.markdownProcessor.getStats()
    };
  }

  /**
   * 匯出為 HTML
   * @param {string} content - Markdown 內容
   * @param {Object} options - 匯出選項
   * @returns {string} 完整的 HTML 文件
   */
  async exportHTML(content, options = {}) {
    const exportOptions = {
      ...options,
      generateTOC: options.includeTOC || false,
      forceUpdate: true
    };
    
    const html = await this._renderMarkdown(content, exportOptions);
    const processedHTML = await this._postProcessHTML(html, exportOptions);
    const finalHTML = this._buildFullHTML(processedHTML, exportOptions);
    
    return finalHTML;
  }

  /**
   * 銷毀預覽渲染器
   */
  destroy() {
    this.removeAllListeners();
    this.clearCache();
    this.markdownProcessor = null;
    console.log('PreviewRenderer 已銷毀');
  }
}

module.exports = PreviewRenderer;