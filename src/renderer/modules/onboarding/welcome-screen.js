/*
---
task_id: "user-onboarding"
status: "In Progress" 
next_task: "installation-docs"
documentation_status: "In Progress"
documentation_next_task: "installation-docs"
testing_hook: "Pending"
git_commit_hook: "Pending"
---
*/

/**
 * 歡迎引導畫面模組
 * 提供首次使用時的引導體驗，包括設定精靈和功能導覽
 */

const path = require('path');
const { ipcRenderer } = require('electron');
const { logger } = require('../../../shared/logger');
const { platformDetector } = require('../../../shared/platform-detector');

/**
 * 歡迎畫面管理器
 */
class WelcomeScreen {
  constructor(settingsManager, storageManager) {
    this.settingsManager = settingsManager;
    this.storageManager = storageManager;
    this.currentStep = 0;
    this.totalSteps = 4;
    
    this.steps = [
      {
        id: 'welcome',
        title: '歡迎使用 Markdown Editor',
        subtitle: '讓我們快速了解基本功能',
        content: '感謝您選擇 Markdown Editor！這是一個極簡的 Markdown 筆記編輯器，提供實時預覽、筆記管理和標籤分類功能。',
        image: 'assets/onboarding/welcome.png',
        component: null
      },
      {
        id: 'data-location',
        title: '資料位置設定',
        subtitle: '選擇筆記儲存位置',
        content: '您的筆記將安全地儲存在本地檔案系統中。您可以選擇預設位置或自訂儲存路徑。',
        image: 'assets/onboarding/storage.png',
        component: 'DataLocationSetup'
      },
      {
        id: 'import-data',
        title: '匯入現有筆記',
        subtitle: '從其他應用或瀏覽器匯入筆記',
        content: '如果您之前使用過其他 Markdown 編輯器或瀏覽器版本，我們可以幫您匯入現有的筆記資料。',
        image: 'assets/onboarding/import.png',
        component: 'ImportNotes'
      },
      {
        id: 'feature-tour',
        title: '基本功能介紹',
        subtitle: '了解編輯器的核心功能',
        content: '讓我們快速瀏覽一下主要功能，幫助您快速上手。',
        image: 'assets/onboarding/features.png',
        component: 'FeatureTour'
      }
    ];
  }

  /**
   * 檢查是否需要顯示歡迎畫面
   */
  async shouldShow() {
    try {
      const onboardingSettings = await this.settingsManager.get('onboarding', {});
      return !onboardingSettings.completed;
    } catch (error) {
      logger.error('檢查 onboarding 狀態失敗:', error);
      return true; // 預設顯示歡迎畫面
    }
  }

  /**
   * 開始歡迎引導流程
   */
  async start() {
    logger.info('開始歡迎引導流程');
    
    if (!(await this.shouldShow())) {
      return;
    }

    return new Promise((resolve) => {
      this.onComplete = resolve;
      this.showWelcomeModal();
    });
  }

  /**
   * 顯示歡迎模態框
   */
  showWelcomeModal() {
    const modal = this.createModal();
    document.body.appendChild(modal);
    
    // 顯示動畫
    requestAnimationFrame(() => {
      modal.classList.add('show');
    });

    this.renderCurrentStep();
    this.bindEvents();
  }

  /**
   * 建立歡迎模態框
   */
  createModal() {
    const modal = document.createElement('div');
    modal.className = 'onboarding-modal';
    modal.innerHTML = `
      <div class="onboarding-backdrop"></div>
      <div class="onboarding-container">
        <div class="onboarding-header">
          <div class="step-indicator">
            ${this.steps.map((_, index) => `
              <div class="step-dot ${index <= this.currentStep ? 'active' : ''}" data-step="${index}"></div>
            `).join('')}
          </div>
          <button class="close-btn" id="onboarding-close">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        
        <div class="onboarding-content" id="onboarding-content">
          <!-- 內容將通過 renderCurrentStep 動態插入 -->
        </div>
        
        <div class="onboarding-footer">
          <button class="btn-secondary" id="skip-onboarding">跳過引導</button>
          <div class="nav-buttons">
            <button class="btn-secondary" id="prev-step" ${this.currentStep === 0 ? 'disabled' : ''}>上一步</button>
            <button class="btn-primary" id="next-step">
              ${this.currentStep === this.totalSteps - 1 ? '完成' : '下一步'}
            </button>
          </div>
        </div>
      </div>
    `;

    return modal;
  }

  /**
   * 渲染當前步驟內容
   */
  renderCurrentStep() {
    const step = this.steps[this.currentStep];
    const contentContainer = document.getElementById('onboarding-content');
    
    if (!contentContainer) return;

    // 基本步驟模板
    let stepHTML = `
      <div class="step-content fade-in">
        <div class="step-image">
          <img src="${step.image}" alt="${step.title}" onerror="this.style.display='none'">
        </div>
        <div class="step-text">
          <h2 class="step-title">${step.title}</h2>
          <p class="step-subtitle">${step.subtitle}</p>
          <p class="step-description">${step.content}</p>
        </div>
        <div class="step-component" id="step-component-${step.id}">
    `;

    // 根據步驟類型添加特定組件
    switch (step.component) {
      case 'DataLocationSetup':
        stepHTML += this.renderDataLocationSetup();
        break;
      case 'ImportNotes':
        stepHTML += this.renderImportNotes();
        break;
      case 'FeatureTour':
        stepHTML += this.renderFeatureTour();
        break;
      default:
        // 歡迎頁面或其他靜態內容
        break;
    }

    stepHTML += `
        </div>
      </div>
    `;

    contentContainer.innerHTML = stepHTML;
    
    // 初始化當前步驟的功能
    this.initializeStepComponent(step.id);
  }

  /**
   * 渲染資料位置設定組件
   */
  renderDataLocationSetup() {
    const defaultPath = platformDetector.getDefaultDocumentStorageDirectory();
    
    return `
      <div class="data-location-setup">
        <div class="option-group">
          <label class="radio-option">
            <input type="radio" name="storage-location" value="default" checked>
            <div class="option-content">
              <strong>預設位置（推薦）</strong>
              <span class="option-path">${defaultPath}</span>
              <small>筆記將儲存在系統文件目錄中</small>
            </div>
          </label>
          
          <label class="radio-option">
            <input type="radio" name="storage-location" value="custom">
            <div class="option-content">
              <strong>自訂位置</strong>
              <span class="option-path" id="custom-path">點擊選擇資料夾...</span>
              <small>選擇您偏好的儲存位置</small>
            </div>
          </label>
        </div>
        
        <div class="storage-info">
          <div class="info-item">
            <strong>資料格式:</strong> 標準 Markdown 檔案 (.md)
          </div>
          <div class="info-item">
            <strong>備份:</strong> 自動建立本地備份
          </div>
          <div class="info-item">
            <strong>同步:</strong> 可使用雲端硬碟同步
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 渲染匯入筆記組件
   */
  renderImportNotes() {
    return `
      <div class="import-notes">
        <div class="import-sources" id="import-sources">
          <p class="checking-text">正在檢查可匯入的資料來源...</p>
        </div>
        
        <div class="import-options" id="import-options" style="display: none;">
          <h4>選擇要匯入的資料來源：</h4>
          <div class="source-list" id="source-list">
            <!-- 將動態填充可用的資料來源 -->
          </div>
          
          <div class="import-actions">
            <button class="btn-secondary" id="skip-import">跳過匯入</button>
            <button class="btn-primary" id="start-import" disabled>開始匯入</button>
          </div>
        </div>
        
        <div class="import-progress" id="import-progress" style="display: none;">
          <div class="progress-bar">
            <div class="progress-fill" id="import-progress-fill"></div>
          </div>
          <p class="progress-text" id="import-progress-text">準備匯入...</p>
        </div>
      </div>
    `;
  }

  /**
   * 渲染功能導覽組件
   */
  renderFeatureTour() {
    return `
      <div class="feature-tour">
        <div class="features-grid">
          <div class="feature-card">
            <div class="feature-icon">📝</div>
            <h4>實時預覽</h4>
            <p>邊寫邊看，Markdown 內容即時渲染</p>
          </div>
          
          <div class="feature-card">
            <div class="feature-icon">📁</div>
            <h4>筆記管理</h4>
            <p>智能分類，輕鬆管理所有筆記</p>
          </div>
          
          <div class="feature-card">
            <div class="feature-icon">🔍</div>
            <h4>快速搜尋</h4>
            <p>全文搜尋，快速找到需要的內容</p>
          </div>
          
          <div class="feature-card">
            <div class="feature-icon">🏷️</div>
            <h4>標籤分類</h4>
            <p>使用標籤組織和分類您的筆記</p>
          </div>
          
          <div class="feature-card">
            <div class="feature-icon">💾</div>
            <h4>本地儲存</h4>
            <p>資料安全保存在本地，支援自動備份</p>
          </div>
          
          <div class="feature-card">
            <div class="feature-icon">🎨</div>
            <h4>極簡設計</h4>
            <p>專注寫作，無干擾的優雅介面</p>
          </div>
        </div>
        
        <div class="tour-actions">
          <button class="btn-secondary" id="skip-tour">跳過導覽</button>
          <button class="btn-primary" id="start-tour">開始導覽</button>
        </div>
      </div>
    `;
  }

  /**
   * 初始化步驟特定功能
   */
  async initializeStepComponent(stepId) {
    switch (stepId) {
      case 'data-location':
        this.initDataLocationSetup();
        break;
      case 'import-data':
        await this.initImportNotes();
        break;
      case 'feature-tour':
        this.initFeatureTour();
        break;
    }
  }

  /**
   * 初始化資料位置設定
   */
  initDataLocationSetup() {
    const customRadio = document.querySelector('input[value="custom"]');
    const customPath = document.getElementById('custom-path');
    
    if (customRadio && customPath) {
      customRadio.addEventListener('change', async () => {
        if (customRadio.checked) {
          try {
            const result = await ipcRenderer.invoke('dialog-show-open', {
              title: '選擇筆記儲存位置',
              properties: ['openDirectory', 'createDirectory'],
              defaultPath: platformDetector.getDocumentsDirectory()
            });
            
            if (result.filePaths && result.filePaths.length > 0) {
              customPath.textContent = result.filePaths[0];
              this.selectedPath = result.filePaths[0];
            } else {
              // 使用者取消選擇，切換回預設選項
              document.querySelector('input[value="default"]').checked = true;
            }
          } catch (error) {
            logger.error('選擇資料夾失敗:', error);
            customPath.textContent = '選擇失敗，使用預設位置';
            document.querySelector('input[value="default"]').checked = true;
          }
        }
      });
    }
  }

  /**
   * 初始化匯入筆記功能
   */
  async initImportNotes() {
    const sourcesContainer = document.getElementById('import-sources');
    const optionsContainer = document.getElementById('import-options');
    
    try {
      // 檢查可用的資料來源
      const availableSources = await this.checkAvailableDataSources();
      
      if (availableSources.length > 0) {
        this.renderImportSources(availableSources);
        sourcesContainer.style.display = 'none';
        optionsContainer.style.display = 'block';
      } else {
        sourcesContainer.innerHTML = '<p class="no-sources">未找到可匯入的資料來源</p>';
      }
    } catch (error) {
      logger.error('檢查資料來源失敗:', error);
      sourcesContainer.innerHTML = '<p class="error-text">檢查資料來源時發生錯誤</p>';
    }
  }

  /**
   * 檢查可用的資料來源
   */
  async checkAvailableDataSources() {
    const sources = [];
    
    // 檢查瀏覽器 LocalStorage
    try {
      const localStorageData = localStorage.getItem('minimalMarkdownNotes');
      if (localStorageData && JSON.parse(localStorageData).length > 0) {
        const data = JSON.parse(localStorageData);
        sources.push({
          id: 'localStorage',
          name: '瀏覽器版本資料',
          description: `找到 ${data.length} 筆筆記`,
          icon: '🌐',
          count: data.length,
          data: data
        });
      }
    } catch (error) {
      // LocalStorage 資料不存在或無效
    }
    
    // 檢查其他常見的 Markdown 編輯器資料
    // 這裡可以添加檢查 Typora, Mark Text, Obsidian 等的邏輯
    
    return sources;
  }

  /**
   * 渲染匯入來源選項
   */
  renderImportSources(sources) {
    const sourceList = document.getElementById('source-list');
    
    sourceList.innerHTML = sources.map(source => `
      <label class="source-option">
        <input type="checkbox" name="import-source" value="${source.id}" data-count="${source.count}">
        <div class="source-content">
          <div class="source-icon">${source.icon}</div>
          <div class="source-info">
            <strong>${source.name}</strong>
            <p>${source.description}</p>
          </div>
        </div>
      </label>
    `).join('');
    
    // 綁定事件
    const checkboxes = sourceList.querySelectorAll('input[type="checkbox"]');
    const startImportBtn = document.getElementById('start-import');
    
    checkboxes.forEach(checkbox => {
      checkbox.addEventListener('change', () => {
        const selectedCount = sourceList.querySelectorAll('input[type="checkbox"]:checked').length;
        startImportBtn.disabled = selectedCount === 0;
      });
    });
    
    document.getElementById('start-import').addEventListener('click', () => {
      this.startImportProcess();
    });
    
    document.getElementById('skip-import').addEventListener('click', () => {
      this.nextStep();
    });
  }

  /**
   * 開始匯入程序
   */
  async startImportProcess() {
    const selectedSources = document.querySelectorAll('input[name="import-source"]:checked');
    const progressContainer = document.getElementById('import-progress');
    const progressFill = document.getElementById('import-progress-fill');
    const progressText = document.getElementById('import-progress-text');
    
    // 顯示進度條
    document.getElementById('import-options').style.display = 'none';
    progressContainer.style.display = 'block';
    
    let totalNotes = 0;
    let importedNotes = 0;
    
    // 計算總筆記數
    selectedSources.forEach(source => {
      totalNotes += parseInt(source.getAttribute('data-count'));
    });
    
    try {
      for (const source of selectedSources) {
        const sourceId = source.value;
        
        if (sourceId === 'localStorage') {
          const localStorageData = JSON.parse(localStorage.getItem('minimalMarkdownNotes') || '[]');
          
          for (const note of localStorageData) {
            await this.storageManager.saveNote(note);
            importedNotes++;
            
            const progress = (importedNotes / totalNotes) * 100;
            progressFill.style.width = `${progress}%`;
            progressText.textContent = `已匯入 ${importedNotes}/${totalNotes} 筆筆記`;
            
            // 給 UI 更新時間
            await new Promise(resolve => setTimeout(resolve, 50));
          }
        }
      }
      
      progressText.textContent = `匯入完成！成功匯入 ${importedNotes} 筆筆記`;
      
      // 等待 2 秒後自動進入下一步
      setTimeout(() => {
        this.nextStep();
      }, 2000);
      
    } catch (error) {
      logger.error('匯入資料失敗:', error);
      progressText.textContent = '匯入失敗，請稍後再試';
    }
  }

  /**
   * 初始化功能導覽
   */
  initFeatureTour() {
    document.getElementById('start-tour').addEventListener('click', () => {
      this.startFeatureTour();
    });
    
    document.getElementById('skip-tour').addEventListener('click', () => {
      this.completeOnboarding();
    });
  }

  /**
   * 開始功能導覽
   */
  startFeatureTour() {
    // 關閉歡迎視窗
    this.closeModal();
    
    // 啟動功能導覽 (這將在主應用程式中實現)
    if (typeof window.startFeatureTour === 'function') {
      window.startFeatureTour().then(() => {
        this.completeOnboarding();
      });
    } else {
      this.completeOnboarding();
    }
  }

  /**
   * 綁定事件處理器
   */
  bindEvents() {
    // 關閉按鈕
    document.getElementById('onboarding-close').addEventListener('click', () => {
      this.skipOnboarding();
    });
    
    // 跳過引導
    document.getElementById('skip-onboarding').addEventListener('click', () => {
      this.skipOnboarding();
    });
    
    // 上一步
    document.getElementById('prev-step').addEventListener('click', () => {
      this.prevStep();
    });
    
    // 下一步/完成
    document.getElementById('next-step').addEventListener('click', () => {
      if (this.currentStep === this.totalSteps - 1) {
        this.completeOnboarding();
      } else {
        this.nextStep();
      }
    });
    
    // 背景點擊關閉
    document.querySelector('.onboarding-backdrop').addEventListener('click', () => {
      this.skipOnboarding();
    });
    
    // ESC 鍵關閉
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.skipOnboarding();
      }
    });
  }

  /**
   * 下一步
   */
  nextStep() {
    if (this.currentStep < this.totalSteps - 1) {
      this.currentStep++;
      this.updateStepIndicator();
      this.renderCurrentStep();
      this.updateNavigationButtons();
    }
  }

  /**
   * 上一步
   */
  prevStep() {
    if (this.currentStep > 0) {
      this.currentStep--;
      this.updateStepIndicator();
      this.renderCurrentStep();
      this.updateNavigationButtons();
    }
  }

  /**
   * 更新步驟指示器
   */
  updateStepIndicator() {
    const dots = document.querySelectorAll('.step-dot');
    dots.forEach((dot, index) => {
      dot.classList.toggle('active', index <= this.currentStep);
    });
  }

  /**
   * 更新導航按鈕
   */
  updateNavigationButtons() {
    const prevBtn = document.getElementById('prev-step');
    const nextBtn = document.getElementById('next-step');
    
    if (prevBtn) {
      prevBtn.disabled = this.currentStep === 0;
    }
    
    if (nextBtn) {
      nextBtn.textContent = this.currentStep === this.totalSteps - 1 ? '完成' : '下一步';
    }
  }

  /**
   * 跳過引導
   */
  async skipOnboarding() {
    const confirmed = confirm('確定要跳過引導嗎？您隨時可以在設定中重新開啟引導。');
    if (confirmed) {
      await this.completeOnboarding(true);
    }
  }

  /**
   * 完成引導
   */
  async completeOnboarding(skipped = false) {
    try {
      // 儲存引導完成狀態
      await this.settingsManager.set('onboarding.completed', true);
      await this.settingsManager.set('onboarding.completedAt', new Date().toISOString());
      await this.settingsManager.set('onboarding.skipped', skipped);
      
      // 如果設定了儲存路徑，保存它
      if (this.selectedPath) {
        await this.settingsManager.set('storage.customPath', this.selectedPath);
      }
      
      logger.info('歡迎引導完成', { skipped, selectedPath: this.selectedPath });
      
      // 關閉模態框
      this.closeModal();
      
      // 通知完成
      if (this.onComplete) {
        this.onComplete({ skipped, selectedPath: this.selectedPath });
      }
      
    } catch (error) {
      logger.error('儲存引導設定失敗:', error);
    }
  }

  /**
   * 關閉模態框
   */
  closeModal() {
    const modal = document.querySelector('.onboarding-modal');
    if (modal) {
      modal.classList.add('closing');
      setTimeout(() => {
        modal.remove();
      }, 300);
    }
  }

  /**
   * 重設引導狀態（用於測試或重新引導）
   */
  async reset() {
    await this.settingsManager.delete('onboarding');
    logger.info('歡迎引導狀態已重設');
  }
}

module.exports = WelcomeScreen;