/*
---
task_id: "2.3"
status: "Completed"
next_task: "2.4"
documentation_status: "Completed"
documentation_next_task: "2.4"
testing_hook: "Completed"
git_commit_hook: "Pending"
---
*/

/**
 * MigrationManager 類別
 * 負責處理資料遷移和版本轉換
 * 支援從 LocalStorage 到檔案系統的遷移
 */

const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');

// 導入共享模組
const { 
  isValidNote, 
  isValidAppSettings, 
  createDefaultNote, 
  createDefaultAppSettings 
} = require(path.join(__dirname, '../../shared/types'));
const { 
  ERROR_CODES, 
  VERSION_CONFIG, 
  MIGRATION_CONFIG 
} = require(path.join(__dirname, '../../shared/constants'));
const { 
  PathUtils, 
  StringUtils, 
  DateUtils, 
  ValidationUtils 
} = require(path.join(__dirname, '../../shared/utils'));

class MigrationManager {
  constructor(storageManager) {
    this.storageManager = storageManager;
    this.migrationStatus = {
      isRunning: false,
      currentStep: null,
      totalSteps: 0,
      completedSteps: 0,
      errors: [],
      startTime: null,
      endTime: null
    };
    
    // 支援的遷移版本
    this.supportedVersions = [
      '0.9.0', // 舊版 LocalStorage 格式
      '1.0.0'  // 新版檔案系統格式
    ];
    
    // 遷移步驟定義
    this.migrationSteps = [
      { id: 'check_version', name: '檢查版本資訊', handler: this.checkVersion.bind(this) },
      { id: 'backup_data', name: '備份現有資料', handler: this.backupExistingData.bind(this) },
      { id: 'migrate_settings', name: '遷移應用程式設定', handler: this.migrateSettings.bind(this) },
      { id: 'migrate_notes', name: '遷移筆記資料', handler: this.migrateNotes.bind(this) },
      { id: 'verify_data', name: '驗證遷移資料', handler: this.verifyMigratedData.bind(this) },
      { id: 'cleanup', name: '清理舊資料', handler: this.cleanupOldData.bind(this) },
      { id: 'update_version', name: '更新版本資訊', handler: this.updateVersion.bind(this) }
    ];
  }

  /**
   * 檢查是否需要進行資料遷移
   * @returns {Promise<Object>} 遷移檢查結果
   */
  async checkMigrationNeeded() {
    try {
      console.log('檢查是否需要資料遷移...');
      
      // 檢查目前版本
      const currentVersion = await this.getCurrentVersion();
      console.log(`目前版本: ${currentVersion}`);
      
      // 檢查是否存在舊版 LocalStorage 資料
      const hasLegacyData = await this.hasLegacyLocalStorageData();
      
      // 檢查檔案系統資料狀態
      const hasFileSystemData = await this.hasFileSystemData();
      
      const migrationNeeded = this.determineMigrationStrategy(
        currentVersion,
        hasLegacyData,
        hasFileSystemData
      );
      
      return {
        migrationNeeded: migrationNeeded.needed,
        strategy: migrationNeeded.strategy,
        currentVersion,
        targetVersion: VERSION_CONFIG.CURRENT_VERSION,
        hasLegacyData,
        hasFileSystemData,
        estimatedTime: this.estimateMigrationTime(migrationNeeded.strategy)
      };
    } catch (error) {
      console.error('檢查遷移需求時發生錯誤:', error);
      throw new Error(`${ERROR_CODES.DATA.MIGRATION_FAILED}: ${error.message}`);
    }
  }

  /**
   * 執行資料遷移
   * @param {Object} options - 遷移選項
   * @returns {Promise<Object>} 遷移結果
   */
  async performMigration(options = {}) {
    if (this.migrationStatus.isRunning) {
      throw new Error(`${ERROR_CODES.GENERAL.OPERATION_IN_PROGRESS}: 遷移正在進行中`);
    }

    try {
      console.log('開始執行資料遷移...');
      
      // 初始化遷移狀態
      this.initializeMigrationStatus();
      
      // 檢查遷移策略
      const migrationInfo = await this.checkMigrationNeeded();
      if (!migrationInfo.migrationNeeded) {
        return { success: true, message: '無需進行資料遷移' };
      }
      
      console.log(`使用遷移策略: ${migrationInfo.strategy}`);
      
      // 執行遷移步驟
      const result = await this.executeMigrationSteps(migrationInfo.strategy, options);
      
      // 完成遷移
      this.finalizeMigrationStatus(true);
      
      console.log('資料遷移完成');
      return {
        success: true,
        strategy: migrationInfo.strategy,
        steps: this.migrationStatus.completedSteps,
        duration: this.migrationStatus.endTime - this.migrationStatus.startTime,
        errors: this.migrationStatus.errors
      };
    } catch (error) {
      console.error('資料遷移失敗:', error);
      this.finalizeMigrationStatus(false, error);
      throw error;
    }
  }

  /**
   * 初始化遷移狀態
   */
  initializeMigrationStatus() {
    this.migrationStatus = {
      isRunning: true,
      currentStep: null,
      totalSteps: this.migrationSteps.length,
      completedSteps: 0,
      errors: [],
      startTime: Date.now(),
      endTime: null
    };
  }

  /**
   * 完成遷移狀態
   * @param {boolean} success - 是否成功
   * @param {Error} error - 錯誤物件
   */
  finalizeMigrationStatus(success, error = null) {
    this.migrationStatus.isRunning = false;
    this.migrationStatus.endTime = Date.now();
    
    if (!success && error) {
      this.migrationStatus.errors.push({
        step: this.migrationStatus.currentStep,
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 執行遷移步驟
   * @param {string} strategy - 遷移策略
   * @param {Object} options - 遷移選項
   * @returns {Promise<Object>}
   */
  async executeMigrationSteps(strategy, options) {
    const results = {};
    
    for (const step of this.migrationSteps) {
      try {
        console.log(`執行遷移步驟: ${step.name}`);
        this.migrationStatus.currentStep = step.id;
        
        const stepResult = await step.handler(strategy, options);
        results[step.id] = stepResult;
        
        this.migrationStatus.completedSteps++;
        console.log(`完成步驟: ${step.name}`);
      } catch (error) {
        console.error(`步驟 ${step.name} 執行失敗:`, error);
        this.migrationStatus.errors.push({
          step: step.id,
          error: error.message,
          timestamp: new Date().toISOString()
        });
        
        // 根據錯誤嚴重程度決定是否繼續
        if (this.isStepCritical(step.id)) {
          throw error;
        }
      }
    }
    
    return results;
  }

  /**
   * 檢查目前版本
   * @returns {Promise<string>} 版本號
   */
  async getCurrentVersion() {
    try {
      // 先檢查檔案系統版本
      const versionPath = path.join(this.storageManager.configDir, 'version.json');
      
      if (fsSync.existsSync(versionPath)) {
        const versionData = await fs.readFile(versionPath, 'utf8');
        const versionInfo = JSON.parse(versionData);
        return versionInfo.version;
      }
      
      // 檢查是否有 LocalStorage 標記（模擬）
      const hasLegacyData = await this.hasLegacyLocalStorageData();
      if (hasLegacyData) {
        return '0.9.0'; // 舊版本
      }
      
      return '1.0.0'; // 預設新版本
    } catch (error) {
      console.warn('無法讀取版本資訊，假設為新安裝');
      return '1.0.0';
    }
  }

  /**
   * 檢查是否存在舊版 LocalStorage 資料
   * @returns {Promise<boolean>}
   */
  async hasLegacyLocalStorageData() {
    try {
      // 在 Electron 環境中，模擬檢查舊版資料
      // 實際實作中需要檢查具體的 LocalStorage 位置
      const legacyDataPath = path.join(this.storageManager.baseDir, MIGRATION_CONFIG.LEGACY_DATA_FILE);
      return fsSync.existsSync(legacyDataPath);
    } catch (error) {
      return false;
    }
  }

  /**
   * 檢查是否存在檔案系統資料
   * @returns {Promise<boolean>}
   */
  async hasFileSystemData() {
    try {
      return fsSync.existsSync(this.storageManager.notesDir) &&
             fsSync.existsSync(this.storageManager.configDir);
    } catch (error) {
      return false;
    }
  }

  /**
   * 決定遷移策略
   * @param {string} currentVersion - 目前版本
   * @param {boolean} hasLegacyData - 是否有舊版資料
   * @param {boolean} hasFileSystemData - 是否有檔案系統資料
   * @returns {Object} 遷移策略
   */
  determineMigrationStrategy(currentVersion, hasLegacyData, hasFileSystemData) {
    // 無任何資料，新安裝
    if (!hasLegacyData && !hasFileSystemData) {
      return { needed: false, strategy: 'none' };
    }
    
    // 只有新版資料，檢查版本更新
    if (!hasLegacyData && hasFileSystemData) {
      if (currentVersion === VERSION_CONFIG.CURRENT_VERSION) {
        return { needed: false, strategy: 'none' };
      } else {
        return { needed: true, strategy: 'version_update' };
      }
    }
    
    // 只有舊版資料，需要完整遷移
    if (hasLegacyData && !hasFileSystemData) {
      return { needed: true, strategy: 'full_migration' };
    }
    
    // 同時存在新舊資料，需要合併
    return { needed: true, strategy: 'merge_migration' };
  }

  /**
   * 估計遷移時間
   * @param {string} strategy - 遷移策略
   * @returns {number} 估計時間（毫秒）
   */
  estimateMigrationTime(strategy) {
    const timeMap = {
      'none': 0,
      'version_update': 5000,
      'full_migration': 30000,
      'merge_migration': 45000
    };
    
    return timeMap[strategy] || 30000;
  }

  /**
   * 步驟 1: 檢查版本
   */
  async checkVersion(strategy, options) {
    const currentVersion = await this.getCurrentVersion();
    const targetVersion = VERSION_CONFIG.CURRENT_VERSION;
    
    console.log(`版本檢查: ${currentVersion} -> ${targetVersion}`);
    
    return {
      currentVersion,
      targetVersion,
      compatible: this.isVersionCompatible(currentVersion, targetVersion)
    };
  }

  /**
   * 步驟 2: 備份現有資料
   */
  async backupExistingData(strategy, options) {
    const backupDir = path.join(this.storageManager.baseDir, 'migration_backup');
    
    try {
      await fs.mkdir(backupDir, { recursive: true });
      
      const timestamp = DateUtils.formatDate(new Date(), 'YYYY-MM-DD-HH-mm-ss');
      const backupPath = path.join(backupDir, `backup_${timestamp}.json`);
      
      const backupData = {
        timestamp: new Date().toISOString(),
        strategy,
        legacyData: await this.extractLegacyData(),
        fileSystemData: await this.extractFileSystemData()
      };
      
      await fs.writeFile(backupPath, JSON.stringify(backupData, null, 2));
      
      console.log(`資料備份完成: ${backupPath}`);
      return { backupPath, backupSize: JSON.stringify(backupData).length };
    } catch (error) {
      console.error('備份資料失敗:', error);
      throw new Error(`備份失敗: ${error.message}`);
    }
  }

  /**
   * 步驟 3: 遷移應用程式設定
   */
  async migrateSettings(strategy, options) {
    try {
      let settings = createDefaultAppSettings();
      
      if (strategy === 'full_migration' || strategy === 'merge_migration') {
        const legacySettings = await this.extractLegacySettings();
        if (legacySettings) {
          settings = this.convertLegacySettings(legacySettings);
        }
      }
      
      // 確保設定有效
      if (!isValidAppSettings(settings)) {
        console.warn('遷移的設定無效，使用預設設定');
        settings = createDefaultAppSettings();
      }
      
      await this.storageManager.saveSettings(settings);
      
      console.log('設定遷移完成');
      return { settingsCount: Object.keys(settings).length };
    } catch (error) {
      console.error('設定遷移失敗:', error);
      throw new Error(`設定遷移失敗: ${error.message}`);
    }
  }

  /**
   * 步驟 4: 遷移筆記資料
   */
  async migrateNotes(strategy, options) {
    try {
      let migratedCount = 0;
      let errorCount = 0;
      
      if (strategy === 'full_migration' || strategy === 'merge_migration') {
        const legacyNotes = await this.extractLegacyNotes();
        
        for (const legacyNote of legacyNotes) {
          try {
            const convertedNote = this.convertLegacyNote(legacyNote);
            
            if (isValidNote(convertedNote)) {
              await this.storageManager.createNote(convertedNote);
              migratedCount++;
            } else {
              console.warn(`跳過無效筆記: ${legacyNote.id || 'unknown'}`);
              errorCount++;
            }
          } catch (error) {
            console.error(`遷移筆記失敗: ${legacyNote.id || 'unknown'}`, error);
            errorCount++;
          }
        }
      }
      
      console.log(`筆記遷移完成: ${migratedCount} 成功, ${errorCount} 失敗`);
      return { migratedCount, errorCount };
    } catch (error) {
      console.error('筆記遷移失敗:', error);
      throw new Error(`筆記遷移失敗: ${error.message}`);
    }
  }

  /**
   * 步驟 5: 驗證遷移資料
   */
  async verifyMigratedData(strategy, options) {
    try {
      const stats = await this.storageManager.getStorageStats();
      const allNotes = await this.storageManager.getAllNotes();
      const settings = await this.storageManager.loadSettings();
      
      // 驗證筆記完整性
      let validNotes = 0;
      let invalidNotes = 0;
      
      for (const note of allNotes) {
        if (isValidNote(note)) {
          validNotes++;
        } else {
          invalidNotes++;
          console.warn(`發現無效筆記: ${note.id}`);
        }
      }
      
      // 驗證設定完整性
      const settingsValid = isValidAppSettings(settings);
      
      const verification = {
        totalNotes: stats.totalNotes,
        validNotes,
        invalidNotes,
        settingsValid,
        cacheSize: stats.cacheSize,
        isReady: stats.isReady
      };
      
      console.log('資料驗證完成:', verification);
      return verification;
    } catch (error) {
      console.error('資料驗證失敗:', error);
      throw new Error(`資料驗證失敗: ${error.message}`);
    }
  }

  /**
   * 步驟 6: 清理舊資料
   */
  async cleanupOldData(strategy, options) {
    if (options.keepOldData) {
      console.log('跳過舊資料清理（由使用者選擇保留）');
      return { cleaned: false, reason: 'user_choice' };
    }
    
    try {
      let cleanedItems = 0;
      
      if (strategy === 'full_migration' || strategy === 'merge_migration') {
        // 清理舊版資料檔案
        const legacyDataPath = path.join(this.storageManager.baseDir, MIGRATION_CONFIG.LEGACY_DATA_FILE);
        
        if (fsSync.existsSync(legacyDataPath)) {
          await fs.unlink(legacyDataPath);
          cleanedItems++;
          console.log('清理舊版資料檔案');
        }
      }
      
      console.log(`舊資料清理完成: ${cleanedItems} 項目`);
      return { cleaned: true, cleanedItems };
    } catch (error) {
      console.warn('清理舊資料時發生錯誤:', error);
      return { cleaned: false, error: error.message };
    }
  }

  /**
   * 步驟 7: 更新版本資訊
   */
  async updateVersion(strategy, options) {
    try {
      const versionPath = path.join(this.storageManager.configDir, 'version.json');
      const versionInfo = {
        version: VERSION_CONFIG.CURRENT_VERSION,
        migrationDate: new Date().toISOString(),
        strategy,
        previousVersion: await this.getCurrentVersion()
      };
      
      await fs.writeFile(versionPath, JSON.stringify(versionInfo, null, 2));
      
      console.log(`版本資訊已更新: ${versionInfo.version}`);
      return versionInfo;
    } catch (error) {
      console.error('更新版本資訊失敗:', error);
      throw new Error(`版本更新失敗: ${error.message}`);
    }
  }

  // ================== 資料轉換方法 ==================

  /**
   * 提取舊版資料
   */
  async extractLegacyData() {
    try {
      const legacyDataPath = path.join(this.storageManager.baseDir, MIGRATION_CONFIG.LEGACY_DATA_FILE);
      
      if (!fsSync.existsSync(legacyDataPath)) {
        return null;
      }
      
      const legacyData = await fs.readFile(legacyDataPath, 'utf8');
      return JSON.parse(legacyData);
    } catch (error) {
      console.warn('提取舊版資料失敗:', error);
      return null;
    }
  }

  /**
   * 提取檔案系統資料
   */
  async extractFileSystemData() {
    try {
      const notes = await this.storageManager.getAllNotes();
      const settings = await this.storageManager.loadSettings();
      
      return {
        notes: notes.length,
        settings: Object.keys(settings).length
      };
    } catch (error) {
      console.warn('提取檔案系統資料失敗:', error);
      return null;
    }
  }

  /**
   * 提取舊版設定
   */
  async extractLegacySettings() {
    const legacyData = await this.extractLegacyData();
    return legacyData?.settings || null;
  }

  /**
   * 提取舊版筆記
   */
  async extractLegacyNotes() {
    const legacyData = await this.extractLegacyData();
    return legacyData?.notes || [];
  }

  /**
   * 轉換舊版設定格式
   */
  convertLegacySettings(legacySettings) {
    const defaultSettings = createDefaultAppSettings();
    
    return {
      ...defaultSettings,
      theme: legacySettings.theme || defaultSettings.theme,
      fontSize: legacySettings.fontSize || defaultSettings.fontSize,
      fontFamily: legacySettings.fontFamily || defaultSettings.fontFamily,
      autoSave: legacySettings.autoSave !== undefined ? legacySettings.autoSave : defaultSettings.autoSave,
      autoSaveInterval: legacySettings.autoSaveInterval || defaultSettings.autoSaveInterval
    };
  }

  /**
   * 轉換舊版筆記格式
   */
  convertLegacyNote(legacyNote) {
    const defaultNote = createDefaultNote();
    
    return {
      ...defaultNote,
      id: legacyNote.id || defaultNote.id,
      title: legacyNote.title || defaultNote.title,
      content: legacyNote.content || defaultNote.content,
      tags: Array.isArray(legacyNote.tags) ? legacyNote.tags : defaultNote.tags,
      createdAt: legacyNote.createdAt || defaultNote.createdAt,
      updatedAt: legacyNote.updatedAt || defaultNote.updatedAt,
      metadata: {
        ...defaultNote.metadata,
        ...(legacyNote.metadata || {})
      }
    };
  }

  /**
   * 檢查版本相容性
   */
  isVersionCompatible(currentVersion, targetVersion) {
    return this.supportedVersions.includes(currentVersion);
  }

  /**
   * 檢查步驟是否關鍵
   */
  isStepCritical(stepId) {
    return MIGRATION_CONFIG.CRITICAL_STEPS.includes(stepId);
  }

  /**
   * 取得遷移狀態
   */
  getMigrationStatus() {
    return { ...this.migrationStatus };
  }

  /**
   * 取得遷移進度百分比
   */
  getMigrationProgress() {
    if (this.migrationStatus.totalSteps === 0) return 0;
    return Math.round((this.migrationStatus.completedSteps / this.migrationStatus.totalSteps) * 100);
  }
}

module.exports = MigrationManager;