#!/usr/bin/env node

/**
 * 批次修復模組匯出語法
 * 將 CommonJS 語法轉換為 ES 模組語法
 */

const fs = require('fs').promises;
const path = require('path');

class ModuleExportsFixer {
  constructor() {
    this.projectRoot = process.cwd();
    this.fixedFiles = [];
    this.errors = [];
  }

  async fixAll() {
    console.log('🔄 開始修復模組匯出語法...\n');
    
    const filesToFix = [
      'src/renderer/modules/ui/sidebar.js',
      'src/renderer/modules/ui/editor-panel.js', 
      'src/renderer/modules/ui/note-list.js',
      'src/renderer/modules/ui/settings-panel.js',
    ];

    for (const file of filesToFix) {
      const filePath = path.join(this.projectRoot, file);
      try {
        await this.fixFile(filePath);
        this.fixedFiles.push(file);
        console.log(`✅ 修復: ${file}`);
      } catch (error) {
        this.errors.push({ file, error: error.message });
        console.log(`❌ 失敗: ${file} - ${error.message}`);
      }
    }

    this.printSummary();
  }

  async fixFile(filePath) {
    // 讀取檔案內容
    const content = await fs.readFile(filePath, 'utf8');
    
    let fixedContent = content;
    
    // 修復 CommonJS 匯出為 ES 模組匯出
    const exportPatterns = [
      // module.exports = ClassName;
      {
        pattern: /module\.exports\s*=\s*(\w+);/g,
        replacement: 'export default $1;'
      },
      // module.exports = { ... };
      {
        pattern: /module\.exports\s*=\s*\{([^}]+)\};/g,
        replacement: 'export { $1 };'
      },
      // if (typeof module !== 'undefined' && module.exports) { module.exports = ClassName; }
      {
        pattern: /if\s*\(\s*typeof\s+module\s*!==\s*['"]undefined['"]\s*&&\s*module\.exports\s*\)\s*\{\s*module\.exports\s*=\s*(\w+);\s*\}/g,
        replacement: 'export default $1;'
      },
      // 複雜的條件匯出
      {
        pattern: /\/\/ 匯出類別\s*if\s*\(\s*typeof\s+module[\s\S]*?module\.exports[\s\S]*?\}/g,
        replacement: '// 匯出類別\nexport default $1;'
      }
    ];

    // 應用修復
    for (const { pattern, replacement } of exportPatterns) {
      if (pattern.test(fixedContent)) {
        // 提取類別名稱
        const classMatch = fixedContent.match(/class\s+(\w+)/);
        if (classMatch) {
          const className = classMatch[1];
          fixedContent = fixedContent.replace(pattern, `export default ${className};`);
        } else {
          fixedContent = fixedContent.replace(pattern, replacement);
        }
      }
    }

    // 如果內容有變更，寫入檔案
    if (fixedContent !== content) {
      await fs.writeFile(filePath, fixedContent, 'utf8');
    }
  }

  printSummary() {
    console.log('\n📊 修復總結:');
    console.log(`✅ 成功修復: ${this.fixedFiles.length} 個檔案`);
    if (this.errors.length > 0) {
      console.log(`❌ 修復失敗: ${this.errors.length} 個檔案`);
      this.errors.forEach(({ file, error }) => {
        console.log(`   - ${file}: ${error}`);
      });
    }
    console.log('\n🎉 模組匯出語法修復完成！');
  }
}

// 執行修復
if (require.main === module) {
  const fixer = new ModuleExportsFixer();
  fixer.fixAll().catch(error => {
    console.error('修復過程失敗:', error.message);
    process.exit(1);
  });
}

module.exports = ModuleExportsFixer;