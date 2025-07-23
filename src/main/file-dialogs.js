/*
---
task_id: "6.4"
status: "Completed"
next_task: "7.1"
documentation_status: "Completed"  
documentation_next_task: "7.1"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * FileDialogManager 類別
 * 管理檔案對話框和匯出功能
 * 整合 Electron dialog API 提供檔案選擇功能，支援筆記匯出為多種格式
 */

const { dialog, shell } = require('electron');
const fs = require('fs').promises;
const path = require('path');
const { marked } = require('marked');
const { APP_INFO } = require(path.join(__dirname, '../shared/constants'));
const { errorHandler, ErrorTypes } = require(path.join(__dirname, '../shared/error-handler'));
const { logger } = require(path.join(__dirname, '../shared/logger'));

class FileDialogManager {
  constructor(mainWindow) {
    this.mainWindow = mainWindow;
    
    // 支援的匯出格式
    this.supportedFormats = {
      markdown: {
        name: 'Markdown',
        extensions: ['md', 'markdown'],
        mimeType: 'text/markdown'
      },
      html: {
        name: 'HTML',
        extensions: ['html', 'htm'],
        mimeType: 'text/html'
      },
      text: {
        name: 'Plain Text',
        extensions: ['txt'],
        mimeType: 'text/plain'
      },
      pdf: {
        name: 'PDF',
        extensions: ['pdf'],
        mimeType: 'application/pdf'
      }
    };
    
    // 預設匯出設定
    this.defaultExportOptions = {
      format: 'markdown',
      includeMetadata: true,
      includeCreatedDate: true,
      includeModifiedDate: true,
      includeWordCount: false,
      customTemplate: null
    };
    
    logger.info('FileDialogManager 已初始化');
  }

  /**
   * 顯示開啟檔案對話框
   * @param {Object} options - 對話框選項
   * @returns {Promise<Object>} 檔案選擇結果
   */
  async showOpenDialog(options = {}) {
    try {
      const defaultOptions = {
        title: '開啟檔案',
        buttonLabel: '開啟',
        filters: [
          { name: 'Markdown 檔案', extensions: ['md', 'markdown'] },
          { name: '文字檔案', extensions: ['txt'] },
          { name: '所有檔案', extensions: ['*'] }
        ],
        properties: ['openFile']
      };
      
      const dialogOptions = { ...defaultOptions, ...options };
      const result = await dialog.showOpenDialog(this.mainWindow, dialogOptions);
      
      logger.info('開啟檔案對話框結果:', result);
      return result;
    } catch (error) {
      logger.error('顯示開啟檔案對話框失敗:', error);
      throw error;
    }
  }

  /**
   * 顯示開啟多個檔案對話框
   * @param {Object} options - 對話框選項
   * @returns {Promise<Object>} 檔案選擇結果
   */
  async showOpenMultipleDialog(options = {}) {
    const multipleOptions = {
      ...options,
      properties: ['openFile', 'multiSelections']
    };
    
    return this.showOpenDialog(multipleOptions);
  }

  /**
   * 顯示開啟資料夾對話框
   * @param {Object} options - 對話框選項
   * @returns {Promise<Object>} 資料夾選擇結果
   */
  async showOpenDirectoryDialog(options = {}) {
    try {
      const defaultOptions = {
        title: '選擇資料夾',
        buttonLabel: '選擇',
        properties: ['openDirectory']
      };
      
      const dialogOptions = { ...defaultOptions, ...options };
      const result = await dialog.showOpenDialog(this.mainWindow, dialogOptions);
      
      logger.info('開啟資料夾對話框結果:', result);
      return result;
    } catch (error) {
      logger.error('顯示開啟資料夾對話框失敗:', error);
      throw error;
    }
  }

  /**
   * 顯示儲存檔案對話框
   * @param {Object} options - 對話框選項
   * @returns {Promise<Object>} 儲存位置選擇結果
   */
  async showSaveDialog(options = {}) {
    try {
      const defaultOptions = {
        title: '儲存檔案',
        buttonLabel: '儲存',
        filters: [
          { name: 'Markdown 檔案', extensions: ['md'] },
          { name: '文字檔案', extensions: ['txt'] },
          { name: '所有檔案', extensions: ['*'] }
        ]
      };
      
      const dialogOptions = { ...defaultOptions, ...options };
      const result = await dialog.showSaveDialog(this.mainWindow, dialogOptions);
      
      logger.info('儲存檔案對話框結果:', result);
      return result;
    } catch (error) {
      logger.error('顯示儲存檔案對話框失敗:', error);
      throw error;
    }
  }

  /**
   * 匯出單一筆記
   * @param {Object} note - 筆記資料
   * @param {string} format - 匯出格式
   * @param {Object} exportOptions - 匯出選項
   * @returns {Promise<string>} 匯出檔案路徑
   */
  async exportNote(note, format = 'markdown', exportOptions = {}) {
    try {
      const options = { ...this.defaultExportOptions, ...exportOptions };
      
      // 驗證格式
      if (!this.supportedFormats[format]) {
        throw new Error(`不支援的匯出格式: ${format}`);
      }
      
      // 產生檔案名稱
      const fileName = this.generateFileName(note, format);
      
      // 顯示儲存對話框
      const saveResult = await this.showSaveDialog({
        title: `匯出筆記為 ${this.supportedFormats[format].name}`,
        defaultPath: fileName,
        filters: [
          { 
            name: this.supportedFormats[format].name, 
            extensions: this.supportedFormats[format].extensions 
          }
        ]
      });
      
      if (saveResult.canceled) {
        return null;
      }
      
      // 根據格式轉換內容
      const content = await this.convertNoteToFormat(note, format, options);
      
      // 寫入檔案
      await fs.writeFile(saveResult.filePath, content, 'utf8');
      
      logger.info(`筆記已匯出為 ${format}:`, saveResult.filePath);
      return saveResult.filePath;
    } catch (error) {
      logger.error('匯出筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 批量匯出筆記
   * @param {Array} notes - 筆記陣列
   * @param {string} format - 匯出格式
   * @param {Object} exportOptions - 匯出選項
   * @returns {Promise<Array>} 匯出檔案路徑陣列
   */
  async exportNotesToDirectory(notes, format = 'markdown', exportOptions = {}) {
    try {
      if (!notes || notes.length === 0) {
        throw new Error('沒有筆記可匯出');
      }
      
      const options = { ...this.defaultExportOptions, ...exportOptions };
      
      // 選擇匯出目錄
      const directoryResult = await this.showOpenDirectoryDialog({
        title: `選擇匯出目錄 (${notes.length} 個筆記)`
      });
      
      if (directoryResult.canceled) {
        return [];
      }
      
      const exportDirectory = directoryResult.filePaths[0];
      const exportedFiles = [];
      
      // 批量匯出
      for (const note of notes) {
        try {
          const fileName = this.generateFileName(note, format);
          const filePath = path.join(exportDirectory, fileName);
          
          // 轉換內容
          const content = await this.convertNoteToFormat(note, format, options);
          
          // 寫入檔案
          await fs.writeFile(filePath, content, 'utf8');
          exportedFiles.push(filePath);
          
          logger.info(`筆記已匯出: ${fileName}`);
        } catch (error) {
          logger.error(`匯出筆記失敗 (${note.title || 'Untitled'}):`, error);
          // 繼續處理其他筆記
        }
      }
      
      logger.info(`批量匯出完成，已匯出 ${exportedFiles.length}/${notes.length} 個筆記`);
      return exportedFiles;
    } catch (error) {
      logger.error('批量匯出筆記失敗:', error);
      throw error;
    }
  }

  /**
   * 匯出所有筆記為單一檔案
   * @param {Array} notes - 筆記陣列
   * @param {string} format - 匯出格式
   * @param {Object} exportOptions - 匯出選項
   * @returns {Promise<string>} 匯出檔案路徑
   */
  async exportNotesToSingleFile(notes, format = 'markdown', exportOptions = {}) {
    try {
      if (!notes || notes.length === 0) {
        throw new Error('沒有筆記可匯出');
      }
      
      const options = { ...this.defaultExportOptions, ...exportOptions };
      
      // 顯示儲存對話框
      const saveResult = await this.showSaveDialog({
        title: `匯出所有筆記為 ${this.supportedFormats[format].name}`,
        defaultPath: `所有筆記_${new Date().toISOString().split('T')[0]}.${this.supportedFormats[format].extensions[0]}`,
        filters: [
          { 
            name: this.supportedFormats[format].name, 
            extensions: this.supportedFormats[format].extensions 
          }
        ]
      });
      
      if (saveResult.canceled) {
        return null;
      }
      
      // 合併所有筆記內容
      const combinedContent = await this.combineNotesToFormat(notes, format, options);
      
      // 寫入檔案
      await fs.writeFile(saveResult.filePath, combinedContent, 'utf8');
      
      logger.info(`所有筆記已匯出為單一檔案:`, saveResult.filePath);
      return saveResult.filePath;
    } catch (error) {
      logger.error('匯出所有筆記為單一檔案失敗:', error);
      throw error;
    }
  }

  /**
   * 轉換筆記為指定格式
   * @param {Object} note - 筆記資料
   * @param {string} format - 目標格式
   * @param {Object} options - 轉換選項
   * @returns {Promise<string>} 轉換後的內容
   */
  async convertNoteToFormat(note, format, options) {
    switch (format) {
      case 'markdown':
        return this.convertToMarkdown(note, options);
      case 'html':
        return this.convertToHtml(note, options);
      case 'text':
        return this.convertToText(note, options);
      case 'pdf':
        throw new Error('PDF 匯出需要額外的 PDF 生成庫');
      default:
        throw new Error(`不支援的格式: ${format}`);
    }
  }

  /**
   * 轉換為 Markdown 格式
   * @param {Object} note - 筆記資料
   * @param {Object} options - 轉換選項
   * @returns {string} Markdown 內容
   */
  convertToMarkdown(note, options) {
    let content = '';
    
    // 標題
    if (note.title) {
      content += `# ${note.title}\n\n`;
    }
    
    // 元資料
    if (options.includeMetadata) {
      content += this.generateMetadataSection(note, options);
    }
    
    // 主要內容
    content += note.content || '';
    
    return content;
  }

  /**
   * 轉換為 HTML 格式
   * @param {Object} note - 筆記資料
   * @param {Object} options - 轉換選項
   * @returns {string} HTML 內容
   */
  convertToHtml(note, options) {
    let htmlContent = '';
    
    // HTML 頭部
    htmlContent += `<!DOCTYPE html>
<html lang="zh-TW">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${note.title || 'Untitled'}</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; max-width: 800px; margin: 0 auto; padding: 20px; }
        h1, h2, h3, h4, h5, h6 { color: #333; }
        code { background-color: #f4f4f4; padding: 2px 4px; border-radius: 3px; }
        pre { background-color: #f4f4f4; padding: 10px; border-radius: 5px; overflow-x: auto; }
        blockquote { border-left: 4px solid #ddd; margin: 0; padding-left: 20px; color: #666; }
        .metadata { background-color: #f9f9f9; padding: 10px; border-radius: 5px; margin-bottom: 20px; font-size: 0.9em; color: #666; }
    </style>
</head>
<body>`;
    
    // 元資料
    if (options.includeMetadata) {
      htmlContent += '<div class="metadata">';
      htmlContent += this.generateMetadataSection(note, options, 'html');
      htmlContent += '</div>';
    }
    
    // 主要內容 (將 Markdown 轉換為 HTML)
    const markdownContent = note.content || '';
    htmlContent += marked(markdownContent);
    
    // HTML 尾部
    htmlContent += `
</body>
</html>`;
    
    return htmlContent;
  }

  /**
   * 轉換為純文字格式
   * @param {Object} note - 筆記資料
   * @param {Object} options - 轉換選項
   * @returns {string} 純文字內容
   */
  convertToText(note, options) {
    let content = '';
    
    // 標題
    if (note.title) {
      content += `${note.title}\n`;
      content += '='.repeat(note.title.length) + '\n\n';
    }
    
    // 元資料
    if (options.includeMetadata) {
      content += this.generateMetadataSection(note, options, 'text');
    }
    
    // 主要內容 (移除 Markdown 語法)
    const plainContent = this.stripMarkdown(note.content || '');
    content += plainContent;
    
    return content;
  }

  /**
   * 產生元資料區段
   * @param {Object} note - 筆記資料
   * @param {Object} options - 選項
   * @param {string} format - 輸出格式
   * @returns {string} 元資料內容
   */
  generateMetadataSection(note, options, format = 'markdown') {
    const metadata = [];
    
    if (options.includeCreatedDate && note.createdAt) {
      metadata.push(`建立時間: ${new Date(note.createdAt).toLocaleString('zh-TW')}`);
    }
    
    if (options.includeModifiedDate && note.updatedAt) {
      metadata.push(`修改時間: ${new Date(note.updatedAt).toLocaleString('zh-TW')}`);
    }
    
    if (options.includeWordCount && note.metadata?.wordCount) {
      metadata.push(`字數: ${note.metadata.wordCount}`);
    }
    
    if (note.tags && note.tags.length > 0) {
      metadata.push(`標籤: ${note.tags.join(', ')}`);
    }
    
    if (metadata.length === 0) {
      return '';
    }
    
    switch (format) {
      case 'html':
        return metadata.map(item => `<p>${item}</p>`).join('');
      case 'text':
        return metadata.join('\n') + '\n\n';
      default: // markdown
        return '---\n' + metadata.join('\n') + '\n---\n\n';
    }
  }

  /**
   * 合併多個筆記為指定格式
   * @param {Array} notes - 筆記陣列
   * @param {string} format - 目標格式
   * @param {Object} options - 轉換選項
   * @returns {Promise<string>} 合併後的內容
   */
  async combineNotesToFormat(notes, format, options) {
    let combinedContent = '';
    
    if (format === 'html') {
      // HTML 格式需要特殊處理
      combinedContent += `<!DOCTYPE html>
<html lang="zh-TW">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>所有筆記匯出</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; max-width: 800px; margin: 0 auto; padding: 20px; }
        h1, h2, h3, h4, h5, h6 { color: #333; }
        .note-separator { border-top: 2px solid #ddd; margin: 40px 0; }
        .note-title { color: #0066cc; }
        code { background-color: #f4f4f4; padding: 2px 4px; border-radius: 3px; }
        pre { background-color: #f4f4f4; padding: 10px; border-radius: 5px; overflow-x: auto; }
        blockquote { border-left: 4px solid #ddd; margin: 0; padding-left: 20px; color: #666; }
        .metadata { background-color: #f9f9f9; padding: 10px; border-radius: 5px; margin-bottom: 20px; font-size: 0.9em; color: #666; }
    </style>
</head>
<body>
<h1>所有筆記匯出</h1>
<p>匯出時間: ${new Date().toLocaleString('zh-TW')}</p>
<p>筆記數量: ${notes.length}</p>`;
      
      for (let i = 0; i < notes.length; i++) {
        const note = notes[i];
        if (i > 0) {
          combinedContent += '<div class="note-separator"></div>';
        }
        
        combinedContent += `<h2 class="note-title">${note.title || 'Untitled'}</h2>`;
        
        if (options.includeMetadata) {
          combinedContent += '<div class="metadata">';
          combinedContent += this.generateMetadataSection(note, options, 'html');
          combinedContent += '</div>';
        }
        
        combinedContent += marked(note.content || '');
      }
      
      combinedContent += '</body></html>';
    } else {
      // Markdown 和文字格式
      const separator = format === 'text' ? '\n\n' + '='.repeat(80) + '\n\n' : '\n\n---\n\n';
      
      for (let i = 0; i < notes.length; i++) {
        const note = notes[i];
        if (i > 0) {
          combinedContent += separator;
        }
        
        const noteContent = await this.convertNoteToFormat(note, format, options);
        combinedContent += noteContent;
      }
    }
    
    return combinedContent;
  }

  /**
   * 產生檔案名稱
   * @param {Object} note - 筆記資料
   * @param {string} format - 檔案格式
   * @returns {string} 檔案名稱
   */
  generateFileName(note, format) {
    // 清理標題作為檔案名稱
    let fileName = note.title || 'Untitled';
    
    // 移除檔案名稱中的非法字元
    fileName = fileName.replace(/[<>:"/\\|?*]/g, '_');
    
    // 限制檔案名稱長度
    if (fileName.length > 100) {
      fileName = fileName.substring(0, 100);
    }
    
    // 驗證格式並添加副檔名
    if (!this.supportedFormats[format]) {
      throw new Error(`不支援的格式: ${format}`);
    }
    
    const extension = this.supportedFormats[format].extensions[0];
    return `${fileName}.${extension}`;
  }

  /**
   * 移除 Markdown 語法
   * @param {string} markdown - Markdown 內容
   * @returns {string} 純文字內容
   */
  stripMarkdown(markdown) {
    return markdown
      // 移除標題語法
      .replace(/^#{1,6}\s+/gm, '')
      // 移除粗體和斜體
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/_([^_]+)_/g, '$1')
      // 移除刪除線
      .replace(/~~([^~]+)~~/g, '$1')
      // 移除程式碼語法
      .replace(/`([^`]+)`/g, '$1')
      .replace(/```[\s\S]*?```/g, '[程式碼區塊]')
      // 移除連結語法
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      // 移除圖片語法
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '[$1]')
      // 移除引用語法
      .replace(/^>\s+/gm, '')
      // 移除清單語法
      .replace(/^[\s]*[-*+]\s+/gm, '• ')
      .replace(/^[\s]*\d+\.\s+/gm, '1. ')
      // 清理多餘的空行
      .replace(/\n\s*\n\s*\n/g, '\n\n');
  }

  /**
   * 匯入檔案
   * @param {string} filePath - 檔案路徑
   * @returns {Promise<Object>} 匯入的筆記資料
   */
  async importFile(filePath) {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const fileName = path.basename(filePath, path.extname(filePath));
      
      // 計算字數（過濾空字串）
      const words = content.split(/\s+/).filter(word => word.length > 0);
      
      // 基本的筆記結構
      const note = {
        id: `imported_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: fileName,
        content: content,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        metadata: {
          wordCount: words.length,
          readingTime: Math.ceil(words.length / 200), // 假設每分鐘 200 字
          lastCursorPosition: 0
        }
      };
      
      logger.info('檔案匯入成功:', filePath);
      return note;
    } catch (error) {
      logger.error('匯入檔案失敗:', error);
      throw error;
    }
  }

  /**
   * 在檔案管理器中顯示檔案
   * @param {string} filePath - 檔案路徑
   */
  showInFileManager(filePath) {
    try {
      shell.showItemInFolder(filePath);
      logger.info('在檔案管理器中顯示:', filePath);
    } catch (error) {
      logger.error('在檔案管理器中顯示檔案失敗:', error);
      throw error;
    }
  }

  /**
   * 設定主視窗引用
   * @param {BrowserWindow} mainWindow - 主視窗實例
   */
  setMainWindow(mainWindow) {
    this.mainWindow = mainWindow;
    logger.info('檔案對話框管理器主視窗引用已設定');
  }

  /**
   * 獲取支援的匯出格式
   * @returns {Object} 支援的格式資訊
   */
  getSupportedFormats() {
    return { ...this.supportedFormats };
  }

  /**
   * 獲取預設匯出選項
   * @returns {Object} 預設匯出選項
   */
  getDefaultExportOptions() {
    return { ...this.defaultExportOptions };
  }

  /**
   * 設定預設匯出選項
   * @param {Object} options - 新的預設選項
   */
  setDefaultExportOptions(options) {
    this.defaultExportOptions = { ...this.defaultExportOptions, ...options };
    logger.info('預設匯出選項已更新:', this.defaultExportOptions);
  }
}

module.exports = FileDialogManager;