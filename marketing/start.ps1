# Meridian Studio — Windows PowerShell launcher.
Set-Location -Path $PSScriptRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
	Write-Host "Node.js is not installed. Install it from https://nodejs.org and try again."
	Read-Host "Press Enter to close..."
	exit 1
}
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
	Write-Host "ffmpeg is not installed - it is needed for generating GIF/video."
	Read-Host "Press Enter to close..."
	exit 1
}

Write-Host "Starting the Meridian Studio... (Ctrl+C to close)"
node server.mjs