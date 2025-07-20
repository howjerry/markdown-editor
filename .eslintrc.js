module.exports = {
  env: {
    browser: true,
    es2021: true,
    node: true,
    jest: true
  },
  
  extends: [
    'eslint:recommended',
    'prettier'
  ],
  
  plugins: [
    'jest'
  ],
  
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module'
  },
  
  rules: {
    // 基本規則
    'no-console': 'warn',
    'no-debugger': 'error',
    'no-unused-vars': ['error', { 
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_' 
    }],
    
    // 程式碼風格
    'prefer-const': 'error',
    'no-var': 'error',
    'prefer-arrow-callback': 'error',
    'arrow-spacing': ['error', { before: true, after: true }],
    
    // 函式相關
    'func-style': ['error', 'declaration', { allowArrowFunctions: true }],
    'no-duplicate-imports': 'error',
    
    // 物件和陣列
    'object-shorthand': 'error',
    'quote-props': ['error', 'as-needed'],
    
    // 字串和模板
    'prefer-template': 'error',
    'template-curly-spacing': ['error', 'never'],
    
    // 條件語句
    'curly': ['error', 'all'],
    'eqeqeq': ['error', 'always'],
    'no-implicit-coercion': 'error',
    
    // 錯誤處理
    'no-throw-literal': 'error',
    'prefer-promise-reject-errors': 'error',
    
    // 效能相關
    'no-loop-func': 'error',
    'no-await-in-loop': 'warn',
    
    // Jest 測試規則
    'jest/no-disabled-tests': 'warn',
    'jest/no-focused-tests': 'error',
    'jest/no-identical-title': 'error',
    'jest/prefer-to-have-length': 'warn',
    'jest/valid-expect': 'error'
  },
  
  // 針對不同檔案類型的特殊設定
  overrides: [
    {
      // 主程序檔案 (Node.js 環境)
      files: ['src/main/**/*.js'],
      env: {
        browser: false,
        node: true
      },
      rules: {
        'no-console': 'off' // 主程序允許使用 console
      }
    },
    {
      // 渲染程序檔案 (Browser 環境)
      files: ['src/renderer/**/*.js'],
      env: {
        browser: true,
        node: false
      },
      globals: {
        // Electron 渲染程序全域變數
        require: 'readonly',
        process: 'readonly',
        __dirname: 'readonly'
      }
    },
    {
      // 測試檔案
      files: ['tests/**/*.js', '**/*.test.js', '**/*.spec.js'],
      env: {
        jest: true
      },
      rules: {
        'no-console': 'off' // 測試檔案允許使用 console
      }
    },
    {
      // 配置檔案
      files: ['*.config.js', '.*rc.js'],
      env: {
        node: true
      },
      rules: {
        'no-console': 'off'
      }
    }
  ],
  
  // 忽略的檔案模式
  ignorePatterns: [
    'dist/',
    'build/',
    'node_modules/',
    '*.min.js',
    'coverage/'
  ]
};