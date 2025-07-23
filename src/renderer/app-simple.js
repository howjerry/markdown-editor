/**
 * 簡化版前端應用程式
 * 基本的 Markdown 編輯器功能
 */

// 全域變數 (logger 由 logger.js 提供)
let appLogger;

console.log('簡化版前端應用程式開始載入...');

// 載入狀態管理
let loadingSteps = {
  domLoaded: false,
  windowLoaded: false,
  loggerLoaded: false,
  appInitialized: false
};

// 頁面完全載入後的處理
window.addEventListener('load', () => {
  console.log('頁面完全載入完成');
  loadingSteps.windowLoaded = true;
  
  // 如果應用程式還沒初始化，強制移除載入畫面
  setTimeout(() => {
    const appLoading = document.getElementById('app-loading');
    if (appLoading && appLoading.style.display !== 'none') {
      console.warn('載入畫面仍顯示，強制移除');
      appLoading.style.display = 'none';
      appLoading.remove();
      
      // 確保主應用程式顯示
      const app = document.getElementById('app');
      if (app) {
        app.style.display = 'block';
        app.style.visibility = 'visible';
        app.style.opacity = '1';
      }
    }
  }, 1000); // 1 秒後檢查
});

// 等待 DOM 載入完成
document.addEventListener('DOMContentLoaded', () => {
  console.log('DOM 載入完成，開始初始化應用程式');
  loadingSteps.domLoaded = true;
  
  // 等待日誌系統載入
  if (window.logger) {
    appLogger = window.logger;
    appLogger.info('應用程式開始初始化');
    loadingSteps.loggerLoaded = true;
    
    // 創建日誌檢視器
    appLogger.createViewer();
  } else {
    console.error('日誌系統未載入');
    // 延遲檢查，以防日誌系統稍後載入
    setTimeout(() => {
      if (window.logger) {
        appLogger = window.logger;
        appLogger.info('日誌系統延遲載入成功');
        loadingSteps.loggerLoaded = true;
        appLogger.createViewer();
      }
    }, 100);
  }
  
  try {
    // 強制隱藏載入指示器，顯示主應用程式
    const appLoading = document.getElementById('app-loading');
    const app = document.getElementById('app');
    
    console.log('載入狀態檢查:', {
      appLoading: !!appLoading,
      app: !!app,
      loadingSteps
    });
    
    appLogger?.debug('切換應用程式顯示狀態', {
      appLoading: !!appLoading,
      app: !!app,
      loadingSteps
    });
    
    // 強制移除載入畫面
    if (appLoading) {
      appLoading.style.display = 'none';
      appLoading.remove(); // 完全移除元素
      console.log('載入指示器已移除');
    }
    
    // 強制顯示主應用程式
    if (app) {
      app.style.display = 'block';
      app.style.visibility = 'visible';
      app.style.opacity = '1';
      console.log('主應用程式已顯示');
    } else {
      console.error('找不到主應用程式容器 #app');
      // 創建錯誤訊息
      document.body.innerHTML = '<div style="padding: 20px; color: red;">錯誤: 應用程式容器載入失敗</div>';
    }
    
    // 初始化基本功能
    initBasicFeatures();
    loadingSteps.appInitialized = true;
    
    // 添加日誌檢視器測試按鈕
    addLoggerTestButton();
    
    console.log('應用程式初始化完成', loadingSteps);
    appLogger?.info('應用程式初始化完成', loadingSteps);
    
  } catch (error) {
    console.error('應用程式初始化失敗:', error);
    appLogger?.error('應用程式初始化失敗', { error: error.message, stack: error.stack });
    
    // 顯示錯誤訊息給用戶
    document.body.innerHTML = `
      <div style="padding: 20px; background: #f8d7da; color: #721c24; border-radius: 8px; margin: 20px;">
        <h2>應用程式載入失敗</h2>
        <p>錯誤訊息: ${error.message}</p>
        <button onclick="location.reload()">重新載入</button>
      </div>
    `;
  }
});

/**
 * 初始化基本功能
 */
function initBasicFeatures() {
  appLogger?.trace('initBasicFeatures');
  appLogger?.info('初始化基本功能...');
  
  // 筆記資料儲存
  let notes = JSON.parse(localStorage.getItem('markdown-notes') || '[]');
  let currentNote = null;
  
  appLogger?.debug('載入筆記資料', { 
    notesCount: notes.length,
    storageKey: 'markdown-notes'
  });
  
  // DOM 元素檢查
  const elements = {
    newNoteBtn: document.getElementById('newNoteBtn'),
    heroNewNoteBtn: document.getElementById('heroNewNoteBtn'),
    mobileNewNoteBtn: document.getElementById('mobileNewNoteBtn'),
    notesList: document.getElementById('notesList'),
    editorModal: document.getElementById('editorModal'),
    closeEditorBtn: document.getElementById('closeEditorBtn'),
    saveNoteBtn: document.getElementById('saveNoteBtn'),
    deleteNoteBtn: document.getElementById('deleteNoteBtn'),
    noteTitle: document.getElementById('noteTitle'),
    editor: document.getElementById('editor'),
    preview: document.getElementById('preview'),
    searchInput: document.getElementById('searchInput')
  };
  
  // 檢查 DOM 元素是否存在
  const missingElements = Object.entries(elements)
    .filter(([key, element]) => !element)
    .map(([key]) => key);
    
  if (missingElements.length > 0) {
    appLogger?.warn('部分 DOM 元素未找到', { missingElements });
  }
  
  appLogger?.debug('DOM 元素檢查完成', {
    totalElements: Object.keys(elements).length,
    foundElements: Object.keys(elements).length - missingElements.length,
    missingElements
  });
  
  // 將 elements 設為全域變數以便除錯
  window.elements = elements;
  window.notes = notes;
  window.currentNote = currentNote;
  
  // 事件綁定
  bindEvents();
  
  // 載入筆記列表
  renderNotesList();
  
  appLogger?.info('基本功能初始化完成', {
    notesCount: notes.length,
    elementsFound: Object.keys(elements).length - missingElements.length
  });
}

/**
 * 綁定事件處理器
 */
function bindEvents() {
  appLogger?.trace('bindEvents');
  const elements = getElements();
  
  appLogger?.debug('開始綁定事件處理器');
  
  // 新增筆記按鈕
  const newNoteBtns = [elements.newNoteBtn, elements.heroNewNoteBtn, elements.mobileNewNoteBtn];
  let boundButtons = 0;
  
  newNoteBtns.forEach((btn, index) => {
    const btnNames = ['newNoteBtn', 'heroNewNoteBtn', 'mobileNewNoteBtn'];
    const btnName = btnNames[index];
    
    if (btn) {
      appLogger?.debug(`綁定 ${btnName} 點擊事件`, { 
        element: btn.tagName,
        id: btn.id,
        className: btn.className
      });
      
      btn.addEventListener('click', (event) => {
        appLogger?.userAction(`點擊 ${btnName}`, {
          event: event.type,
          target: event.target.id,
          timestamp: new Date().toISOString()
        });
        
        appLogger?.event('click', btn, { action: 'createNewNote' });
        createNewNote();
      });
      
      boundButtons++;
    } else {
      appLogger?.warn(`${btnName} 元素不存在，無法綁定事件`);
    }
  });
  
  appLogger?.info('新增筆記按鈕事件綁定完成', { boundButtons, totalButtons: newNoteBtns.length });
  
  // 關閉編輯器
  if (elements.closeEditorBtn) {
    elements.closeEditorBtn.addEventListener('click', () => closeEditor());
  }
  
  // 儲存筆記
  if (elements.saveNoteBtn) {
    elements.saveNoteBtn.addEventListener('click', () => saveCurrentNote());
  }
  
  // 刪除筆記
  if (elements.deleteNoteBtn) {
    elements.deleteNoteBtn.addEventListener('click', () => deleteCurrentNote());
  }
  
  // 編輯器內容變化
  if (elements.editor) {
    elements.editor.addEventListener('input', () => updatePreview());
  }
  
  // 搜尋功能
  if (elements.searchInput) {
    elements.searchInput.addEventListener('input', (e) => searchNotes(e.target.value));
  }
  
  // Electron API 事件
  if (window.electronAPI) {
    window.electronAPI.onMenuAction(() => {
      console.log('選單動作觸發');
    });
  }
}

/**
 * 獲取 DOM 元素
 */
function getElements() {
  return {
    newNoteBtn: document.getElementById('newNoteBtn'),
    heroNewNoteBtn: document.getElementById('heroNewNoteBtn'),
    mobileNewNoteBtn: document.getElementById('mobileNewNoteBtn'),
    notesList: document.getElementById('notesList'),
    editorModal: document.getElementById('editorModal'),
    closeEditorBtn: document.getElementById('closeEditorBtn'),
    saveNoteBtn: document.getElementById('saveNoteBtn'),
    deleteNoteBtn: document.getElementById('deleteNoteBtn'),
    noteTitle: document.getElementById('noteTitle'),
    editor: document.getElementById('editor'),
    preview: document.getElementById('preview'),
    searchInput: document.getElementById('searchInput')
  };
}

/**
 * 建立新筆記
 */
function createNewNote() {
  appLogger?.trace('createNewNote');
  appLogger?.userAction('建立新筆記開始');
  
  try {
    const startTime = performance.now();
    
    // 生成新筆記
    const newNote = {
      id: generateId(),
      title: '無標題筆記',
      content: '',
      tags: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    appLogger?.debug('新筆記物件已建立', { 
      noteId: newNote.id,
      title: newNote.title,
      timestamp: newNote.createdAt
    });
    
    // 更新全域狀態
    if (typeof window !== 'undefined') {
      window.currentNote = newNote;
      appLogger?.state('currentNote', null, newNote);
    }
    
    // 開啟編輯器
    appLogger?.debug('準備開啟編輯器');
    openEditor(newNote);
    
    const duration = performance.now() - startTime;
    appLogger?.performance('createNewNote', duration);
    appLogger?.userAction('建立新筆記完成', { noteId: newNote.id, duration });
    
  } catch (error) {
    appLogger?.error('建立新筆記失敗', {
      error: error.message,
      stack: error.stack
    });
    
    // 顯示錯誤給用戶
    showNotification('建立新筆記失敗: ' + error.message, 'error');
  }
}

/**
 * 開啟編輯器
 */
function openEditor(note) {
  appLogger?.trace('openEditor', { noteId: note?.id, title: note?.title });
  appLogger?.userAction('開啟編輯器', { noteTitle: note?.title });
  
  try {
    if (!note) {
      throw new Error('筆記物件為空');
    }
    
    const elements = getElements();
    appLogger?.debug('開啟編輯器 - 元素檢查', {
      noteTitle: !!elements.noteTitle,
      editor: !!elements.editor,
      editorModal: !!elements.editorModal
    });
    
    // 設定標題
    if (elements.noteTitle) {
      elements.noteTitle.value = note.title || '無標題筆記';
      appLogger?.debug('設定筆記標題', { title: elements.noteTitle.value });
    } else {
      appLogger?.warn('noteTitle 元素不存在');
    }
    
    // 設定內容
    if (elements.editor) {
      elements.editor.value = note.content || '';
      appLogger?.debug('設定編輯器內容', { 
        contentLength: elements.editor.value.length,
        hasContent: !!note.content
      });
    } else {
      appLogger?.warn('editor 元素不存在');
    }
    
    // 顯示編輯器模態框
    if (elements.editorModal) {
      elements.editorModal.style.display = 'flex';
      appLogger?.debug('編輯器模態框已顯示');
    } else {
      appLogger?.error('editorModal 元素不存在 - 編輯器無法顯示');
      throw new Error('編輯器模態框元素不存在');
    }
    
    // 更新預覽
    appLogger?.debug('準備更新預覽');
    updatePreview();
    
    // 聚焦到編輯器
    if (elements.editor) {
      setTimeout(() => {
        elements.editor.focus();
        appLogger?.debug('編輯器已聚焦');
      }, 100);
    }
    
    appLogger?.info('編輯器開啟成功', { 
      noteId: note.id,
      title: note.title,
      contentLength: (note.content || '').length
    });
    
  } catch (error) {
    appLogger?.error('開啟編輯器失敗', {
      error: error.message,
      stack: error.stack,
      note: note
    });
    
    showNotification('開啟編輯器失敗: ' + error.message, 'error');
  }
}

/**
 * 關閉編輯器
 */
function closeEditor() {
  console.log('關閉編輯器');
  
  const elements = getElements();
  if (elements.editorModal) {
    elements.editorModal.style.display = 'none';
  }
  
  currentNote = null;
}

/**
 * 儲存當前筆記
 */
function saveCurrentNote() {
  if (!currentNote) return;
  
  console.log('儲存筆記:', currentNote.id);
  
  const elements = getElements();
  
  // 更新筆記資料
  currentNote.title = elements.noteTitle?.value || '無標題筆記';
  currentNote.content = elements.editor?.value || '';
  currentNote.updatedAt = new Date().toISOString();
  
  // 儲存到本地存儲
  let notes = JSON.parse(localStorage.getItem('markdown-notes') || '[]');
  const existingIndex = notes.findIndex(note => note.id === currentNote.id);
  
  if (existingIndex >= 0) {
    notes[existingIndex] = currentNote;
  } else {
    notes.unshift(currentNote);
  }
  
  localStorage.setItem('markdown-notes', JSON.stringify(notes));
  
  // 重新渲染筆記列表
  renderNotesList();
  
  // 顯示儲存成功提示
  showNotification('筆記已儲存', 'success');
}

/**
 * 刪除當前筆記
 */
function deleteCurrentNote() {
  if (!currentNote) return;
  
  if (confirm('確定要刪除這篇筆記嗎？')) {
    console.log('刪除筆記:', currentNote.id);
    
    let notes = JSON.parse(localStorage.getItem('markdown-notes') || '[]');
    notes = notes.filter(note => note.id !== currentNote.id);
    localStorage.setItem('markdown-notes', JSON.stringify(notes));
    
    renderNotesList();
    closeEditor();
    
    showNotification('筆記已刪除', 'success');
  }
}

/**
 * 更新預覽
 */
function updatePreview() {
  const elements = getElements();
  const content = elements.editor?.value || '';
  
  // 簡單的 Markdown 到 HTML 轉換
  const html = simpleMarkdownToHtml(content);
  
  if (elements.preview) {
    elements.preview.innerHTML = html;
  }
}

/**
 * 簡單的 Markdown 轉 HTML
 */
function simpleMarkdownToHtml(markdown) {
  return markdown
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    .replace(/^\> (.*$)/gim, '<blockquote>$1</blockquote>')
    .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
    .replace(/\*(.*)\*/gim, '<em>$1</em>')
    .replace(/\`(.*)\`/gim, '<code>$1</code>')
    .replace(/\n\n/gim, '</p><p>')
    .replace(/\n/gim, '<br>')
    .replace(/^(.*)$/gim, '<p>$1</p>');
}

/**
 * 渲染筆記列表
 */
function renderNotesList() {
  console.log('渲染筆記列表');
  
  const elements = getElements();
  if (!elements.notesList) return;
  
  const notes = JSON.parse(localStorage.getItem('markdown-notes') || '[]');
  
  if (notes.length === 0) {
    elements.notesList.innerHTML = `
      <div class="empty-state">
        <h3>還沒有筆記</h3>
        <p>點擊「新增筆記」開始寫作</p>
      </div>
    `;
    return;
  }
  
  const notesHtml = notes.map(note => `
    <div class="note-item" data-id="${note.id}">
      <h3 class="note-title">${escapeHtml(note.title)}</h3>
      <p class="note-preview">${escapeHtml(note.content.substring(0, 100))}${note.content.length > 100 ? '...' : ''}</p>
      <div class="note-meta">
        <span class="note-date">${formatDate(note.updatedAt)}</span>
      </div>
    </div>
  `).join('');
  
  elements.notesList.innerHTML = notesHtml;
  
  // 綁定筆記點擊事件
  elements.notesList.querySelectorAll('.note-item').forEach(item => {
    item.addEventListener('click', () => {
      const noteId = item.dataset.id;
      const note = notes.find(n => n.id === noteId);
      if (note) {
        currentNote = note;
        openEditor(note);
      }
    });
  });
}

/**
 * 搜尋筆記
 */
function searchNotes(query) {
  console.log('搜尋筆記:', query);
  
  const elements = getElements();
  if (!elements.notesList) return;
  
  const notes = JSON.parse(localStorage.getItem('markdown-notes') || '[]');
  const filteredNotes = query
    ? notes.filter(note => 
        note.title.toLowerCase().includes(query.toLowerCase()) ||
        note.content.toLowerCase().includes(query.toLowerCase())
      )
    : notes;
  
  const notesHtml = filteredNotes.map(note => `
    <div class="note-item" data-id="${note.id}">
      <h3 class="note-title">${escapeHtml(note.title)}</h3>
      <p class="note-preview">${escapeHtml(note.content.substring(0, 100))}${note.content.length > 100 ? '...' : ''}</p>
      <div class="note-meta">
        <span class="note-date">${formatDate(note.updatedAt)}</span>
      </div>
    </div>
  `).join('');
  
  elements.notesList.innerHTML = notesHtml || '<div class="empty-state"><p>沒有找到匹配的筆記</p></div>';
  
  // 重新綁定事件
  elements.notesList.querySelectorAll('.note-item').forEach(item => {
    item.addEventListener('click', () => {
      const noteId = item.dataset.id;
      const note = notes.find(n => n.id === noteId);
      if (note) {
        currentNote = note;
        openEditor(note);
      }
    });
  });
}

/**
 * 工具函數
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString('zh-TW', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function showNotification(message, type = 'info') {
  console.log(`[${type}] ${message}`);
  
  // 簡單的提示實作
  const notification = document.createElement('div');
  notification.className = `notification notification-${type}`;
  notification.textContent = message;
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: ${type === 'success' ? '#4CAF50' : '#2196F3'};
    color: white;
    padding: 12px 24px;
    border-radius: 4px;
    z-index: 10000;
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    if (notification.parentNode) {
      notification.parentNode.removeChild(notification);
    }
  }, 3000);
}

console.log('簡化版前端應用程式載入完成');

/**
 * 添加日誌檢視器測試按鈕
 */
function addLoggerTestButton() {
  if (!logger) {
    console.warn('日誌系統未載入，無法創建測試按鈕');
    return;
  }
  
  const testButton = document.createElement('button');
  testButton.innerHTML = '📋 日誌';
  testButton.style.cssText = `
    position: fixed;
    top: 10px;
    left: 10px;
    z-index: 9999;
    background: #333;
    color: #fff;
    border: none;
    padding: 8px 12px;
    border-radius: 4px;
    cursor: pointer;
    font-size: 12px;
    font-weight: bold;
  `;
  
  testButton.addEventListener('click', () => {
    logger.info('手動觸發日誌檢視器');
    const viewer = document.getElementById('log-viewer');
    if (viewer) {
      viewer.style.display = viewer.style.display === 'none' ? 'block' : 'none';
      if (viewer.style.display === 'block') {
        logger.updateViewer();
      }
    } else {
      logger.warn('日誌檢視器元素不存在');
    }
  });
  
  testButton.addEventListener('mouseover', () => {
    testButton.title = '點擊開啟日誌檢視器 (或按 Ctrl+Shift+L)';
  });
  
  document.body.appendChild(testButton);
  logger.info('日誌測試按鈕已添加');
}

// 設定全域變數以便除錯
window.app = {
  createNewNote,
  renderNotesList,
  searchNotes,
  showNotification,
  addLoggerTestButton
};