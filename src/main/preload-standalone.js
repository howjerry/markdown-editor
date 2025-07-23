/**
 * Preload 腳本 - 獨立版本
 * 在渲染程序中提供安全的 API 橋接
 */

const { contextBridge, ipcRenderer } = require('electron');

// 暴露安全的 API 給渲染程序
contextBridge.exposeInMainWorld('electronAPI', {
  // 基本系統資訊
  platform: process.platform,
  versions: process.versions,
  
  // 視窗控制
  minimize: () => ipcRenderer.invoke('window-minimize'),
  maximize: () => ipcRenderer.invoke('window-maximize'),
  close: () => ipcRenderer.invoke('window-close'),
  
  // 檔案操作
  openFile: () => ipcRenderer.invoke('file-open'),
  saveFile: (content) => ipcRenderer.invoke('file-save', content),
  exportFile: (content, filename) => ipcRenderer.invoke('file-export', content, filename),
  
  // 應用程式事件
  onMenuAction: (callback) => {
    ipcRenderer.on('menu-new-note', callback);
    ipcRenderer.on('menu-open-file', callback);
    ipcRenderer.on('menu-save', callback);
  },
  
  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  }
});

// 基本的控制台日誌橋接
window.console = {
  ...window.console,
  log: (...args) => {
    console.log('[Renderer]', ...args);
  },
  error: (...args) => {
    console.error('[Renderer]', ...args);
  },
  warn: (...args) => {
    console.warn('[Renderer]', ...args);
  }
};

console.log('Preload script loaded successfully');