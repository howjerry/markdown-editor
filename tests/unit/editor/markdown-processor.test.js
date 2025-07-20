/**
 * MarkdownProcessor 類別單元測試
 * 測試 Markdown 語法解析和高亮功能
 */

// 模擬依賴模組
const mockRenderer = {
  code: jest.fn(),
  codespan: jest.fn(),
  heading: jest.fn(),
  link: jest.fn(),
  image: jest.fn(),
  table: jest.fn(),
  listitem: jest.fn(),
  blockquote: jest.fn(),
  hr: jest.fn()
};

jest.mock('marked', () => {
  const MockRenderer = jest.fn().mockImplementation(() => mockRenderer);
  
  const marked = jest.fn();
  marked.Renderer = MockRenderer;
  marked.setOptions = jest.fn();
  
  return { marked };
});

jest.mock('prismjs', () => ({
  highlight: jest.fn((code, grammar, language) => `<highlighted>${code}</highlighted>`),
  languages: {
    javascript: {},
    typescript: {},
    python: {},
    html: {},
    css: {},
    markdown: {}
  }
}));

// 模擬 Prism 語言包載入 - 只模擬存在的包
jest.mock('prismjs/components/prism-javascript', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-typescript', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-jsx', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-tsx', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-python', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-java', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-csharp', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-cpp', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-c', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-go', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-rust', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-php', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-ruby', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-swift', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-kotlin', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-css', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-scss', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-markup', () => {}, { virtual: true }); // HTML 在 Prism 中稱為 markup
jest.mock('prismjs/components/prism-xml', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-json', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-yaml', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-markdown', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-bash', () => {}, { virtual: true });
jest.mock('prismjs/components/prism-sql', () => {}, { virtual: true });

const { marked } = require('marked');
const Prism = require('prismjs');
const MarkdownProcessor = require('../../../src/main/editor/markdown-processor');

describe('MarkdownProcessor 類別測試', () => {
  let processor;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // 設定 marked 模擬
    marked.mockImplementation((text) => `<p>${text}</p>`);
    marked.setOptions = jest.fn();
    
    processor = new MarkdownProcessor();
  });

  describe('建構函式', () => {
    test('應該正確初始化預設選項', () => {
      expect(processor.options.breaks).toBe(true);
      expect(processor.options.gfm).toBe(true);
      expect(processor.options.highlight).toBe(true);
      expect(processor.options.enableTables).toBe(true);
      expect(processor.options.enableTaskLists).toBe(true);
    });

    test('應該接受自訂選項', () => {
      const customProcessor = new MarkdownProcessor({
        breaks: false,
        highlight: false,
        theme: 'dark'
      });

      expect(customProcessor.options.breaks).toBe(false);
      expect(customProcessor.options.highlight).toBe(false);
      expect(customProcessor.options.theme).toBe('dark');
    });

    test('應該初始化快取和統計', () => {
      expect(processor.highlightCache).toBeInstanceOf(Map);
      expect(processor.parseCache).toBeInstanceOf(Map);
      expect(processor.stats.parseCount).toBe(0);
      expect(processor.stats.highlightCount).toBe(0);
    });
  });

  describe('parse 方法', () => {
    test('應該能解析基本 Markdown', () => {
      const markdown = '# 標題\n\n這是段落。';
      const result = processor.parse(markdown);

      expect(marked).toHaveBeenCalledWith(markdown);
      expect(result).toContain('<p>');
      expect(processor.stats.parseCount).toBe(1);
    });

    test('空內容應該返回空字串', () => {
      expect(processor.parse('')).toBe('');
      expect(processor.parse(null)).toBe('');
      expect(processor.parse(undefined)).toBe('');
    });

    test('應該使用快取', () => {
      const markdown = '測試內容';
      
      processor.parse(markdown);
      processor.parse(markdown); // 第二次應該使用快取

      expect(marked).toHaveBeenCalledTimes(1);
      expect(processor.stats.cacheHits).toBe(1);
    });

    test('解析錯誤時應該返回錯誤訊息', () => {
      marked.mockImplementation(() => {
        throw new Error('解析錯誤');
      });

      const result = processor.parse('# 標題');
      expect(result).toContain('Markdown 解析錯誤');
    });
  });

  describe('highlight 方法', () => {
    test('應該能進行語法高亮', () => {
      const text = '# 標題\n**粗體**\n*斜體*';
      const result = processor.highlight(text);

      expect(result).toContain('md-heading');
      expect(result).toContain('md-bold');
      expect(result).toContain('md-italic');
      expect(processor.stats.highlightCount).toBe(1);
    });

    test('空內容應該返回空字串', () => {
      expect(processor.highlight('')).toBe('');
      expect(processor.highlight(null)).toBe('');
      expect(processor.highlight(undefined)).toBe('');
    });

    test('應該使用快取', () => {
      const text = '# 測試標題';
      
      const result1 = processor.highlight(text);
      const result2 = processor.highlight(text);

      expect(result1).toBe(result2);
      expect(processor.stats.cacheHits).toBe(1);
    });

    test('錯誤時應該返回原始文字', () => {
      const text = '測試文字';
      // 模擬錯誤
      jest.spyOn(processor, 'applySyntaxHighlighting').mockImplementation(() => {
        throw new Error('高亮錯誤');
      });

      const result = processor.highlight(text);
      expect(result).toBe(text);
    });
  });

  describe('renderCodeBlock 方法', () => {
    test('應該渲染基本程式碼區塊', () => {
      const code = 'console.log("hello");';
      const result = processor.renderCodeBlock(code, 'javascript');

      expect(result).toContain('<pre class="code-block">');
      expect(result).toContain('<code class="language-code language-javascript">');
      expect(Prism.highlight).toHaveBeenCalledWith(code, Prism.languages.javascript, 'javascript');
    });

    test('未知語言應該不進行高亮', () => {
      const code = 'some code';
      const result = processor.renderCodeBlock(code, 'unknown');

      expect(result).toContain(code);
      expect(Prism.highlight).not.toHaveBeenCalled();
    });

    test('無語言指定應該正常渲染', () => {
      const code = 'plain text';
      const result = processor.renderCodeBlock(code);

      expect(result).toContain('<pre class="code-block">');
      expect(result).toContain(code);
    });
  });

  describe('renderInlineCode 方法', () => {
    test('應該渲染行內程式碼', () => {
      const code = 'console.log()';
      const result = processor.renderInlineCode(code);

      expect(result).toContain('<code class="inline-code">');
      expect(result).toContain(code);
    });
  });

  describe('renderLink 方法', () => {
    test('應該渲染有效連結', () => {
      const result = processor.renderLink('https://example.com', '標題', '連結文字');

      expect(result).toContain('<a href="https://example.com"');
      expect(result).toContain('title="標題"');
      expect(result).toContain('target="_blank"');
      expect(result).toContain('連結文字');
    });

    test('內部連結不應該有 target="_blank"', () => {
      const result = processor.renderLink('/internal', null, '內部連結');

      expect(result).not.toContain('target="_blank"');
      expect(result).toContain('內部連結');
    });

    test('無效連結應該只返回文字', () => {
      const result = processor.renderLink('javascript:alert(1)', null, '文字');

      expect(result).toBe('文字');
    });
  });

  describe('renderImage 方法', () => {
    test('應該渲染有效圖片', () => {
      const result = processor.renderImage('https://example.com/image.jpg', '標題', 'alt文字');

      expect(result).toContain('<img src="https://example.com/image.jpg"');
      expect(result).toContain('alt="alt文字"');
      expect(result).toContain('title="標題"');
      expect(result).toContain('loading="lazy"');
    });

    test('無效圖片 URL 應該顯示佔位符', () => {
      const result = processor.renderImage('javascript:alert(1)', null, 'alt文字');

      expect(result).toContain('<span class="broken-image">');
      expect(result).toContain('[圖片: alt文字]');
    });
  });

  describe('renderTable 方法', () => {
    test('應該渲染表格', () => {
      const header = '<tr><th>標題</th></tr>';
      const body = '<tr><td>內容</td></tr>';
      const result = processor.renderTable(header, body);

      expect(result).toContain('<div class="table-wrapper">');
      expect(result).toContain('<table class="markdown-table">');
      expect(result).toContain('<thead>');
      expect(result).toContain('<tbody>');
    });
  });

  describe('renderListItem 方法', () => {
    test('應該渲染普通列表項目', () => {
      const result = processor.renderListItem('普通項目');

      expect(result).toBe('<li>普通項目</li>');
    });

    test('應該渲染任務列表項目', () => {
      const checkedTask = processor.renderListItem('<input type="checkbox" checked/>完成的任務');
      const uncheckedTask = processor.renderListItem('<input type="checkbox"/>未完成的任務');

      expect(checkedTask).toContain('class="task-list-item"');
      expect(checkedTask).toContain('checked');
      expect(uncheckedTask).toContain('class="task-list-item"');
      expect(uncheckedTask).not.toContain('checked');
    });
  });

  describe('renderBlockquote 方法', () => {
    test('應該渲染引用區塊', () => {
      const result = processor.renderBlockquote('引用內容');

      expect(result).toContain('<blockquote class="markdown-blockquote">');
      expect(result).toContain('引用內容');
    });
  });

  describe('輔助方法測試', () => {
    test('generateHeadingId 應該產生正確的 ID', () => {
      expect(processor.generateHeadingId('This is a Heading')).toBe('this-is-a-heading');
      expect(processor.generateHeadingId('中文標題')).toBe('中文標題');
      expect(processor.generateHeadingId('Mixed 中文 & English!')).toBe('mixed-中文-english');
    });

    test('isValidUrl 應該正確驗證 URL', () => {
      expect(processor.isValidUrl('https://example.com')).toBe(true);
      expect(processor.isValidUrl('http://example.com')).toBe(true);
      expect(processor.isValidUrl('/relative/path')).toBe(true);
      expect(processor.isValidUrl('./file.jpg')).toBe(true);
      expect(processor.isValidUrl('invalid-url')).toBe(true); // 相對路徑
      expect(processor.isValidUrl('')).toBe(false);
    });

    test('isExternalUrl 應該正確判斷外部 URL', () => {
      expect(processor.isExternalUrl('https://example.com')).toBe(true);
      expect(processor.isExternalUrl('http://example.com')).toBe(true);
      expect(processor.isExternalUrl('/relative/path')).toBe(false);
      expect(processor.isExternalUrl('file.jpg')).toBe(false);
    });

    test('hashString 應該產生一致的雜湊', () => {
      const text = '測試文字';
      const hash1 = processor.hashString(text);
      const hash2 = processor.hashString(text);

      expect(hash1).toBe(hash2);
      expect(typeof hash1).toBe('string');
    });
  });

  describe('快取管理', () => {
    test('clearCache 應該清除所有快取', () => {
      processor.parse('測試1');
      processor.highlight('測試2');

      expect(processor.parseCache.size).toBeGreaterThan(0);
      expect(processor.highlightCache.size).toBeGreaterThan(0);

      processor.clearCache();

      expect(processor.parseCache.size).toBe(0);
      expect(processor.highlightCache.size).toBe(0);
    });

    test('快取應該有大小限制', () => {
      processor.parseCacheSize = 2;

      processor.parse('內容1');
      processor.parse('內容2');
      processor.parse('內容3'); // 應該移除最舊的快取

      expect(processor.parseCache.size).toBe(2);
    });
  });

  describe('統計和選項', () => {
    test('getStats 應該返回正確的統計資訊', () => {
      processor.parse('測試');
      processor.highlight('測試');

      const stats = processor.getStats();

      expect(stats.parseCount).toBe(1);
      expect(stats.highlightCount).toBe(1);
      expect(stats.parseCacheSize).toBeDefined();
      expect(stats.averageParseTime).toBeGreaterThanOrEqual(0);
    });

    test('updateOptions 應該更新選項並清除快取', () => {
      processor.parse('測試');
      expect(processor.parseCache.size).toBeGreaterThan(0);

      processor.updateOptions({ theme: 'dark' });

      expect(processor.options.theme).toBe('dark');
      expect(processor.parseCache.size).toBe(0);
    });
  });

  describe('預處理和後處理', () => {
    test('應該預處理任務列表', () => {
      const markdown = '- [ ] 未完成\n- [x] 已完成';
      const processed = processor.preprocessMarkdown(markdown);

      expect(processed).toContain('<input type="checkbox"/>');
      expect(processed).toContain('<input type="checkbox"x/>');
    });

    test('應該後處理 HTML', () => {
      const html = '<table><tr><td>內容</td></tr></table><p></p>';
      const processed = processor.postprocessHTML(html);

      expect(processed).toContain('<div class="table-wrapper">');
      expect(processed).toContain('class="markdown-table"');
      expect(processed).not.toContain('<p></p>');
    });
  });

  describe('錯誤處理', () => {
    test('renderError 應該渲染錯誤訊息', () => {
      const result = processor.renderError('錯誤標題', '錯誤訊息');

      expect(result).toContain('<div class="markdown-error">');
      expect(result).toContain('<h3>錯誤標題</h3>');
      expect(result).toContain('<p>錯誤訊息</p>');
    });
  });
});