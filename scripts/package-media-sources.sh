#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
version="$(node -p "require('./package.json').version")"
name="Media-Sources-$version"
stage="$(mktemp -d /tmp/dual-sources.XXXXXXXX)"
trap 'rm -rf "$stage"' EXIT
mkdir -p "$stage/$name/vendor/sources" "$stage/$name/scripts" dist
for src in ffmpeg-7.1.1.tar.gz libvpx-1.14.1.tar.gz x264-31e19f9.tar.gz; do
  sum="$(awk -v name="$src" '$1 == "fetch" && $2 == name {print $4}' scripts/build-media-win.sh)"
  echo "$sum  vendor/sources/$src" | shasum -a 256 -c -
  cp "vendor/sources/$src" "$stage/$name/vendor/sources/"
done
cp scripts/build-media{,-win}.sh "$stage/$name/scripts/"
cp -R vendor/licenses "$stage/$name/vendor/"
cp THIRD_PARTY_NOTICES.md "$stage/$name/"
cat > "$stage/$name/README.md" <<'DOC'
# Media sources · 转码组件源码

FFmpeg 7.1.1, libvpx 1.14.1 and x264 31e19f9 are provided as unmodified source archives. The build scripts include URLs and checksums. Run on macOS with Xcode Command Line Tools.

本包包含未修改的 FFmpeg、libvpx 和 x264 源码。原始地址与校验值见构建脚本。在已安装 Xcode Command Line Tools 的 Mac 上执行对应命令。

- macOS native / 本机架构 — `bash scripts/build-media.sh`
- Apple silicon from Intel / Intel 交叉编译 — `TARGET_ARCH=arm64 bash scripts/build-media.sh`
- Windows x64 — `bash scripts/build-media-win.sh`

For Windows, put LLVM-MinGW UCRT 20261215 (bin) and NASM 2.16.03 on PATH before building. 编译 Windows 版本前请将 LLVM-MinGW UCRT 20261215 的 bin 目录和 NASM 2.16.03 加入 PATH。

[Application source and packaging instructions · 应用源码与打包说明](https://github.com/JasonSean/dual-channel-mp4-converter)
DOC
COPYFILE_DISABLE=1 tar -czf "dist/$name.tar.gz" -C "$stage" "$name"
