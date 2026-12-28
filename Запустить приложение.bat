@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Сборка и запуск Кэшбэк-Штурмана...
call npm.cmd run build:pages
echo Откройте в браузере: http://localhost:4173
start "" http://localhost:4173
call npx.cmd vite preview --mode pages --port 4173 --host
pause
