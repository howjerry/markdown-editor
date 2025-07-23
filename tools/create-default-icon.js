#!/usr/bin/env node

/**
 * 建立預設應用程式圖示
 * 當圖示檔案缺失或損壞時使用
 */

const fs = require('fs').promises;
const path = require('path');

class IconCreator {
  constructor() {
    this.projectRoot = process.cwd();
    this.iconsDir = path.join(this.projectRoot, 'build', 'icons');
  }

  async createDefaultIcons() {
    console.log('🎨 建立預設應用程式圖示...\n');
    
    try {
      await fs.access(this.iconsDir);
    } catch (error) {
      await fs.mkdir(this.iconsDir, { recursive: true });
    }

    // 使用現有的 PNG 圖示來創建 ICO 檔案（如果存在）
    const pngPath = path.join(this.iconsDir, '256x256.png');
    const icoPath = path.join(this.iconsDir, 'icon.ico');
    
    try {
      await fs.access(pngPath);
      console.log('📋 找到 PNG 圖示，嘗試轉換為 ICO...');
      
      // 檢查是否有 convert 命令（ImageMagick）
      try {
        const { execSync } = require('child_process');
        execSync('convert -version', { stdio: 'ignore' });
        
        // 使用 ImageMagick 轉換
        execSync(`convert "${pngPath}" "${icoPath}"`);
        console.log('✅ 使用 ImageMagick 成功創建 ICO 檔案');
        return;
        
      } catch (convertError) {
        console.log('⚠️  ImageMagick 不可用，創建基本佔位圖示');
      }
      
    } catch (error) {
      console.log('⚠️  未找到 PNG 圖示檔案');
    }

    // 創建最小的 ICO 檔案
    await this.createMinimalICO(icoPath);
    
    console.log('🎉 預設圖示創建完成！');
  }

  /**
   * 創建標準的多尺寸 ICO 檔案
   */
  async createMinimalICO(icoPath) {
    console.log('🔨 創建多尺寸 ICO 檔案...');
    
    // 創建多尺寸圖示 (16x16, 32x32, 48x48)
    const sizes = [
      { width: 16, height: 16 },
      { width: 32, height: 32 },
      { width: 48, height: 48 }
    ];
    
    // ICO 檔案頭部
    const header = Buffer.from([
      0x00, 0x00, // Reserved (must be 0)
      0x01, 0x00, // Type (1 = ICO)
      sizes.length, 0x00  // Number of images
    ]);
    
    // 計算每個圖像的資料
    const imageData = [];
    let currentOffset = 6 + (sizes.length * 16); // header + directory entries
    
    for (const size of sizes) {
      const { bmpData, pixelData } = this.createBitmapData(size.width, size.height);
      const totalSize = bmpData.length + pixelData.length;
      
      // 目錄條目
      const dirEntry = Buffer.from([
        size.width === 256 ? 0 : size.width,   // Width (0 = 256)
        size.height === 256 ? 0 : size.height, // Height (0 = 256)
        0x00, // Color palette entries
        0x00, // Reserved
        0x01, 0x00, // Color planes
        0x20, 0x00, // Bits per pixel (32)
        ...this.uint32ToBuffer(totalSize), // Size of image data
        ...this.uint32ToBuffer(currentOffset) // Offset to image data
      ]);
      
      imageData.push({
        dirEntry,
        bmpData,
        pixelData
      });
      
      currentOffset += totalSize;
    }
    
    // 組合完整的 ICO 檔案
    const parts = [header];
    
    // 添加所有目錄條目
    for (const image of imageData) {
      parts.push(image.dirEntry);
    }
    
    // 添加所有圖像資料
    for (const image of imageData) {
      parts.push(image.bmpData);
      parts.push(image.pixelData);
    }
    
    const icoData = Buffer.concat(parts);
    await fs.writeFile(icoPath, icoData);
    console.log('✅ 多尺寸 ICO 檔案創建完成 (16x16, 32x32, 48x48)');
  }
  
  /**
   * 創建指定尺寸的 BMP 資料
   */
  createBitmapData(width, height) {
    // BMP header for ICO
    const bmpHeader = Buffer.from([
      0x28, 0x00, 0x00, 0x00, // Header size (40)
      ...this.uint32ToBuffer(width),  // Width
      ...this.uint32ToBuffer(height * 2), // Height (doubled for ICO)
      0x01, 0x00, // Planes
      0x20, 0x00, // Bits per pixel (32)
      0x00, 0x00, 0x00, 0x00, // Compression (none)
      ...this.uint32ToBuffer(width * height * 4), // Image size
      0x00, 0x00, 0x00, 0x00, // X pixels per meter
      0x00, 0x00, 0x00, 0x00, // Y pixels per meter
      0x00, 0x00, 0x00, 0x00, // Colors used
      0x00, 0x00, 0x00, 0x00  // Important colors
    ]);
    
    // 像素資料 (BGRA format, bottom-up)
    const pixelData = Buffer.alloc(width * height * 4);
    
    // 填充藍色背景
    for (let i = 0; i < width * height; i++) {
      const offset = i * 4;
      pixelData[offset] = 0x80;     // Blue
      pixelData[offset + 1] = 0x40; // Green  
      pixelData[offset + 2] = 0x20; // Red
      pixelData[offset + 3] = 0xFF; // Alpha
    }
    
    // 繪製縮放的 M 字母
    this.drawScaledM(pixelData, width, height);
    
    return { bmpData: bmpHeader, pixelData };
  }
  
  /**
   * 繪製縮放的 M 字母
   */
  drawScaledM(pixelData, width, height) {
    // M 字母的基本形狀比例
    const mPattern = [
      [0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0],
      [0,1,1,0,0,0,0,0,0,0,0,1,1,0,0,0],
      [0,1,0,1,0,0,0,0,0,0,1,0,1,0,0,0],
      [0,1,0,0,1,0,0,0,0,1,0,0,1,0,0,0],
      [0,1,0,0,0,1,0,0,1,0,0,0,1,0,0,0],
      [0,1,0,0,0,0,1,1,0,0,0,0,1,0,0,0],
      [0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0],
      [0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0],
    ];
    
    // 計算縮放因子
    const scaleX = width / 16;
    const scaleY = height / 8;
    
    // 計算 M 字母的位置 (垂直置中)
    const offsetY = Math.floor((height - (8 * scaleY)) / 2);
    
    for (let py = 0; py < 8; py++) {
      for (let px = 0; px < 16; px++) {
        if (mPattern[py] && mPattern[py][px]) {
          // 縮放繪製
          for (let sy = 0; sy < Math.ceil(scaleY); sy++) {
            for (let sx = 0; sx < Math.ceil(scaleX); sx++) {
              const x = Math.floor(px * scaleX + sx);
              const y = Math.floor(py * scaleY + sy + offsetY);
              
              if (x < width && y < height) {
                // ICO 使用 bottom-up 格式
                const offset = ((height - 1 - y) * width + x) * 4;
                if (offset >= 0 && offset < pixelData.length - 3) {
                  pixelData[offset] = 0xFF;     // Blue (white)
                  pixelData[offset + 1] = 0xFF; // Green 
                  pixelData[offset + 2] = 0xFF; // Red
                  pixelData[offset + 3] = 0xFF; // Alpha
                }
              }
            }
          }
        }
      }
    }
  }
  
  /**
   * 將 32 位整數轉換為小端序 Buffer
   */
  uint32ToBuffer(value) {
    const buffer = Buffer.allocUnsafe(4);
    buffer.writeUInt32LE(value, 0);
    return [buffer[0], buffer[1], buffer[2], buffer[3]];
  }
}

// 主程序
if (require.main === module) {
  const creator = new IconCreator();
  creator.createDefaultIcons().catch(error => {
    console.error('圖示創建失敗:', error.message);
    process.exit(1);
  });
}

module.exports = IconCreator;