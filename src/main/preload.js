/*
---
task_id: "1.3"
status: "Completed"
next_task: "1.4"
documentation_status: "Completed"
documentation_next_task: "1.4"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * Preload 腳本
 * 在渲染程序載入前執行，提供安全的 API 橋接
 */

const path = require('path');
const { contextBridge, ipcRenderer } = require('electron');

// 暴露安全的 API 給渲染程序
contextBridge.exposeInMainWorld('electronAPI', {
  // 應用程式資訊
  getAppVersion: () => ipcRenderer.invoke('app:get-version'),
  
  // 視窗控制
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  
  // 檔案操作 (未來實作)
  showSaveDialog: (options) => ipcRenderer.invoke('dialog:show-save', options),
  showOpenDialog: (options) => ipcRenderer.invoke('dialog:show-open', options),
  
  // 筆記操作 (未來實作)
  saveNote: (note) => ipcRenderer.invoke('notes:save', note),
  loadNotes: () => ipcRenderer.invoke('notes:load'),
  
  // 事件監聽
  onAppReady: (callback) => ipcRenderer.on('app:ready', callback),
  onWindowClosed: (callback) => ipcRenderer.on('window:closed', callback),
  
  // 移除事件監聽
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel)
});

// 暴露一些基本的系統資訊
contextBridge.exposeInMainWorld('systemAPI', {
  platform: process.platform,
  isWindows: process.platform === 'win32',
  isMacOS: process.platform === 'darwin',
  isLinux: process.platform === 'linux'
});

// 開發模式下的除錯工具
if (process.env.NODE_ENV === 'development') {
  contextBridge.exposeInMainWorld('devAPI', {
    openDevTools: () => ipcRenderer.invoke('dev:open-devtools'),
    reloadWindow: () => ipcRenderer.invoke('dev:reload-window')
  });
}