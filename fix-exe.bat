@echo off
title 修復 Markdown Editor.exe
echo ============================================
echo         修復 Markdown Editor.exe
echo ============================================
echo.

echo 1. 檢查現有 exe 檔案...
if exist "dist\win-unpacked\Markdown Editor.exe" (
    echo ✅ 找到 exe 檔案
) else (
    echo ❌ 未找到 exe 檔案，需要重新建置
    pause
    exit /b 1
)

echo.
echo 2. 解除 asar 封裝...
if exist "dist\win-unpacked\resources\app" (
    echo ⚠️  app 目錄已存在，先刪除...
    rmdir /s /q "dist\win-unpacked\resources\app"
)

echo 正在解壓 app.asar...
.\node_modules\.bin\asar.cmd extract "dist\win-unpacked\resources\app.asar" "dist\win-unpacked\resources\app"
if errorlevel 1 (
    echo ❌ 解壓失敗
    pause
    exit /b 1
)

echo ✅ 解壓完成

echo.
echo 3. 複製 renderer 檔案...
if not exist "dist\win-unpacked\resources\app\src\renderer" (
    echo 創建 renderer 目錄...
    mkdir "dist\win-unpacked\resources\app\src\renderer"
)

echo 複製檔案...
xcopy /s /y "src\renderer\*" "dist\win-unpacked\resources\app\src\renderer\"
if errorlevel 1 (
    echo ❌ 複製失敗
    pause
    exit /b 1
)

echo ✅ 檔案複製完成

echo.
echo 4. 刪除原始 asar 檔案...
del "dist\win-unpacked\resources\app.asar"

echo.
echo 5. 測試修復後的 exe...
echo 正在啟動應用程式...
cd "dist\win-unpacked"
start "" "Markdown Editor.exe"

echo.
echo ✅ 修復完成！
echo.
echo 如果應用程式仍無法啟動，請檢查:
echo - Windows 防毒軟體設定
echo - Visual C++ Redistributable 是否安裝
echo - 事件檢視器中的錯誤訊息
echo.
pause