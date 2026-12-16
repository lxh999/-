@echo off
setlocal
cd /d "%~dp0"
set "PY=python"
where py >nul 2>nul
if not errorlevel 1 set "PY=py -3"

if not exist ".venv\Scripts\python.exe" (
  echo [1/3] Creating virtual environment .venv ...
  %PY% -m venv .venv
  if errorlevel 1 goto :fail
) else (
  echo [1/3] Virtual environment already exists.
)

echo [2/3] Installing local AI packages ^(sherpa-onnx, ctranslate2, sentencepiece, numpy^) ...
set "DEPS_OK="
if exist "wheels\*.whl" (
  echo Trying bundled offline wheels in wheels\ ...
  ".venv\Scripts\python.exe" -m pip install --no-index --find-links wheels -r requirements.txt --disable-pip-version-check
  if not errorlevel 1 set "DEPS_OK=1"
)
if not defined DEPS_OK (
  echo Bundled wheels not usable for this Python, installing online ...
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple --disable-pip-version-check
  if errorlevel 1 (
    echo Default index failed, retrying with pypi.org ...
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt --disable-pip-version-check
    if errorlevel 1 goto :fail
  )
)

echo [3/3] Checking local models ^(speech ~228 MB + translation ~622 MB^) ...
".venv\Scripts\python.exe" download_model.py
if errorlevel 1 goto :fail

echo.
echo Setup complete. Double-click start.bat to run the local speech and translation service.
pause
exit /b 0

:fail
echo.
echo Setup failed. Check the messages above and run setup.bat again.
pause
exit /b 1
