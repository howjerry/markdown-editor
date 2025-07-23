@echo off
echo 🧹 開始完整清理專案...
echo.

cd /d "%~dp0"

echo 1️⃣ 關閉可能的相關進程...
taskkill /F /IM "Markdown Editor.exe" /T 2>nul
taskkill /F /IM "electron.exe" /T 2>nul
timeout /t 2 >nul

echo 2️⃣ 清理建置檔案...
if exist dist rmdir /S /Q dist 2>nul
if exist .build-cache rmdir /S /Q .build-cache 2>nul
echo    ✅ 建置檔案已清理

echo 3️⃣ 清理 npm 快取...
npm cache clean --force
echo    ✅ npm 快取已清理

echo 4️⃣ 清理 node_modules...
if exist node_modules (
    echo    正在清理 node_modules... 
    rmdir /S /Q node_modules 2>nul
    timeout /t 1 >nul
    if exist node_modules (
        echo    ⚠️ 部分檔案無法刪除，嘗試強制清理...
        rd /s /q node_modules 2>nul
    )
)
echo    ✅ node_modules 已清理

echo 5️⃣ 清理其他暫存檔案...
if exist package-lock.json del package-lock.json
if exist .dependency-fix-report.json del .dependency-fix-report.json
echo    ✅ 暫存檔案已清理

echo.
echo 🎉 清理完成！現在可以重新安裝依賴...
echo.
echo 執行以下命令重新開始：
echo    npm install
echo    npm run build
echo.
pause