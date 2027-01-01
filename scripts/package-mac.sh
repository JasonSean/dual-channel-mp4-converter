#!/bin/bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
if [[ "${1:-}" == "--arm64" ]]; then
  if [[ "$(uname -m)" == arm64 ]]; then
    ELECTRON_APP="${ELECTRON_APP:-$ROOT_DIR/node_modules/electron/dist/Electron.app}"
    BIN_DIR="${BIN_DIR:-$ROOT_DIR/vendor/bin}"
  fi
  ELECTRON_APP="${ELECTRON_APP:-$ROOT_DIR/node_modules/electron/dist-arm64/Electron.app}"
  BIN_DIR="${BIN_DIR:-$ROOT_DIR/vendor/bin-arm64}"
  DIST_DIR="${DIST_DIR:-$ROOT_DIR/dist/arm64}"
  MIN_MACOS="${MIN_MACOS:-14.0}"
elif [[ $# -gt 0 ]]; then
  echo "Usage: bash scripts/package-mac.sh [--arm64]" >&2
  exit 1
fi
ELECTRON_APP="${ELECTRON_APP:-$ROOT_DIR/node_modules/electron/dist/Electron.app}"
BIN_DIR="${BIN_DIR:-$ROOT_DIR/vendor/bin}"
DIST_DIR="${DIST_DIR:-$ROOT_DIR/dist}"
MIN_MACOS="${MIN_MACOS:-13.0}"
VERSION="$(cd "$ROOT_DIR" && node -p "require('./package.json').version")"
APP_NAME="双通道 MP4 转换器"
APP_DIR="$DIST_DIR/$APP_NAME.app"
APP_RESOURCES="$APP_DIR/Contents/Resources"
APP_PAYLOAD="$APP_RESOURCES/app"

# Keep the second architecture compressed between builds. Support the previous
# ELECTRON_APP override as well as --arm64.
if [[ ! -d "$ELECTRON_APP" && "$ELECTRON_APP" == "$ROOT_DIR/node_modules/electron/dist-arm64/Electron.app" ]]; then
  ARCHIVE="$ROOT_DIR/vendor/electron-33.4.11-darwin-arm64.zip"
  STAGE="$(mktemp -d "${TMPDIR:-/tmp}/dual-mp4-arm64.XXXXXXXX")"
  trap 'rm -rf -- "$STAGE"' EXIT
  ditto -xk "$ARCHIVE" "$STAGE"
  ELECTRON_APP="$STAGE/Electron.app"
fi

if [[ ! -d "$ELECTRON_APP" ]]; then
  echo "Electron.app not found. Run pnpm install first." >&2
  exit 1
fi

if [[ ! -f "$BIN_DIR/ffmpeg" || ! -f "$BIN_DIR/ffprobe" ]]; then
  echo "Bundled FFmpeg tools are missing." >&2
  exit 1
fi

APP_ARCH="$(lipo -archs "$ELECTRON_APP/Contents/MacOS/Electron")"
if [[ "${1:-}" == "--arm64" && "$APP_ARCH" != arm64 ]]; then
  echo "Expected arm64 Electron." >&2
  exit 1
fi
for tool in ffmpeg ffprobe; do
  lipo "$BIN_DIR/$tool" -verify_arch "$APP_ARCH"
  if LC_ALL=C grep -aEq '/Users/|/home/|/var/folders/' "$BIN_DIR/$tool"; then
    echo "Personal build path found in $tool. Rebuild with scripts/build-media.sh." >&2
    exit 1
  fi
  minimum="$(xcrun vtool -show-build "$BIN_DIR/$tool" | awk '/minos/{print $2; exit}')"
  if [[ -z "$minimum" ]] || ! awk -v found="$minimum" -v expected="$MIN_MACOS" 'BEGIN {exit !(found+0 <= expected+0)}'; then
    echo "Unexpected deployment target for $tool ($minimum), expected $MIN_MACOS or earlier." >&2
    exit 1
  fi
done

mkdir -p "$DIST_DIR"
rm -rf "$APP_DIR"
ditto "$ELECTRON_APP" "$APP_DIR"

mv "$APP_DIR/Contents/MacOS/Electron" "$APP_DIR/Contents/MacOS/$APP_NAME"
plutil -replace CFBundleExecutable -string "$APP_NAME" "$APP_DIR/Contents/Info.plist"
plutil -replace CFBundleIdentifier -string "com.local.dualchannelconverter" "$APP_DIR/Contents/Info.plist"
plutil -replace CFBundleName -string "$APP_NAME" "$APP_DIR/Contents/Info.plist"
plutil -replace CFBundleDisplayName -string "$APP_NAME" "$APP_DIR/Contents/Info.plist"
plutil -replace CFBundleShortVersionString -string "$VERSION" "$APP_DIR/Contents/Info.plist"
plutil -replace CFBundleVersion -string "10" "$APP_DIR/Contents/Info.plist"
plutil -replace CFBundleIconFile -string "AppIcon" "$APP_DIR/Contents/Info.plist"
plutil -replace LSMinimumSystemVersion -string "$MIN_MACOS" "$APP_DIR/Contents/Info.plist"
plutil -replace NSHighResolutionCapable -bool true "$APP_DIR/Contents/Info.plist"

rm -f "$APP_RESOURCES/default_app.asar"
mkdir -p "$APP_PAYLOAD/src/renderer" "$APP_PAYLOAD/node_modules/lucide/dist/umd" "$APP_RESOURCES/bin" "$APP_RESOURCES/licenses"
cp "$ROOT_DIR/package.json" "$APP_PAYLOAD/package.json"
cp "$ROOT_DIR/src/main.cjs" "$ROOT_DIR/src/preload.cjs" "$ROOT_DIR/src/converter.cjs" "$APP_PAYLOAD/src/"
cp "$ROOT_DIR/src/renderer/index.html" "$ROOT_DIR/src/renderer/styles.css" "$ROOT_DIR/src/renderer/app.js" "$APP_PAYLOAD/src/renderer/"
cp "$ROOT_DIR/node_modules/lucide/dist/umd/lucide.js" "$APP_PAYLOAD/node_modules/lucide/dist/umd/lucide.js"
cp "$BIN_DIR/ffmpeg" "$BIN_DIR/ffprobe" "$APP_RESOURCES/bin/"
chmod 755 "$APP_RESOURCES/bin/ffmpeg" "$APP_RESOURCES/bin/ffprobe"
# Executables in Resources are not signed by the app's recursive signature.
for tool in "$APP_RESOURCES/bin/ffmpeg" "$APP_RESOURCES/bin/ffprobe"; do
  if ! codesign --verify --strict "$tool" 2>/dev/null; then
    codesign --force --sign - "$tool"
  fi
  codesign --verify --strict "$tool"
done
cp "$ROOT_DIR/assets/AppIcon.icns" "$APP_RESOURCES/AppIcon.icns"
mkdir -p "$APP_PAYLOAD/assets"
cp "$ROOT_DIR/assets/AppIcon.png" "$APP_PAYLOAD/assets/AppIcon.png"
cp "$ROOT_DIR/THIRD_PARTY_NOTICES.md" "$APP_RESOURCES/THIRD_PARTY_NOTICES.md"
cp "$ROOT_DIR/vendor/licenses/ffmpeg.LICENSE" "$ROOT_DIR/vendor/licenses/COPYING.LGPLv2.1" "$ROOT_DIR/vendor/licenses/libvpx.LICENSE" "$APP_RESOURCES/licenses/"

cp "$ROOT_DIR/LICENSE" "$APP_RESOURCES/licenses/GPL-3.0.txt"
cp "$ROOT_DIR/node_modules/lucide/LICENSE" "$APP_RESOURCES/licenses/lucide.LICENSE"
cp "$(dirname "$ELECTRON_APP")/LICENSE" "$APP_RESOURCES/licenses/electron.LICENSE"
cp "$(dirname "$ELECTRON_APP")/LICENSES.chromium.html" "$APP_RESOURCES/licenses/"
chmod -R a+rX "$APP_PAYLOAD" "$APP_RESOURCES/licenses"
chmod a+r "$APP_RESOURCES/AppIcon.icns" "$APP_RESOURCES/THIRD_PARTY_NOTICES.md"
codesign --force --deep --sign - "$APP_DIR"
codesign --verify --deep --strict "$APP_DIR"

ZIP_PATH="$DIST_DIR/Dual-Channel-MP4-Converter-${VERSION}-${APP_ARCH}.zip"
rm -f "$ZIP_PATH"
ditto -c -k --norsrc --keepParent "$APP_DIR" "$ZIP_PATH"

echo "$APP_DIR"
echo "$ZIP_PATH"
