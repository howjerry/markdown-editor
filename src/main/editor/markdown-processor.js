/*
---
task_id: "2.5.2"
status: "Completed"
next_task: "2.5.3"
documentation_status: "Completed"
documentation_next_task: "2.5.3"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * MarkdownProcessor 類別
 * 負責 Markdown 語法解析、HTML 轉換和語法高亮
 * 整合 marked.js 和 Prism.js 提供完整的 Markdown 處理功能
 */

const path = require('path');
const { marked } = require('marked');
const Prism = require('prismjs');

// 載入常用的語言支援
require('prismjs/components/prism-javascript');
require('prismjs/components/prism-typescript');
require('prismjs/components/prism-jsx');
require('prismjs/components/prism-tsx');
require('prismjs/components/prism-python');
require('prismjs/components/prism-java');
require('prismjs/components/prism-csharp');
require('prismjs/components/prism-cpp');
require('prismjs/components/prism-c');
require('prismjs/components/prism-go');
require('prismjs/components/prism-rust');
require('prismjs/components/prism-php');
require('prismjs/components/prism-ruby');
require('prismjs/components/prism-swift');
require('prismjs/components/prism-kotlin');
require('prismjs/components/prism-css');
require('prismjs/components/prism-scss');
require('prismjs/components/prism-markup'); // HTML 語法高亮
require('prismjs/components/prism-xml');
require('prismjs/components/prism-json');
require('prismjs/components/prism-yaml');
require('prismjs/components/prism-markdown');
require('prismjs/components/prism-bash');
require('prismjs/components/prism-sql');

// 導入共享模組
const { 
  EDITOR_CONFIG,
  MARKDOWN_CONFIG 
} = require(path.join(__dirname, '../../shared/constants'));
const { 
  StringUtils 
} = require(path.join(__dirname, '../../shared/utils'));

class MarkdownProcessor {
  constructor(options = {}) {
    this.options = {
      // 解析選項
      breaks: true,            // 支援換行
      gfm: true,              // GitHub Flavored Markdown
      sanitize: false,        // 不消毒 HTML（可能需要調整）
      smartLists: true,       // 智慧列表
      smartypants: false,     // 智慧標點符號
      xhtml: false,           // 產生 XHTML
      headerIds: true,        // 自動產生標題 ID
      mangle: false,          // 不混淆郵件地址
      pedantic: false,        // 嚴格模式
      
      // 語法高亮選項
      highlight: true,        // 啟用語法高亮
      theme: 'default',       // Prism 主題
      lineNumbers: false,     // 顯示行號
      
      // 自訂選項
      enableTables: true,     // 啟用表格
      enableTaskLists: true,  // 啟用任務列表
      enableMath: false,      // 數學公式（可選）
      enableMermaid: false,   // 流程圖（可選）
      
      ...options
    };
    
    // 設定 marked 渲染器
    this.renderer = new marked.Renderer();
    this.setupRenderer();
    
    // 設定 marked 選項
    this.setupMarked();
    
    // 語法高亮快取
    this.highlightCache = new Map();
    this.cacheSize = 100;
    
    // 解析快取
    this.parseCache = new Map();
    this.parseCacheSize = 50;
    
    // 統計資訊
    this.stats = {
      parseCount: 0,
      highlightCount: 0,
      cacheHits: 0,
      totalParseTime: 0,
      totalHighlightTime: 0
    };
  }

  /**
   * 設定自訂渲染器
   */
  setupRenderer() {
    // 自訂程式碼區塊渲染
    this.renderer.code = (code, language) => {
      return this.renderCodeBlock(code, language);
    };
    
    // 自訂行內程式碼渲染
    this.renderer.codespan = (code) => {
      return this.renderInlineCode(code);
    };
    
    // 自訂標題渲染（添加錨點）
    this.renderer.heading = (text, level, raw, slugger) => {
      const id = this.generateHeadingId(raw);
      return `<h${level} id="${id}" class="heading-${level}">${text}</h${level}>`;
    };
    
    // 自訂連結渲染（安全處理）
    this.renderer.link = (href, title, text) => {
      return this.renderLink(href, title, text);
    };
    
    // 自訂圖片渲染
    this.renderer.image = (href, title, text) => {
      return this.renderImage(href, title, text);
    };
    
    // 自訂表格渲染
    this.renderer.table = (header, body) => {
      return this.renderTable(header, body);
    };
    
    // 自訂任務列表項目
    this.renderer.listitem = (text) => {
      return this.renderListItem(text);
    };
    
    // 自訂引用區塊
    this.renderer.blockquote = (quote) => {
      return this.renderBlockquote(quote);
    };
    
    // 自訂水平線
    this.renderer.hr = () => {
      return '<hr class="markdown-hr">';
    };
  }

  /**
   * 設定 marked 選項
   */
  setupMarked() {
    marked.setOptions({
      renderer: this.renderer,
      breaks: this.options.breaks,
      gfm: this.options.gfm,
      sanitize: this.options.sanitize,
      smartLists: this.options.smartLists,
      smartypants: this.options.smartypants,
      xhtml: this.options.xhtml,
      headerIds: this.options.headerIds,
      mangle: this.options.mangle,
      pedantic: this.options.pedantic
    });
  }

  /**
   * 解析 Markdown 文字為 HTML
   * @param {string} markdown - Markdown 文字
   * @param {Object} options - 解析選項
   * @returns {string} HTML 字串
   */
  parse(markdown, options = {}) {
    const startTime = performance.now();
    
    try {
      if (!markdown || typeof markdown !== 'string') {
        return '';
      }
      
      this.stats.parseCount++;
      
      // 檢查快取
      const cacheKey = this.generateCacheKey(markdown, options);
      if (this.parseCache.has(cacheKey)) {
        this.stats.cacheHits++;
        return this.parseCache.get(cacheKey);
      }
      
      // 預處理 Markdown
      const processedMarkdown = this.preprocessMarkdown(markdown);
      
      // 解析為 HTML
      const html = marked(processedMarkdown);
      
      // 後處理 HTML
      const finalHtml = this.postprocessHTML(html);
      
      // 快取結果
      this.cacheParseResult(cacheKey, finalHtml);
      
      const endTime = performance.now();
      this.stats.totalParseTime += (endTime - startTime);
      
      console.log(`Markdown 解析完成，耗時 ${(endTime - startTime).toFixed(2)}ms`);
      return finalHtml;
      
    } catch (error) {
      console.error('Markdown 解析失敗:', error);
      return this.renderError('Markdown 解析錯誤', error.message);
    }
  }

  /**
   * 僅進行語法高亮，不完整解析
   * @param {string} text - 原始文字
   * @returns {string} 高亮後的 HTML
   */
  highlight(text) {
    const startTime = performance.now();
    
    try {
      if (!text || typeof text !== 'string') {
        return '';
      }
      
      this.stats.highlightCount++;
      
      // 檢查快取
      const cacheKey = `highlight_${this.hashString(text)}`;
      if (this.highlightCache.has(cacheKey)) {
        this.stats.cacheHits++;
        return this.highlightCache.get(cacheKey);
      }
      
      // 進行語法高亮
      const highlightedText = this.applySyntaxHighlighting(text);
      
      // 快取結果
      this.cacheHighlightResult(cacheKey, highlightedText);
      
      const endTime = performance.now();
      this.stats.totalHighlightTime += (endTime - startTime);
      
      return highlightedText;
      
    } catch (error) {
      console.error('語法高亮失敗:', error);
      return text; // 返回原始文字
    }
  }

  /**
   * 渲染程式碼區塊
   */
  renderCodeBlock(code, language) {
    try {
      let highlightedCode = code;
      
      if (this.options.highlight && language && Prism.languages[language]) {
        highlightedCode = Prism.highlight(code, Prism.languages[language], language);
      }
      
      const lineNumbersClass = this.options.lineNumbers ? ' line-numbers' : '';
      const languageClass = language ? ` language-${language}` : '';
      
      return `<pre class="code-block${lineNumbersClass}"><code class="language-code${languageClass}">${highlightedCode}</code></pre>`;
    } catch (error) {
      console.warn('程式碼區塊高亮失敗:', error);
      return `<pre class="code-block"><code>${StringUtils.escapeHtml(code)}</code></pre>`;
    }
  }

  /**
   * 渲染行內程式碼
   */
  renderInlineCode(code) {
    return `<code class="inline-code">${StringUtils.escapeHtml(code)}</code>`;
  }

  /**
   * 渲染連結
   */
  renderLink(href, title, text) {
    // 安全檢查
    if (!this.isValidUrl(href)) {
      return text;
    }
    
    const titleAttr = title ? ` title="${StringUtils.escapeHtml(title)}"` : '';
    const target = this.isExternalUrl(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
    
    return `<a href="${StringUtils.escapeHtml(href)}"${titleAttr}${target} class="markdown-link">${text}</a>`;
  }

  /**
   * 渲染圖片
   */
  renderImage(href, title, text) {
    if (!this.isValidUrl(href)) {
      return `<span class="broken-image">[圖片: ${text}]</span>`;
    }
    
    const titleAttr = title ? ` title="${StringUtils.escapeHtml(title)}"` : '';
    const altAttr = ` alt="${StringUtils.escapeHtml(text)}"`;
    
    return `<img src="${StringUtils.escapeHtml(href)}"${altAttr}${titleAttr} class="markdown-image" loading="lazy">`;
  }

  /**
   * 渲染表格
   */
  renderTable(header, body) {
    return `<div class="table-wrapper"><table class="markdown-table"><thead>${header}</thead><tbody>${body}</tbody></table></div>`;
  }

  /**
   * 渲染列表項目（支援任務列表）
   */
  renderListItem(text) {
    // 檢查是否為任務列表項目
    const taskMatch = text.match(/^(\s*)<input\s+(disabled\s+)?type="checkbox"\s*(checked\s*)?\/?>(.*)$/);
    
    if (taskMatch && this.options.enableTaskLists) {
      const [, indent, , checked, content] = taskMatch;
      const checkedAttr = checked ? ' checked' : '';
      return `<li class="task-list-item">${indent}<input type="checkbox" class="task-checkbox" disabled${checkedAttr}>${content}</li>`;
    }
    
    return `<li>${text}</li>`;
  }

  /**
   * 渲染引用區塊
   */
  renderBlockquote(quote) {
    return `<blockquote class="markdown-blockquote">${quote}</blockquote>`;
  }

  // ================ 輔助方法 ================

  /**
   * 預處理 Markdown 文字
   */
  preprocessMarkdown(markdown) {
    let processed = markdown;
    
    // 處理任務列表
    if (this.options.enableTaskLists) {
      processed = processed.replace(/^(\s*)- \[ \]/gm, '$1- <input type="checkbox"/>');
      processed = processed.replace(/^(\s*)- \[x\]/gm, '$1- <input type="checkbox"x/>');
    }
    
    // 處理表格（確保正確格式）
    if (this.options.enableTables) {
      processed = this.normalizeTableFormat(processed);
    }
    
    return processed;
  }

  /**
   * 後處理 HTML
   */
  postprocessHTML(html) {
    let processed = html;
    
    // 添加表格包裝器
    processed = processed.replace(/<table>/g, '<div class="table-wrapper"><table class="markdown-table">');
    processed = processed.replace(/<\/table>/g, '</table></div>');
    
    // 處理空段落
    processed = processed.replace(/<p><\/p>/g, '');
    
    return processed;
  }

  /**
   * 套用語法高亮
   */
  applySyntaxHighlighting(text) {
    // 這裡可以實作即時的語法高亮
    // 例如高亮 Markdown 語法元素
    let highlighted = text;
    
    // 高亮標題
    highlighted = highlighted.replace(/^(#{1,6})\s+(.+)$/gm, 
      '<span class="md-heading">$1</span> <span class="md-heading-text">$2</span>');
    
    // 高亮粗體
    highlighted = highlighted.replace(/\*\*(.*?)\*\*/g, 
      '<span class="md-bold-marker">**</span><span class="md-bold">$1</span><span class="md-bold-marker">**</span>');
    
    // 高亮斜體
    highlighted = highlighted.replace(/\*(.*?)\*/g, 
      '<span class="md-italic-marker">*</span><span class="md-italic">$1</span><span class="md-italic-marker">*</span>');
    
    // 高亮行內程式碼
    highlighted = highlighted.replace(/`([^`]+)`/g, 
      '<span class="md-code-marker">`</span><span class="md-inline-code">$1</span><span class="md-code-marker">`</span>');
    
    return highlighted;
  }

  /**
   * 產生標題 ID
   */
  generateHeadingId(text) {
    return text
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fa5\s-]/g, '') // 移除特殊字元，保留中文
      .replace(/\s+/g, '-')                    // 空格替換為連字號
      .replace(/-+/g, '-')                     // 合併多個連字號
      .replace(/^-+|-+$/g, '');               // 移除開頭和結尾的連字號
  }

  /**
   * 正規化表格格式
   */
  normalizeTableFormat(text) {
    // 確保表格行的格式正確
    return text.replace(/\|(.+)\|/g, (match, content) => {
      const cells = content.split('|').map(cell => cell.trim());
      return '|' + cells.join('|') + '|';
    });
  }

  /**
   * 檢查是否為有效 URL
   */
  isValidUrl(url) {
    if (!url || typeof url !== 'string') return false;
    
    // 拒絕危險的協議
    if (/^(javascript|data|vbscript):/i.test(url)) {
      return false;
    }
    
    try {
      const urlObj = new URL(url);
      // 只允許安全的協議
      return ['http:', 'https:', 'ftp:', 'ftps:'].includes(urlObj.protocol);
    } catch {
      // 對於一些簡單的相對路徑，還是允許通過
      if (/^[./]/.test(url) || /^[a-zA-Z0-9]/.test(url)) {
        return true;
      }
      // 其他情況視為無效
      return false;
    }
  }

  /**
   * 檢查是否為外部 URL
   */
  isExternalUrl(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
    } catch {
      return false;
    }
  }

  /**
   * 產生快取鍵
   */
  generateCacheKey(text, options) {
    const optionsStr = JSON.stringify(options);
    return `${this.hashString(text)}_${this.hashString(optionsStr)}`;
  }

  /**
   * 簡單雜湊函式
   */
  hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 轉換為 32 位整數
    }
    return hash.toString(36);
  }

  /**
   * 快取解析結果
   */
  cacheParseResult(key, result) {
    if (this.parseCache.size >= this.parseCacheSize) {
      const firstKey = this.parseCache.keys().next().value;
      this.parseCache.delete(firstKey);
    }
    this.parseCache.set(key, result);
  }

  /**
   * 快取高亮結果
   */
  cacheHighlightResult(key, result) {
    if (this.highlightCache.size >= this.cacheSize) {
      const firstKey = this.highlightCache.keys().next().value;
      this.highlightCache.delete(firstKey);
    }
    this.highlightCache.set(key, result);
  }

  /**
   * 渲染錯誤訊息
   */
  renderError(title, message) {
    return `<div class="markdown-error">
      <h3>${title}</h3>
      <p>${StringUtils.escapeHtml(message)}</p>
    </div>`;
  }

  /**
   * 清除快取
   */
  clearCache() {
    this.parseCache.clear();
    this.highlightCache.clear();
    console.log('Markdown 處理快取已清除');
  }

  /**
   * 取得統計資訊
   */
  getStats() {
    return {
      ...this.stats,
      parseCacheSize: this.parseCache.size,
      highlightCacheSize: this.highlightCache.size,
      averageParseTime: this.stats.parseCount > 0 ? 
        this.stats.totalParseTime / this.stats.parseCount : 0,
      averageHighlightTime: this.stats.highlightCount > 0 ? 
        this.stats.totalHighlightTime / this.stats.highlightCount : 0,
      cacheHitRate: this.stats.parseCount > 0 ? 
        (this.stats.cacheHits / this.stats.parseCount) * 100 : 0
    };
  }

  /**
   * 更新選項
   */
  updateOptions(newOptions) {
    this.options = { ...this.options, ...newOptions };
    this.setupMarked();
    
    // 清除快取以使新選項生效
    this.clearCache();
    
    console.log('Markdown 處理器選項已更新');
  }
}

module.exports = MarkdownProcessor;