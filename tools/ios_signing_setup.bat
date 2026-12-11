@echo off
rem One More Step: iOS signing setup. Double-click this file.
rem It runs tools\ios_signing_setup.mjs (Node) in a window that stays open so you can read it.
rem Add --self-test after the file name in a terminal to run only the offline checks.
cd /d "%~dp0.."
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found on this PC. Install it from nodejs.org, then run this again.
  pause
  exit /b 1
)
node tools\ios_signing_setup.mjs %*
echo.
pause
