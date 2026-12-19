@echo off
setlocal enabledelayedexpansion
set /a CNT=0
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8000" ^| findstr "LISTENING"') do (
  taskkill /f /pid %%a >nul 2>&1
  set /a CNT+=1
)
if "!CNT!"=="0" (echo 8000 端口没有正在运行的大屏后端。) else (echo 已停止大屏后端，共 !CNT! 个进程。)
ping -n 4 127.0.0.1 >nul