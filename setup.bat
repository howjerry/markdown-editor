@echo off
:: Windows 批次檔案 - 快速建置 Markdown Editor
:: 使用方法: setup.bat [選項]
:: 選項: --win, --mac, --linux, --all

setlocal enabledelayedexpansion

:: 設定顏色
set "RED=[31m"
set "GREEN=[32m"
set "YELLOW=[33m"
set "BLUE=[34m"
set "CYAN=[36m"
set "RESET=[0m"

echo.
echo %CYAN%╔══════════════════════════════════════════════════════════╗%RESET%
echo %CYAN%║                  Markdown Editor 快速安裝                 ║%RESET%
echo %CYAN%║                      Windows 版本                         ║%RESET%
echo %CYAN%╚══════════════════════════════════════════════════════════╝%RESET%
echo.

:: 檢查 Node.js
echo %BLUE%[檢查] 檢查 Node.js...%RESET%
node --version >nul 2>&1
if errorlevel 1 (
    echo %RED%✗ Node.js 未安裝或無法執行%RESET%
    echo   請從 https://nodejs.org/ 下載並安裝 Node.js
    pause
    exit /b 1
) else (
    for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
    echo %GREEN%✓ Node.js !NODE_VERSION!%RESET%
)

:: 檢查 npm
echo %BLUE%[檢查] 檢查 npm...%RESET%
npm --version >nul 2>&1
if errorlevel 1 (
    echo %RED%✗ npm 未安裝或無法執行%RESET%
    pause
    exit /b 1
) else (
    for /f "tokens=*" %%i in ('npm --version') do set NPM_VERSION=%%i
    echo %GREEN%✓ npm !NPM_VERSION!%RESET%
)

:: 檢查 Python (可選)
echo %BLUE%[檢查] 檢查 Python...%RESET%
python --version >nul 2>&1
if errorlevel 1 (
    echo %YELLOW%⚠ Python 未安裝 (某些依賴可能需要)%RESET%
) else (
    for /f "tokens=*" %%i in ('python --version') do set PYTHON_VERSION=%%i
    echo %GREEN%✓ !PYTHON_VERSION!%RESET%
)

echo.

:: 執行 Node.js 安裝腳本
echo %BLUE%[執行] 啟動快速安裝腳本...%RESET%
echo.

node setup.js %*

if errorlevel 1 (
    echo.
    echo %RED%安裝失敗！%RESET%
    echo.
    pause
    exit /b 1
) else (
    echo.
    echo %GREEN%安裝成功完成！%RESET%
    echo.
)

:: 詢問是否開啟結果資料夾
set /p "OPEN_FOLDER=是否要開啟建置結果資料夾？(Y/N): "
if /i "!OPEN_FOLDER!"=="Y" (
    if exist "dist" (
        explorer dist
    ) else (
        echo %YELLOW%建置資料夾 'dist' 未找到%RESET%
    )
)

pause