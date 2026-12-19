@echo off
chcp 936 >nul
title 映数大屏 . Spring Boot
cd /d %~dp0server-java

set "JAVA_EXE=D:\jdk\bin\java.exe"
if not exist "%JAVA_EXE%" set "JAVA_EXE=java"
set "JAR=target\yingshu-dash.jar"
set "MVN=D:\maven\apache-maven-3.9.9\bin\mvn.cmd"

netstat -ano | findstr ":8000" | findstr LISTENING >nul
if not errorlevel 1 goto open

if not exist "%JAR%" (
  echo [1/2] 还没打包，先用 Maven 打 jar，第一次要下依赖，等几分钟
  call "%MVN%" -q -DskipTests clean package
  if not exist "%JAR%" goto fail
)

echo [2/2] 启动 Spring Boot 后端 ...
start "映数大屏后端" "%JAVA_EXE%" -jar "%JAR%"

:open
echo 等待后端就绪 ...
ping -n 9 127.0.0.1 >nul
start "" "http://127.0.0.1:8000"
exit /b 0

:fail
echo.
echo 打包失败，看上面的报错信息
pause
exit /b 1