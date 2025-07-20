module.exports = {
  // 基本格式設定
  printWidth: 100,              // 每行最大字元數
  tabWidth: 2,                  // Tab 寬度
  useTabs: false,              // 使用空格而非 Tab
  semi: true,                  // 語句結尾加分號
  singleQuote: true,           // 使用單引號
  quoteProps: 'as-needed',     // 物件屬性引號僅在需要時添加
  
  // 尾隨逗號設定
  trailingComma: 'es5',        // ES5 有效的地方加尾隨逗號
  
  // 括號設定
  bracketSpacing: true,        // 物件括號內加空格 { foo: bar }
  bracketSameLine: false,      // 多行 JSX 元素的 > 放在新行
  
  // 箭頭函式參數括號
  arrowParens: 'avoid',        // 單參數箭頭函式省略括號
  
  // 換行設定
  endOfLine: 'lf',             // 使用 LF 換行符
  
  // HTML 相關
  htmlWhitespaceSensitivity: 'css',
  
  // 嵌入式語言格式化
  embeddedLanguageFormatting: 'auto',
  
  // 針對特定檔案的覆寫設定
  overrides: [
    {
      files: '*.json',
      options: {
        printWidth: 80,
        tabWidth: 2
      }
    },
    {
      files: '*.md',
      options: {
        printWidth: 80,
        proseWrap: 'preserve'
      }
    },
    {
      files: '*.html',
      options: {
        printWidth: 120,
        htmlWhitespaceSensitivity: 'ignore'
      }
    },
    {
      files: '*.css',
      options: {
        printWidth: 120,
        singleQuote: false
      }
    }
  ]
};