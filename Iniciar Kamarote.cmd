@echo off
chcp 65001 >nul
title Kamarote Luna
cd /d "%~dp0"
node --no-warnings ferramentas\iniciar.js
echo.
pause
