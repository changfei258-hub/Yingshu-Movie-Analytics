@echo off
set "CODE=D:\Microsoft VS Code\Code.exe"
if not exist "%CODE%" (
  echo 没找到 VS Code，已改为打开资源管理器。
  start "" "%~dp0"
  exit /b
)
start "" "%CODE%" "%~dp0"
exit /b