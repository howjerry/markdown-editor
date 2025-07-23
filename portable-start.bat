@echo off
title Markdown Editor - Portable Version
echo ============================================
echo    Markdown Editor - 極簡筆記編輯器
echo ============================================
echo.
echo 正在啟動 Portable 版本...
echo.

REM 檢查 Node.js 是否安裝
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 錯誤: 未找到 Node.js
    echo.
    echo 請先安裝 Node.js: https://nodejs.org/
    echo 或使用已建置的 exe 版本
    pause
    exit /b 1
)

REM 檢查依賴是否安裝
if not exist "node_modules" (
    echo ⚠️  未找到 node_modules，正在安裝依賴...
    npm install
    if errorlevel 1 (
        echo ❌ 依賴安裝失敗
        pause
        exit /b 1
    )
)

echo ✅ 環境檢查完成
echo.
echo 🚀 正在啟動應用程式...
echo.
echo 提示:
echo - 按 Ctrl+Shift+I 開啟開發者工具
echo - 按 Ctrl+Shift+L 開啟日誌檢視器
echo - 關閉此視窗將停止應用程式
echo.

REM 設定環境變數
set NODE_ENV=production

REM 直接運行 Electron
.\node_modules\.bin\electron.cmd .

echo.
echo 應用程式已關閉
pause