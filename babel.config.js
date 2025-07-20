module.exports = {
  presets: [
    [
      '@babel/preset-env',
      {
        targets: {
          // 針對 Electron 環境設定目標
          electron: '28.0'
        },
        modules: 'auto', // Jest 需要 CommonJS 模組
        useBuiltIns: 'entry',
        corejs: 3
      }
    ]
  ],
  
  plugins: [
    // 支援可選鏈 (optional chaining)
    '@babel/plugin-proposal-optional-chaining',
    // 支援空值合併 (nullish coalescing)
    '@babel/plugin-proposal-nullish-coalescing-operator'
  ],

  env: {
    test: {
      presets: [
        [
          '@babel/preset-env',
          {
            targets: {
              node: 'current'
            },
            modules: 'commonjs'
          }
        ]
      ]
    }
  }
};