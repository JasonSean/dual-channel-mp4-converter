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
jobs="$(sysctl -n hw.ncpu)"
cd libvpx-1.14.1
./configure --target=generic-gnu --disable-examples --disable-tools --disable-docs \
  --disable-unit-tests --disable-vp8 --disable-vp9-encoder --prefix="$stage/prefix"
make -j"$jobs" install
cd ../FFmpeg-n7.1.1
./configure --disable-x86asm --disable-doc --disable-debug --disable-autodetect \
  --enable-videotoolbox --enable-libvpx --extra-cflags="-I$stage/prefix/include" \
  --extra-ldflags="-L$stage/prefix/lib" --pkg-config=false
make -j"$jobs" ffmpeg ffprobe
dest="${BIN_DIR:-$root/vendor/bin}"
mkdir -p "$dest"
install -m 755 ffmpeg ffprobe "$dest/"
