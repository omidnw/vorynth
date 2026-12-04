@echo off
rem Meridian Studio — Windows launcher. Double-click to start.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
	echo Node.js is not installed. Install it from https://nodejs.org and try again.
	pause
	exit /b 1
)
where ffmpeg >nul 2>nul
if errorlevel 1 (
	echo ffmpeg is not installed - it is needed for generating GIF/video.
	echo Install it and try again ^(https:^/^/ffmpeg.org^).
	pause
	exit /b 1
)
echo Starting the Meridian Studio... ^(close this window to stop^)
node server.mjs
pause