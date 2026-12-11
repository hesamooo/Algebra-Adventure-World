@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  start "Algebra Adventure Server" /min cmd /c "py -m http.server 8000"
  timeout /t 2 /nobreak >nul
  start "" "http://localhost:8000"
  exit /b
)
where python >nul 2>nul
if %errorlevel%==0 (
  start "Algebra Adventure Server" /min cmd /c "python -m http.server 8000"
  timeout /t 2 /nobreak >nul
  start "" "http://localhost:8000"
  exit /b
)
start "" "%~dp0index.html"
pause
