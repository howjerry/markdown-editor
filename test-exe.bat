@echo off
echo 正在檢測 Markdown Editor.exe 啟動問題...
echo.

echo 1. 檢查檔案存在性...
if exist "dist\win-unpacked\Markdown Editor.exe" (
    echo ✓ exe 檔案存在
) else (
    echo ✗ exe 檔案不存在
    goto :error
)

echo.
echo 2. 檢查檔案大小...
for %%A in ("dist\win-unpacked\Markdown Editor.exe") do echo 檔案大小: %%~zA bytes

echo.
echo 3. 嘗試啟動應用程式...
echo 啟動中，請等待...
cd "dist\win-unpacked"
start "" "Markdown Editor.exe"
echo.

echo 4. 等待 5 秒檢查程序...
timeout /t 5 /nobreak >nul

echo.
echo 5. 檢查是否有相關程序運行...
tasklist /fi "imagename eq Markdown Editor.exe" 2>nul | find /i "markdown" && (
    echo ✓ 應用程式已啟動
) || (
    echo ✗ 應用程式未啟動
    echo.
    echo 可能的問題:
    echo - Windows Defender 或防毒軟體攔截
    echo - 缺少 Visual C++ Redistributable
    echo - 程式權限問題
    echo - asar 封裝問題
    echo.
    echo 建議解決方案:
    echo 1. 以管理員身份運行
    echo 2. 暫時關閉防毒軟體
    echo 3. 檢查事件檢視器錯誤訊息
)

echo.
pause
goto :end

:error
echo 發生錯誤，請檢查檔案路徑
pause

:end