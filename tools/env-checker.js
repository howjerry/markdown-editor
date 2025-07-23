#!/usr/bin/env node

/**
 * 環境檢測工具
 * 檢測開發環境並提供自動修復建議
 */

const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const os = require('os');
const https = require('https');
const crypto = require('crypto');

class EnvironmentChecker {
  constructor() {
    this.platform = os.platform();
    this.arch = os.arch();
    this.results = {
      nodejs: { installed: false, version: null, valid: false },
      npm: { installed: false, version: null, valid: false },
      git: { installed: false, version: null, valid: false },
      python: { installed: false, version: null, valid: false },
      platformTools: { installed: false, details: [] },
      networkAccess: { available: false, details: [] }
    };
    
    this.requirements = {
      nodejs: { min: '16.0.0', recommended: '18.0.0' },
      npm: { min: '8.0.0', recommended: '9.0.0' },
      git: { min: '2.20.0', recommended: '2.40.0' }
    };
  }

  /**
   * 執行完整環境檢查
   */
  async runCheck() {
    console.log('🔍 開始環境檢查...\n');
    
    await this.checkNodeJS();
    await this.checkNPM();
    await this.checkGit();
    await this.checkPython();
    await this.checkPlatformSpecificTools();
    await this.checkNetworkAccess();
    await this.checkProjectStructure();
    
    this.generateReport();
    await this.provideSolutions();
  }

  /**
   * 檢查 Node.js
   */
  async checkNodeJS() {
    console.log('📦 檢查 Node.js...');
    
    try {
      const version = execSync('node --version', { encoding: 'utf8' }).trim();
      this.results.nodejs.installed = true;
      this.results.nodejs.version = version;
      this.results.nodejs.valid = this.compareVersions(version.substring(1), this.requirements.nodejs.min) >= 0;
      
      if (this.results.nodejs.valid) {
        console.log(`  ✅ Node.js ${version} (符合需求)`);
      } else {
        console.log(`  ❌ Node.js ${version} (需要 >= ${this.requirements.nodejs.min})`);
      }
      
      // 檢查 Node.js 安裝路徑
      try {
        const nodePath = execSync('which node', { encoding: 'utf8' }).trim();
        console.log(`  📍 安裝路徑: ${nodePath}`);
      } catch (error) {
        // Windows 系統
        try {
          const nodePath = execSync('where node', { encoding: 'utf8' }).trim();
          console.log(`  📍 安裝路徑: ${nodePath}`);
        } catch (winError) {
          console.log('  ⚠️  無法確定安裝路徑');
        }
      }
      
    } catch (error) {
      this.results.nodejs.installed = false;
      console.log('  ❌ Node.js 未安裝');
    }
    
    console.log();
  }

  /**
   * 檢查 npm
   */
  async checkNPM() {
    console.log('📦 檢查 npm...');
    
    try {
      const version = execSync('npm --version', { encoding: 'utf8' }).trim();
      this.results.npm.installed = true;
      this.results.npm.version = version;
      this.results.npm.valid = this.compareVersions(version, this.requirements.npm.min) >= 0;
      
      if (this.results.npm.valid) {
        console.log(`  ✅ npm ${version} (符合需求)`);
      } else {
        console.log(`  ❌ npm ${version} (需要 >= ${this.requirements.npm.min})`);
      }
      
      // 檢查 npm 配置
      try {
        const registry = execSync('npm config get registry', { encoding: 'utf8' }).trim();
        console.log(`  📍 Registry: ${registry}`);
        
        const prefix = execSync('npm config get prefix', { encoding: 'utf8' }).trim();
        console.log(`  📍 全域安裝路徑: ${prefix}`);
      } catch (configError) {
        console.log('  ⚠️  無法讀取 npm 配置');
      }
      
    } catch (error) {
      this.results.npm.installed = false;
      console.log('  ❌ npm 未安裝');
    }
    
    console.log();
  }

  /**
   * 檢查 Git
   */
  async checkGit() {
    console.log('🔧 檢查 Git...');
    
    try {
      const version = execSync('git --version', { encoding: 'utf8' }).trim();
      const versionMatch = version.match(/git version ([\d.]+)/);
      
      this.results.git.installed = true;
      this.results.git.version = version;
      
      if (versionMatch) {
        this.results.git.valid = this.compareVersions(versionMatch[1], this.requirements.git.min) >= 0;
      } else {
        this.results.git.valid = true; // 無法解析版本，假設有效
      }
      
      if (this.results.git.valid) {
        console.log(`  ✅ ${version} (符合需求)`);
      } else {
        console.log(`  ❌ ${version} (需要 >= ${this.requirements.git.min})`);
      }
      
      // 檢查 Git 配置
      try {
        const userName = execSync('git config --global user.name', { encoding: 'utf8' }).trim();
        const userEmail = execSync('git config --global user.email', { encoding: 'utf8' }).trim();
        console.log(`  👤 用戶: ${userName} <${userEmail}>`);
      } catch (configError) {
        console.log('  ⚠️  Git 用戶配置未設定');
      }
      
    } catch (error) {
      this.results.git.installed = false;
      console.log('  ❌ Git 未安裝');
    }
    
    console.log();
  }

  /**
   * 檢查 Python
   */
  async checkPython() {
    console.log('🐍 檢查 Python...');
    
    const pythonCommands = ['python3', 'python'];
    
    for (const cmd of pythonCommands) {
      try {
        const version = execSync(`${cmd} --version`, { encoding: 'utf8' }).trim();
        this.results.python.installed = true;
        this.results.python.version = version;
        this.results.python.valid = true;
        
        console.log(`  ✅ ${version} (使用 ${cmd} 命令)`);
        break;
      } catch (error) {
        // 繼續嘗試下一個命令
      }
    }
    
    if (!this.results.python.installed) {
      console.log('  ⚠️  Python 未安裝 (某些 native 模組可能需要)');
    }
    
    console.log();
  }

  /**
   * 檢查平台特定工具
   */
  async checkPlatformSpecificTools() {
    console.log(`🛠️  檢查 ${this.platform} 平台工具...`);
    
    const details = [];
    
    switch (this.platform) {
      case 'win32':
        await this.checkWindowsTools(details);
        break;
      case 'darwin':
        await this.checkMacOSTools(details);
        break;
      case 'linux':
        await this.checkLinuxTools(details);
        break;
      default:
        details.push('不支援的平台');
    }
    
    this.results.platformTools.details = details;
    this.results.platformTools.installed = details.length > 0;
    
    console.log();
  }

  /**
   * 檢查 Windows 工具
   */
  async checkWindowsTools(details) {
    // 檢查 Visual Studio Build Tools
    try {
      execSync('where msbuild', { stdio: 'ignore' });
      details.push('✅ Visual Studio Build Tools');
    } catch (error) {
      details.push('❌ Visual Studio Build Tools 未安裝');
    }
    
    // 檢查 Windows SDK
    const sdkPath = 'C:\\Program Files (x86)\\Windows Kits\\10';
    if (fs.existsSync(sdkPath)) {
      details.push('✅ Windows SDK');
    } else {
      details.push('⚠️  Windows SDK 未找到');
    }
    
    details.forEach(detail => console.log(`  ${detail}`));
  }

  /**
   * 檢查 macOS 工具
   */
  async checkMacOSTools(details) {
    // 檢查 Xcode Command Line Tools
    try {
      execSync('xcode-select --version', { stdio: 'ignore' });
      const path = execSync('xcode-select -p', { encoding: 'utf8' }).trim();
      details.push(`✅ Xcode Command Line Tools (${path})`);
    } catch (error) {
      details.push('❌ Xcode Command Line Tools 未安裝');
    }
    
    // 檢查 Homebrew
    try {
      const version = execSync('brew --version', { encoding: 'utf8' }).trim().split('\n')[0];
      details.push(`✅ ${version}`);
    } catch (error) {
      details.push('⚠️  Homebrew 未安裝 (建議安裝)');
    }
    
    details.forEach(detail => console.log(`  ${detail}`));
  }

  /**
   * 檢查 Linux 工具
   */
  async checkLinuxTools(details) {
    // 檢查編譯工具
    const buildTools = ['gcc', 'g++', 'make'];
    const availableTools = [];
    const missingTools = [];
    
    for (const tool of buildTools) {
      try {
        execSync(`which ${tool}`, { stdio: 'ignore' });
        availableTools.push(tool);
      } catch (error) {
        missingTools.push(tool);
      }
    }
    
    if (availableTools.length > 0) {
      details.push(`✅ 編譯工具: ${availableTools.join(', ')}`);
    }
    
    if (missingTools.length > 0) {
      details.push(`❌ 缺少編譯工具: ${missingTools.join(', ')}`);
    }
    
    // 檢查系統函式庫
    const libraries = [
      'libnss3-dev',
      'libatk-bridge2.0-dev',
      'libgtk-3-dev'
    ];
    
    let installedLibs = 0;
    for (const lib of libraries) {
      try {
        execSync(`dpkg -l | grep ${lib}`, { stdio: 'ignore' });
        installedLibs++;
      } catch (error) {
        // 嘗試 rpm 系統
        try {
          execSync(`rpm -q ${lib.replace('-dev', '-devel')}`, { stdio: 'ignore' });
          installedLibs++;
        } catch (rpmError) {
          // 庫未安裝
        }
      }
    }
    
    if (installedLibs > 0) {
      details.push(`✅ 系統函式庫: ${installedLibs}/${libraries.length} 已安裝`);
    } else {
      details.push(`⚠️  建議安裝系統函式庫`);
    }
    
    details.forEach(detail => console.log(`  ${detail}`));
  }

  /**
   * 檢查網路連接
   */
  async checkNetworkAccess() {
    console.log('🌐 檢查網路連接...');
    
    const testUrls = [
      { name: 'npm registry', url: 'https://registry.npmjs.org' },
      { name: 'GitHub', url: 'https://api.github.com' },
      { name: 'Node.js', url: 'https://nodejs.org' }
    ];
    
    const results = await Promise.allSettled(
      testUrls.map(({ name, url }) => this.testNetworkConnection(name, url))
    );
    
    let successCount = 0;
    results.forEach((result, index) => {
      if (result.status === 'fulfilled' && result.value) {
        console.log(`  ✅ ${testUrls[index].name}`);
        successCount++;
      } else {
        console.log(`  ❌ ${testUrls[index].name} (無法連接)`);
      }
    });
    
    this.results.networkAccess.available = successCount > 0;
    this.results.networkAccess.details = results.map((result, index) => ({
      name: testUrls[index].name,
      success: result.status === 'fulfilled' && result.value
    }));
    
    if (successCount === 0) {
      console.log('  ⚠️  網路連接異常，請檢查代理設定或防火牆');
    }
    
    console.log();
  }

  /**
   * 測試網路連接
   */
  async testNetworkConnection(name, url) {
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        resolve(false);
      }, 5000);
      
      https.get(url, (res) => {
        clearTimeout(timeout);
        resolve(res.statusCode === 200 || res.statusCode === 301 || res.statusCode === 302);
      }).on('error', () => {
        clearTimeout(timeout);
        resolve(false);
      });
    });
  }

  /**
   * 檢查專案結構
   */
  async checkProjectStructure() {
    console.log('📁 檢查專案結構...');
    
    const requiredFiles = [
      'package.json',
      'src/main/index.js',
      'src/renderer/index.html'
    ];
    
    const optionalFiles = [
      'README.md',
      'electron.config.js',
      'vite.config.js',
      'babel.config.js',
      'jest.config.js'
    ];
    
    console.log('  必要檔案:');
    for (const file of requiredFiles) {
      if (fs.existsSync(file)) {
        console.log(`    ✅ ${file}`);
      } else {
        console.log(`    ❌ ${file} (缺少)`);
      }
    }
    
    console.log('  可選檔案:');
    for (const file of optionalFiles) {
      if (fs.existsSync(file)) {
        console.log(`    ✅ ${file}`);
      } else {
        console.log(`    ⚠️  ${file} (建議)`);
      }
    }
    
    console.log();
  }

  /**
   * 生成檢查報告
   */
  generateReport() {
    console.log('📊 環境檢查報告\n');
    
    const status = (valid) => valid ? '✅ 通過' : '❌ 未通過';
    
    console.log('核心需求:');
    console.log(`  Node.js: ${status(this.results.nodejs.valid)} ${this.results.nodejs.version || '未安裝'}`);
    console.log(`  npm:     ${status(this.results.npm.valid)} ${this.results.npm.version || '未安裝'}`);
    console.log(`  Git:     ${status(this.results.git.valid)} ${this.results.git.version || '未安裝'}`);
    
    console.log('\n可選組件:');
    console.log(`  Python:  ${this.results.python.installed ? '✅ 已安裝' : '⚠️  未安裝'} ${this.results.python.version || ''}`);
    console.log(`  平台工具: ${this.results.platformTools.installed ? '✅ 部分可用' : '❌ 不可用'}`);
    console.log(`  網路連接: ${this.results.networkAccess.available ? '✅ 正常' : '❌ 異常'}`);
    
    console.log();
  }

  /**
   * 提供解決方案
   */
  async provideSolutions() {
    console.log('💡 解決方案建議\n');
    
    const issues = [];
    
    // 檢查問題
    if (!this.results.nodejs.valid) {
      issues.push({
        problem: 'Node.js 版本不符合需求',
        solution: this.getNodeJSInstallInstructions()
      });
    }
    
    if (!this.results.npm.valid) {
      issues.push({
        problem: 'npm 版本過舊',
        solution: this.getNPMUpdateInstructions()
      });
    }
    
    if (!this.results.git.installed) {
      issues.push({
        problem: 'Git 未安裝',
        solution: this.getGitInstallInstructions()
      });
    }
    
    if (!this.results.python.installed) {
      issues.push({
        problem: 'Python 未安裝 (可選)',
        solution: this.getPythonInstallInstructions()
      });
    }
    
    if (!this.results.platformTools.installed) {
      issues.push({
        problem: '平台開發工具未安裝',
        solution: this.getPlatformToolsInstructions()
      });
    }
    
    if (!this.results.networkAccess.available) {
      issues.push({
        problem: '網路連接異常',
        solution: this.getNetworkTroubleshootingInstructions()
      });
    }
    
    // 輸出解決方案
    if (issues.length === 0) {
      console.log('🎉 恭喜！您的環境已準備就緒，可以開始建置專案。');
      console.log('\n執行以下命令開始建置:');
      console.log('  npm install');
      console.log('  npm run build');
    } else {
      console.log('發現以下問題需要解決:\n');
      
      issues.forEach((issue, index) => {
        console.log(`${index + 1}. ${issue.problem}`);
        console.log(`   解決方法: ${issue.solution}\n`);
      });
    }
  }

  /**
   * 版本比較工具
   */
  compareVersions(version1, version2) {
    const v1parts = version1.split('.').map(Number);
    const v2parts = version2.split('.').map(Number);
    const maxLength = Math.max(v1parts.length, v2parts.length);
    
    for (let i = 0; i < maxLength; i++) {
      const v1part = v1parts[i] || 0;
      const v2part = v2parts[i] || 0;
      
      if (v1part > v2part) return 1;
      if (v1part < v2part) return -1;
    }
    
    return 0;
  }

  /**
   * Node.js 安裝指示
   */
  getNodeJSInstallInstructions() {
    switch (this.platform) {
      case 'win32':
        return '從 https://nodejs.org/ 下載 Windows 安裝檔案，或使用 Chocolatey: choco install nodejs';
      case 'darwin':
        return '從 https://nodejs.org/ 下載 macOS 安裝檔案，或使用 Homebrew: brew install node';
      case 'linux':
        return '使用套件管理器安裝: sudo apt install nodejs npm (Ubuntu) 或 sudo yum install nodejs npm (CentOS)';
      default:
        return '請訪問 https://nodejs.org/ 下載適合您平台的版本';
    }
  }

  /**
   * npm 更新指示
   */
  getNPMUpdateInstructions() {
    return '執行 npm install -g npm@latest 更新到最新版本';
  }

  /**
   * Git 安裝指示
   */
  getGitInstallInstructions() {
    switch (this.platform) {
      case 'win32':
        return '從 https://git-scm.com/ 下載 Git for Windows';
      case 'darwin':
        return '使用 Homebrew: brew install git 或從 https://git-scm.com/ 下載';
      case 'linux':
        return '使用套件管理器: sudo apt install git (Ubuntu) 或 sudo yum install git (CentOS)';
      default:
        return '請訪問 https://git-scm.com/ 下載適合您平台的版本';
    }
  }

  /**
   * Python 安裝指示
   */
  getPythonInstallInstructions() {
    switch (this.platform) {
      case 'win32':
        return '從 https://python.org/ 下載 Python，或使用 Chocolatey: choco install python';
      case 'darwin':
        return '使用 Homebrew: brew install python 或從 https://python.org/ 下載';
      case 'linux':
        return 'Python 通常已預安裝，若無則使用: sudo apt install python3 (Ubuntu)';
      default:
        return '請訪問 https://python.org/ 下載適合您平台的版本';
    }
  }

  /**
   * 平台工具安裝指示
   */
  getPlatformToolsInstructions() {
    switch (this.platform) {
      case 'win32':
        return '安裝 Visual Studio Build Tools 或完整的 Visual Studio Community';
      case 'darwin':
        return '執行 xcode-select --install 安裝 Command Line Tools';
      case 'linux':
        return '安裝開發工具: sudo apt install build-essential libnss3-dev libatk-bridge2.0-dev (Ubuntu)';
      default:
        return '請參考您平台的開發工具安裝指南';
    }
  }

  /**
   * 網路故障排除指示
   */
  getNetworkTroubleshootingInstructions() {
    return '檢查網路連接、代理設定和防火牆配置，確保可以訪問 npm registry 和 GitHub';
  }
}

// 主程序
if (require.main === module) {
  const checker = new EnvironmentChecker();
  
  checker.runCheck().catch(error => {
    console.error('環境檢查失敗:', error.message);
    process.exit(1);
  });
}

module.exports = EnvironmentChecker;