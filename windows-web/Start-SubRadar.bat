@echo off
title SubRadar - Local Web App
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-SubRadar.ps1"
pause
