@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set PORT=8123
echo.
echo   狂扁小模型 · 本地服务器
echo   地址: http://localhost:%PORT%/
echo   关闭本窗口即可停止服务器
echo.
start "" "http://localhost:%PORT%/"
python -m http.server %PORT%
if errorlevel 1 (
  echo.
  echo [失败] 启动本地服务器失败。请确认已安装 Python，或手动改用其他端口。
  pause
)