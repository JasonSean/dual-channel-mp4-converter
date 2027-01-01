# Third-party notices · 第三方声明

The [v1.2.0 media sources](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/Media-Sources-1.2.0.tar.gz) include the original archives, licenses and build scripts for both platforms. 两个平台的媒体组件源码、许可证和构建脚本随本版本一并提供。

## FFmpeg 7.1.1

- [FFmpeg](https://ffmpeg.org/) · [Source](https://github.com/FFmpeg/FFmpeg/tree/n7.1.1)
- macOS uses an LGPL 2.1+ build with VideoToolbox and no GPL or nonfree components.
- Windows uses a GPL 2+ build with libx264. The application invokes ffmpeg and ffprobe as separate command-line programs.
- See the licenses directory and the source archive for configuration and license texts.

## libvpx 1.14.1

Both builds include [libvpx](https://github.com/webmproject/libvpx/tree/v1.14.1) for VP9 alpha decoding under its BSD-style license.

## x264 (Windows only)

The Windows media tools use [x264](https://code.videolan.org/videolan/x264) for H.264 software encoding under GPL 2 or later. [Source revision 31e19f9](https://github.com/mirror/x264/tree/31e19f92f00c7003fa115047ce50978bc98c3a0d).

## Electron and Chromium

[Electron](https://www.electronjs.org/) is distributed under the MIT license and includes Chromium and Node.js. Electron and Chromium notices are in Contents/Resources/licenses on macOS and next to the executable on Windows.

## Lucide

[Lucide](https://lucide.dev/) icons are distributed under ISC and MIT terms. See licenses/lucide.LICENSE.
