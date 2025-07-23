#!/usr/bin/env node

/**
 * 修復 require 路徑問題
 * 將相對路徑轉換為絕對路徑以解決 asar 打包問題
 */

const fs = require('fs');
const path = require('path');

// 遞迴搜尋檔案
function findJSFiles(dir, files = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      findJSFiles(fullPath, files);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(fullPath);
    }
  }
  
  return files;
}

// 需要修復的目錄
const directories = ['src/main', 'src/renderer', 'src/shared'];

// 需要修復的 require 路徑模式
const fixPatterns = [
  {
    from: /require\(['"]\.\.\/shared\/([^'"]+)['"]\)/g,
    to: "require(path.join(__dirname, '../shared/$1'))"
  },
  {
    from: /require\(['"]\.\/shared\/([^'"]+)['"]\)/g,
    to: "require(path.join(__dirname, './shared/$1'))"
  },
  {
    from: /require\(['"]\.\.\/\.\.\/shared\/([^'"]+)['"]\)/g,
    to: "require(path.join(__dirname, '../../shared/$1'))"
  }
];

async function fixFile(filePath) {
  console.log(`🔧 修復檔案: ${filePath}`);
  
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    let modified = false;
    
    // 確保檔案開頭有 path require
    if (!content.includes("require('path')") && !content.includes('require("path")')) {
      // 找到第一個 require 語句之前插入
      const requireMatch = content.match(/const .+ = require\(/);
      if (requireMatch) {
        const insertPos = content.indexOf(requireMatch[0]);
        content = content.slice(0, insertPos) + 
                 "const path = require('path');\n" + 
                 content.slice(insertPos);
        modified = true;
        console.log(`   ✅ 添加了 path require`);
      }
    }
    
    // 應用所有修復模式
    fixPatterns.forEach(({ from, to }, index) => {
      const matches = content.match(from);
      if (matches) {
        content = content.replace(from, to);
        modified = true;
        console.log(`   ✅ 修復了 ${matches.length} 個路徑 (模式 ${index + 1})`);
      }
    });
    
    if (modified) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`   💾 檔案已儲存`);
    } else {
      console.log(`   ⏭️  無需修復`);
    }
    
  } catch (error) {
    console.error(`   ❌ 修復失敗: ${error.message}`);
  }
}

function main() {
  console.log('🚀 開始修復 require 路徑問題...\n');
  
  // 收集所有需要修復的檔案
  const allFiles = [];
  for (const dir of directories) {
    try {
      if (fs.existsSync(dir)) {
        const files = findJSFiles(dir);
        allFiles.push(...files);
        console.log(`📂 在 ${dir} 中找到 ${files.length} 個檔案`);
      }
    } catch (error) {
      console.error(`❌ 搜尋檔案失敗 (${dir}): ${error.message}`);
    }
  }
  
  const uniqueFiles = [...new Set(allFiles)];
  console.log(`\n📁 總共找到 ${uniqueFiles.length} 個檔案需要檢查\n`);
  
  // 修復每個檔案
  for (const file of uniqueFiles) {
    fixFile(file);
  }
  
  console.log('\n🎉 路徑修復完成！');
  console.log('💡 請執行以下命令重新建置:');
  console.log('   npm run build:renderer');
  console.log('   npm run build:win');
}

// 如果直接執行此腳本
if (require.main === module) {
  main();
}

module.exports = { fixFile, main };