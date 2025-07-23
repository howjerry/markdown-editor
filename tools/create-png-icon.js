#!/usr/bin/env node

/**
 * 創建基本的 PNG 圖示檔案
 * 用於替代有問題的 ICO 檔案
 */

const fs = require('fs').promises;
const path = require('path');

class PNGIconCreator {
  constructor() {
    this.projectRoot = process.cwd();
    this.iconsDir = path.join(this.projectRoot, 'build', 'icons');
  }

  async createSimplePNG() {
    console.log('🎨 創建簡單的 PNG 圖示...\n');
    
    try {
      await fs.access(this.iconsDir);
    } catch (error) {
      await fs.mkdir(this.iconsDir, { recursive: true });
    }

    // 創建一個簡單的 256x256 PNG 檔案
    // 這是最小的有效 PNG 結構
    const pngPath = path.join(this.iconsDir, 'icon.png');
    
    await this.createMinimalPNG(pngPath, 256, 256);
    
    // 也創建其他常用尺寸
    await this.createMinimalPNG(path.join(this.iconsDir, '16x16.png'), 16, 16);
    await this.createMinimalPNG(path.join(this.iconsDir, '32x32.png'), 32, 32);
    await this.createMinimalPNG(path.join(this.iconsDir, '48x48.png'), 48, 48);
    await this.createMinimalPNG(path.join(this.iconsDir, '128x128.png'), 128, 128);
    await this.createMinimalPNG(path.join(this.iconsDir, '256x256.png'), 256, 256);
    
    console.log('🎉 PNG 圖示創建完成！');
  }

  /**
   * 創建最小的有效 PNG 檔案
   */
  async createMinimalPNG(filePath, width, height) {
    console.log(`📐 創建 ${width}x${height} PNG: ${path.basename(filePath)}`);
    
    // PNG 檔案簽名
    const pngSignature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
    
    // IHDR chunk
    const ihdrData = Buffer.alloc(13);
    ihdrData.writeUInt32BE(width, 0);        // Width
    ihdrData.writeUInt32BE(height, 4);       // Height
    ihdrData[8] = 8;                         // Bit depth
    ihdrData[9] = 2;                         // Color type (RGB)
    ihdrData[10] = 0;                        // Compression method
    ihdrData[11] = 0;                        // Filter method  
    ihdrData[12] = 0;                        // Interlace method
    
    const ihdrCRC = this.calculateCRC(Buffer.concat([Buffer.from('IHDR'), ihdrData]));
    const ihdrChunk = Buffer.concat([
      Buffer.from([0, 0, 0, 13]),           // Length
      Buffer.from('IHDR'),                  // Type
      ihdrData,                             // Data
      Buffer.from([
        (ihdrCRC >> 24) & 0xFF,
        (ihdrCRC >> 16) & 0xFF,
        (ihdrCRC >> 8) & 0xFF,
        ihdrCRC & 0xFF
      ])
    ]);

    // 創建像素資料 (藍色背景 + 白色 M)
    const pixelData = this.createPixelData(width, height);
    
    // 壓縮像素資料 (簡化版，無實際壓縮)
    const compressedData = this.createIDATData(pixelData);
    
    // IDAT chunk
    const idatCRC = this.calculateCRC(Buffer.concat([Buffer.from('IDAT'), compressedData]));
    const idatChunk = Buffer.concat([
      Buffer.alloc(4),                      // Length (will be filled)
      Buffer.from('IDAT'),                  // Type
      compressedData,                       // Compressed data
      Buffer.from([
        (idatCRC >> 24) & 0xFF,
        (idatCRC >> 16) & 0xFF,
        (idatCRC >> 8) & 0xFF,
        idatCRC & 0xFF
      ])
    ]);
    
    // 寫入 IDAT 長度
    idatChunk.writeUInt32BE(compressedData.length, 0);
    
    // IEND chunk
    const iendCRC = this.calculateCRC(Buffer.from('IEND'));
    const iendChunk = Buffer.concat([
      Buffer.from([0, 0, 0, 0]),            // Length
      Buffer.from('IEND'),                  // Type
      Buffer.from([                         // CRC
        (iendCRC >> 24) & 0xFF,
        (iendCRC >> 16) & 0xFF,
        (iendCRC >> 8) & 0xFF,
        iendCRC & 0xFF
      ])
    ]);

    // 組合完整的 PNG 檔案
    const pngData = Buffer.concat([
      pngSignature,
      ihdrChunk,
      idatChunk,
      iendChunk
    ]);

    await fs.writeFile(filePath, pngData);
  }

  /**
   * 創建像素資料
   */
  createPixelData(width, height) {
    const bytesPerPixel = 3; // RGB
    const bytesPerRow = width * bytesPerPixel + 1; // +1 for filter byte
    const pixelData = Buffer.alloc(height * bytesPerRow);

    for (let y = 0; y < height; y++) {
      const rowStart = y * bytesPerRow;
      pixelData[rowStart] = 0; // Filter type: None

      for (let x = 0; x < width; x++) {
        const pixelStart = rowStart + 1 + (x * bytesPerPixel);
        
        // 預設藍色背景
        let r = 0x20, g = 0x40, b = 0x80;
        
        // 繪製白色 M 字母
        if (this.shouldDrawM(x, y, width, height)) {
          r = g = b = 0xFF; // 白色
        }
        
        pixelData[pixelStart] = r;     // Red
        pixelData[pixelStart + 1] = g; // Green
        pixelData[pixelStart + 2] = b; // Blue
      }
    }

    return pixelData;
  }

  /**
   * 判斷是否應該繪製 M 字母的像素
   */
  shouldDrawM(x, y, width, height) {
    // M 字母基本模式
    const pattern = [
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
    const offsetY = Math.floor((height - (8 * scaleY)) / 2);

    // 檢查是否在 M 字母範圍內
    const patternX = Math.floor(x / scaleX);
    const patternY = Math.floor((y - offsetY) / scaleY);

    if (patternY >= 0 && patternY < 8 && patternX >= 0 && patternX < 16) {
      return pattern[patternY] && pattern[patternY][patternX];
    }

    return false;
  }

  /**
   * 創建簡化的 IDAT 資料 (未壓縮)
   */
  createIDATData(pixelData) {
    // 簡化版：使用未壓縮的 zlib 格式
    // zlib header (未壓縮)
    const zlibHeader = Buffer.from([0x78, 0x01]); // CMF + FLG
    
    // 分塊處理資料
    const chunks = [];
    let offset = 0;
    const maxChunkSize = 65535;
    
    while (offset < pixelData.length) {
      const chunkSize = Math.min(maxChunkSize, pixelData.length - offset);
      const isLast = (offset + chunkSize) >= pixelData.length;
      
      // 未壓縮塊頭部
      const header = Buffer.alloc(5);
      header[0] = isLast ? 0x01 : 0x00;        // BFINAL + BTYPE
      header.writeUInt16LE(chunkSize, 1);       // LEN
      header.writeUInt16LE(~chunkSize & 0xFFFF, 3); // NLEN
      
      chunks.push(header);
      chunks.push(pixelData.slice(offset, offset + chunkSize));
      
      offset += chunkSize;
    }
    
    // 計算 Adler-32 校驗和
    const adler32 = this.calculateAdler32(pixelData);
    const adlerBytes = Buffer.from([
      (adler32 >> 24) & 0xFF,
      (adler32 >> 16) & 0xFF,
      (adler32 >> 8) & 0xFF,
      adler32 & 0xFF
    ]);
    
    return Buffer.concat([zlibHeader, ...chunks, adlerBytes]);
  }

  /**
   * 計算 CRC32
   */
  calculateCRC(data) {
    let crc = 0xFFFFFFFF;
    
    for (let i = 0; i < data.length; i++) {
      crc ^= data[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc & 1) ? (0xEDB88320 ^ (crc >>> 1)) : (crc >>> 1);
      }
    }
    
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  /**
   * 計算 Adler-32 校驗和
   */
  calculateAdler32(data) {
    let a = 1, b = 0;
    
    for (let i = 0; i < data.length; i++) {
      a = (a + data[i]) % 65521;
      b = (b + a) % 65521;
    }
    
    return (b << 16) | a;
  }
}

// 主程序
if (require.main === module) {
  const creator = new PNGIconCreator();
  creator.createSimplePNG().catch(error => {
    console.error('PNG 圖示創建失敗:', error.message);
    process.exit(1);
  });
}

module.exports = PNGIconCreator;