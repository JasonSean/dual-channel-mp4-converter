#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
stage="$(mktemp -d /tmp/dual-mp4.XXXXXXXX)"
trap 'rm -rf "$stage"' EXIT
cd "$stage"
fetch() {
  if [[ -f "$root/vendor/sources/$1" ]]; then
    cp "$root/vendor/sources/$1" "$1"
  else
    curl --retry 3 -fLsS "$2" -o "$1"
  fi
  echo "$3  $1" | shasum -a 256 -c -
  tar xzf "$1"
}
fetch libvpx-1.14.1.tar.gz https://codeload.github.com/webmproject/libvpx/tar.gz/refs/tags/v1.14.1 901747254d80a7937c933d03bd7c5d41e8e6c883e0665fadcb172542167c7977
fetch ffmpeg-7.1.1.tar.gz https://codeload.github.com/FFmpeg/FFmpeg/tar.gz/refs/tags/n7.1.1 f117507dc501f2a6c11f9241d8d0c3213846cfad91764361af37befd6b6c523d
jobs="${JOBS:-$(sysctl -n hw.ncpu)}"
target="${TARGET_ARCH:-$(uname -m)}"
flags=(--disable-x86asm)
case "$target" in
  arm64)
    export MACOSX_DEPLOYMENT_TARGET=14.0
    if [[ "$(uname -m)" != arm64 ]]; then
      export CC="clang -arch arm64" CXX="clang++ -arch arm64" LD="clang -arch arm64"
      flags=(--enable-cross-compile --arch=aarch64 --target-os=darwin --cc=clang --extra-cflags=-arch\ arm64 --extra-ldflags=-arch\ arm64 --disable-x86asm)
    fi ;;
  x86_64) export MACOSX_DEPLOYMENT_TARGET=13.0 ;;
  *) echo "Unsupported target: $target" >&2; exit 1 ;;
esac
cd libvpx-1.14.1
./configure --target=generic-gnu --disable-examples --disable-tools --disable-docs \
  --disable-unit-tests --disable-vp8 --disable-vp9-encoder --prefix="$stage/prefix"
make -j"$jobs" install
cd ../FFmpeg-n7.1.1
unset LD
./configure "${flags[@]}" --disable-doc --disable-debug --disable-autodetect \
  --enable-videotoolbox --enable-libvpx --extra-cflags="-I$stage/prefix/include" \
  --extra-ldflags="-L$stage/prefix/lib" --pkg-config=false
make -j"$jobs" ffmpeg ffprobe
dest="$root/vendor/bin"
if [[ "$target" == arm64 && "$(uname -m)" != arm64 ]]; then
  dest="$root/vendor/bin-arm64"
fi
dest="${BIN_DIR:-$dest}"
mkdir -p "$dest"
for tool in ffmpeg ffprobe; do
  lipo "$tool" -verify_arch "$target"
done
install -m 755 ffmpeg ffprobe "$dest/"
