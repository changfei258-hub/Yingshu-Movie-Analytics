@echo off
chcp 936 >nul
title 映数大屏 . 重新打包
cd /d %~dp0server-java
set "JAVA_HOME=D:\jdk"
echo 正在 mvn clean package ...
call "D:\maven\apache-maven-3.9.9\bin\mvn.cmd" clean package -DskipTests
echo.
echo 打包结束，产物：%~dp0server-java\target\yingshu-dash.jar
echo 改完代码记得重启「启动大屏-Java.bat」才会生效
pause