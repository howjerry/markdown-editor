/**
 * Electron Builder 打包配置
 * 支援 Windows、macOS、Linux 跨平台打包
 */
module.exports = {
  appId: 'com.markdowneditor.desktop',
  productName: 'Markdown Editor',
  
  // 目錄設定
  directories: {
    output: 'dist/packages',
    buildResources: 'build'
  },

  // 要打包的檔案
  files: [
    'src/main/**/*',
    'dist/renderer/**/*',
    'package.json',
    {
      from: 'node_modules',
      to: 'node_modules',
      filter: [
        '!**/node_modules/*/{CHANGELOG.md,README.md,README,readme.md,readme}',
        '!**/node_modules/*/{test,__tests__,tests,powered-test,example,examples}',
        '!**/node_modules/*.d.ts',
        '!**/node_modules/.bin',
        '!**/*.{iml,o,hprof,orig,pyc,pyo,rbc,swp,csproj,sln,xproj}',
        '!.editorconfig',
        '!**/._*',
        '!**/{.DS_Store,.git,.hg,.svn,CVS,RCS,SCCS,.gitignore,.gitattributes}',
        '!**/{__pycache__,thumbs.db,.flowconfig,.idea,.vs,.nyc_output}',
        '!**/{appveyor.yml,.travis.yml,circle.yml}',
        '!**/{npm-debug.log,yarn.lock,.yarn-integrity,.yarn-metadata.json}'
      ]
    }
  ],

  // 排除的檔案
  extraFiles: [
    {
      from: 'assets',
      to: 'assets'
    }
  ],

  // 應用程式資訊
  copyright: 'Copyright © 2024 Markdown Editor Team',
  
  // macOS 設定
  mac: {
    category: 'public.app-category.productivity',
    icon: 'build/icons/icon.icns',
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: 'build/entitlements.mac.plist',
    entitlementsInherit: 'build/entitlements.mac.plist',
    target: [
      {
        target: 'dmg',
        arch: ['x64', 'arm64']
      },
      {
        target: 'zip',
        arch: ['x64', 'arm64']
      }
    ]
  },

  // macOS DMG 設定
  dmg: {
    title: '${productName}',
    icon: 'build/icons/icon.icns',
    background: 'build/dmg-background.png',
    contents: [
      {
        x: 410,
        y: 150,
        type: 'link',
        path: '/Applications'
      },
      {
        x: 130,
        y: 150,
        type: 'file'
      }
    ]
  },

  // Windows 設定
  win: {
    icon: 'build/icons/icon.ico',
    target: [
      {
        target: 'nsis',
        arch: ['x64', 'ia32']
      },
      {
        target: 'portable',
        arch: ['x64']
      }
    ]
  },

  // Windows NSIS 安裝程式設定
  nsis: {
    oneClick: false,
    allowElevation: true,
    allowToChangeInstallationDirectory: true,
    installerIcon: 'build/icons/icon.ico',
    uninstallerIcon: 'build/icons/icon.ico',
    installerHeaderIcon: 'build/icons/icon.ico',
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: '${productName}'
  },

  // Linux 設定
  linux: {
    icon: 'build/icons',
    category: 'Office',
    target: [
      {
        target: 'AppImage',
        arch: ['x64']
      },
      {
        target: 'deb',
        arch: ['x64']
      },
      {
        target: 'rpm',
        arch: ['x64']
      }
    ]
  },

  // 自動更新設定
  publish: {
    provider: 'github',
    owner: 'username',
    repo: 'markdown-editor-desktop',
    private: false
  },

  // 建置前後腳本
  beforeBuild: async (context) => {
    console.log('正在準備建置...');
  },

  afterSign: async (context) => {
    console.log('應用程式簽名完成');
  },

  // 壓縮設定
  compression: 'maximum',

  // 排除開發依賴
  nodeGypRebuild: false,
  buildDependenciesFromSource: false
};