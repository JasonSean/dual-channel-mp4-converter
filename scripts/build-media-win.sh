#!/bin/bash
# Cross-compile portable x64 Windows tools on a Mac with LLVM-MinGW and NASM.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
target=x86_64-w64-mingw32
for tool in "$target-gcc" "$target-ar" nasm; do command -v "$tool" >/dev/null || { echo "Missing $tool" >&2; exit 1; }; done
stage="$(mktemp -d /tmp/dual-win.XXXXXXXX)"
trap 'rm -rf "$stage"' EXIT
cd "$stage"
jobs="${JOBS:-$(sysctl -n hw.ncpu)}"
prefix="$stage/prefix"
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
fetch x264-31e19f9.tar.gz https://codeload.github.com/mirror/x264/tar.gz/31e19f92f00c7003fa115047ce50978bc98c3a0d d053c9d86988d6bc78237ca5205865c5ddf99c98ef4cd9927eec8f6d388f6dd9

cd x264-*/
./configure --host="$target" --cross-prefix="$target-" --enable-static --disable-cli \
  --disable-opencl --bit-depth=8 --prefix="$prefix"
make -j"$jobs" install
cd ../libvpx-1.14.1
CROSS="$target-" ./configure --target=x86_64-win64-gcc --as=nasm --disable-examples \
  --disable-tools --disable-docs --disable-unit-tests --disable-vp8 --disable-vp9-encoder --prefix="$prefix"
make -j"$jobs" install

cd ../FFmpeg-n7.1.1
# Only expose the two static libraries built above to configure, never host libraries.
cat > pkg-win <<'PKG'
#!/bin/sh
if [ "$1" = --version ]; then echo "local"; exit 0; fi
case " $* " in
  *" x264 "*) lib=-lx264 ;;
  *" vpx "*) lib="-lvpx -lpthread" ;;
  *) exit 1 ;;
esac
case "$1" in
  --exists) exit 0 ;;
  --cflags) echo -I../prefix/include ;;
  --libs) echo "-L../prefix/lib $lib" ;;
  --variable=includedir) echo ../prefix/include ;;
  *) exit 1 ;;
esac
PKG
chmod +x pkg-win
./configure --enable-cross-compile --arch=x86_64 --target-os=mingw32 --cross-prefix="$target-" \
  --cc="clang --target=$target" --cxx="clang++ --target=$target" --extra-ldflags=-static --disable-pthreads --enable-w32threads --pkg-config=./pkg-win --disable-debug --disable-doc --disable-autodetect --disable-network \
  --enable-gpl --enable-libx264 --enable-libvpx --disable-everything --disable-ffplay \
  --enable-protocol=file,pipe --enable-demuxer=mov,matroska --enable-muxer=mp4 \
  --enable-parser=h264,hevc,vp8,vp9,av1,aac,opus,mpegaudio,mpeg4video,ac3,vorbis \
  --enable-decoder=prores,qtrle,png,rawvideo,h264,hevc,mjpeg,mpeg4,vp8,vp9,libvpx_vp9,aac,alac,mp3,mp3float,opus,vorbis,flac,ac3,eac3,pcm_* \
  --enable-encoder=libx264,aac --enable-bsf=aac_adtstoasc \
  --enable-filter=format,aformat,scale,aresample,setsar,split,alphaextract,lut,hstack,colorkey,unpremultiply,premultiply,transpose,hflip,vflip,rotate,trim,atrim,null,anull,fps,buffer,abuffer,buffersink,abuffersink
make -j"$jobs" ffmpeg.exe ffprobe.exe
dest="${BIN_DIR:-$root/vendor/bin-win32-x64}"
mkdir -p "$dest"
for tool in ffmpeg.exe ffprobe.exe; do
  "$target-strip" "$tool"
  file "$tool" | grep 'PE32+.*x86-64'
  install -m 755 "$tool" "$dest/"
done
