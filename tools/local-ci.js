#!/usr/bin/env node

/**
 * 本地 CI/CD 測試環境
 * 模擬 GitHub Actions 工作流程，在本地執行完整的測試和建置流程
 */

const fs = require('fs').promises;
const path = require('path');
const { execSync, spawn } = require('child_process');
const os = require('os');

class LocalCI {
  constructor() {
    this.projectRoot = process.cwd();
    this.workflowsDir = path.join(this.projectRoot, '.github', 'workflows');
    this.logsDir = path.join(this.projectRoot, '.local-ci-logs');
    
    this.results = {
      startTime: null,
      endTime: null,
      jobs: [],
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      coverage: 0
    };
    
    this.config = {
      parallel: true,
      platforms: this.getPlatforms(),
      nodeVersions: ['18'],
      skipE2E: false,
      verbose: false
    };
  }

  /**
   * 執行本地 CI 測試
   */
  async run() {
    console.log('🚀 啟動本地 CI/CD 測試環境\n');
    
    this.results.startTime = Date.now();
    
    try {
      await this.parseArguments();
      await this.setupEnvironment();
      await this.loadWorkflows();
      await this.runJobs();
      await this.generateReport();
      
      if (this.results.failedTests === 0) {
        console.log('\n✅ 所有測試通過！專案已準備好進行部署。');
        process.exit(0);
      } else {
        console.log('\n❌ 有測試失敗，請修復後重試。');
        process.exit(1);
      }
      
    } catch (error) {
      console.error('❌ CI 測試失敗:', error.message);
      process.exit(1);
    }
  }

  /**
   * 解析命令列參數
   */
  async parseArguments() {
    const args = process.argv.slice(2);
    
    if (args.includes('--help') || args.includes('-h')) {
      this.showHelp();
      process.exit(0);
    }
    
    if (args.includes('--verbose') || args.includes('-v')) {
      this.config.verbose = true;
    }
    
    if (args.includes('--no-parallel')) {
      this.config.parallel = false;
    }
    
    if (args.includes('--skip-e2e')) {
      this.config.skipE2E = true;
    }
    
    const platformIndex = args.indexOf('--platform');
    if (platformIndex !== -1 && args[platformIndex + 1]) {
      this.config.platforms = [args[platformIndex + 1]];
    }
    
    const nodeIndex = args.indexOf('--node');
    if (nodeIndex !== -1 && args[nodeIndex + 1]) {
      this.config.nodeVersions = [args[nodeIndex + 1]];
    }
  }

  /**
   * 顯示幫助訊息
   */
  showHelp() {
    console.log('本地 CI/CD 測試環境');
    console.log('\n使用方法: node tools/local-ci.js [選項]');
    console.log('\n選項:');
    console.log('  --help, -h        顯示幫助訊息');
    console.log('  --verbose, -v     詳細輸出');
    console.log('  --no-parallel     禁用並行執行');
    console.log('  --skip-e2e        跳過端對端測試');
    console.log('  --platform <os>   指定平台 (windows, macos, linux)');
    console.log('  --node <version>  指定 Node.js 版本 (16, 18, 20)');
    console.log('\n範例:');
    console.log('  node tools/local-ci.js --verbose');
    console.log('  node tools/local-ci.js --platform linux --node 18');
    console.log('  node tools/local-ci.js --skip-e2e --no-parallel');
  }

  /**
   * 取得支援的平台
   */
  getPlatforms() {
    const currentPlatform = os.platform();
    const platformMap = {
      'win32': 'windows',
      'darwin': 'macos',
      'linux': 'linux'
    };
    
    return [platformMap[currentPlatform] || 'linux'];
  }

  /**
   * 設定測試環境
   */
  async setupEnvironment() {
    console.log('⚙️  設定測試環境...');
    
    // 建立日誌目錄
    try {
      await fs.access(this.logsDir);
      // 清理舊日誌
      const files = await fs.readdir(this.logsDir);
      for (const file of files) {
        await fs.unlink(path.join(this.logsDir, file));
      }
    } catch (error) {
      await fs.mkdir(this.logsDir, { recursive: true });
    }
    
    // 檢查 Node.js 版本
    const nodeVersion = process.version;
    console.log(`  📦 Node.js ${nodeVersion}`);
    
    // 檢查 npm 版本
    try {
      const npmVersion = execSync('npm --version', { encoding: 'utf8' }).trim();
      console.log(`  📦 npm ${npmVersion}`);
    } catch (error) {
      throw new Error('npm 未安裝');
    }
    
    // 檢查專案結構
    await this.validateProject();
    
    console.log('  ✅ 環境設定完成\n');
  }

  /**
   * 驗證專案結構
   */
  async validateProject() {
    const requiredFiles = [
      'package.json',
      'src/main/index.js',
      'src/renderer/index.html'
    ];
    
    for (const file of requiredFiles) {
      try {
        await fs.access(path.join(this.projectRoot, file));
      } catch (error) {
        throw new Error(`必要檔案 ${file} 不存在`);
      }
    }
  }

  /**
   * 載入工作流程
   */
  async loadWorkflows() {
    console.log('📋 載入 CI 工作流程...');
    
    const jobs = [
      {
        name: 'lint-and-format',
        displayName: '代碼檢查與格式化',
        steps: [
          { name: '檢查代碼格式', command: 'npm run lint' },
          { name: '檢查代碼風格', command: 'npm run format -- --check' }
        ]
      },
      {
        name: 'unit-tests',
        displayName: '單元測試',
        steps: [
          { name: '執行單元測試', command: 'npm test -- --coverage --passWithNoTests' }
        ]
      },
      {
        name: 'integration-tests',
        displayName: '整合測試',
        steps: [
          { name: '執行整合測試', command: 'npm run test -- tests/integration --passWithNoTests' }
        ]
      },
      {
        name: 'build-test',
        displayName: '建置測試',
        steps: [
          { name: '建置渲染器', command: 'npm run build:renderer' },
          { name: '檢查建置檔案', command: 'node tools/verify-build.js' }
        ]
      }
    ];
    
    // 根據配置添加 E2E 測試
    if (!this.config.skipE2E) {
      jobs.push({
        name: 'e2e-tests',
        displayName: '端對端測試',
        steps: [
          { name: '執行 E2E 測試', command: 'npm run test:e2e' }
        ]
      });
    }
    
    // 添加平台特定建置
    for (const platform of this.config.platforms) {
      jobs.push({
        name: `build-${platform}`,
        displayName: `建置 ${platform.toUpperCase()}`,
        steps: [
          { name: `建置 ${platform} 安裝包`, command: this.getBuildCommand(platform) }
        ]
      });
    }
    
    this.results.jobs = jobs.map(job => ({
      ...job,
      status: 'pending',
      startTime: null,
      endTime: null,
      error: null
    }));
    
    console.log(`  📝 載入 ${jobs.length} 個工作任務`);
    console.log();
  }

  /**
   * 取得建置命令
   */
  getBuildCommand(platform) {
    const commands = {
      'windows': 'npm run build:win',
      'macos': 'npm run build:mac',
      'linux': 'npm run build:linux'
    };
    
    return commands[platform] || 'npm run build';
  }

  /**
   * 執行所有工作
   */
  async runJobs() {
    console.log('🏃 開始執行 CI 工作流程...\n');
    
    if (this.config.parallel) {
      await this.runJobsParallel();
    } else {
      await this.runJobsSequential();
    }
  }

  /**
   * 並行執行工作
   */
  async runJobsParallel() {
    // 將工作分組：lint/test 可以並行，build 需要在測試通過後執行
    const lintAndTestJobs = this.results.jobs.filter(job => 
      job.name.includes('lint') || job.name.includes('test')
    );
    
    const buildJobs = this.results.jobs.filter(job => 
      job.name.includes('build')
    );
    
    console.log('🔄 並行執行測試工作...');
    
    // 先執行測試相關工作
    const testPromises = lintAndTestJobs.map(job => this.runSingleJob(job));
    const testResults = await Promise.allSettled(testPromises);
    
    // 檢查測試是否都通過
    const testsPassed = testResults.every(result => result.status === 'fulfilled');
    
    if (testsPassed && buildJobs.length > 0) {
      console.log('\n🔧 測試通過，開始建置...');
      
      // 執行建置工作
      const buildPromises = buildJobs.map(job => this.runSingleJob(job));
      await Promise.allSettled(buildPromises);
    } else if (!testsPassed) {
      console.log('\n❌ 測試失敗，跳過建置步驟');
      
      // 標記建置工作為跳過
      buildJobs.forEach(job => {
        job.status = 'skipped';
        job.error = '測試失敗，跳過建置';
      });
    }
  }

  /**
   * 循序執行工作
   */
  async runJobsSequential() {
    console.log('🔄 循序執行所有工作...');
    
    for (const job of this.results.jobs) {
      try {
        await this.runSingleJob(job);
        
        // 如果是關鍵工作失敗，停止後續執行
        if (job.status === 'failed' && this.isCriticalJob(job)) {
          console.log(`\n❌ 關鍵工作 ${job.displayName} 失敗，停止執行`);
          break;
        }
        
      } catch (error) {
        job.status = 'failed';
        job.error = error.message;
        
        if (this.isCriticalJob(job)) {
          break;
        }
      }
    }
  }

  /**
   * 檢查是否為關鍵工作
   */
  isCriticalJob(job) {
    return job.name.includes('test') || job.name.includes('lint');
  }

  /**
   * 執行單一工作
   */
  async runSingleJob(job) {
    console.log(`📋 執行 ${job.displayName}...`);
    
    job.status = 'running';
    job.startTime = Date.now();
    
    const logFile = path.join(this.logsDir, `${job.name}.log`);
    
    try {
      for (const step of job.steps) {
        console.log(`  🔸 ${step.name}`);
        
        const output = await this.runCommand(step.command, logFile);
        
        // 解析測試結果
        if (step.command.includes('test')) {
          this.parseTestResults(output);
        }
      }
      
      job.status = 'passed';
      job.endTime = Date.now();
      
      console.log(`  ✅ ${job.displayName} 完成 (${this.formatDuration(job.endTime - job.startTime)})`);
      
    } catch (error) {
      job.status = 'failed';
      job.endTime = Date.now();
      job.error = error.message;
      
      console.log(`  ❌ ${job.displayName} 失敗: ${error.message}`);
      
      // 保存錯誤日誌
      await this.saveErrorLog(job, error);
      
      throw error;
    }
    
    console.log();
  }

  /**
   * 執行命令
   */
  async runCommand(command, logFile) {
    return new Promise((resolve, reject) => {
      const child = spawn(command, {
        stdio: ['inherit', 'pipe', 'pipe'],
        shell: true
      });
      
      let output = '';
      let errorOutput = '';
      
      child.stdout?.on('data', (data) => {
        const text = data.toString();
        output += text;
        
        if (this.config.verbose) {
          process.stdout.write(text);
        }
      });
      
      child.stderr?.on('data', (data) => {
        const text = data.toString();
        errorOutput += text;
        
        if (this.config.verbose) {
          process.stderr.write(text);
        }
      });
      
      child.on('close', async (code) => {
        // 保存日誌
        const fullLog = `命令: ${command}\n退出碼: ${code}\n\n標準輸出:\n${output}\n\n錯誤輸出:\n${errorOutput}`;
        try {
          await fs.writeFile(logFile, fullLog);
        } catch (error) {
          console.warn('無法保存日誌檔案');
        }
        
        if (code === 0) {
          resolve(output);
        } else {
          reject(new Error(`命令執行失敗 (退出碼: ${code})`));
        }
      });
      
      child.on('error', (error) => {
        reject(new Error(`無法執行命令: ${error.message}`));
      });
    });
  }

  /**
   * 解析測試結果
   */
  parseTestResults(output) {
    // 解析 Jest 測試結果
    const testSuiteMatch = output.match(/Test Suites: (\d+) passed(?:, (\d+) failed)?/);
    const testMatch = output.match(/Tests:\s+(\d+) passed(?:, (\d+) failed)?/);
    const coverageMatch = output.match(/All files[^|]*\|\s*(\d+\.?\d*)/);
    
    if (testMatch) {
      const passed = parseInt(testMatch[1]) || 0;
      const failed = parseInt(testMatch[2]) || 0;
      
      this.results.totalTests += passed + failed;
      this.results.passedTests += passed;
      this.results.failedTests += failed;
    }
    
    if (coverageMatch) {
      const coverage = parseFloat(coverageMatch[1]) || 0;
      this.results.coverage = Math.max(this.results.coverage, coverage);
    }
  }

  /**
   * 保存錯誤日誌
   */
  async saveErrorLog(job, error) {
    const errorLog = {
      job: job.name,
      displayName: job.displayName,
      error: error.message,
      timestamp: new Date().toISOString(),
      duration: job.endTime - job.startTime
    };
    
    const errorFile = path.join(this.logsDir, `error-${job.name}.json`);
    
    try {
      await fs.writeFile(errorFile, JSON.stringify(errorLog, null, 2));
    } catch (writeError) {
      console.warn('無法保存錯誤日誌');
    }
  }

  /**
   * 生成測試報告
   */
  async generateReport() {
    this.results.endTime = Date.now();
    const duration = this.results.endTime - this.results.startTime;
    
    console.log('📊 CI/CD 測試報告\n');
    console.log('=' .repeat(60));
    
    // 總體統計
    console.log('\n📈 總體統計:');
    console.log(`  執行時間: ${this.formatDuration(duration)}`);
    console.log(`  工作總數: ${this.results.jobs.length}`);
    console.log(`  通過: ${this.results.jobs.filter(j => j.status === 'passed').length}`);
    console.log(`  失敗: ${this.results.jobs.filter(j => j.status === 'failed').length}`);
    console.log(`  跳過: ${this.results.jobs.filter(j => j.status === 'skipped').length}`);
    
    // 測試統計
    if (this.results.totalTests > 0) {
      console.log('\n🧪 測試統計:');
      console.log(`  總測試數: ${this.results.totalTests}`);
      console.log(`  通過: ${this.results.passedTests}`);
      console.log(`  失敗: ${this.results.failedTests}`);
      console.log(`  通過率: ${((this.results.passedTests / this.results.totalTests) * 100).toFixed(1)}%`);
      
      if (this.results.coverage > 0) {
        console.log(`  代碼覆蓋率: ${this.results.coverage.toFixed(1)}%`);
      }
    }
    
    // 工作詳情
    console.log('\n📋 工作詳情:');
    for (const job of this.results.jobs) {
      const status = this.getStatusEmoji(job.status);
      const duration = job.endTime ? this.formatDuration(job.endTime - job.startTime) : 'N/A';
      
      console.log(`  ${status} ${job.displayName} (${duration})`);
      
      if (job.status === 'failed' && job.error) {
        console.log(`    ❌ 錯誤: ${job.error}`);
      }
    }
    
    // 日誌檔案
    console.log('\n📄 日誌檔案:');
    try {
      const logFiles = await fs.readdir(this.logsDir);
      for (const logFile of logFiles) {
        console.log(`  📝 ${path.join(this.logsDir, logFile)}`);
      }
    } catch (error) {
      console.log('  ⚠️  無法列出日誌檔案');
    }
    
    console.log('\n' + '='.repeat(60));
  }

  /**
   * 取得狀態表情符號
   */
  getStatusEmoji(status) {
    const emojis = {
      passed: '✅',
      failed: '❌',
      running: '🔄',
      pending: '⏳',
      skipped: '⏭️'
    };
    
    return emojis[status] || '❓';
  }

  /**
   * 格式化持續時間
   */
  formatDuration(ms) {
    const seconds = Math.round(ms / 1000);
    
    if (seconds < 60) {
      return `${seconds}s`;
    } else {
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = seconds % 60;
      return `${minutes}m ${remainingSeconds}s`;
    }
  }
}

// 建立建置驗證工具
const createBuildVerifier = async () => {
  const verifierPath = path.join(process.cwd(), 'tools', 'verify-build.js');
  
  const verifierContent = `#!/usr/bin/env node

/**
 * 建置驗證工具
 * 檢查建置輸出是否正確
 */

const fs = require('fs');
const path = require('path');

async function verifyBuild() {
  const distDir = path.join(process.cwd(), 'dist');
  
  // 檢查 dist 目錄是否存在
  if (!fs.existsSync(distDir)) {
    throw new Error('dist 目錄不存在');
  }
  
  // 檢查渲染器建置檔案
  const rendererDist = path.join(process.cwd(), 'src', 'renderer', 'dist');
  if (!fs.existsSync(rendererDist)) {
    throw new Error('渲染器建置檔案不存在');
  }
  
  console.log('✅ 建置驗證通過');
}

verifyBuild().catch(error => {
  console.error('❌ 建置驗證失敗:', error.message);
  process.exit(1);
});
`;
  
  try {
    await fs.writeFile(verifierPath, verifierContent);
    console.log('✅ 建立建置驗證工具');
  } catch (error) {
    console.warn('⚠️  無法建立建置驗證工具');
  }
};

// 主程序
if (require.main === module) {
  const ci = new LocalCI();
  
  // 建立必要的工具
  createBuildVerifier().then(() => {
    return ci.run();
  }).catch(error => {
    console.error('本地 CI 執行失敗:', error.message);
    process.exit(1);
  });
}

module.exports = LocalCI;