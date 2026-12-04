#!/bin/bash
# Render an animated HTML/CSS infographic to GIF + MP4 + poster.
# Deterministic frames via paused WAAPI seek (capture.mjs) -> ffmpeg encode.
#
# Requires: Google Chrome, ffmpeg, node >= 22. No npm packages needed.
#
# Usage: ./render.sh <path-to-index.html> [--fps N] [--dur S] [--skip-probe]
# Env: GIF_W / GIF_H (GIF target size; keep the GIF <=15MB for X/Twitter)
#
# Output: <cwd>/dist/todays-loop.gif, todays-loop.mp4, poster.png
set -euo pipefail

HTML="${1:-index.html}"
if [[ "$HTML" != /* ]]; then HTML="$(pwd)/$HTML"; fi
URL="file://$HTML"
OUT_DIR="$(pwd)/dist"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PORT="${PORT:-9222}"
FPS=24
DUR=15
PROBE=1
GIF_W="${GIF_W:-1056}"
GIF_H="${GIF_H:-594}"

while [ $# -gt 0 ]; do
	case "$1" in
		--skip-probe) PROBE=0 ;;
		--fps) FPS=$2; shift ;;
		--dur) DUR=$2; shift ;;
	esac
	shift
done

mkdir -p "$OUT_DIR"
N_FRAMES=$((DUR * FPS))
FRAMES_DIR="$(mktemp -d /tmp/infographic-frames.XXXXXX)"

# ffmpeg loader workaround for broken homebrew installs: if the stock binary
# fails to load, point DYLD_LIBRARY_PATH at an older keg that still has the
# expected libx265. (This Mac's ffmpeg 8.1 wants libx265.215; x265 4.2 removed it.)
FFMPEG=ffmpeg
if ! ffmpeg -version >/dev/null 2>&1; then
	for keg in /opt/homebrew/Cellar/x265/*/lib; do
		if [ -f "$keg/libx265.215.dylib" ]; then
			FFMPEG="env DYLD_LIBRARY_PATH=$keg ffmpeg"
			break
		fi
	done
fi

cleanup() {
	kill "$CHROME_PID" 2>/dev/null || true
	rm -rf "$FRAMES_DIR" /tmp/infographic-chrome-profile
}
trap cleanup EXIT

# --- 1. headless Chrome (fresh profile so no stale-session artifacts) ---
rm -rf /tmp/infographic-chrome-profile
echo ">> launching headless Chrome on :$PORT"
"$CHROME" --headless=new \
	--remote-debugging-port=$PORT \
	--user-data-dir=/tmp/infographic-chrome-profile \
	--window-size=1920,1080 \
	--hide-scrollbars --force-color-profile=srgb \
	--disable-background-networking --disable-default-apps --disable-extensions --no-first-run \
	"$URL" &
CHROME_PID=$!

echo ">> waiting for debug port"
for i in $(seq 1 60); do
	curl -sf "http://127.0.0.1:$PORT/json/version" >/dev/null 2>&1 && break
	sleep 0.5
done

# --- 2. sanity probe (DOM state at key timestamps) ---
if [ "$PROBE" = "1" ]; then
	SELECTORS="${SELECTORS:-.k1,.k2,.k3}"
	echo ">> probe: DOM state at 2.0s / 6.5s / 12.0s / 14.2s ($SELECTORS)"
	(cd "$(dirname "$0")" && node capture.mjs probe "2.0,6.5,12.0,14.2" \
		--selectors "$SELECTORS" --out "$FRAMES_DIR/probe")
fi

# --- 3. full frame capture ---
echo ">> capturing ${N_FRAMES} frames (${FPS}fps x ${DUR}s)"
(cd "$(dirname "$0")" && node capture.mjs render "$FRAMES_DIR" --fps "$FPS" --dur "$DUR")

# --- 4. encode GIF (two-pass palette for quality) ---
echo ">> encoding GIF"
$FFMPEG -y -loglevel error -framerate "$FPS" -i "$FRAMES_DIR/frame-%04d.png" \
	-vf "fps=$FPS,scale=${GIF_W}:${GIF_H}:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff:max_colors=256[p];[b][p]paletteuse=dither=sierra2_4a" \
	"$OUT_DIR/todays-loop.gif"

# --- 5. encode MP4 (for LinkedIn native video) ---
echo ">> encoding MP4"
$FFMPEG -y -loglevel error -framerate "$FPS" -i "$FRAMES_DIR/frame-%04d.png" \
	-c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart \
	"$OUT_DIR/todays-loop.mp4"

# --- 6. poster frame (85% through = the "result" scene) ---
POSTER_IDX=$(printf "%04d" $(( DUR * FPS * 85 / 100 )))
cp "$FRAMES_DIR/frame-$POSTER_IDX.png" "$OUT_DIR/poster.png"
echo ">> poster copied from t=$(echo "$DUR * 0.85" | bc -l 2>/dev/null || echo 8.5)s"

echo "== done =="
ls -lh "$OUT_DIR/"
