#!/usr/bin/env node

/**
 * 快速建置和安裝腳本
 * 自動檢測環境、安裝依賴、建置應用程式
 */

const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const os = require('os');

// 顏色定義
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

class QuickSetup {
  constructor() {
    this.platform = os.platform();
    this.arch = os.arch();
    this.nodeVersion = process.version;
    this.projectRoot = process.cwd();
    this.packageJson = null;
    
    this.requirements = {
      node: '>=16.0.0',
      npm: '>=8.0.0'
    };
    
    this.startTime = Date.now();
  }

  /**
   * 主要執行流程
   */
  async run() {
    try {
      this.printHeader();
      await this.checkEnvironment();
      await this.loadPackageJson();
      await this.installDependencies();
      await this.runBuild();
      await this.showResults();
      
    } catch (error) {
      this.error(`安裝失敗: ${error.message}`);
      process.exit(1);
    }
  }

  /**
   * 列印歡迎資訊
   */
  printHeader() {
    console.log(`${colors.cyan}${colors.bright}`);
    console.log('╔══════════════════════════════════════════════════════════╗');
    console.log('║                  Markdown Editor 快速安裝                 ║');
    console.log('║              一鍵建置桌面應用程式安裝包                     ║');
    console.log('╚══════════════════════════════════════════════════════════╝');
    console.log(`${colors.reset}`);
    console.log();
    
    this.info(`平台: ${this.platform} (${this.arch})`);
    this.info(`Node.js: ${this.nodeVersion}`);
    console.log();
  }

  /**
   * 檢查系統環境
   */
  async checkEnvironment() {
    this.step('檢查系統環境');
    
    // 檢查 Node.js 版本
    const nodeVersionMatch = this.nodeVersion.match(/v(\d+)\.(\d+)\.(\d+)/);
    if (nodeVersionMatch) {
      const [, major] = nodeVersionMatch;
      if (parseInt(major) < 16) {
        throw new Error(`需要 Node.js ${this.requirements.node}，目前版本: ${this.nodeVersion}`);
      }
    }
    
    // 檢查 npm
    try {
      const npmVersion = execSync('npm --version', { encoding: 'utf8' }).trim();
      this.success(`✓ npm ${npmVersion}`);
    } catch (error) {
      throw new Error('npm 未安裝或無法執行');
    }
    
    // 檢查 Git (可選)
    try {
      const gitVersion = execSync('git --version', { encoding: 'utf8' }).trim();
      this.success(`✓ ${gitVersion}`);
    } catch (error) {
      this.warn('⚠ Git 未安裝 (建議安裝以獲得完整功能)');
    }
    
    // 檢查平台特定工具
    await this.checkPlatformTools();
    
    console.log();
  }

  /**
   * 檢查平台特定工具
   */
  async checkPlatformTools() {
    switch (this.platform) {
      case 'win32':
        // Windows 檢查
        this.info('Windows 平台檢查:');
        try {
          execSync('powershell -Command "Get-Command python"', { stdio: 'ignore' });
          this.success('✓ Python 可用');
        } catch (error) {
          this.warn('⚠ Python 未安裝 (某些依賴可能需要)');
        }
        break;
        
      case 'darwin':
        // macOS 檢查
        this.info('macOS 平台檢查:');
        try {
          execSync('xcode-select --version', { stdio: 'ignore' });
          this.success('✓ Xcode Command Line Tools 已安裝');
        } catch (error) {
          this.warn('⚠ 建議安裝 Xcode Command Line Tools');
          this.info('  執行: xcode-select --install');
        }
        break;
        
      case 'linux':
        // Linux 檢查
        this.info('Linux 平台檢查:');
        const requiredPackages = ['build-essential', 'libnss3-dev', 'libatk-bridge2.0-dev'];
        this.info(`建議安裝以下套件: ${requiredPackages.join(', ')}`);
        break;
    }
  }

  /**
   * 載入 package.json
   */
  async loadPackageJson() {
    this.step('載入專案配置');
    
    const packageJsonPath = path.join(this.projectRoot, 'package.json');
    if (!fs.existsSync(packageJsonPath)) {
      throw new Error('package.json 未找到，請確保在專案根目錄執行此腳本');
    }
    
    try {
      this.packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
      this.success(`✓ ${this.packageJson.name} v${this.packageJson.version}`);
    } catch (error) {
      throw new Error('package.json 格式錯誤');
    }
    
    console.log();
  }

  /**
   * 安裝依賴
   */
  async installDependencies() {
    this.step('安裝專案依賴');
    
    // 檢查是否已安裝依賴
    const nodeModulesPath = path.join(this.projectRoot, 'node_modules');
    const packageLockPath = path.join(this.projectRoot, 'package-lock.json');
    
    if (fs.existsSync(nodeModulesPath) && fs.existsSync(packageLockPath)) {
      this.info('檢查依賴是否需要更新...');
      
      try {
        execSync('npm ci --silent', { stdio: 'inherit' });
        this.success('✓ 依賴已更新');
      } catch (error) {
        this.warn('快速安裝失敗，使用標準安裝...');
        await this.runNpmInstall();
      }
    } else {
      this.info('首次安裝，這可能需要幾分鐘時間...');
      await this.runNpmInstall();
    }
    
    console.log();
  }

  /**
   * 執行 npm install
   */
  async runNpmInstall() {
    return new Promise((resolve, reject) => {
      this.info('執行 npm install...');
      
      const npmProcess = spawn('npm', ['install'], {
        stdio: ['inherit', 'pipe', 'pipe'],
        shell: true
      });
      
      let output = '';
      let errorOutput = '';
      
      npmProcess.stdout.on('data', (data) => {
        output += data.toString();
        // 顯示重要進度
        const lines = data.toString().split('\n');
        lines.forEach(line => {
          if (line.includes('added') || line.includes('removed') || line.includes('updated')) {
            this.info(`  ${line.trim()}`);
          }
        });
      });
      
      npmProcess.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });
      
      npmProcess.on('close', async (code) => {
        if (code === 0) {
          this.success('✓ 依賴安裝完成');
          resolve();
        } else {
          this.error(`npm install 失敗 (退出碼: ${code})`);
          if (errorOutput) {
            console.log(`${colors.red}錯誤訊息:${colors.reset}`);
            console.log(errorOutput);
          }
          
          // 自動嘗試修復常見問題
          this.warn('\n🔧 嘗試自動修復依賴問題...');
          
          try {
            // 檢查是否為 Rollup 相關錯誤
            if (errorOutput.includes('rollup') || errorOutput.includes('@rollup')) {
              this.info('偵測到 Rollup 相關問題，啟動專用修復工具...');
              
              const DependencyFixer = require('./tools/dependency-fixer');
              const fixer = new DependencyFixer();
              await fixer.fix();
              
              this.success('依賴問題已自動修復');
              resolve();
              return;
            }
            
            // 通用修復嘗試
            this.info('嘗試通用修復方案...');
            
            const { execSync } = require('child_process');
            
            // 清除快取
            this.info('清除 npm 快取...');
            execSync('npm cache clean --force', { stdio: 'inherit' });
            
            // 重新安裝
            this.info('重新安裝依賴...');
            execSync('npm install --force', { stdio: 'inherit' });
            
            this.success('通用修復完成');
            resolve();
            
          } catch (fixError) {
            this.error(`自動修復失敗: ${fixError.message}`);
            
            // 提供詳細的手動修復建議
            console.log(`\n${colors.yellow}💡 手動修復建議:${colors.reset}`);
            console.log(`${colors.cyan}1. 執行依賴修復工具:${colors.reset}`);
            console.log('   node tools/dependency-fixer.js');
            console.log(`\n${colors.cyan}2. 清除快取和重新安裝:${colors.reset}`);
            console.log('   npm cache clean --force');
            console.log('   rm -rf node_modules package-lock.json');
            console.log('   npm install');
            console.log(`\n${colors.cyan}3. 檢查系統依賴:${colors.reset}`);
            console.log('   - Windows: 確保已安裝 Visual Studio Build Tools');
            console.log('   - macOS: 確保已安裝 Xcode Command Line Tools');
            console.log('   - Linux: 確保已安裝 build-essential');
            console.log(`\n${colors.cyan}4. 使用替代安裝方式:${colors.reset}`);
            console.log('   yarn install  # 如果有安裝 yarn');
            console.log(`\n${colors.cyan}5. 查看詳細排解指南:${colors.reset}`);
            console.log('   cat DEVELOPER_SETUP.md | grep -A 10 "常見問題排解"');
            console.log(`\n${colors.cyan}6. 回報問題:${colors.reset}`);
            console.log('   https://github.com/username/markdown-editor-desktop/issues');
            
            reject(new Error('依賴安裝失敗 - 請參考上述修復建議'));
          }
        }
      });
    });
  }

  /**
   * 執行建置
   */
  async runBuild() {
    this.step('建置應用程式');
    
    const buildTargets = this.getBuildTargets();
    this.info(`建置目標: ${buildTargets.join(', ')}`);
    
    for (const target of buildTargets) {
      await this.buildTarget(target);
    }
    
    console.log();
  }

  /**
   * 取得建置目標
   */
  getBuildTargets() {
    const args = process.argv.slice(2);
    
    // 檢查命令列參數
    if (args.includes('--win') || args.includes('-w')) return ['win'];
    if (args.includes('--mac') || args.includes('-m')) return ['mac'];
    if (args.includes('--linux') || args.includes('-l')) return ['linux'];
    if (args.includes('--all') || args.includes('-a')) return ['win', 'mac', 'linux'];
    
    // 根據當前平台決定預設建置目標
    switch (this.platform) {
      case 'win32': return ['win'];
      case 'darwin': return ['mac'];
      case 'linux': return ['linux'];
      default: return ['linux'];
    }
  }

  /**
   * 建置特定目標
   */
  async buildTarget(target) {
    return new Promise((resolve, reject) => {
      this.info(`正在建置 ${target.toUpperCase()} 版本...`);
      
      const buildCommand = this.getBuildCommand(target);
      const buildProcess = spawn('npm', ['run', buildCommand], {
        stdio: ['inherit', 'pipe', 'pipe'],
        shell: true
      });
      
      let output = '';
      let errorOutput = '';
      
      buildProcess.stdout.on('data', (data) => {
        output += data.toString();
        // 顯示重要進度
        const lines = data.toString().split('\n');
        lines.forEach(line => {
          if (line.includes('building') || line.includes('packaging') || line.includes('done')) {
            this.info(`  ${line.trim()}`);
          }
        });
      });
      
      buildProcess.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });
      
      buildProcess.on('close', (code) => {
        if (code === 0) {
          this.success(`✓ ${target.toUpperCase()} 建置完成`);
          resolve();
        } else {
          this.error(`${target.toUpperCase()} 建置失敗 (退出碼: ${code})`);
          if (errorOutput) {
            console.log(`${colors.red}錯誤訊息:${colors.reset}`);
            console.log(errorOutput);
          }
          reject(new Error(`${target} 建置失敗`));
        }
      });
    });
  }

  /**
   * 取得建置命令
   */
  getBuildCommand(target) {
    const commands = {
      win: 'build:win',
      mac: 'build:mac',
      linux: 'build:linux'
    };
    
    return commands[target] || 'build';
  }

  /**
   * 顯示結果
   */
  async showResults() {
    const endTime = Date.now();
    const duration = Math.round((endTime - this.startTime) / 1000);
    
    console.log(`${colors.green}${colors.bright}`);
    console.log('╔══════════════════════════════════════════════════════════╗');
    console.log('║                      建置完成！                            ║');
    console.log('╚══════════════════════════════════════════════════════════╝');
    console.log(`${colors.reset}`);
    console.log();
    
    this.success(`總時間: ${duration} 秒`);
    console.log();
    
    // 顯示建置結果
    this.showBuildArtifacts();
    
    // 顯示後續步驟
    this.showNextSteps();
  }

  /**
   * 顯示建置產出
   */
  showBuildArtifacts() {
    this.info('建置產出:');
    
    const distPath = path.join(this.projectRoot, 'dist');
    if (fs.existsSync(distPath)) {
      const files = fs.readdirSync(distPath);
      files.forEach(file => {
        const filePath = path.join(distPath, file);
        const stats = fs.statSync(filePath);
        const sizeInMB = (stats.size / (1024 * 1024)).toFixed(1);
        
        console.log(`  📦 ${file} (${sizeInMB} MB)`);
      });
    } else {
      this.warn('dist 目錄未找到');
    }
    
    console.log();
  }

  /**
   * 顯示後續步驟
   */
  showNextSteps() {
    this.info('後續步驟:');
    console.log('  1. 🎯 測試應用程式: 在 dist/ 目錄中找到安裝檔案');
    console.log('  2. 📝 查看文件: 閱讀 docs/ 目錄中的說明');
    console.log('  3. 🚀 發佈應用: 使用 npm run release 建立正式發佈版本');
    console.log('  4. 🔧 開發模式: 使用 npm run dev 啟動開發伺服器');
    console.log();
    
    console.log(`${colors.cyan}需要幫助？${colors.reset}`);
    console.log('  - 📚 完整文件: https://github.com/username/markdown-editor-desktop/wiki');
    console.log('  - 🐛 回報問題: https://github.com/username/markdown-editor-desktop/issues');
    console.log('  - 💬 討論區: https://github.com/username/markdown-editor-desktop/discussions');
    console.log();
  }

  // 工具函數
  step(message) {
    console.log(`${colors.blue}${colors.bright}[步驟] ${message}${colors.reset}`);
  }

  info(message) {
    console.log(`${colors.cyan}ℹ ${message}${colors.reset}`);
  }

  success(message) {
    console.log(`${colors.green}${message}${colors.reset}`);
  }

  warn(message) {
    console.log(`${colors.yellow}${message}${colors.reset}`);
  }

  error(message) {
    console.log(`${colors.red}✗ ${message}${colors.reset}`);
  }
}

// 主程序
if (require.main === module) {
  const setup = new QuickSetup();
  
  // 處理未捕獲的錯誤
  process.on('uncaughtException', (error) => {
    console.error(`${colors.red}未預期的錯誤: ${error.message}${colors.reset}`);
    process.exit(1);
  });
  
  process.on('unhandledRejection', (reason, promise) => {
    console.error(`${colors.red}未處理的 Promise 拒絕: ${reason}${colors.reset}`);
    process.exit(1);
  });
  
  // 處理中斷信號
  process.on('SIGINT', () => {
    console.log(`\n${colors.yellow}建置被中斷${colors.reset}`);
    process.exit(0);
  });
  
  setup.run().catch(error => {
    console.error(`${colors.red}安裝失敗: ${error.message}${colors.reset}`);
    process.exit(1);
  });
}

module.exports = QuickSetup;