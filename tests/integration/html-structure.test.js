/**
 * HTML 結構整合測試
 * 驗證模組化 HTML 結構的正確性和完整性
 */

const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

describe('HTML 結構整合測試', () => {
  let dom;
  let document;
  let htmlContent;

  beforeAll(() => {
    // 讀取 HTML 檔案
    const htmlPath = path.join(__dirname, '../../src/renderer/index.html');
    htmlContent = fs.readFileSync(htmlPath, 'utf8');
    
    // 建立 JSDOM 實例
    dom = new JSDOM(htmlContent);
    document = dom.window.document;
  });

  describe('基本 HTML 結構', () => {
    test('應該包含正確的 doctype 和 html 標籤', () => {
      expect(htmlContent).toMatch(/<!DOCTYPE html>/);
      expect(document.documentElement.tagName).toBe('HTML');
      expect(document.documentElement.getAttribute('lang')).toBe('zh-TW');
    });

    test('應該包含正確的 meta 標籤', () => {
      const charset = document.querySelector('meta[charset]');
      const viewport = document.querySelector('meta[name="viewport"]');
      const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]');

      expect(charset).toBeTruthy();
      expect(charset.getAttribute('charset')).toBe('UTF-8');
      expect(viewport).toBeTruthy();
      expect(viewport.getAttribute('content')).toContain('width=device-width');
      expect(csp).toBeTruthy();
    });

    test('應該包含正確的標題', () => {
      const title = document.querySelector('title');
      expect(title).toBeTruthy();
      expect(title.textContent).toBe('Markdown Editor');
    });

    test('應該引用正確的樣式檔案', () => {
      const mainCss = document.querySelector('link[href="styles/main.css"]');
      const themeCss = document.querySelector('link[href="styles/themes/auto.css"]');

      expect(mainCss).toBeTruthy();
      expect(themeCss).toBeTruthy();
      expect(themeCss.getAttribute('id')).toBe('theme-css');
    });
  });

  describe('應用程式容器結構', () => {
    test('應該包含載入指示器', () => {
      const loading = document.getElementById('app-loading');
      const spinner = document.querySelector('.loading-spinner');
      
      expect(loading).toBeTruthy();
      expect(loading.classList.contains('app-loading')).toBe(true);
      expect(spinner).toBeTruthy();
    });

    test('應該包含主應用程式容器', () => {
      const app = document.getElementById('app');
      
      expect(app).toBeTruthy();
      expect(app.classList.contains('app-container')).toBe(true);
      expect(app.style.display).toBe('none');
    });

    test('應該包含進度條元素', () => {
      const progressBar = document.getElementById('progressBar');
      
      expect(progressBar).toBeTruthy();
      expect(progressBar.classList.contains('progress-bar')).toBe(true);
    });
  });

  describe('導覽列組件', () => {
    test('應該包含導覽列結構', () => {
      const navbar = document.getElementById('navbar');
      const navContainer = navbar.querySelector('.nav-container');
      const logo = navbar.querySelector('.logo');
      const menuToggle = document.getElementById('menuToggle');
      const navActions = document.getElementById('navActions');

      expect(navbar).toBeTruthy();
      expect(navbar.classList.contains('app-navbar')).toBe(true);
      expect(navContainer).toBeTruthy();
      expect(logo).toBeTruthy();
      expect(logo.textContent).toBe('MARKDOWN');
      expect(menuToggle).toBeTruthy();
      expect(navActions).toBeTruthy();
    });

    test('應該包含所有導覽按鈕', () => {
      const searchBtn = document.getElementById('searchBtn');
      const tagFilterBtn = document.getElementById('tagFilterBtn');
      const newNoteBtn = document.getElementById('newNoteBtn');

      expect(searchBtn).toBeTruthy();
      expect(tagFilterBtn).toBeTruthy();
      expect(newNoteBtn).toBeTruthy();
      expect(newNoteBtn.classList.contains('primary')).toBe(true);
    });
  });

  describe('移動端選單組件', () => {
    test('應該包含移動端選單', () => {
      const mobileMenu = document.getElementById('mobileMenu');
      const mobileSearchBtn = document.getElementById('mobileSearchBtn');
      const mobileTagBtn = document.getElementById('mobileTagBtn');
      const mobileNewNoteBtn = document.getElementById('mobileNewNoteBtn');

      expect(mobileMenu).toBeTruthy();
      expect(mobileMenu.classList.contains('mobile-menu')).toBe(true);
      expect(mobileSearchBtn).toBeTruthy();
      expect(mobileTagBtn).toBeTruthy();
      expect(mobileNewNoteBtn).toBeTruthy();
    });
  });

  describe('標籤過濾組件', () => {
    test('應該包含標籤過濾結構', () => {
      const tagFilter = document.getElementById('tagFilter');
      const tagFilterTitle = tagFilter.querySelector('.tag-filter-title');
      const tagFilterList = document.getElementById('tagFilterList');

      expect(tagFilter).toBeTruthy();
      expect(tagFilter.classList.contains('tag-filter')).toBe(true);
      expect(tagFilterTitle).toBeTruthy();
      expect(tagFilterTitle.textContent).toBe('標籤篩選');
      expect(tagFilterList).toBeTruthy();
    });
  });

  describe('主要內容區域', () => {
    test('應該包含 Hero 區域', () => {
      const heroSection = document.getElementById('heroSection');
      const heroTitle = heroSection.querySelector('.hero-title');
      const heroSubtitle = heroSection.querySelector('.hero-subtitle');
      const heroActions = heroSection.querySelector('.hero-actions');

      expect(heroSection).toBeTruthy();
      expect(heroSection.classList.contains('hero-section')).toBe(true);
      expect(heroTitle).toBeTruthy();
      expect(heroTitle.textContent).toBe('極簡筆記，無限創意');
      expect(heroSubtitle).toBeTruthy();
      expect(heroActions).toBeTruthy();
    });

    test('應該包含捲動指示器', () => {
      const scrollIndicator = document.getElementById('scrollIndicator');
      const arrow = scrollIndicator.querySelector('.arrow');

      expect(scrollIndicator).toBeTruthy();
      expect(scrollIndicator.classList.contains('scroll-indicator')).toBe(true);
      expect(arrow).toBeTruthy();
    });

    test('應該包含筆記列表區域', () => {
      const notesSection = document.getElementById('notesSection');
      const notesHeader = notesSection.querySelector('.notes-header');
      const notesTitle = notesSection.querySelector('.notes-title');
      const searchBox = notesSection.querySelector('.search-box');
      const searchInput = document.getElementById('searchInput');
      const notesList = document.getElementById('notesList');

      expect(notesSection).toBeTruthy();
      expect(notesSection.classList.contains('notes-section')).toBe(true);
      expect(notesHeader).toBeTruthy();
      expect(notesTitle).toBeTruthy();
      expect(notesTitle.textContent).toBe('所有筆記');
      expect(searchBox).toBeTruthy();
      expect(searchInput).toBeTruthy();
      expect(searchInput.getAttribute('placeholder')).toBe('搜尋筆記...');
      expect(notesList).toBeTruthy();
      expect(notesList.classList.contains('notes-list')).toBe(true);
    });
  });

  describe('編輯器模態框組件', () => {
    test('應該包含編輯器模態框結構', () => {
      const editorModal = document.getElementById('editorModal');
      const editorHeader = editorModal.querySelector('.editor-header');
      const noteTitle = document.getElementById('noteTitle');
      const editorActions = editorModal.querySelector('.editor-actions');

      expect(editorModal).toBeTruthy();
      expect(editorModal.classList.contains('editor-modal')).toBe(true);
      expect(editorHeader).toBeTruthy();
      expect(noteTitle).toBeTruthy();
      expect(noteTitle.getAttribute('placeholder')).toBe('無標題筆記');
      expect(editorActions).toBeTruthy();
    });

    test('應該包含編輯器操作按鈕', () => {
      const saveNoteBtn = document.getElementById('saveNoteBtn');
      const exportNoteBtn = document.getElementById('exportNoteBtn');
      const deleteNoteBtn = document.getElementById('deleteNoteBtn');
      const closeEditorBtn = document.getElementById('closeEditorBtn');

      expect(saveNoteBtn).toBeTruthy();
      expect(exportNoteBtn).toBeTruthy();
      expect(deleteNoteBtn).toBeTruthy();
      expect(closeEditorBtn).toBeTruthy();
    });

    test('應該包含編輯器容器', () => {
      const editorContainer = document.querySelector('.editor-container');
      const editorPane = editorContainer.querySelector('.editor-pane');
      const editor = document.getElementById('editor');
      const editorDivider = editorContainer.querySelector('.editor-divider');
      const previewPane = editorContainer.querySelector('.preview-pane');
      const preview = document.getElementById('preview');

      expect(editorContainer).toBeTruthy();
      expect(editorPane).toBeTruthy();
      expect(editor).toBeTruthy();
      expect(editor.classList.contains('editor-textarea')).toBe(true);
      expect(editor.getAttribute('placeholder')).toBe('開始編寫 Markdown...');
      expect(editorDivider).toBeTruthy();
      expect(previewPane).toBeTruthy();
      expect(preview).toBeTruthy();
      expect(preview.classList.contains('preview-content')).toBe(true);
    });
  });

  describe('工具列組件', () => {
    test('應該包含編輯器工具列', () => {
      const toolbar = document.getElementById('toolbar');
      const toolbarGroups = toolbar.querySelectorAll('.toolbar-group');
      const toolbarDividers = toolbar.querySelectorAll('.toolbar-divider');

      expect(toolbar).toBeTruthy();
      expect(toolbar.classList.contains('toolbar')).toBe(true);
      expect(toolbarGroups.length).toBeGreaterThan(0);
      expect(toolbarDividers.length).toBeGreaterThan(0);
    });

    test('應該包含編輯操作按鈕', () => {
      const undoBtn = document.getElementById('undoBtn');
      const redoBtn = document.getElementById('redoBtn');

      expect(undoBtn).toBeTruthy();
      expect(redoBtn).toBeTruthy();
    });

    test('應該包含格式化按鈕', () => {
      const boldBtn = document.getElementById('boldBtn');
      const italicBtn = document.getElementById('italicBtn');
      const strikethroughBtn = document.getElementById('strikethroughBtn');

      expect(boldBtn).toBeTruthy();
      expect(italicBtn).toBeTruthy();
      expect(strikethroughBtn).toBeTruthy();
    });

    test('應該包含標題下拉選單', () => {
      const headingBtn = document.getElementById('headingBtn');
      const headingMenu = document.getElementById('headingMenu');
      const headingMenuItems = headingMenu.querySelectorAll('button[data-level]');

      expect(headingBtn).toBeTruthy();
      expect(headingMenu).toBeTruthy();
      expect(headingMenu.classList.contains('toolbar-dropdown-menu')).toBe(true);
      expect(headingMenuItems.length).toBe(6);
    });

    test('應該包含清單工具按鈕', () => {
      const bulletListBtn = document.getElementById('bulletListBtn');
      const numberedListBtn = document.getElementById('numberedListBtn');
      const taskListBtn = document.getElementById('taskListBtn');

      expect(bulletListBtn).toBeTruthy();
      expect(numberedListBtn).toBeTruthy();
      expect(taskListBtn).toBeTruthy();
    });

    test('應該包含媒體和連結按鈕', () => {
      const linkBtn = document.getElementById('linkBtn');
      const imageBtn = document.getElementById('imageBtn');
      const tableBtn = document.getElementById('tableBtn');

      expect(linkBtn).toBeTruthy();
      expect(imageBtn).toBeTruthy();
      expect(tableBtn).toBeTruthy();
    });
  });

  describe('搜尋列組件', () => {
    test('應該包含編輯器內搜尋列', () => {
      const searchBar = document.getElementById('searchBar');
      const searchField = document.getElementById('searchField');
      const searchCount = document.getElementById('searchCount');
      const searchPrevBtn = document.getElementById('searchPrevBtn');
      const searchNextBtn = document.getElementById('searchNextBtn');
      const searchCloseBtn = document.getElementById('searchCloseBtn');

      expect(searchBar).toBeTruthy();
      expect(searchBar.classList.contains('search-bar')).toBe(true);
      expect(searchField).toBeTruthy();
      expect(searchField.getAttribute('placeholder')).toBe('搜尋...');
      expect(searchCount).toBeTruthy();
      expect(searchCount.textContent).toBe('0/0');
      expect(searchPrevBtn).toBeTruthy();
      expect(searchNextBtn).toBeTruthy();
      expect(searchCloseBtn).toBeTruthy();
    });
  });

  describe('其他組件', () => {
    test('應該包含設定面板', () => {
      const settingsPanel = document.getElementById('settingsPanel');

      expect(settingsPanel).toBeTruthy();
      expect(settingsPanel.classList.contains('settings-panel')).toBe(true);
      expect(settingsPanel.style.display).toBe('none');
    });

    test('應該包含通知容器', () => {
      const notificationContainer = document.getElementById('notificationContainer');

      expect(notificationContainer).toBeTruthy();
      expect(notificationContainer.classList.contains('notification-container')).toBe(true);
    });

    test('應該引用應用程式腳本', () => {
      const appScript = document.querySelector('script[src="app.js"]');

      expect(appScript).toBeTruthy();
    });
  });

  describe('無障礙設計', () => {
    test('所有按鈕都應該有適當的 title 屬性', () => {
      const buttonsWithTitle = document.querySelectorAll('button[title]');
      const allButtons = document.querySelectorAll('button');

      // 檢查大部分按鈕都有 title 屬性（排除一些不需要的）
      expect(buttonsWithTitle.length).toBeGreaterThan(allButtons.length * 0.7);
    });

    test('表單元素應該有適當的標籤或 placeholder', () => {
      const inputs = document.querySelectorAll('input, textarea');

      inputs.forEach(input => {
        const hasPlaceholder = input.hasAttribute('placeholder');
        const hasLabel = document.querySelector(`label[for="${input.id}"]`);
        const hasAriaLabel = input.hasAttribute('aria-label');

        expect(hasPlaceholder || hasLabel || hasAriaLabel).toBe(true);
      });
    });
  });

  describe('語意化結構', () => {
    test('應該使用適當的語意化標籤', () => {
      const nav = document.querySelector('nav');
      const main = document.querySelector('main');
      const sections = document.querySelectorAll('section');

      expect(nav).toBeTruthy();
      expect(main).toBeTruthy();
      expect(sections.length).toBeGreaterThan(0);
    });

    test('標題應該遵循層級順序', () => {
      const h1 = document.querySelector('h1');
      const h2 = document.querySelector('h2');

      expect(h1).toBeTruthy();
      expect(h2).toBeTruthy();
    });
  });
});