@echo off
echo 啟動 Markdown Editor...
echo.
cd /d "%~dp0"
if exist "dist\win-unpacked\Markdown Editor.exe" (
    echo 找到應用程式，正在啟動...
    start "" "dist\win-unpacked\Markdown Editor.exe"
    echo 應用程式已啟動！
) else (
    echo 錯誤：找不到應用程式檔案
    echo 請先執行 npm run build:win 建置應用程式
    pause
)