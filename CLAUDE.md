# CLAUDE.md

# English Translation

## Communication Language

- **Primary Language**: Use Traditional Chinese for all conversations and responses.    
- **Technical Discussions**: Explain concepts in Traditional Chinese while keeping technical terms in English.    
- **Code Explanations**: Describe code functionality and logic in Traditional Chinese.
    

## Documentation Standards

- **Language**: Write all documentation in Traditional Chinese.   
- **Technical Terms**: Keep professional technical terms in English while explaining them in Chinese.    
- **Code Comments**: Write all code comments in Traditional Chinese.
    
- **Examples**:
    
    - ✅ Good: "這個 Service 負責處理 Excel 檔案的讀取和驗證" → "This Service is responsible for reading and validating Excel files." (In original workflow documentation, keep the explanatory sentence in Chinese; here shown for illustration.)        
    - ✅ Good: "實作 IFieldDefinition interface 來定義欄位轉換邏輯" → "Implement the `IFieldDefinition` interface to define the field transformation logic."
        
    - ❌ Avoid: Using English for general explanations or mixing languages unnecessarily.
        
- **Code Quality**: Follow Clean Code principles and maintain consistent coding standards.

--- 

# Execution Principles

Follow these instructions for user requests related to specification tasks. The user may ask to execute tasks or simply ask general questions about the tasks.

## Executing Instructions

- Before executing any task, ALWAYS ensure you have read the specs: `requirements.md` (`.kiro/specs/Chroma-Context-Engine/Requirements.md`), `design.md` (`.kiro/specs/Chroma-Context-Engine/design.md`), and `tasks.md`. Executing tasks without the requirements or design will lead to inaccurate implementations.    
- Review the task details in the task list.    
- If the requested task has sub-tasks, always start with the sub-tasks.    
- Focus on ONLY ONE task at a time. Do not implement functionality for other tasks.    
- Verify your implementation against all requirements specified in the task or its details.     
- It is VERY IMPORTANT to execute only one task at a time. After finishing a task, stop. Do not continue to the next task unless explicitly asked.
    

## Task Questions

The user may ask questions about tasks without wanting them executed. Do not automatically start implementation in such cases.  
For example, the user may ask what the next task is for a particular feature. In that scenario, just provide the information; do not begin executing the task.

## Task Execution Rules

- Introduce Hook rules: upon completing each task, annotate it and provide a recommendation for the next step.    
- Adhere to the "Docs as State" architectural principle.    
- Every source code file must include YAML frontmatter to track state.    
- Strictly follow the Testing Hook rules: write tests and run them immediately, ensuring a 100% pass rate.    
- After completing development work for a task, execute the Testing Hook rules.    
- After each task is completed, update its state in the YAML frontmatter.    
- Each task's YAML frontmatter MUST include the following fields:
    
    - `status`: Task status (Pending, In Progress, Completed, Accepted).        
    - `next_task`: Recommended next task.        
    - `documentation_status`: Documentation status (Pending, In Progress, Completed, Accepted).        
    - `documentation_next_task`: Recommended next documentation task.        
    - `testing_hook`: Testing hook rules (e.g., Forced Testing, Immediate Execution, 100% Pass Rate, Test-First, Regression Testing).        
- Each task's YAML frontmatter MUST include the `testing_hook` field, and tests must be executed immediately after implementation.    
- After tests complete, update the `testing_hook` status in the YAML frontmatter.    
- When `testing_hook` status is "Completed", before automatically proceeding to the next task, execute the git commit hook.    
- After the git commit hook finishes, update the `git_commit_hook` status in the YAML frontmatter.    
- When `git_commit_hook` status is "Completed", continue to the next task automatically.
    

## Testing Hook Rules (Important)

1. **Forced Testing**: Every implemented feature MUST have a corresponding test file.    
2. **Immediate Execution**: After writing tests, immediately run `pytest` to ensure they pass.    
3. **100% Pass Rate**: All tests MUST pass (no failures) before marking the task as completed.    
4. **Test-First**: For complex functionality, write tests before implementation.    
5. **Regression Testing**: When modifying existing code, ensure all related existing tests still pass.
    

## Git Commit Hook Rules

- Before each commit, verify the following conditions:
    - All tasks have `testing_hook` status set to "Completed".
    - All tasks have `documentation_status` set to "Completed".
- If conditions are not met, the commit is rejected with an error message.
- Commit messages MUST include the related task ID.
- Commit message format MUST follow:
    - `[TaskID] Task Title`
    - Example: `[TASK-123] Implement User Authentication Module`

---

## 專案概述

這是一個極簡的 Markdown 筆記編輯器，採用單一 HTML 檔案設計，無需後端服務。提供實時 Markdown 預覽、筆記管理、搜尋功能和標籤過濾等特色。

## 技術架構

- **前端框架**: 純 HTML5 + CSS3 + JavaScript (ES6+)
- **Markdown 解析**: Marked.js library
- **程式碼高亮**: Prism.js
- **圖示**: Lucide Icons
- **資料儲存**: LocalStorage (瀏覽器本地儲存)
- **檔案結構**: 單一檔案應用 (Single Page Application)

## 開發和執行

### 啟動應用
```bash
# 直接在瀏覽器中開啟檔案
open minimal-markdown-editor.html

# 或使用本地伺服器 (建議)
python -m http.server 8000
# 然後開啟 http://localhost:8000/minimal-markdown-editor.html
```

### 測試方式
由於是純前端應用，測試主要透過瀏覽器:
- 手動功能測試
- 瀏覽器開發者工具除錯
- 不同裝置和瀏覽器的相容性測試

## 核心功能架構

### 筆記管理系統
- `notes` 陣列：儲存所有筆記資料
- `generateId()`: 產生唯一筆記 ID
- `createNewNote()`: 建立新筆記
- `openEditor()`: 開啟編輯器
- `saveNote()`: 儲存筆記到 LocalStorage

### 編輯器核心功能
- **實時預覽**: `updatePreview()` 使用 Marked.js 解析 Markdown
- **工具列**: 提供格式化快捷按鈕 (`insertFormat()`, `insertHeading()` 等)
- **快速鍵支援**: `initKeyboardShortcuts()` 處理常用快速鍵
- **搜尋與取代**: `performSearch()`, `findNext()`, `findPrevious()`
- **編輯歷史**: `editHistory` 陣列實作 undo/redo 功能

### 使用者介面設計
- **響應式設計**: CSS Grid 和 Flexbox 配置
- **視覺效果**: CSS 動畫和 Intersection Observer
- **無障礙設計**: 語意化 HTML 和鍵盤導覽支援

## 檔案儲存機制

專案使用 LocalStorage 進行資料持久化：
- 筆記資料儲存在 `minimalMarkdownNotes` key
- `saveToLocalStorage()`: 儲存資料
- `autoSave()`: 自動儲存機制 (1 秒延遲)

## 重要設計模式

### 模組化 JavaScript
雖然是單一檔案，但功能按類別組織：
- 筆記管理 (CRUD 操作)
- 編輯器功能 (格式化、搜尋)
- UI 互動 (動畫、響應式)
- 儲存管理 (LocalStorage)

### 事件驅動架構
- DOM 事件處理
- Intersection Observer 處理滾動動畫
- 鍵盤快速鍵系統

## 開發注意事項

### CSS 設計系統
- 使用 CSS 變數定義顏色和轉場效果
- 極簡風格設計 (黑白配色)
- 流暢的動畫效果 (cubic-bezier 緩動函數)

### JavaScript 最佳實踐
- ES6+ 語法使用
- 事件委派和防抖處理
- 錯誤處理和邊界情況考量

### 瀏覽器相容性
- 現代瀏覽器支援 (ES6+)
- CSS Grid 和 Flexbox 支援
- LocalStorage API 相容性

## 開發備忘錄

- **強制每次命令**:
    - 強制每次 `cat CLAUDE.md` 並進行思考和確認當前專案狀態
