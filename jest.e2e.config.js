module.exports = {
  // 端對端測試專用配置
  displayName: 'e2e',
  
  // 測試環境 - 使用 Node.js 環境執行 Electron
  testEnvironment: 'node',

  // 專案根目錄
  rootDir: '.',

  // E2E 測試檔案匹配模式
  testMatch: [
    '<rootDir>/tests/e2e/**/*.test.js',
    '<rootDir>/tests/e2e/**/*.spec.js'
  ],

  // 忽略的測試檔案
  testPathIgnorePatterns: [
    '<rootDir>/node_modules/',
    '<rootDir>/dist/',
    '<rootDir>/build/'
  ],

  // 設定檔案
  setupFilesAfterEnv: ['<rootDir>/tests/e2e/setup.js'],

  // 測試超時時間 - E2E 測試需要更長時間
  testTimeout: 30000,

  // 不收集覆蓋率 (E2E 測試不適合)
  collectCoverage: false,

  // 序列執行測試 (避免 Electron 實例衝突)
  maxWorkers: 1,

  // 詳細輸出
  verbose: true,

  // 全域變數
  globals: {
    'process.env.NODE_ENV': 'test',
    'process.env.E2E_TEST': 'true'
  },

  // 轉換設定
  transform: {
    '^.+\\.js$': 'babel-jest'
  },

  // 模擬設定
  clearMocks: true,
  restoreMocks: true
};