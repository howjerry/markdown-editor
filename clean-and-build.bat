@echo off
echo 🧹 清理並重新建置...
echo.

cd /d "%~dp0"

echo 1️⃣ 關閉可能的相關進程...
taskkill /F /IM "Markdown Editor.exe" /T 2>nul
taskkill /F /IM "electron.exe" /T 2>nul
echo    等待進程完全終止...

echo 2️⃣ 清理建置目錄...
if exist dist (
    echo    正在清理 dist 目錄...
    rmdir /S /Q dist 2>nul
    if exist dist (
        echo    ⚠️  部分檔案無法刪除，嘗試強制清理...
        timeout /t 2 >nul
        rmdir /S /Q dist 2>nul
    )
)

echo 3️⃣ 建置前端...
npm run build:renderer
if %ERRORLEVEL% NEQ 0 (
    echo    ❌ 前端建置失敗
    pause
    exit /b %ERRORLEVEL%
)

echo 4️⃣ 建置 Windows 應用程式...
npm run build:win
if %ERRORLEVEL% NEQ 0 (
    echo    ❌ Windows 建置失敗
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo 🎉 建置完成！
echo.
echo 📍 應用程式位置: dist\win-unpacked\Markdown Editor.exe
echo.
echo 要立即啟動應用程式嗎？(Y/N)
choice /C YN /T 10 /D N /M "請選擇"
if %ERRORLEVEL%==1 (
    echo 🚀 啟動應用程式...
    start "" "dist\win-unpacked\Markdown Editor.exe"
)

echo.
echo 完成！
pause