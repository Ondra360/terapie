@echo off
rem Editor webu: dvojklikem se otevre v prohlizeci.
chcp 65001 >nul
cd /d "%~dp0"
if not exist node_modules call npm install
node editor/server.mjs --otevrit
pause
