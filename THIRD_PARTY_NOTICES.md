# Third-party notices

This application processes media locally and bundles the following open-source components.

The [v1.1.0 media source archive](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.1.0/Media-Sources-1.1.0.tar.gz) includes both upstream source archives and the build script used for the macOS media tools.

## FFmpeg 7.1.1

FFmpeg is licensed primarily under the GNU Lesser General Public License 2.1 or later. The bundled build is configured without GPL or nonfree components and uses macOS VideoToolbox for H.264 encoding.

- Project: https://ffmpeg.org/
- Corresponding source: https://github.com/FFmpeg/FFmpeg/tree/n7.1.1
- License details: `licenses/ffmpeg.LICENSE` inside the application resources

## libvpx 1.14.1

libvpx is distributed under a BSD-style license. It is included to decode VP9 WebM files with Alpha.

- Project: https://chromium.googlesource.com/webm/libvpx/
- Corresponding source: https://github.com/webmproject/libvpx/tree/v1.14.1

## Electron and Chromium

Electron is distributed under the MIT license and includes Chromium and Node.js. The packaging script copies both license files to Contents/Resources/licenses.

- Project: https://www.electronjs.org/

## Lucide

Lucide icons are distributed under the ISC license.

- Project: https://lucide.dev/
