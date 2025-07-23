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

  // 額外檔案（複製到應用程式目錄但不打包進 asar）
  extraFiles: [
    {
      from: 'assets',
      to: 'assets',
      filter: ['**/*']
    }
  ],
  
  // 額外資源（打包進 asar）
  extraResources: [
    {
      from: 'build/icons',
      to: 'icons',
      filter: ['*.png', '*.ico', '*.icns']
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
    entitlementsInherit: 'build/entitlements.mac.inherit.plist',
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
    title: '安裝 ${productName}',
    icon: 'build/icons/icon.icns',
    background: 'build/dmg-background.png',
    window: {
      width: 660,
      height: 400
    },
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
    ],
    additionalDMGOptions: {
      window: { 
        position: { x: 400, y: 100 } 
      }
    },
    // 自訂檔名
    artifactName: '${productName}-${version}-${arch}.${ext}',
    
    // DMG 格式選項
    format: 'ULFO', // 壓縮格式
    
    // 網路安裝 (可選)
    internetEnabled: false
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
    shortcutName: '${productName}',
    perMachine: false,
    multiLanguageInstaller: true,
    installerLanguages: ['zh_TW', 'en_US', 'zh_CN'],
    language: '2052',
    warningsAsErrors: false,
    unicode: true,
    
    // 自訂安裝程式腳本
    include: 'build/installer.nsh',
    
    // 安裝完成後操作
    runAfterFinish: true,
    
    // 解除安裝時保留用戶資料
    deleteAppDataOnUninstall: false,
    
    // 顯示安裝詳情
    displayLanguageSelector: true,
    
    // 自訂安裝程式文字
    artifactName: '${productName}-${version}-setup.${ext}',
    
    // 許可協議
    license: 'LICENSE',
    
    // 安裝程式標題
    installerSidebar: 'build/installerSidebar.bmp',
    uninstallerSidebar: 'build/uninstallerSidebar.bmp'
  },

  // Linux 設定
  linux: {
    icon: 'build/icons',
    category: 'Office',
    synopsis: '極簡 Markdown 筆記編輯器',
    description: '一個極簡的 Markdown 筆記編輯器，提供實時預覽、筆記管理、搜尋功能和標籤過濾。支援跨平台使用，資料本地儲存，提供優秀的寫作體驗。',
    desktop: {
      Name: 'Markdown Editor',
      Comment: '極簡 Markdown 筆記編輯器',
      GenericName: 'Markdown Editor',
      Categories: 'Office;TextEditor;WordProcessor;',
      Keywords: 'markdown;editor;notes;writing;text;',
      StartupWMClass: 'markdown-editor',
      MimeType: 'text/markdown;text/x-markdown;'
    },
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
      },
      {
        target: 'tar.xz',
        arch: ['x64']
      }
    ]
  },

  // AppImage 特定設定
  appImage: {
    artifactName: '${productName}-${version}.${ext}',
    synopsis: '極簡 Markdown 筆記編輯器',
    description: '提供實時預覽、筆記管理、搜尋功能的 Markdown 編輯器',
    category: 'Office'
  },

  // Debian 套件設定
  deb: {
    packageCategory: 'editors',
    priority: 'optional',
    depends: ['libnss3', 'libatk-bridge2.0-0', 'libdrm2', 'libgtk-3-0'],
    recommends: ['fonts-wqy-zenhei', 'fonts-noto-cjk'],
    synopsis: '極簡 Markdown 筆記編輯器',
    description: `一個功能完整的 Markdown 編輯器
 提供實時預覽、筆記管理、搜尋功能
 支援跨平台使用，適合寫作、筆記、文檔編寫等用途
 .
 主要特色：
  * 實時 Markdown 預覽
  * 語法高亮顯示
  * 筆記管理和搜尋
  * 標籤分類系統
  * 本地檔案儲存
  * 跨平台相容性`,
    maintainer: 'Markdown Editor Team <support@markdowneditor.com>',
    homepage: 'https://github.com/username/markdown-editor-desktop'
  },

  // RPM 套件設定
  rpm: {
    packageCategory: 'Applications/Editors',
    vendor: 'Markdown Editor Team',
    license: 'MIT',
    synopsis: '極簡 Markdown 筆記編輯器',
    requires: ['libXScrnSaver', 'libxss1', 'gconf2', 'libgtk-3-0'],
    fpm: ['--rpm-summary', '極簡的 Markdown 筆記編輯器']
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

  // 壓縮設定
  compression: 'maximum',

  // 排除開發依賴
  nodeGypRebuild: false,
  buildDependenciesFromSource: false,
  
  // 程式碼簽名設定（需要憑證）
  afterSign: async (context) => {
    console.log('應用程式簽名完成');
    // 如需 notarize，可在此處理
  },
  
  // 檔案關聯
  fileAssociations: [
    {
      ext: 'md',
      name: 'Markdown',
      description: 'Markdown Document',
      icon: 'build/icons/document.ico',
      role: 'Editor'
    },
    {
      ext: 'markdown',
      name: 'Markdown',
      description: 'Markdown Document', 
      icon: 'build/icons/document.ico',
      role: 'Editor'
    }
  ],
  
  // 協議關聯
  protocols: [
    {
      name: 'markdown-editor',
      schemes: ['markdown-editor']
    }
  ]
};