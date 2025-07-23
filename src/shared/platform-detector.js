/*
---
task_id: "10.2"
status: "Completed"
next_task: "10.3"
documentation_status: "Completed"
documentation_next_task: "10.3"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * 跨平台檢測和相容性處理模組
 * 提供平台識別、路徑處理、權限檢測等跨平台功能
 * 確保應用程式在 Windows、macOS、Linux 上的一致性體驗
 */

const os = require('os');
const path = require('path');
const fs = require('fs');
const { logger } = require('./logger');

/**
 * 支援的平台類型
 */
const PlatformType = {
  WINDOWS: 'win32',
  MACOS: 'darwin',
  LINUX: 'linux',
  UNKNOWN: 'unknown'
};

/**
 * 平台特定配置
 */
const PlatformConfig = {
  [PlatformType.WINDOWS]: {
    name: 'Windows',
    pathSeparator: '\\',
    homeDir: () => process.env.USERPROFILE || os.homedir(),
    documentsDir: () => path.join(process.env.USERPROFILE || os.homedir(), 'Documents'),
    appDataDir: () => process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'),
    localAppDataDir: () => process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
    tempDir: () => process.env.TEMP || os.tmpdir(),
    executableExtension: '.exe',
    fontDirs: [
      'C:\\Windows\\Fonts',
      process.env.USERPROFILE ? path.join(process.env.USERPROFILE, 'AppData\\Local\\Microsoft\\Windows\\Fonts') : path.join(os.homedir(), 'AppData\\Local\\Microsoft\\Windows\\Fonts')
    ],
    maxPathLength: 260,
    caseSensitive: false,
    lineEnding: '\r\n'
  },
  
  [PlatformType.MACOS]: {
    name: 'macOS',
    pathSeparator: '/',
    homeDir: () => os.homedir(),
    documentsDir: () => path.join(os.homedir(), 'Documents'),
    appDataDir: () => path.join(os.homedir(), 'Library', 'Application Support'),
    localAppDataDir: () => path.join(os.homedir(), 'Library', 'Application Support'),
    tempDir: () => os.tmpdir(),
    executableExtension: '',
    fontDirs: [
      '/System/Library/Fonts',
      '/Library/Fonts',
      path.join(os.homedir(), 'Library/Fonts')
    ],
    maxPathLength: 1024,
    caseSensitive: true,
    lineEnding: '\n'
  },
  
  [PlatformType.LINUX]: {
    name: 'Linux',
    pathSeparator: '/',
    homeDir: () => os.homedir(),
    documentsDir: () => {
      const xdgDocuments = process.env.XDG_DOCUMENTS_DIR;
      return xdgDocuments || path.join(os.homedir(), 'Documents');
    },
    appDataDir: () => {
      const xdgConfig = process.env.XDG_CONFIG_HOME;
      return xdgConfig || path.join(os.homedir(), '.config');
    },
    localAppDataDir: () => {
      const xdgData = process.env.XDG_DATA_HOME;
      return xdgData || path.join(os.homedir(), '.local', 'share');
    },
    tempDir: () => os.tmpdir(),
    executableExtension: '',
    fontDirs: [
      '/usr/share/fonts',
      '/usr/local/share/fonts',
      path.join(os.homedir(), '.fonts'),
      path.join(os.homedir(), '.local/share/fonts')
    ],
    maxPathLength: 4096,
    caseSensitive: true,
    lineEnding: '\n'
  }
};

/**
 * 跨平台檢測器類別
 */
class PlatformDetector {
  constructor() {
    this.currentPlatform = this.detectPlatform();
    this.config = PlatformConfig[this.currentPlatform] || PlatformConfig[PlatformType.UNKNOWN];
    
    logger.info(`平台檢測完成: ${this.config.name || 'Unknown'} (${this.currentPlatform})`);
  }

  /**
   * 檢測當前平台
   */
  detectPlatform() {
    const platform = os.platform();
    
    switch (platform) {
      case 'win32':
        return PlatformType.WINDOWS;
      case 'darwin':
        return PlatformType.MACOS;
      case 'linux':
        return PlatformType.LINUX;
      default:
        logger.warn(`未知的平台類型: ${platform}`);
        return PlatformType.UNKNOWN;
    }
  }

  /**
   * 取得當前平台類型
   */
  getPlatform() {
    return this.currentPlatform;
  }

  /**
   * 取得平台名稱
   */
  getPlatformName() {
    return this.config.name || 'Unknown';
  }

  /**
   * 檢查是否為 Windows 平台
   */
  isWindows() {
    return this.currentPlatform === PlatformType.WINDOWS;
  }

  /**
   * 檢查是否為 macOS 平台
   */
  isMacOS() {
    return this.currentPlatform === PlatformType.MACOS;
  }

  /**
   * 檢查是否為 Linux 平台
   */
  isLinux() {
    return this.currentPlatform === PlatformType.LINUX;
  }

  /**
   * 檢查是否為 Unix-like 系統 (macOS 和 Linux)
   */
  isUnix() {
    return this.isMacOS() || this.isLinux();
  }

  /**
   * 取得平台特定的路徑分隔符
   */
  getPathSeparator() {
    return this.config.pathSeparator;
  }

  /**
   * 取得使用者家目錄
   */
  getHomeDirectory() {
    try {
      return this.config.homeDir();
    } catch (error) {
      logger.error('取得家目錄失敗:', error);
      return os.homedir();
    }
  }

  /**
   * 取得使用者文件目錄
   */
  getDocumentsDirectory() {
    try {
      return this.config.documentsDir();
    } catch (error) {
      logger.error('取得文件目錄失敗:', error);
      return path.join(this.getHomeDirectory(), 'Documents');
    }
  }

  /**
   * 取得應用程式資料目錄
   */
  getAppDataDirectory() {
    try {
      return this.config.appDataDir();
    } catch (error) {
      logger.error('取得應用程式資料目錄失敗:', error);
      return path.join(this.getHomeDirectory(), '.config');
    }
  }

  /**
   * 取得本地應用程式資料目錄
   */
  getLocalAppDataDirectory() {
    try {
      return this.config.localAppDataDir();
    } catch (error) {
      logger.error('取得本地應用程式資料目錄失敗:', error);
      return this.getAppDataDirectory();
    }
  }

  /**
   * 取得暫存目錄
   */
  getTempDirectory() {
    try {
      return this.config.tempDir();
    } catch (error) {
      logger.error('取得暫存目錄失敗:', error);
      return os.tmpdir();
    }
  }

  /**
   * 標準化路徑格式
   */
  normalizePath(filePath) {
    if (!filePath) {
      return filePath;
    }

    // 使用 Node.js 的 path.normalize 來處理路徑
    let normalized = path.normalize(filePath);
    
    // 在 Windows 上，確保使用反斜線
    if (this.isWindows()) {
      normalized = normalized.replace(/\//g, '\\');
    } else {
      // 在 Unix 系統上，確保使用正斜線
      normalized = normalized.replace(/\\/g, '/');
    }

    return normalized;
  }

  /**
   * 連接路徑段
   */
  joinPath(...segments) {
    return path.join(...segments);
  }

  /**
   * 取得相對路徑
   */
  getRelativePath(from, to) {
    return path.relative(from, to);
  }

  /**
   * 取得絕對路徑
   */
  getAbsolutePath(filePath) {
    return path.resolve(filePath);
  }

  /**
   * 檢查路徑是否為絕對路徑
   */
  isAbsolutePath(filePath) {
    return path.isAbsolute(filePath);
  }

  /**
   * 取得檔案副檔名
   */
  getFileExtension(filePath) {
    return path.extname(filePath);
  }

  /**
   * 取得檔名 (不含副檔名)
   */
  getBaseName(filePath, ext) {
    return path.basename(filePath, ext);
  }

  /**
   * 取得目錄名稱
   */
  getDirName(filePath) {
    return path.dirname(filePath);
  }

  /**
   * 檢查路徑長度是否超出平台限制
   */
  isPathTooLong(filePath) {
    const maxLength = this.config.maxPathLength || 4096;
    return filePath.length > maxLength;
  }

  /**
   * 檢查檔案名稱是否包含無效字符
   */
  hasInvalidFileNameChars(fileName) {
    if (!fileName) {
      return true;
    }

    // Windows 禁用字符
    const windowsInvalidChars = /[<>:"|?*]/;
    
    // 所有平台禁用的字符
    const universalInvalidChars = /[\0]/;
    
    if (universalInvalidChars.test(fileName)) {
      return true;
    }
    
    if (this.isWindows() && windowsInvalidChars.test(fileName)) {
      return true;
    }

    // Windows 保留檔名
    if (this.isWindows()) {
      const reservedNames = ['CON', 'PRN', 'AUX', 'NUL', 'COM1', 'COM2', 'COM3', 'COM4', 'COM5', 'COM6', 'COM7', 'COM8', 'COM9', 'LPT1', 'LPT2', 'LPT3', 'LPT4', 'LPT5', 'LPT6', 'LPT7', 'LPT8', 'LPT9'];
      const nameWithoutExt = this.getBaseName(fileName, this.getFileExtension(fileName)).toUpperCase();
      if (reservedNames.includes(nameWithoutExt)) {
        return true;
      }
    }

    return false;
  }

  /**
   * 清理檔案名稱，移除無效字符
   */
  sanitizeFileName(fileName) {
    if (!fileName) {
      return 'untitled';
    }

    let sanitized = fileName;
    
    // 移除無效字符
    sanitized = sanitized.replace(/[\0<>:"|?*]/g, '_');
    
    // 在 Windows 上，移除結尾的點和空格
    if (this.isWindows()) {
      sanitized = sanitized.replace(/[. ]+$/, '');
    }
    
    // 處理保留檔名
    if (this.isWindows()) {
      const reservedNames = ['CON', 'PRN', 'AUX', 'NUL', 'COM1', 'COM2', 'COM3', 'COM4', 'COM5', 'COM6', 'COM7', 'COM8', 'COM9', 'LPT1', 'LPT2', 'LPT3', 'LPT4', 'LPT5', 'LPT6', 'LPT7', 'LPT8', 'LPT9'];
      const nameWithoutExt = this.getBaseName(sanitized, this.getFileExtension(sanitized)).toUpperCase();
      if (reservedNames.includes(nameWithoutExt)) {
        const ext = this.getFileExtension(sanitized);
        sanitized = this.getBaseName(sanitized, ext) + '_file' + ext;
      }
    }
    
    // 限制檔名長度
    const maxFileNameLength = this.isWindows() ? 255 : 255;
    if (sanitized.length > maxFileNameLength) {
      const ext = this.getFileExtension(sanitized);
      const nameWithoutExt = this.getBaseName(sanitized, ext);
      const truncatedName = nameWithoutExt.substring(0, maxFileNameLength - ext.length - 3) + '...';
      sanitized = truncatedName + ext;
    }

    return sanitized || 'untitled';
  }

  /**
   * 檢查檔案或目錄是否存在
   */
  async pathExists(filePath) {
    try {
      await fs.promises.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 檢查路徑的讀取權限
   */
  async hasReadPermission(filePath) {
    try {
      await fs.promises.access(filePath, fs.constants.R_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 檢查路徑的寫入權限
   */
  async hasWritePermission(filePath) {
    try {
      await fs.promises.access(filePath, fs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 檢查路徑的執行權限
   */
  async hasExecutePermission(filePath) {
    try {
      await fs.promises.access(filePath, fs.constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 取得系統資訊
   */
  getSystemInfo() {
    return {
      platform: this.currentPlatform,
      platformName: this.getPlatformName(),
      arch: os.arch(),
      release: os.release(),
      version: os.version(),
      hostname: os.hostname(),
      totalMemory: os.totalmem(),
      freeMemory: os.freemem(),
      cpus: os.cpus().length,
      uptime: os.uptime(),
      nodeVersion: process.version,
      electronVersion: process.versions.electron || 'N/A'
    };
  }

  /**
   * 取得環境變數
   */
  getEnvironmentVariable(name, defaultValue = undefined) {
    return process.env[name] || defaultValue;
  }

  /**
   * 檢查是否在開發模式
   */
  isDevelopmentMode() {
    return process.env.NODE_ENV === 'development';
  }

  /**
   * 檢查是否在測試模式
   */
  isTestMode() {
    return process.env.NODE_ENV === 'test';
  }

  /**
   * 檢查是否在生產模式
   */
  isProductionMode() {
    return process.env.NODE_ENV === 'production';
  }

  /**
   * 取得平台特定的行尾字符
   */
  getLineEnding() {
    return this.config.lineEnding;
  }

  /**
   * 標準化文字內容的行尾
   */
  normalizeLineEndings(text) {
    if (!text) {
      return text;
    }

    // 先統一為 \n
    const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    
    // 再轉換為目標平台的行尾
    const targetEnding = this.getLineEnding();
    if (targetEnding === '\r\n') {
      return normalized.replace(/\n/g, '\r\n');
    }
    
    return normalized;
  }

  /**
   * 取得預設的應用程式目錄
   */
  getDefaultAppDirectory(appName = 'MarkdownEditor') {
    const appDataDir = this.getLocalAppDataDirectory();
    return this.joinPath(appDataDir, appName);
  }

  /**
   * 取得預設的文件儲存目錄
   */
  getDefaultDocumentStorageDirectory(appName = 'MarkdownEditor') {
    const documentsDir = this.getDocumentsDirectory();
    return this.joinPath(documentsDir, appName);
  }

  /**
   * 建立跨平台相容的目錄
   */
  async createDirectoryIfNotExists(dirPath) {
    try {
      const normalizedPath = this.normalizePath(dirPath);
      
      // 檢查路徑長度
      if (this.isPathTooLong(normalizedPath)) {
        throw new Error(`路徑過長: ${normalizedPath.length} 字符 (最大: ${this.config.maxPathLength})`);
      }

      // 檢查是否已存在
      if (await this.pathExists(normalizedPath)) {
        return normalizedPath;
      }

      // 建立目錄
      await fs.promises.mkdir(normalizedPath, { recursive: true });
      
      logger.info(`建立目錄: ${normalizedPath}`);
      return normalizedPath;
      
    } catch (error) {
      logger.error(`建立目錄失敗 ${dirPath}:`, error);
      throw error;
    }
  }

  /**
   * 取得平台相容性報告
   */
  getCompatibilityReport() {
    const systemInfo = this.getSystemInfo();
    
    return {
      timestamp: new Date().toISOString(),
      platform: {
        type: this.currentPlatform,
        name: this.getPlatformName(),
        supported: this.currentPlatform !== PlatformType.UNKNOWN
      },
      system: systemInfo,
      paths: {
        home: this.getHomeDirectory(),
        documents: this.getDocumentsDirectory(),
        appData: this.getAppDataDirectory(),
        temp: this.getTempDirectory(),
        separator: this.getPathSeparator(),
        maxLength: this.config.maxPathLength,
        caseSensitive: this.config.caseSensitive
      },
      features: {
        lineEnding: this.getLineEnding(),
        executableExtension: this.config.executableExtension,
        fontDirectories: this.config.fontDirs || []
      }
    };
  }
}

// 建立全域實例
const platformDetector = new PlatformDetector();

module.exports = {
  PlatformDetector,
  PlatformType,
  platformDetector
};