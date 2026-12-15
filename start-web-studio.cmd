@echo off
cd /d "%~dp0"
echo Dang khoi dong Boong Web Studio (http://localhost:3000)...
start "" "http://localhost:3000"
npm run dev
