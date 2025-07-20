import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  // 專案根目錄
  root: 'src/renderer',
  
  // 建置輸出目錄
  build: {
    outDir: '../../dist/renderer',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'src/renderer/index.html')
      }
    }
  },

  // 開發伺服器設定
  server: {
    port: 5173,
    host: 'localhost'
  },

  // 路徑解析設定
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src/renderer'),
      '@shared': resolve(__dirname, 'src/shared'),
      '@modules': resolve(__dirname, 'src/renderer/modules'),
      '@styles': resolve(__dirname, 'src/renderer/styles'),
      '@utils': resolve(__dirname, 'src/renderer/utils')
    }
  },

  // 環境變數設定
  define: {
    __VUE_OPTIONS_API__: true,
    __VUE_PROD_DEVTOOLS__: false
  },

  // CSS 設定
  css: {
    preprocessorOptions: {
      css: {
        charset: false
      }
    }
  },

  // 最佳化設定
  optimizeDeps: {
    include: [
      'marked',
      'prismjs'
    ]
  },

  // 為 Electron 環境進行特殊設定
  base: './',
  
  // 插件設定
  plugins: []
});