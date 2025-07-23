module.exports = {
  // 測試環境
  testEnvironment: 'jsdom',

  // 專案根目錄
  rootDir: '.',

  // 測試檔案匹配模式
  testMatch: [
    '<rootDir>/tests/**/*.test.js',
    '<rootDir>/tests/**/*.spec.js',
    '<rootDir>/src/**/__tests__/**/*.js',
    '<rootDir>/src/**/*.test.js'
  ],

  // 忽略的測試檔案
  testPathIgnorePatterns: [
    '<rootDir>/node_modules/',
    '<rootDir>/dist/',
    '<rootDir>/build/'
  ],

  // 模組檔案副檔名
  moduleFileExtensions: ['js', 'json'],

  // 模組路徑對應 (對應 vite.config.js 的 alias)
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/renderer/$1',
    '^@shared/(.*)$': '<rootDir>/src/shared/$1',
    '^@modules/(.*)$': '<rootDir>/src/renderer/modules/$1',
    '^@styles/(.*)$': '<rootDir>/src/renderer/styles/$1',
    '^@utils/(.*)$': '<rootDir>/src/renderer/utils/$1'
  },

  // 轉換設定
  transform: {
    '^.+\\.js$': 'babel-jest'
  },

  // 不需要轉換的模組
  transformIgnorePatterns: [
    'node_modules/(?!(marked|prismjs)/)'
  ],

  // 設定檔案
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],

  // 收集測試覆蓋率
  collectCoverage: false, // 預設關閉，可透過 CLI 開啟
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/main/index.js', // 主程序入口檔案排除
    '!src/**/*.config.js',
    '!src/**/*.test.js',
    '!src/**/__tests__/**'
  ],

  // 覆蓋率報告格式
  coverageReporters: ['text', 'lcov', 'html'],

  // 覆蓋率輸出目錄
  coverageDirectory: 'coverage',

  // 覆蓋率閾值設定
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    }
  },

  // 測試結果報告器
  reporters: [
    'default',
    ['jest-html-reporters', {
      publicPath: './coverage',
      filename: 'test-report.html',
      expand: true
    }]
  ],

  // 全域變數設定
  globals: {
    'process.env.NODE_ENV': 'test'
  },

  // 模擬設定
  clearMocks: true,
  restoreMocks: true,

  // 詳細輸出
  verbose: true,

  // 測試超時時間 (毫秒)
  testTimeout: 10000,

  // 針對不同類型測試的專案配置
  projects: [
    {
      displayName: 'unit',
      testMatch: ['<rootDir>/tests/unit/**/*.test.js'],
      testEnvironment: 'jsdom'
    },
    {
      displayName: 'integration', 
      testMatch: ['<rootDir>/tests/integration/**/*.test.js'],
      testEnvironment: 'jsdom'
    }
  ]
};