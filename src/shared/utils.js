/*
---
task_id: "2.1"
status: "Completed"
next_task: "2.2"
documentation_status: "Completed"
documentation_next_task: "2.2"
testing_hook: "Completed"
git_commit_hook: "Completed"
---
*/

/**
 * 通用工具函式
 * 提供應用程式中常用的輔助函式
 */

const os = require('os');
const path = require('path');
const { TAG_CONFIG, PERFORMANCE_CONFIG } = require('./constants');

/**
 * 字串處理工具
 */
const StringUtils = {
  /**
   * 計算字串中的字數
   * @param {string} text - 輸入文字
   * @returns {number} 字數
   */
  countWords(text) {
    if (!text || typeof text !== 'string') return 0;
    
    // 移除 Markdown 語法
    const cleanText = text
      .replace(/#{1,6}\s+/g, '') // 移除標題標記
      .replace(/\*\*(.*?)\*\*/g, '$1') // 移除粗體標記
      .replace(/\*(.*?)\*/g, '$1') // 移除斜體標記
      .replace(/~~(.*?)~~/g, '$1') // 移除刪除線標記
      .replace(/`(.*?)`/g, '$1') // 移除行內程式碼標記
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // 移除連結標記，保留文字
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1') // 移除圖片標記，保留alt文字
      .replace(/```[\s\S]*?```/g, '') // 移除程式碼區塊
      .replace(/^\s*[-*+]\s+/gm, '') // 移除列表標記
      .replace(/^\s*\d+\.\s+/gm, '') // 移除有序列表標記
      .replace(/^\s*>\s+/gm, '') // 移除引用標記
      .trim();
    
    if (!cleanText) return 0;
    
    // 使用正規表達式分割單詞（支援中英文）
    // 中文字元每個都是一個詞，英文單詞為一個整體
    const chineseWords = cleanText.match(/[\u4e00-\u9fa5]/g) || [];
    const englishWords = cleanText.match(/[a-zA-Z]+/g) || [];
    return chineseWords.length + englishWords.length;
  },

  /**
   * 計算預估閱讀時間
   * @param {string} text - 輸入文字
   * @param {number} wordsPerMinute - 每分鐘閱讀字數，預設 200
   * @returns {number} 預估閱讀時間（分鐘）
   */
  calculateReadingTime(text, wordsPerMinute = 200) {
    const wordCount = this.countWords(text);
    return Math.max(1, Math.ceil(wordCount / wordsPerMinute));
  },

  /**
   * 計算字元數
   * @param {string} text - 輸入文字
   * @returns {number} 字元數
   */
  countCharacters(text) {
    if (!text || typeof text !== 'string') return 0;
    return text.length;
  },

  /**
   * 計算行數
   * @param {string} text - 輸入文字
   * @returns {number} 行數
   */
  countLines(text) {
    if (!text || typeof text !== 'string') return 1;
    return text.split('\n').length;
  },

  /**
   * 轉義正則表達式特殊字符
   * @param {string} string - 要轉義的字串
   * @returns {string} 轉義後的字串
   */
  escapeRegExp(string) {
    if (!string || typeof string !== 'string') return '';
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  },

  /**
   * 從文字中提取標籤
   * @param {string} text - 輸入文字
   * @returns {string[]} 標籤陣列
   */
  extractTags(text) {
    if (!text || typeof text !== 'string') return [];
    
    const tags = [];
    const matches = text.match(TAG_CONFIG.TAG_PATTERN);
    
    if (matches) {
      matches.forEach(match => {
        const tag = match.substring(1); // 移除 # 前綴
        if (tag.length <= TAG_CONFIG.MAX_TAG_LENGTH && !tags.includes(tag)) {
          tags.push(tag);
        }
      });
    }
    
    return tags.slice(0, TAG_CONFIG.MAX_TAGS_PER_NOTE);
  },

  /**
   * 截斷文字
   * @param {string} text - 輸入文字
   * @param {number} maxLength - 最大長度
   * @param {string} suffix - 後綴，預設為 '...'
   * @returns {string} 截斷後的文字
   */
  truncate(text, maxLength, suffix = '...') {
    if (!text || typeof text !== 'string') return '';
    if (text.length <= maxLength) return text;
    
    return text.substring(0, maxLength - suffix.length) + suffix;
  },

  /**
   * 清理檔案名稱，移除非法字元
   * @param {string} filename - 檔案名稱
   * @returns {string} 清理後的檔案名稱
   */
  sanitizeFilename(filename) {
    if (!filename || typeof filename !== 'string') return 'untitled';
    
    // 移除或替換非法字元
    return filename
      .replace(/[<>:"/\\|?*]/g, '') // 移除檔案系統非法字元
      .replace(/\s+/g, ' ') // 合併多個空格
      .trim()
      .substring(0, 255) || 'untitled'; // 限制長度並提供預設值
  },

  /**
   * 轉義 HTML 特殊字元
   * @param {string} text - 要轉義的文字
   * @returns {string} 轉義後的文字
   */
  escapeHtml(text) {
    if (!text || typeof text !== 'string') return '';
    
    const htmlEscapes = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    
    return text.replace(/[&<>"']/g, (match) => htmlEscapes[match]);
  },

  /**
   * 反轉義 HTML 特殊字元
   * @param {string} text - 要反轉義的文字
   * @returns {string} 反轉義後的文字
   */
  unescapeHtml(text) {
    if (!text || typeof text !== 'string') return '';
    
    const htmlUnescapes = {
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&#39;': "'"
    };
    
    return text.replace(/&(amp|lt|gt|quot|#39);/g, (match) => htmlUnescapes[match]);
  }
};

/**
 * 日期時間工具
 */
const DateUtils = {
  /**
   * 格式化日期為可讀格式
   * @param {Date|string} date - 日期物件或 ISO 字串
   * @param {string} format - 格式，預設為 'YYYY-MM-DD HH:mm:ss'
   * @returns {string} 格式化後的日期字串
   */
  formatDate(date, format = 'YYYY-MM-DD HH:mm:ss') {
    let dateObj;
    
    if (typeof date === 'string') {
      dateObj = new Date(date);
    } else if (date instanceof Date) {
      dateObj = date;
    } else {
      return '';
    }
    
    if (isNaN(dateObj.getTime())) return '';
    
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    const seconds = String(dateObj.getSeconds()).padStart(2, '0');
    
    return format
      .replace('YYYY', year)
      .replace('MM', month)
      .replace('DD', day)
      .replace('HH', hours)
      .replace('mm', minutes)
      .replace('ss', seconds);
  },

  /**
   * 取得相對時間描述
   * @param {Date|string} date - 日期物件或 ISO 字串
   * @returns {string} 相對時間描述
   */
  getRelativeTime(date) {
    let dateObj;
    
    if (typeof date === 'string') {
      dateObj = new Date(date);
    } else if (date instanceof Date) {
      dateObj = date;
    } else {
      return '';
    }
    
    if (isNaN(dateObj.getTime())) return '';
    
    const now = new Date();
    const diffMs = now.getTime() - dateObj.getTime();
    const diffSeconds = Math.floor(diffMs / 1000);
    const diffMinutes = Math.floor(diffSeconds / 60);
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffSeconds < 60) {
      return '剛才';
    } else if (diffMinutes < 60) {
      return `${diffMinutes} 分鐘前`;
    } else if (diffHours < 24) {
      return `${diffHours} 小時前`;
    } else if (diffDays < 7) {
      return `${diffDays} 天前`;
    } else {
      return this.formatDate(dateObj, 'YYYY-MM-DD');
    }
  },

  /**
   * 檢查日期是否為今天
   * @param {Date|string} date - 日期物件或 ISO 字串
   * @returns {boolean} 是否為今天
   */
  isToday(date) {
    let dateObj;
    
    if (typeof date === 'string') {
      dateObj = new Date(date);
    } else if (date instanceof Date) {
      dateObj = date;
    } else {
      return false;
    }
    
    if (isNaN(dateObj.getTime())) return false;
    
    const today = new Date();
    return dateObj.getDate() === today.getDate() &&
           dateObj.getMonth() === today.getMonth() &&
           dateObj.getFullYear() === today.getFullYear();
  }
};

/**
 * 路徑處理工具
 */
const PathUtils = {
  /**
   * 取得使用者資料目錄路徑
   * @param {...string} subPaths - 子路徑
   * @returns {string} 完整路徑
   */
  getUserDataPath(...subPaths) {
    const userHome = os.homedir();
    return path.join(userHome, 'MarkdownEditor', ...subPaths);
  },

  /**
   * 確保路徑是安全的（防止路徑遍歷攻擊）
   * @param {string} basePath - 基礎路徑
   * @param {string} userPath - 使用者提供的路徑
   * @returns {string|null} 安全的完整路徑，如果不安全則返回 null
   */
  getSafePath(basePath, userPath) {
    if (!basePath || !userPath) return null;
    
    try {
      const fullPath = path.resolve(basePath, userPath);
      const normalizedBasePath = path.resolve(basePath);
      
      // 檢查解析後的路徑是否在基礎路徑內
      if (fullPath.startsWith(normalizedBasePath + path.sep) || 
          fullPath === normalizedBasePath) {
        return fullPath;
      }
      
      return null;
    } catch (error) {
      return null;
    }
  },

  /**
   * 取得檔案副檔名
   * @param {string} filename - 檔案名稱
   * @returns {string} 副檔名（包含點號）
   */
  getFileExtension(filename) {
    if (!filename || typeof filename !== 'string') return '';
    return path.extname(filename).toLowerCase();
  },

  /**
   * 取得不含副檔名的檔案名稱
   * @param {string} filename - 檔案名稱
   * @returns {string} 不含副檔名的檔案名稱
   */
  getFileBasename(filename) {
    if (!filename || typeof filename !== 'string') return '';
    return path.basename(filename, path.extname(filename));
  }
};

/**
 * 效能工具
 */
const PerformanceUtils = {
  /**
   * 防抖函式
   * @param {Function} func - 要防抖的函式
   * @param {number} delay - 延遲時間（毫秒）
   * @returns {Function} 防抖後的函式
   */
  debounce(func, delay) {
    let timeoutId;
    
    return function debounced(...args) {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => func.apply(this, args), delay);
    };
  },

  /**
   * 節流函式
   * @param {Function} func - 要節流的函式
   * @param {number} delay - 延遲時間（毫秒）
   * @returns {Function} 節流後的函式
   */
  throttle(func, delay) {
    let lastCallTime = 0;
    
    return function throttled(...args) {
      const now = Date.now();
      
      if (now - lastCallTime >= delay) {
        lastCallTime = now;
        return func.apply(this, args);
      }
    };
  },

  /**
   * 批次處理函式
   * @param {Array} items - 要處理的項目陣列
   * @param {Function} processor - 處理函式
   * @param {number} batchSize - 批次大小
   * @returns {Promise} 處理完成的 Promise
   */
  async processBatch(items, processor, batchSize = 10) {
    const results = [];
    
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(item => processor(item))
      );
      results.push(...batchResults);
      
      // 讓出控制權給事件循環（在測試環境中跳過）
      if (process.env.NODE_ENV !== 'test') {
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    
    return results;
  }
};

/**
 * 驗證工具
 */
const ValidationUtils = {
  /**
   * 檢查是否為有效的電子郵件地址
   * @param {string} email - 電子郵件地址
   * @returns {boolean} 是否有效
   */
  isValidEmail(email) {
    if (!email || typeof email !== 'string') return false;
    
    // 檢查是否有連續的點號或不當的點號位置
    if (email.includes('..') || email.startsWith('.') || email.includes('.@') || email.includes('@.')) {
      return false;
    }
    
    // 基本的電子郵件格式驗證
    const emailRegex = /^[a-zA-Z0-9](?:[a-zA-Z0-9._-]*[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/;
    
    return emailRegex.test(email);
  },

  /**
   * 檢查是否為有效的 URL
   * @param {string} url - URL 字串
   * @returns {boolean} 是否有效
   */
  isValidUrl(url) {
    if (!url || typeof url !== 'string') return false;
    
    try {
      const urlObj = new URL(url);
      // 只接受 http 和 https 協議
      return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
    } catch (error) {
      return false;
    }
  },

  /**
   * 檢查字串是否為空或只包含空白字元
   * @param {string} str - 字串
   * @returns {boolean} 是否為空
   */
  isEmpty(str) {
    return !str || typeof str !== 'string' || str.trim().length === 0;
  },

  /**
   * 檢查物件是否為空
   * @param {Object} obj - 物件
   * @returns {boolean} 是否為空
   */
  isEmptyObject(obj) {
    return !obj || typeof obj !== 'object' || Object.keys(obj).length === 0;
  }
};

/**
 * 格式化工具
 */
const FormatUtils = {
  /**
   * 格式化檔案大小
   * @param {number} bytes - 位元組數
   * @param {number} decimals - 小數位數
   * @returns {string} 格式化後的大小
   */
  formatFileSize(bytes, decimals = 2) {
    if (!bytes || typeof bytes !== 'number') return '0 B';
    
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  },

  /**
   * 格式化數字為千分位格式
   * @param {number} num - 數字
   * @returns {string} 格式化後的數字
   */
  formatNumber(num) {
    if (typeof num !== 'number') return '0';
    return num.toLocaleString();
  },

  /**
   * 格式化百分比
   * @param {number} value - 數值（0-1）
   * @param {number} decimals - 小數位數
   * @returns {string} 格式化後的百分比
   */
  formatPercentage(value, decimals = 1) {
    if (typeof value !== 'number') return '0%';
    return (value * 100).toFixed(decimals) + '%';
  }
};

/**
 * 鍵盤工具
 */
const KeyboardUtils = {
  /**
   * 標準化快捷鍵字串
   * @param {string} shortcut - 快捷鍵字串
   * @returns {string} 標準化的快捷鍵
   */
  normalizeShortcut(shortcut) {
    if (!shortcut || typeof shortcut !== 'string') return '';
    
    const { KEYBOARD_CONFIG } = require('./constants');
    
    // 分割快捷鍵
    const parts = shortcut.split('+').map(part => part.trim());
    const normalized = [];
    
    parts.forEach(part => {
      const lowerPart = part.toLowerCase();
      
      // 檢查是否為修飾鍵
      const normalizedModifier = KEYBOARD_CONFIG.NORMALIZATION_MAP[part] || 
                                 KEYBOARD_CONFIG.NORMALIZATION_MAP[lowerPart];
      
      if (normalizedModifier) {
        if (!normalized.includes(normalizedModifier)) {
          normalized.push(normalizedModifier);
        }
      } else {
        // 普通鍵
        normalized.push(lowerPart);
      }
    });
    
    // 排序修飾鍵：ctrl, alt, shift, meta
    const modifierOrder = ['ctrl', 'alt', 'shift', 'meta'];
    const modifiers = [];
    const regularKeys = [];
    
    normalized.forEach(key => {
      if (modifierOrder.includes(key)) {
        modifiers.push(key);
      } else {
        regularKeys.push(key);
      }
    });
    
    // 按順序排列修飾鍵
    modifiers.sort((a, b) => modifierOrder.indexOf(a) - modifierOrder.indexOf(b));
    
    return [...modifiers, ...regularKeys].join('+');
  },

  /**
   * 從鍵盤事件中取得快捷鍵字串
   * @param {KeyboardEvent} event - 鍵盤事件
   * @returns {string} 快捷鍵字串
   */
  getShortcutKey(event) {
    if (!event) return '';
    
    const parts = [];
    
    // 檢查修飾鍵
    if (event.ctrlKey || event.metaKey) {
      parts.push('ctrl');
    }
    if (event.altKey) {
      parts.push('alt');
    }
    if (event.shiftKey) {
      parts.push('shift');
    }
    
    // 添加主鍵
    const key = event.key.toLowerCase();
    
    // 忽略純修飾鍵
    if (!['control', 'alt', 'shift', 'meta'].includes(key)) {
      parts.push(key);
    }
    
    return parts.join('+');
  },

  /**
   * 檢查快捷鍵是否匹配
   * @param {string} shortcut1 - 快捷鍵1
   * @param {string} shortcut2 - 快捷鍵2
   * @returns {boolean} 是否匹配
   */
  isShortcutMatch(shortcut1, shortcut2) {
    const normalized1 = this.normalizeShortcut(shortcut1);
    const normalized2 = this.normalizeShortcut(shortcut2);
    return normalized1 === normalized2;
  },

  /**
   * 檢查快捷鍵是否有效
   * @param {string} shortcut - 快捷鍵字串
   * @returns {boolean} 是否有效
   */
  isValidShortcut(shortcut) {
    if (!shortcut || typeof shortcut !== 'string') return false;
    
    const normalized = this.normalizeShortcut(shortcut);
    const parts = normalized.split('+');
    
    // 至少要有一個主鍵
    return parts.length > 0 && parts[parts.length - 1] !== '';
  }
};

/**
 * DOM 元素工具
 */
const ElementUtils = {
  /**
   * 建立 DOM 元素
   * @param {string} tagName - 標籤名稱
   * @param {Object} attributes - 屬性物件
   * @returns {HTMLElement} DOM 元素
   */
  createElement(tagName, attributes = {}) {
    if (typeof document === 'undefined') {
      // 在測試環境中返回模擬元素
      return {
        tagName: tagName.toUpperCase(),
        className: '',
        id: '',
        style: {},
        appendChild: () => {},
        removeChild: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        setAttribute: () => {},
        getAttribute: () => null,
        classList: {
          add: () => {},
          remove: () => {},
          toggle: () => {},
          contains: () => false
        },
        remove: () => {}
      };
    }
    
    const element = document.createElement(tagName);
    
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === 'className') {
        element.className = value;
      } else if (key === 'textContent') {
        element.textContent = value;
      } else if (key === 'innerHTML') {
        element.innerHTML = value;
      } else {
        element.setAttribute(key, value);
      }
    });
    
    return element;
  },

  /**
   * 添加 CSS 類別
   * @param {HTMLElement} element - DOM 元素
   * @param {string|Array<string>} classes - CSS 類別
   */
  addClass(element, classes) {
    if (!element || !element.classList) return;
    
    const classArray = Array.isArray(classes) ? classes : [classes];
    classArray.forEach(cls => {
      if (cls && typeof cls === 'string') {
        element.classList.add(cls);
      }
    });
  },

  /**
   * 移除 CSS 類別
   * @param {HTMLElement} element - DOM 元素
   * @param {string|Array<string>} classes - CSS 類別
   */
  removeClass(element, classes) {
    if (!element || !element.classList) return;
    
    const classArray = Array.isArray(classes) ? classes : [classes];
    classArray.forEach(cls => {
      if (cls && typeof cls === 'string') {
        element.classList.remove(cls);
      }
    });
  },

  /**
   * 切換 CSS 類別
   * @param {HTMLElement} element - DOM 元素
   * @param {string} className - CSS 類別名稱
   * @param {boolean} force - 強制添加或移除
   */
  toggleClass(element, className, force) {
    if (!element || !element.classList || !className) return;
    
    if (typeof force !== 'undefined') {
      element.classList.toggle(className, force);
    } else {
      element.classList.toggle(className);
    }
  },

  /**
   * 檢查是否包含 CSS 類別
   * @param {HTMLElement} element - DOM 元素
   * @param {string} className - CSS 類別名稱
   * @returns {boolean} 是否包含
   */
  hasClass(element, className) {
    if (!element || !element.classList || !className) return false;
    return element.classList.contains(className);
  },

  /**
   * 設定元素樣式
   * @param {HTMLElement} element - DOM 元素
   * @param {Object} styles - 樣式物件
   */
  setStyles(element, styles) {
    if (!element || !element.style || !styles) return;
    
    Object.entries(styles).forEach(([property, value]) => {
      if (typeof value === 'string' || typeof value === 'number') {
        element.style[property] = value;
      }
    });
  },

  /**
   * 取得元素尺寸
   * @param {HTMLElement} element - DOM 元素
   * @returns {Object} 尺寸物件
   */
  getElementSize(element) {
    if (!element) return { width: 0, height: 0 };
    
    const rect = element.getBoundingClientRect ? element.getBoundingClientRect() : 
                 { width: 0, height: 0 };
    
    return {
      width: rect.width,
      height: rect.height
    };
  },

  /**
   * 檢查元素是否可見
   * @param {HTMLElement} element - DOM 元素
   * @returns {boolean} 是否可見
   */
  isVisible(element) {
    if (!element) return false;
    
    const style = element.style || {};
    return style.display !== 'none' && 
           style.visibility !== 'hidden' && 
           style.opacity !== '0';
  }
};

// 匯出所有工具函式
module.exports = {
  StringUtils,
  DateUtils,
  PathUtils,
  PerformanceUtils,
  ValidationUtils,
  FormatUtils,
  KeyboardUtils,
  ElementUtils
};