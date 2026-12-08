@echo off
cd /d "%~dp0.."
where node >nul 2>nul || (echo Installer Node.js 22 ou 24 LTS. & pause & exit /b 1)
echo Khube v0.4.10 - Ouvre http://localhost:5173 dans Chrome ou Edge.
node scripts/serve.mjs
pause
