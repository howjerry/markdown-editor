#!/usr/bin/env node

/**
 * 依賴修復工具
 * 專門解決 Rollup 原生依賴和其他常見的 npm 安裝問題
 */

const fs = require('fs').promises;
const path = require('path');
const { execSync, spawn } = require('child_process');
const os = require('os');
const crypto = require('crypto');

class DependencyFixer {
  constructor() {
    this.projectRoot = process.cwd();
    this.platform = os.platform();
    this.arch = os.arch();
    
    this.issues = [];
    this.fixes = [];
    
    this.knownIssues = {
      rollup: {
        pattern: /Cannot find module @rollup\/rollup-(.+)-(.+)/,
        description: 'Rollup 原生依賴模組缺失',
        severity: 'high',
        category: 'build'
      },
      esbuild: {
        pattern: /The package "@esbuild\/(.+)" could not be found/,
        description: 'esbuild 原生依賴模組缺失',
        severity: 'high',
        category: 'build'
      },
      optionalDeps: {
        pattern: /Cannot find module.*optional/i,
        description: '可選依賴安裝失敗',
        severity: 'medium',
        category: 'install'
      },
      nativeModules: {
        pattern: /gyp ERR!/,
        description: '原生模組編譯失敗',
        severity: 'high',
        category: 'compile'
      },
      permissions: {
        pattern: /EACCES.*permission denied/,
        description: '檔案權限問題',
        severity: 'medium',
        category: 'permission'
      }
    };
  }

  /**
   * 執行依賴修復流程
   */
  async fix() {
    console.log('🔧 啟動依賴修復工具...\n');
    
    try {
      await this.analyzeProject();
      await this.detectIssues();
      await this.applyFixes();
      await this.verifyFixes();
      await this.generateReport();
      
    } catch (error) {
      console.error('❌ 依賴修復失敗:', error.message);
      process.exit(1);
    }
  }

  /**
   * 分析專案狀態
   */
  async analyzeProject() {
    console.log('🔍 分析專案依賴狀態...');
    
    // 檢查 package.json
    try {
      const packagePath = path.join(this.projectRoot, 'package.json');
      const packageData = await fs.readFile(packagePath, 'utf8');
      this.packageJson = JSON.parse(packageData);
      
      console.log(`  專案: ${this.packageJson.name} v${this.packageJson.version}`);
      
    } catch (error) {
      throw new Error('無法讀取 package.json');
    }

    // 檢查 node_modules
    const nodeModulesPath = path.join(this.projectRoot, 'node_modules');
    try {
      await fs.access(nodeModulesPath);
      console.log('  ✅ node_modules 目錄存在');
    } catch (error) {
      console.log('  ⚠️  node_modules 目錄不存在');
      this.issues.push({
        type: 'missing_modules',
        severity: 'high',
        message: 'node_modules 目錄不存在，需要執行 npm install'
      });
    }

    // 檢查 package-lock.json
    const lockPath = path.join(this.projectRoot, 'package-lock.json');
    try {
      await fs.access(lockPath);
      console.log('  ✅ package-lock.json 存在');
    } catch (error) {
      console.log('  ⚠️  package-lock.json 不存在');
      this.issues.push({
        type: 'missing_lock',
        severity: 'medium',
        message: '缺少 package-lock.json，可能導致版本不一致'
      });
    }

    console.log();
  }

  /**
   * 偵測已知問題
   */
  async detectIssues() {
    console.log('🕵️ 偵測已知依賴問題...');

    // 檢查 Rollup 相關問題
    await this.checkRollupIssues();
    
    // 檢查 esbuild 相關問題
    await this.checkEsbuildIssues();
    
    // 檢查可選依賴問題
    await this.checkOptionalDependencies();
    
    // 檢查原生模組問題
    await this.checkNativeModules();
    
    // 檢查檔案權限問題
    await this.checkPermissions();

    if (this.issues.length === 0) {
      console.log('  🎉 未發現已知依賴問題');
    } else {
      console.log(`  ⚠️  發現 ${this.issues.length} 個潛在問題`);
      this.issues.forEach(issue => {
        console.log(`    - ${issue.message} [${issue.severity}]`);
      });
    }

    console.log();
  }

  /**
   * 檢查 Rollup 相關問題
   */
  async checkRollupIssues() {
    const rollupPath = path.join(this.projectRoot, 'node_modules', '@rollup');
    
    try {
      await fs.access(rollupPath);
      
      // 檢查平台特定的 Rollup 模組
      const expectedModule = this.getRollupPlatformModule();
      const modulePath = path.join(rollupPath, expectedModule);
      
      try {
        await fs.access(modulePath);
        console.log(`  ✅ Rollup 平台模組 ${expectedModule} 存在`);
      } catch (error) {
        this.issues.push({
          type: 'rollup_platform_missing',
          severity: 'high',
          message: `缺少 Rollup 平台模組: ${expectedModule}`,
          fix: 'installRollupPlatformModule',
          data: { module: expectedModule }
        });
      }
      
    } catch (error) {
      this.issues.push({
        type: 'rollup_missing',
        severity: 'high',
        message: '缺少 @rollup 目錄',
        fix: 'reinstallRollup'
      });
    }
  }

  /**
   * 檢查 esbuild 相關問題
   */
  async checkEsbuildIssues() {
    // 檢查 esbuild 平台特定模組
    const expectedModule = this.getEsbuildPlatformModule();
    if (expectedModule) {
      const modulePath = path.join(this.projectRoot, 'node_modules', expectedModule);
      
      try {
        await fs.access(modulePath);
        console.log(`  ✅ esbuild 平台模組 ${expectedModule} 存在`);
      } catch (error) {
        this.issues.push({
          type: 'esbuild_platform_missing',
          severity: 'high',
          message: `缺少 esbuild 平台模組: ${expectedModule}`,
          fix: 'installEsbuildPlatformModule',
          data: { module: expectedModule }
        });
      }
    }
  }

  /**
   * 獲取當前平台的 esbuild 模組名稱
   */
  getEsbuildPlatformModule() {
    const platformMap = {
      'win32': {
        'x64': '@esbuild/win32-x64',
        'ia32': '@esbuild/win32-ia32',
        'arm64': '@esbuild/win32-arm64'
      },
      'darwin': {
        'x64': '@esbuild/darwin-x64',
        'arm64': '@esbuild/darwin-arm64'
      },
      'linux': {
        'x64': '@esbuild/linux-x64',
        'arm64': '@esbuild/linux-arm64',
        'arm': '@esbuild/linux-arm'
      }
    };

    const platformModules = platformMap[this.platform];
    return platformModules ? platformModules[this.arch] : null;
  }

  /**
   * 獲取當前平台的 Rollup 模組名稱
   */
  getRollupPlatformModule() {
    const platformMap = {
      'win32': {
        'x64': 'rollup-win32-x64-msvc',
        'ia32': 'rollup-win32-ia32-msvc',
        'arm64': 'rollup-win32-arm64-msvc'
      },
      'darwin': {
        'x64': 'rollup-darwin-x64',
        'arm64': 'rollup-darwin-arm64'
      },
      'linux': {
        'x64': 'rollup-linux-x64-gnu',
        'arm64': 'rollup-linux-arm64-gnu',
        'arm': 'rollup-linux-arm-gnueabihf'
      }
    };

    const platformModules = platformMap[this.platform];
    return platformModules ? platformModules[this.arch] : null;
  }

  /**
   * 檢查可選依賴問題
   */
  async checkOptionalDependencies() {
    if (!this.packageJson.optionalDependencies) {
      return;
    }

    const optionalDeps = Object.keys(this.packageJson.optionalDependencies);
    
    for (const dep of optionalDeps) {
      const depPath = path.join(this.projectRoot, 'node_modules', dep);
      
      try {
        await fs.access(depPath);
      } catch (error) {
        this.issues.push({
          type: 'optional_dep_missing',
          severity: 'medium',
          message: `可選依賴 ${dep} 安裝失敗`,
          fix: 'installOptionalDependency',
          data: { dependency: dep }
        });
      }
    }
  }

  /**
   * 檢查原生模組問題
   */
  async checkNativeModules() {
    // 檢查是否有 .node 檔案但相關依賴缺失
    const nodeModulesPath = path.join(this.projectRoot, 'node_modules');
    
    try {
      await this.findNativeModules(nodeModulesPath);
    } catch (error) {
      // 如果 node_modules 不存在則跳過
    }
  }

  /**
   * 遞歸查找原生模組
   */
  async findNativeModules(dir) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          await this.findNativeModules(fullPath);
        } else if (entry.isFile() && entry.name.endsWith('.node')) {
          // 發現原生模組檔案
          console.log(`  🔍 發現原生模組: ${path.relative(this.projectRoot, fullPath)}`);
        }
      }
    } catch (error) {
      // 忽略讀取錯誤
    }
  }

  /**
   * 檢查檔案權限問題
   */
  async checkPermissions() {
    const criticalPaths = [
      path.join(this.projectRoot, 'node_modules'),
      path.join(this.projectRoot, 'package.json')
    ];

    // 在 Windows 上，通常不需要檢查 .npm 目錄權限，除非真的有問題
    const npmCachePath = path.join(os.homedir(), '.npm');
    
    // 只有在非 Windows 系統或確實無法存取時才檢查 npm cache
    if (this.platform !== 'win32') {
      criticalPaths.push(npmCachePath);
    }

    for (const criticalPath of criticalPaths) {
      try {
        await fs.access(criticalPath, fs.constants.R_OK | fs.constants.W_OK);
      } catch (error) {
        // 在 Windows 上，某些系統目錄的權限檢查可能會誤報
        if (this.platform === 'win32' && criticalPath.includes('.npm')) {
          // 嘗試實際操作來確認是否真的有權限問題
          try {
            const testFile = path.join(criticalPath, 'test-write-permission.tmp');
            await fs.writeFile(testFile, 'test');
            await fs.unlink(testFile);
            // 如果能寫入和刪除，說明權限正常
            continue;
          } catch (writeError) {
            // 確實有權限問題
          }
        }

        this.issues.push({
          type: 'permission_error',
          severity: 'medium',
          message: `檔案權限問題: ${criticalPath}`,
          fix: 'fixPermissions',
          data: { path: criticalPath }
        });
      }
    }
  }

  /**
   * 應用修復方案
   */
  async applyFixes() {
    if (this.issues.length === 0) {
      console.log('🎉 沒有需要修復的問題');
      return;
    }

    console.log('🔧 開始應用修復方案...');

    for (const issue of this.issues) {
      if (issue.fix) {
        console.log(`  🔨 修復: ${issue.message}`);
        
        try {
          await this[issue.fix](issue.data);
          
          this.fixes.push({
            issue: issue.message,
            status: 'success',
            timestamp: new Date().toISOString()
          });
          
          console.log('    ✅ 修復完成');
          
        } catch (error) {
          console.log(`    ❌ 修復失敗: ${error.message}`);
          
          this.fixes.push({
            issue: issue.message,
            status: 'failed',
            error: error.message,
            timestamp: new Date().toISOString()
          });
        }
      }
    }

    console.log();
  }

  /**
   * 安裝 Rollup 平台模組
   */
  async installRollupPlatformModule(data) {
    const { module } = data;
    const packageName = `@rollup/${module}`;
    
    console.log(`    📦 安裝 ${packageName}...`);
    
    // 嘗試多種安裝方法
    const methods = [
      // 方法 1: 強制安裝可選依賴
      `npm install ${packageName} --save-optional --force`,
      
      // 方法 2: 直接安裝到開發依賴
      `npm install ${packageName} --save-dev --force`,
      
      // 方法 3: 使用 yarn (如果可用)
      `yarn add ${packageName} --optional`
    ];

    for (const method of methods) {
      try {
        await this.runCommand(method);
        console.log(`    ✅ 使用方法成功: ${method.split(' ')[0]}`);
        return;
      } catch (error) {
        console.log(`    ⚠️  方法失敗: ${method.split(' ')[0]} - ${error.message}`);
        continue;
      }
    }

    // 如果所有方法都失敗，嘗試手動修復
    await this.manualRollupFix(module);
  }

  /**
   * 手動修復 Rollup 問題
   */
  async manualRollupFix(module) {
    console.log('    🛠️  嘗試手動修復 Rollup 問題...');
    
    // 清理並重新安裝
    const commands = [
      'npm cache clean --force',
      'rm -rf node_modules/.cache',
      'npm install --force',
      'npm rebuild'
    ];

    for (const command of commands) {
      try {
        await this.runCommand(command);
      } catch (error) {
        console.log(`    ⚠️  命令失敗: ${command}`);
      }
    }
  }

  /**
   * 安裝 esbuild 平台模組
   */
  async installEsbuildPlatformModule(data) {
    const { module } = data;
    
    console.log(`    📦 安裝 ${module}...`);
    
    // 嘗試多種安裝方法
    const methods = [
      // 方法 1: 強制安裝可選依賴
      `npm install ${module} --save-optional --force`,
      
      // 方法 2: 直接安裝到開發依賴
      `npm install ${module} --save-dev --force`,
      
      // 方法 3: 使用 yarn (如果可用)
      `yarn add ${module} --optional`
    ];

    for (const method of methods) {
      try {
        await this.runCommand(method);
        console.log(`    ✅ 使用方法成功: ${method.split(' ')[0]}`);
        return;
      } catch (error) {
        console.log(`    ⚠️  方法失敗: ${method.split(' ')[0]} - ${error.message}`);
        continue;
      }
    }

    // 如果所有方法都失敗，嘗試手動修復
    await this.manualEsbuildFix(module);
  }

  /**
   * 手動修復 esbuild 問題
   */
  async manualEsbuildFix(module) {
    console.log('    🛠️  嘗試手動修復 esbuild 問題...');
    
    // 清理並重新安裝
    const commands = [
      'npm cache clean --force',
      'npm install --force',
      'npm rebuild'
    ];

    for (const command of commands) {
      try {
        await this.runCommand(command);
      } catch (error) {
        console.log(`    ⚠️  命令失敗: ${command}`);
      }
    }
  }

  /**
   * 重新安裝 Rollup
   */
  async reinstallRollup() {
    console.log('    🔄 重新安裝 Rollup...');
    
    const commands = [
      'npm uninstall rollup',
      'npm cache clean --force',
      'npm install rollup --save-dev --force'
    ];

    for (const command of commands) {
      await this.runCommand(command);
    }
  }

  /**
   * 安裝可選依賴
   */
  async installOptionalDependency(data) {
    const { dependency } = data;
    
    console.log(`    📦 嘗試安裝可選依賴 ${dependency}...`);
    
    try {
      await this.runCommand(`npm install ${dependency} --save-optional --force`);
    } catch (error) {
      // 可選依賴安裝失敗不是致命錯誤
      console.log(`    ⚠️  可選依賴 ${dependency} 安裝失敗，但不影響主要功能`);
    }
  }

  /**
   * 修復檔案權限
   */
  async fixPermissions(data) {
    const { path: targetPath } = data;
    
    console.log(`    🔐 修復檔案權限: ${targetPath}`);
    
    if (this.platform === 'win32') {
      try {
        // Windows 權限修復
        const commands = [
          // 取得目錄擁有權
          `takeown /f "${targetPath}" /r /d y`,
          // 授予完整控制權限
          `icacls "${targetPath}" /grant "%USERNAME%":F /t`
        ];

        for (const command of commands) {
          try {
            await this.runCommand(command);
            console.log(`    ✅ Windows 權限命令執行成功`);
          } catch (error) {
            console.log(`    ⚠️  權限命令執行失敗: ${error.message}`);
          }
        }

        // 提供 PowerShell 替代方案
        console.log(`    💡 如果問題持續，請以管理員身份執行 PowerShell 並運行:`);
        console.log(`       Get-Acl "${targetPath}" | Set-Acl "${targetPath}"`);
        
      } catch (error) {
        console.log('    ⚠️  Windows 權限修復失敗，可能需要以管理員身份運行');
        
        // 提供手動修復建議
        console.log(`    📋 手動修復步驟:`);
        console.log(`       1. 以管理員身份開啟命令提示字元`);
        console.log(`       2. 執行: takeown /f "${targetPath}" /r /d y`);
        console.log(`       3. 執行: icacls "${targetPath}" /grant "%USERNAME%":F /t`);
        console.log(`       4. 重新執行: npm cache clean --force`);
      }
    } else {
      // Unix/Linux 權限修復
      try {
        await this.runCommand(`chmod -R 755 "${targetPath}"`);
        console.log(`    ✅ Unix 權限修復成功`);
      } catch (error) {
        console.log('    ⚠️  可能需要手動修復權限');
        console.log(`    💡 嘗試執行: sudo chmod -R 755 "${targetPath}"`);
      }
    }
  }

  /**
   * 執行命令
   */
  async runCommand(command) {
    return new Promise((resolve, reject) => {
      const child = spawn(command, {
        stdio: ['inherit', 'pipe', 'pipe'],
        shell: true
      });

      let output = '';
      let errorOutput = '';

      child.stdout?.on('data', (data) => {
        output += data.toString();
      });

      child.stderr?.on('data', (data) => {
        errorOutput += data.toString();
      });

      child.on('close', (code) => {
        if (code === 0) {
          resolve(output);
        } else {
          reject(new Error(`命令執行失敗 (退出碼: ${code}): ${errorOutput}`));
        }
      });

      child.on('error', (error) => {
        reject(new Error(`無法執行命令: ${error.message}`));
      });
    });
  }

  /**
   * 驗證修復結果
   */
  async verifyFixes() {
    console.log('✅ 驗證修復結果...');

    // 重新檢查問題
    const originalIssues = [...this.issues];
    this.issues = [];
    
    await this.detectIssues();
    
    const resolvedCount = originalIssues.length - this.issues.length;
    
    if (resolvedCount > 0) {
      console.log(`  🎉 成功解決 ${resolvedCount} 個問題`);
    }
    
    if (this.issues.length > 0) {
      console.log(`  ⚠️  仍有 ${this.issues.length} 個問題需要手動處理`);
    }

    // 測試基本功能
    await this.testBasicFunctionality();

    console.log();
  }

  /**
   * 測試基本功能
   */
  async testBasicFunctionality() {
    console.log('  🧪 測試基本功能...');

    const tests = [
      {
        name: 'npm list',
        command: 'npm list --depth=0',
        description: '檢查依賴樹'
      },
      {
        name: 'build test',
        command: 'npm run build:renderer',
        description: '測試建置功能'
      }
    ];

    for (const test of tests) {
      try {
        await this.runCommand(test.command);
        console.log(`    ✅ ${test.description} 正常`);
      } catch (error) {
        console.log(`    ❌ ${test.description} 失敗`);
      }
    }
  }

  /**
   * 生成修復報告
   */
  async generateReport() {
    console.log('📊 生成修復報告...\n');

    const reportData = {
      timestamp: new Date().toISOString(),
      platform: `${this.platform}-${this.arch}`,
      project: this.packageJson.name,
      version: this.packageJson.version,
      issues: this.issues,
      fixes: this.fixes,
      summary: {
        totalIssues: this.issues.length + this.fixes.length,
        resolvedIssues: this.fixes.filter(f => f.status === 'success').length,
        failedFixes: this.fixes.filter(f => f.status === 'failed').length,
        remainingIssues: this.issues.length
      }
    };

    // 輸出控制台報告
    console.log('='.repeat(60));
    console.log('📋 依賴修復報告');
    console.log('='.repeat(60));
    
    console.log(`\n🏷️  專案資訊:`);
    console.log(`   專案: ${reportData.project} v${reportData.version}`);
    console.log(`   平台: ${reportData.platform}`);
    console.log(`   時間: ${new Date().toLocaleString()}`);
    
    console.log(`\n📊 修復統計:`);
    console.log(`   發現問題: ${reportData.summary.totalIssues} 個`);
    console.log(`   成功修復: ${reportData.summary.resolvedIssues} 個`);
    console.log(`   修復失敗: ${reportData.summary.failedFixes} 個`);
    console.log(`   剩餘問題: ${reportData.summary.remainingIssues} 個`);

    if (this.fixes.length > 0) {
      console.log(`\n🔧 修復詳情:`);
      this.fixes.forEach(fix => {
        const status = fix.status === 'success' ? '✅' : '❌';
        console.log(`   ${status} ${fix.issue}`);
        if (fix.error) {
          console.log(`      錯誤: ${fix.error}`);
        }
      });
    }

    if (this.issues.length > 0) {
      console.log(`\n⚠️  剩餘問題:`);
      this.issues.forEach(issue => {
        console.log(`   - ${issue.message} [${issue.severity}]`);
      });
      
      console.log(`\n💡 建議:`);
      console.log(`   - 查看詳細的故障排除指南: DEVELOPER_SETUP.md`);
      console.log(`   - 手動執行: npm install --force`);
      console.log(`   - 清理後重新安裝: rm -rf node_modules && npm install`);
    }

    // 保存報告到檔案
    const reportPath = path.join(this.projectRoot, '.dependency-fix-report.json');
    try {
      await fs.writeFile(reportPath, JSON.stringify(reportData, null, 2));
      console.log(`\n📄 詳細報告已儲存至: ${reportPath}`);
    } catch (error) {
      console.log('\n⚠️  無法儲存詳細報告');
    }

    console.log('\n' + '='.repeat(60));
    
    if (reportData.summary.remainingIssues === 0) {
      console.log('🎉 所有依賴問題已成功修復！');
    } else {
      console.log('⚠️  仍有部分問題需要手動處理，請參考上述建議。');
    }
  }
}

// 主程序
if (require.main === module) {
  const fixer = new DependencyFixer();
  
  fixer.fix().catch(error => {
    console.error('依賴修復程序異常終止:', error.message);
    process.exit(1);
  });
}

module.exports = DependencyFixer;