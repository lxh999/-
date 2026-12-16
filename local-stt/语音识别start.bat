@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Please run setup.bat first.
  pause
  exit /b 1
)
curl.exe -s -f -m 2 -o nul "http://127.0.0.1:8765/health" 2>nul
if not errorlevel 1 (
  echo Local service is already running on http://127.0.0.1:8765  - no need to start a second copy.
  echo Keep the existing window open. To restart it, close that window first.
  echo The service is ready: open the extension and start AI live subtitles.
  echo.
  pause
  exit /b 0
)
".venv\Scripts\python.exe" server.py %*
echo.
echo Local speech and translation service stopped.
pause
