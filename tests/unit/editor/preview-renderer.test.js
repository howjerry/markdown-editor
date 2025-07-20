/**
 * PreviewRenderer 類別單元測試
 * 測試 Markdown 即時預覽渲染功能
 */

// 模擬依賴模組
const mockMarkdownProcessor = {
  parse: jest.fn((content) => `<p>${content}</p>`),
  updateOptions: jest.fn(),
  clearCache: jest.fn(),
  getStats: jest.fn(() => ({
    parseCount: 1,
    highlightCount: 0,
    cacheHits: 0
  }))
};

jest.mock('../../../src/main/editor/markdown-processor', () => {
  return jest.fn().mockImplementation(() => mockMarkdownProcessor);
});

const PreviewRenderer = require('../../../src/main/editor/preview-renderer');

describe('PreviewRenderer 類別測試', () => {
  let renderer;
  let mockEmit;

  beforeEach(() => {
    jest.clearAllMocks();
    
    renderer = new PreviewRenderer({
      autoUpdate: true,
      updateDelay: 100,
      theme: 'default'
    });
    
    // 模擬 emit 方法
    mockEmit = jest.fn();
    renderer.emit = mockEmit;
  });

  afterEach(() => {
    if (renderer) {
      renderer.destroy();
    }
  });

  describe('建構函式', () => {
    test('應該正確初始化預設選項', () => {
      expect(renderer.options.autoUpdate).toBe(true);
      expect(renderer.options.updateDelay).toBe(100);
      expect(renderer.options.syncScroll).toBe(true);
      expect(renderer.options.theme).toBe('default');
      expect(renderer.options.sanitizeHTML).toBe(true);
    });

    test('應該接受自訂選項', () => {
      const customRenderer = new PreviewRenderer({
        autoUpdate: false,
        theme: 'dark',
        mathSupport: true,
        customCSS: 'body { color: red; }'
      });

      expect(customRenderer.options.autoUpdate).toBe(false);
      expect(customRenderer.options.theme).toBe('dark');
      expect(customRenderer.options.mathSupport).toBe(true);
      expect(customRenderer.options.customCSS).toBe('body { color: red; }');
      
      customRenderer.destroy();
    });

    test('應該初始化快取和統計', () => {
      expect(renderer.renderCache).toBeInstanceOf(Map);
      expect(renderer.stats.renderCount).toBe(0);
      expect(renderer.stats.totalRenderTime).toBe(0);
      expect(renderer.stats.cacheHits).toBe(0);
    });

    test('應該設定 MarkdownProcessor', () => {
      expect(renderer.markdownProcessor).toBeDefined();
    });
  });

  describe('updateContent 方法', () => {
    test('應該能更新基本內容', async () => {
      const content = '# 標題\n\n這是段落。';
      
      await renderer.updateContent(content);
      
      // 等待防抖完成
      await new Promise(resolve => setTimeout(resolve, 150));
      
      expect(mockMarkdownProcessor.parse).toHaveBeenCalledWith(content, {});
      expect(renderer.stats.renderCount).toBeGreaterThan(0);
    });

    test('空內容應該渲染空狀態', async () => {
      await renderer.updateContent('');
      
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('preview-updated'),
        expect.objectContaining({
          html: expect.stringContaining('開始撰寫 Markdown 內容')
        })
      );
    });

    test('相同內容不應該重複渲染', async () => {
      const content = '# 標題';
      
      await renderer.updateContent(content);
      await renderer.updateContent(content); // 第二次相同內容
      
      // 等待防抖完成
      await new Promise(resolve => setTimeout(resolve, 150));
      
      expect(mockMarkdownProcessor.parse).toHaveBeenCalledTimes(1);
    });

    test('強制更新應該重新渲染', async () => {
      const content = '# 標題';
      
      await renderer.updateContent(content);
      // 等待第一次渲染完成
      await new Promise(resolve => setTimeout(resolve, 150));
      
      mockMarkdownProcessor.parse.mockClear();
      await renderer.updateContent(content, { forceUpdate: true });
      // 等待第二次渲染完成
      await new Promise(resolve => setTimeout(resolve, 150));
      
      expect(mockMarkdownProcessor.parse).toHaveBeenCalledTimes(1);
    });
  });

  describe('快取功能', () => {
    test('應該使用快取', () => {
      const content = '# 測試標題';
      
      // 手動添加快取來模擬快取命中
      const cacheKey = renderer._generateCacheKey(content, {});
      const mockHTML = '<html><body><h1>測試標題</h1></body></html>';
      renderer._cacheResult(cacheKey, mockHTML);
      
      // 檢查快取是否存在
      expect(renderer.renderCache.has(cacheKey)).toBe(true);
      expect(renderer.renderCache.get(cacheKey)).toBe(mockHTML);
    });

    test('clearCache 應該清除所有快取', () => {
      // 添加一些快取項目
      renderer.renderCache.set('test1', '<p>test1</p>');
      renderer.renderCache.set('test2', '<p>test2</p>');
      
      expect(renderer.renderCache.size).toBe(2);
      
      renderer.clearCache();
      
      expect(renderer.renderCache.size).toBe(0);
      expect(mockMarkdownProcessor.clearCache).toHaveBeenCalled();
    });

    test('快取應該有大小限制', () => {
      renderer.cacheSize = 2;
      
      // 添加超過限制的快取項目
      renderer._cacheResult('key1', 'value1');
      renderer._cacheResult('key2', 'value2');
      renderer._cacheResult('key3', 'value3'); // 應該移除最舊的
      
      expect(renderer.renderCache.size).toBe(2);
      expect(renderer.renderCache.has('key1')).toBe(false); // 最舊的被移除
      expect(renderer.renderCache.has('key2')).toBe(true);
      expect(renderer.renderCache.has('key3')).toBe(true);
    });
  });

  describe('主題和樣式', () => {
    test('應該生成基礎 CSS', () => {
      const css = renderer._generateCSSLinks();
      
      expect(css).toContain('markdown-preview');
      expect(css).toContain('code-block');
      expect(css).toContain('markdown-table');
      expect(css).toContain('task-list-item');
    });

    test('dark 主題應該生成對應 CSS', () => {
      const darkRenderer = new PreviewRenderer({ theme: 'dark' });
      const css = darkRenderer._generateThemeCSS();
      
      expect(css).toContain('data-theme="dark"');
      expect(css).toContain('--preview-bg: #1e1e1e');
      expect(css).toContain('--preview-text: #d4d4d4');
      
      darkRenderer.destroy();
    });

    test('應該包含自訂 CSS', () => {
      const customRenderer = new PreviewRenderer({
        customCSS: 'body { background: red; }'
      });
      
      const css = customRenderer._generateCustomStyles();
      expect(css).toContain('body { background: red; }');
      
      customRenderer.destroy();
    });
  });

  describe('腳本生成', () => {
    test('數學支援應該生成 KaTeX 腳本', () => {
      const mathRenderer = new PreviewRenderer({ mathSupport: true });
      const scripts = mathRenderer._generateScripts();
      
      expect(scripts).toContain('katex');
      expect(scripts).toContain('math-formula');
      
      mathRenderer.destroy();
    });

    test('Mermaid 支援應該生成對應腳本', () => {
      const mermaidRenderer = new PreviewRenderer({ mermaidSupport: true });
      const scripts = mermaidRenderer._generateScripts();
      
      expect(scripts).toContain('mermaid');
      expect(scripts).toContain('startOnLoad');
      
      mermaidRenderer.destroy();
    });

    test('滾動同步應該生成對應腳本', () => {
      const scripts = renderer._generateScripts();
      
      expect(scripts).toContain('handlePreviewScroll');
      expect(scripts).toContain('handleEditorScroll');
      expect(scripts).toContain('scroll');
    });
  });

  describe('HTML 建立', () => {
    test('應該建立完整的 HTML 文件', () => {
      const content = '<h1>測試標題</h1><p>測試段落</p>';
      const html = renderer._buildFullHTML(content);
      
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html lang="zh-TW">');
      expect(html).toContain('<meta charset="UTF-8">');
      expect(html).toContain('markdown-preview');
      expect(html).toContain(content);
    });

    test('應該包含主題屬性', () => {
      const content = '<p>測試</p>';
      const html = renderer._buildFullHTML(content);
      
      expect(html).toContain('data-theme="default"');
    });
  });

  describe('內容處理', () => {
    test('應該處理數學公式', () => {
      const mathRenderer = new PreviewRenderer({ mathSupport: true });
      const content = '這是 $x^2$ 和 $$y = mx + b$$';
      const processed = mathRenderer._prepareMathContent(content);
      
      expect(processed).toContain('<span class="math-formula">x^2</span>');
      expect(processed).toContain('<div class="math-formula display-math">y = mx + b</div>');
      
      mathRenderer.destroy();
    });

    test('應該處理 Mermaid 圖表', () => {
      const mermaidRenderer = new PreviewRenderer({ mermaidSupport: true });
      const content = '```mermaid\ngraph TD\nA --> B\n```';
      const processed = mermaidRenderer._prepareMermaidContent(content);
      
      expect(processed).toContain('<div class="mermaid-diagram">');
      expect(processed).toContain('graph TD\nA --> B');
      
      mermaidRenderer.destroy();
    });

    test('應該安全化 HTML', () => {
      const html = '<p>正常內容</p><script>alert("danger")</script><iframe src="evil"></iframe>';
      const sanitized = renderer._sanitizeHTML(html);
      
      expect(sanitized).toContain('<p>正常內容</p>');
      expect(sanitized).not.toContain('<script>');
      expect(sanitized).not.toContain('<iframe>');
    });

    test('應該處理圖片載入錯誤', () => {
      const html = '<img src="test.jpg" alt="測試圖片">';
      const processed = renderer._processImages(html);
      
      expect(processed).toContain('onerror=');
      expect(processed).toContain('圖片載入失敗');
    });

    test('應該為外部連結添加安全屬性', () => {
      const html = '<a href="https://example.com">外部連結</a>';
      const processed = renderer._processLinks(html);
      
      expect(processed).toContain('target="_blank"');
      expect(processed).toContain('rel="noopener noreferrer"');
    });
  });

  describe('目錄生成', () => {
    test('應該生成目錄', () => {
      const html = `
        <h1 id="heading-1">標題一</h1>
        <h2 id="heading-2">標題二</h2>
        <h3 id="heading-3">標題三</h3>
      `;
      
      const toc = renderer._generateTableOfContents(html);
      
      expect(toc).toContain('table-of-contents');
      expect(toc).toContain('目錄');
      expect(toc).toContain('#heading-1');
      expect(toc).toContain('#heading-2');
      expect(toc).toContain('#heading-3');
      expect(toc).toContain('標題一');
      expect(toc).toContain('標題二');
      expect(toc).toContain('標題三');
    });

    test('無標題時不應該生成目錄', () => {
      const html = '<p>只有段落內容</p>';
      const toc = renderer._generateTableOfContents(html);
      
      expect(toc).toBe('');
    });
  });

  describe('滾動同步', () => {
    test('setCurrentLine 應該更新當前行', async () => {
      renderer.lastContent = '# 標題\n段落';
      
      renderer.setCurrentLine(2);
      
      expect(renderer.currentLineNumber).toBe(2);
    });

    test('toggleScrollSync 應該切換滾動同步', () => {
      expect(renderer.scrollSyncEnabled).toBe(true);
      
      renderer.toggleScrollSync(false);
      
      expect(renderer.scrollSyncEnabled).toBe(false);
      expect(renderer.options.syncScroll).toBe(false);
    });

    test('_handleEditorScroll 應該更新編輯器滾動位置', () => {
      renderer._handleEditorScroll(100);
      
      expect(renderer.editorScrollPosition).toBe(100);
      expect(renderer.stats.scrollSyncCount).toBe(1);
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('sync-scroll'),
        expect.objectContaining({
          source: 'editor',
          position: 100
        })
      );
    });

    test('_handlePreviewScroll 應該更新預覽滾動位置', () => {
      renderer._handlePreviewScroll(150);
      
      expect(renderer.previewScrollPosition).toBe(150);
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('sync-scroll'),
        expect.objectContaining({
          source: 'preview',
          position: 150
        })
      );
    });
  });

  describe('選項更新', () => {
    test('updateOptions 應該更新選項', () => {
      const newOptions = {
        theme: 'dark',
        mathSupport: true,
        updateDelay: 500
      };
      
      renderer.updateOptions(newOptions);
      
      expect(renderer.options.theme).toBe('dark');
      expect(renderer.options.mathSupport).toBe(true);
      expect(renderer.options.updateDelay).toBe(500);
      expect(mockMarkdownProcessor.updateOptions).toHaveBeenCalled();
    });

    test('更新選項應該清除快取', () => {
      renderer.renderCache.set('test', 'value');
      
      renderer.updateOptions({ theme: 'dark' });
      
      expect(renderer.renderCache.size).toBe(0);
    });
  });

  describe('統計資訊', () => {
    test('getStats 應該返回正確的統計資訊', () => {
      renderer.stats.renderCount = 5;
      renderer.stats.totalRenderTime = 100;
      renderer.stats.cacheHits = 2;
      
      const stats = renderer.getStats();
      
      expect(stats.renderCount).toBe(5);
      expect(stats.averageRenderTime).toBe(20);
      expect(stats.cacheHitRate).toBe(40);
      expect(stats.markdownProcessorStats).toBeDefined();
    });
  });

  describe('匯出功能', () => {
    test('exportHTML 應該生成完整的 HTML', async () => {
      const content = '# 標題\n\n段落內容';
      const html = await renderer.exportHTML(content, { includeTOC: true });
      
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<p>');
      expect(html).toContain('段落內容');
      expect(mockMarkdownProcessor.parse).toHaveBeenCalledWith(
        content,
        expect.objectContaining({ generateTOC: true, forceUpdate: true })
      );
    });
  });

  describe('輔助方法', () => {
    test('_hashString 應該產生一致的雜湊', () => {
      const text = '測試文字';
      const hash1 = renderer._hashString(text);
      const hash2 = renderer._hashString(text);
      
      expect(hash1).toBe(hash2);
      expect(typeof hash1).toBe('string');
    });

    test('_generateCacheKey 應該考慮內容和選項', () => {
      const content = '# 標題';
      const options1 = { theme: 'light' };
      const options2 = { theme: 'dark' };
      
      const key1 = renderer._generateCacheKey(content, options1);
      const key2 = renderer._generateCacheKey(content, options2);
      
      expect(key1).not.toBe(key2);
    });
  });

  describe('錯誤處理', () => {
    test('渲染錯誤應該顯示錯誤訊息', () => {
      const error = new Error('測試錯誤');
      renderer._renderError(error);
      
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('preview-updated'),
        expect.objectContaining({
          html: expect.stringContaining('預覽渲染錯誤')
        })
      );
    });

    test('_performRender 錯誤應該觸發錯誤事件', async () => {
      mockMarkdownProcessor.parse.mockImplementation(() => {
        throw new Error('解析失敗');
      });
      
      await renderer._performRender('# 標題');
      
      expect(mockEmit).toHaveBeenCalledWith(
        expect.stringContaining('error'),
        expect.any(Error)
      );
    });
  });

  describe('銷毀', () => {
    test('destroy 應該清理資源', () => {
      const removeAllListenersSpy = jest.spyOn(renderer, 'removeAllListeners');
      const clearCacheSpy = jest.spyOn(renderer, 'clearCache');
      
      renderer.destroy();
      
      expect(removeAllListenersSpy).toHaveBeenCalled();
      expect(clearCacheSpy).toHaveBeenCalled();
      expect(renderer.markdownProcessor).toBeNull();
    });
  });
});