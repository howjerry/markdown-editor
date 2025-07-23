/**
 * 模組載入器
 * 解決 asar 打包後的路徑問題
 */

const path = require('path');
const { app } = require('electron');

/**
 * 安全載入共用模組
 * @param {string} moduleName 模組名稱 (不包含副檔名)
 * @returns {any} 載入的模組
 */
function loadSharedModule(moduleName) {
  const possiblePaths = [
    // 開發環境 - 相對路徑
    path.join(__dirname, moduleName),
    
    // 打包環境 - 使用 app.getAppPath
    ...(app.isReady() ? [path.join(app.getAppPath(), 'src', 'shared', moduleName)] : []),
    
    // 打包環境 - 使用 process.resourcesPath
    ...(process.resourcesPath ? [path.join(process.resourcesPath, 'app.asar', 'src', 'shared', moduleName)] : []),
    
    // 備用路徑
    path.resolve(__dirname, '..', 'shared', moduleName),
    path.resolve(process.cwd(), 'src', 'shared', moduleName)
  ];

  for (const modulePath of possiblePaths) {
    try {
      return require(modulePath);
    } catch (error) {
      // 繼續嘗試下一個路徑
      continue;
    }
  }

  throw new Error(`無法找到共用模組: ${moduleName}`);
}

/**
 * 安全載入主程序模組
 * @param {string} moduleName 模組名稱 (不包含副檔名)
 * @returns {any} 載入的模組
 */
function loadMainModule(moduleName) {
  const possiblePaths = [
    // 開發環境 - 相對路徑
    path.join(__dirname, '..', 'main', moduleName),
    
    // 打包環境 - 使用 app.getAppPath
    ...(app.isReady() ? [path.join(app.getAppPath(), 'src', 'main', moduleName)] : []),
    
    // 打包環境 - 使用 process.resourcesPath
    ...(process.resourcesPath ? [path.join(process.resourcesPath, 'app.asar', 'src', 'main', moduleName)] : []),
    
    // 備用路徑
    path.resolve(__dirname, '..', 'main', moduleName),
    path.resolve(process.cwd(), 'src', 'main', moduleName)
  ];

  for (const modulePath of possiblePaths) {
    try {
      return require(modulePath);
    } catch (error) {
      // 繼續嘗試下一個路徑
      continue;
    }
  }

  throw new Error(`無法找到主程序模組: ${moduleName}`);
}

/**
 * 預載入常用的共用模組
 */
function preloadCommonModules() {
  try {
    const modules = {};
    
    // 載入常用模組
    const commonModules = ['error-handler', 'logger', 'constants', 'utils'];
    
    for (const moduleName of commonModules) {
      try {
        modules[moduleName] = loadSharedModule(moduleName);
      } catch (error) {
        console.warn(`無法預載入模組 ${moduleName}:`, error.message);
      }
    }
    
    return modules;
  } catch (error) {
    console.error('預載入模組失敗:', error.message);
    return {};
  }
}

module.exports = {
  loadSharedModule,
  loadMainModule,
  preloadCommonModules
};