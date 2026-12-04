#!/bin/bash
# Meridian Studio — macOS launcher.
# Double-click this file (or run: bash start.command) to open the studio.
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
	echo "Node.js is not installed."
	echo "Install it from https://nodejs.org (LTS), then double-click start.command again."
	read -rp "Press Enter to close…"
	exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
	echo "ffmpeg is not installed — it is needed for generating GIF/video."
	echo "Install it:  brew install ffmpeg   (then run this again)"
	read -rp "Press Enter to close…"
	exit 1
fi

echo "Starting the Meridian Studio… (Ctrl+C to close)"
node server.mjs