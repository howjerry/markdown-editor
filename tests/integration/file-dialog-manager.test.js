/**
 * FileDialogManager 整合測試
 * 驗證檔案對話框和匯出功能的整合性
 */

const FileDialogManager = require('../../src/main/file-dialogs');
const { dialog, shell } = require('electron');
const fs = require('fs').promises;
const path = require('path');
const { marked } = require('marked');

// Mock Electron modules
jest.mock('electron', () => ({
  dialog: {
    showOpenDialog: jest.fn(),
    showSaveDialog: jest.fn()
  },
  shell: {
    showItemInFolder: jest.fn()
  }
}));

// Mock fs promises
jest.mock('fs', () => ({
  promises: {
    writeFile: jest.fn(() => Promise.resolve()),
    readFile: jest.fn(() => Promise.resolve('test file content'))
  }
}));

// Mock marked
jest.mock('marked', () => ({
  marked: jest.fn((content) => `<p>${content}</p>`)
}));

// Mock constants
jest.mock('../../src/shared/constants', () => ({
  APP_INFO: {
    NAME: 'Test Markdown Editor',
    VERSION: '1.0.0',
    DESCRIPTION: 'Test Description',
    AUTHOR: 'Test Author'
  }
}));

describe('FileDialogManager 整合測試', () => {
  let fileDialogManager;
  let mockMainWindow;
  
  // 模擬筆記資料
  const mockNote = {
    id: 'test-note-123',
    title: '測試筆記',
    content: '# 測試標題\n\n這是測試內容 **粗體文字** 和 *斜體文字*。',
    tags: ['測試', '範例'],
    createdAt: '2023-01-01T10:00:00.000Z',
    updatedAt: '2023-01-02T15:30:00.000Z',
    metadata: {
      wordCount: 15,
      readingTime: 1,
      lastCursorPosition: 0
    }
  };
  
  const mockNotes = [
    mockNote,
    {
      id: 'test-note-456',
      title: '第二個筆記',
      content: '另一個測試筆記的內容。',
      tags: ['測試'],
      createdAt: '2023-01-03T09:00:00.000Z',
      updatedAt: '2023-01-03T09:30:00.000Z',
      metadata: {
        wordCount: 8,
        readingTime: 1,
        lastCursorPosition: 0
      }
    }
  ];
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // 建立模擬主視窗
    mockMainWindow = {
      id: 1,
      isDestroyed: () => false
    };
    
    // 建立 FileDialogManager 實例
    fileDialogManager = new FileDialogManager(mockMainWindow);
  });
  
  describe('對話框功能', () => {
    test('showOpenDialog 應該顯示開啟檔案對話框', async () => {
      const mockResult = { canceled: false, filePaths: ['/test/file.md'] };
      dialog.showOpenDialog.mockResolvedValue(mockResult);
      
      const result = await fileDialogManager.showOpenDialog();
      
      expect(dialog.showOpenDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          title: '開啟檔案',
          buttonLabel: '開啟',
          filters: expect.arrayContaining([
            { name: 'Markdown 檔案', extensions: ['md', 'markdown'] }
          ]),
          properties: ['openFile']
        })
      );
      expect(result).toEqual(mockResult);
    });
    
    test('showOpenDialog 應該支援自訂選項', async () => {
      const customOptions = {
        title: '自訂標題',
        filters: [{ name: '文字檔案', extensions: ['txt'] }]
      };
      
      await fileDialogManager.showOpenDialog(customOptions);
      
      expect(dialog.showOpenDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          title: '自訂標題',
          filters: [{ name: '文字檔案', extensions: ['txt'] }]
        })
      );
    });
    
    test('showOpenMultipleDialog 應該支援多選檔案', async () => {
      const mockResult = { canceled: false, filePaths: ['/test/file1.md', '/test/file2.md'] };
      dialog.showOpenDialog.mockResolvedValue(mockResult);
      
      const result = await fileDialogManager.showOpenMultipleDialog();
      
      expect(dialog.showOpenDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          properties: ['openFile', 'multiSelections']
        })
      );
      expect(result).toEqual(mockResult);
    });
    
    test('showOpenDirectoryDialog 應該顯示資料夾選擇對話框', async () => {
      const mockResult = { canceled: false, filePaths: ['/test/directory'] };
      dialog.showOpenDialog.mockResolvedValue(mockResult);
      
      const result = await fileDialogManager.showOpenDirectoryDialog();
      
      expect(dialog.showOpenDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          title: '選擇資料夾',
          properties: ['openDirectory']
        })
      );
      expect(result).toEqual(mockResult);
    });
    
    test('showSaveDialog 應該顯示儲存檔案對話框', async () => {
      const mockResult = { canceled: false, filePath: '/test/save.md' };
      dialog.showSaveDialog.mockResolvedValue(mockResult);
      
      const result = await fileDialogManager.showSaveDialog();
      
      expect(dialog.showSaveDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          title: '儲存檔案',
          buttonLabel: '儲存',
          filters: expect.arrayContaining([
            { name: 'Markdown 檔案', extensions: ['md'] }
          ])
        })
      );
      expect(result).toEqual(mockResult);
    });
  });
  
  describe('單一筆記匯出', () => {
    test('exportNote 應該匯出 Markdown 格式', async () => {
      const mockSaveResult = { canceled: false, filePath: '/test/exported.md' };
      dialog.showSaveDialog.mockResolvedValue(mockSaveResult);
      
      const result = await fileDialogManager.exportNote(mockNote, 'markdown');
      
      expect(dialog.showSaveDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          title: '匯出筆記為 Markdown',
          defaultPath: '測試筆記.md'
        })
      );
      
      expect(fs.writeFile).toHaveBeenCalledWith(
        '/test/exported.md',
        expect.stringContaining('# 測試筆記'),
        'utf8'
      );
      
      expect(result).toBe('/test/exported.md');
    });
    
    test('exportNote 應該匯出 HTML 格式', async () => {
      const mockSaveResult = { canceled: false, filePath: '/test/exported.html' };
      dialog.showSaveDialog.mockResolvedValue(mockSaveResult);
      
      const result = await fileDialogManager.exportNote(mockNote, 'html');
      
      expect(dialog.showSaveDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          title: '匯出筆記為 HTML'
        })
      );
      
      expect(marked).toHaveBeenCalled();
      expect(fs.writeFile).toHaveBeenCalledWith(
        '/test/exported.html',
        expect.stringContaining('<!DOCTYPE html>'),
        'utf8'
      );
      
      expect(result).toBe('/test/exported.html');
    });
    
    test('exportNote 應該匯出純文字格式', async () => {
      const mockSaveResult = { canceled: false, filePath: '/test/exported.txt' };
      dialog.showSaveDialog.mockResolvedValue(mockSaveResult);
      
      const result = await fileDialogManager.exportNote(mockNote, 'text');
      
      expect(fs.writeFile).toHaveBeenCalledWith(
        '/test/exported.txt',
        expect.stringContaining('測試筆記'),
        'utf8'
      );
      
      // 檢查是否移除了 Markdown 語法
      const writtenContent = fs.writeFile.mock.calls[0][1];
      expect(writtenContent).not.toContain('**');
      expect(writtenContent).not.toContain('*');
      expect(writtenContent).not.toContain('#');
      
      expect(result).toBe('/test/exported.txt');
    });
    
    test('exportNote 應該處理取消操作', async () => {
      const mockSaveResult = { canceled: true };
      dialog.showSaveDialog.mockResolvedValue(mockSaveResult);
      
      const result = await fileDialogManager.exportNote(mockNote, 'markdown');
      
      expect(fs.writeFile).not.toHaveBeenCalled();
      expect(result).toBe(null);
    });
    
    test('exportNote 應該拒絕不支援的格式', async () => {
      await expect(fileDialogManager.exportNote(mockNote, 'invalid-format'))
        .rejects.toThrow('不支援的匯出格式: invalid-format');
    });
    
    test('exportNote 應該拒絕 PDF 格式（暫未實作）', async () => {
      const mockSaveResult = { canceled: false, filePath: '/test/exported.pdf' };
      dialog.showSaveDialog.mockResolvedValue(mockSaveResult);
      
      await expect(fileDialogManager.exportNote(mockNote, 'pdf'))
        .rejects.toThrow('PDF 匯出需要額外的 PDF 生成庫');
    });
  });
  
  describe('批量匯出功能', () => {
    test('exportNotesToDirectory 應該批量匯出到目錄', async () => {
      const mockDirectoryResult = { canceled: false, filePaths: ['/test/export-dir'] };
      dialog.showOpenDialog.mockResolvedValue(mockDirectoryResult);
      
      const result = await fileDialogManager.exportNotesToDirectory(mockNotes, 'markdown');
      
      expect(dialog.showOpenDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          title: '選擇匯出目錄 (2 個筆記)',
          properties: ['openDirectory']
        })
      );
      
      expect(fs.writeFile).toHaveBeenCalledTimes(2);
      expect(fs.writeFile).toHaveBeenCalledWith(
        '/test/export-dir/測試筆記.md',
        expect.any(String),
        'utf8'
      );
      expect(fs.writeFile).toHaveBeenCalledWith(
        '/test/export-dir/第二個筆記.md',
        expect.any(String),
        'utf8'
      );
      
      expect(result).toHaveLength(2);
      expect(result).toContain('/test/export-dir/測試筆記.md');
      expect(result).toContain('/test/export-dir/第二個筆記.md');
    });
    
    test('exportNotesToDirectory 應該處理空筆記陣列', async () => {
      await expect(fileDialogManager.exportNotesToDirectory([], 'markdown'))
        .rejects.toThrow('沒有筆記可匯出');
    });
    
    test('exportNotesToDirectory 應該處理取消操作', async () => {
      const mockDirectoryResult = { canceled: true };
      dialog.showOpenDialog.mockResolvedValue(mockDirectoryResult);
      
      const result = await fileDialogManager.exportNotesToDirectory(mockNotes, 'markdown');
      
      expect(fs.writeFile).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });
    
    test('exportNotesToSingleFile 應該合併所有筆記到單一檔案', async () => {
      const mockSaveResult = { canceled: false, filePath: '/test/all-notes.md' };
      dialog.showSaveDialog.mockResolvedValue(mockSaveResult);
      
      const result = await fileDialogManager.exportNotesToSingleFile(mockNotes, 'markdown');
      
      expect(dialog.showSaveDialog).toHaveBeenCalledWith(
        mockMainWindow,
        expect.objectContaining({
          title: '匯出所有筆記為 Markdown'
        })
      );
      
      expect(fs.writeFile).toHaveBeenCalledWith(
        '/test/all-notes.md',
        expect.stringContaining('# 測試筆記'),
        'utf8'
      );
      
      // 檢查是否包含兩個筆記的內容
      const writtenContent = fs.writeFile.mock.calls[0][1];
      expect(writtenContent).toContain('測試筆記');
      expect(writtenContent).toContain('第二個筆記');
      
      expect(result).toBe('/test/all-notes.md');
    });
    
    test('exportNotesToSingleFile HTML 格式應該包含適當的樣式', async () => {
      const mockSaveResult = { canceled: false, filePath: '/test/all-notes.html' };
      dialog.showSaveDialog.mockResolvedValue(mockSaveResult);
      
      await fileDialogManager.exportNotesToSingleFile(mockNotes, 'html');
      
      const writtenContent = fs.writeFile.mock.calls[0][1];
      expect(writtenContent).toContain('<!DOCTYPE html>');
      expect(writtenContent).toContain('<style>');
      expect(writtenContent).toContain('所有筆記匯出');
      expect(writtenContent).toContain('筆記數量: 2');
    });
  });
  
  describe('格式轉換功能', () => {
    test('convertToMarkdown 應該正確格式化', () => {
      const options = { includeMetadata: true, includeCreatedDate: true };
      const result = fileDialogManager.convertToMarkdown(mockNote, options);
      
      expect(result).toContain('# 測試筆記');
      expect(result).toContain(mockNote.content);
      expect(result).toContain('建立時間:');
      expect(result).toContain('標籤: 測試, 範例');
    });
    
    test('convertToHtml 應該正確轉換為 HTML', () => {
      const options = { includeMetadata: true };
      const result = fileDialogManager.convertToHtml(mockNote, options);
      
      expect(result).toContain('<!DOCTYPE html>');
      expect(result).toContain('<title>測試筆記</title>');
      expect(result).toContain('<div class="metadata">');
      expect(marked).toHaveBeenCalledWith(mockNote.content);
    });
    
    test('convertToText 應該移除 Markdown 語法', () => {
      const options = { includeMetadata: false };
      const result = fileDialogManager.convertToText(mockNote, options);
      
      expect(result).toContain('測試筆記');
      expect(result).toContain('這是測試內容 粗體文字 和 斜體文字');
      expect(result).not.toContain('**');
      expect(result).not.toContain('*');
      expect(result).not.toContain('#');
    });
    
    test('stripMarkdown 應該正確移除各種 Markdown 語法', () => {
      const markdown = `# 標題
**粗體** 和 *斜體*
~~刪除線~~
\`程式碼\`
[連結](http://example.com)
![圖片](image.jpg)
> 引用文字
- 清單項目
1. 有序清單`;
      
      const result = fileDialogManager.stripMarkdown(markdown);
      
      expect(result).not.toContain('#');
      expect(result).not.toContain('**');
      expect(result).not.toContain('*');
      expect(result).not.toContain('~~');
      expect(result).not.toContain('`');
      expect(result).not.toContain('[');
      expect(result).not.toContain('](');
      expect(result).not.toContain('>');
      expect(result).toContain('• ');
      expect(result).toContain('1. ');
    });
  });
  
  describe('檔案名稱產生', () => {
    test('generateFileName 應該產生有效的檔案名稱', () => {
      const result = fileDialogManager.generateFileName(mockNote, 'markdown');
      
      expect(result).toBe('測試筆記.md');
    });
    
    test('generateFileName 應該清理非法字元', () => {
      const noteWithInvalidChars = {
        ...mockNote,
        title: '測試<>:"/\\|?*筆記'
      };
      
      const result = fileDialogManager.generateFileName(noteWithInvalidChars, 'html');
      
      expect(result).toBe('測試_________筆記.html');
    });
    
    test('generateFileName 應該處理過長的標題', () => {
      const noteWithLongTitle = {
        ...mockNote,
        title: 'a'.repeat(150)
      };
      
      const result = fileDialogManager.generateFileName(noteWithLongTitle, 'text');
      
      expect(result.length).toBeLessThanOrEqual(104); // 100 + '.txt'
      expect(result.endsWith('.txt')).toBe(true);
    });
    
    test('generateFileName 應該處理無標題的筆記', () => {
      const noteWithoutTitle = { ...mockNote, title: '' };
      
      const result = fileDialogManager.generateFileName(noteWithoutTitle, 'markdown');
      
      expect(result).toBe('Untitled.md');
    });
  });
  
  describe('元資料產生', () => {
    test('generateMetadataSection 應該產生 Markdown 格式元資料', () => {
      const options = {
        includeCreatedDate: true,
        includeModifiedDate: true,
        includeWordCount: true
      };
      
      const result = fileDialogManager.generateMetadataSection(mockNote, options, 'markdown');
      
      expect(result).toContain('---');
      expect(result).toContain('建立時間:');
      expect(result).toContain('修改時間:');
      expect(result).toContain('字數: 15');
      expect(result).toContain('標籤: 測試, 範例');
    });
    
    test('generateMetadataSection 應該產生 HTML 格式元資料', () => {
      const options = { includeCreatedDate: true };
      
      const result = fileDialogManager.generateMetadataSection(mockNote, options, 'html');
      
      expect(result).toContain('<p>');
      expect(result).toContain('建立時間:');
    });
    
    test('generateMetadataSection 應該處理空元資料', () => {
      const noteWithoutMetadata = { ...mockNote, tags: [] };
      const options = { includeCreatedDate: false, includeModifiedDate: false };
      
      const result = fileDialogManager.generateMetadataSection(noteWithoutMetadata, options);
      
      expect(result).toBe('');
    });
  });
  
  describe('檔案匯入功能', () => {
    test('importFile 應該匯入檔案並創建筆記', async () => {
      const testFilePath = '/test/import.md';
      const testContent = '# 匯入的筆記\n\n這是匯入的內容。';
      fs.readFile.mockResolvedValue(testContent);
      
      const result = await fileDialogManager.importFile(testFilePath);
      
      expect(fs.readFile).toHaveBeenCalledWith(testFilePath, 'utf8');
      expect(result.title).toBe('import');
      expect(result.content).toBe(testContent);
      expect(result.id).toMatch(/^imported_/);
      expect(result.metadata.wordCount).toBe(3);
    });
    
    test('importFile 應該處理讀取錯誤', async () => {
      fs.readFile.mockRejectedValue(new Error('File not found'));
      
      await expect(fileDialogManager.importFile('/nonexistent.md'))
        .rejects.toThrow('File not found');
    });
  });
  
  describe('輔助功能', () => {
    test('showInFileManager 應該在檔案管理器中顯示檔案', () => {
      const filePath = '/test/exported.md';
      
      fileDialogManager.showInFileManager(filePath);
      
      expect(shell.showItemInFolder).toHaveBeenCalledWith(filePath);
    });
    
    test('setMainWindow 應該設定主視窗引用', () => {
      const newWindow = { id: 2 };
      
      fileDialogManager.setMainWindow(newWindow);
      
      expect(fileDialogManager.mainWindow).toBe(newWindow);
    });
    
    test('getSupportedFormats 應該返回支援的格式', () => {
      const formats = fileDialogManager.getSupportedFormats();
      
      expect(formats).toHaveProperty('markdown');
      expect(formats).toHaveProperty('html');
      expect(formats).toHaveProperty('text');
      expect(formats).toHaveProperty('pdf');
      expect(formats.markdown.extensions).toContain('md');
    });
    
    test('getDefaultExportOptions 應該返回預設匯出選項', () => {
      const options = fileDialogManager.getDefaultExportOptions();
      
      expect(options).toHaveProperty('format', 'markdown');
      expect(options).toHaveProperty('includeMetadata', true);
      expect(options).toHaveProperty('includeCreatedDate', true);
    });
    
    test('setDefaultExportOptions 應該更新預設匯出選項', () => {
      const newOptions = { format: 'html', includeMetadata: false };
      
      fileDialogManager.setDefaultExportOptions(newOptions);
      
      const options = fileDialogManager.getDefaultExportOptions();
      expect(options.format).toBe('html');
      expect(options.includeMetadata).toBe(false);
      expect(options.includeCreatedDate).toBe(true); // 應該保留其他選項
    });
  });
  
  describe('錯誤處理', () => {
    test('showOpenDialog 應該處理對話框錯誤', async () => {
      dialog.showOpenDialog.mockRejectedValue(new Error('Dialog error'));
      
      await expect(fileDialogManager.showOpenDialog())
        .rejects.toThrow('Dialog error');
    });
    
    test('exportNote 應該處理檔案寫入錯誤', async () => {
      const mockSaveResult = { canceled: false, filePath: '/test/exported.md' };
      dialog.showSaveDialog.mockResolvedValue(mockSaveResult);
      fs.writeFile.mockRejectedValue(new Error('Write error'));
      
      await expect(fileDialogManager.exportNote(mockNote, 'markdown'))
        .rejects.toThrow('Write error');
    });
    
    test('exportNotesToDirectory 應該繼續處理其他筆記即使某個失敗', async () => {
      const mockDirectoryResult = { canceled: false, filePaths: ['/test/export-dir'] };
      dialog.showOpenDialog.mockResolvedValue(mockDirectoryResult);
      
      // 模擬第一個筆記寫入失敗，第二個成功
      fs.writeFile
        .mockRejectedValueOnce(new Error('Write error'))
        .mockResolvedValueOnce();
      
      const result = await fileDialogManager.exportNotesToDirectory(mockNotes, 'markdown');
      
      expect(result).toHaveLength(1); // 只有一個成功
      expect(result[0]).toContain('第二個筆記.md');
    });
  });
});