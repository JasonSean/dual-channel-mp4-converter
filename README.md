**English** · [简体中文](README.zh-CN.md)

<img src="assets/AppIcon.png" width="96" alt="">

# Dual-Channel MP4 Converter

**v1.2.0** · [GitHub repository](https://github.com/JasonSean/dual-channel-mp4-converter) · [GitHub Release](https://github.com/JasonSean/dual-channel-mp4-converter/releases/tag/v1.2.0) · [GPL-3.0-only](LICENSE)

**Dual-Channel MP4 Converter** is a desktop app for UI designers, motion designers, and front-end developers. It’s designed for macOS and Windows.

You can batch-convert MOV files exported from After Effects (ProRes 4444 MOV), WebM files (such as VP9 Alpha WebM exported from Figma), or standard MP4 files into dual-channel H.264 MP4 videos that play with transparent backgrounds in WebGL.

By default, each frame holds the color image (RGB) on the left and a grayscale opacity mask (alpha) on the right. The browser decodes a single video, and a WebGL shader combines the two halves to restore transparency. For example, you can layer the same animation of falling petals over different page backgrounds without exporting a separate video for each one.

The interface is available in Simplified Chinese and English. All conversions run locally on your computer, so you never need to upload your files.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark-en.webp">
  <img src="docs/screenshots/home-light-en.webp" alt="Dual-Channel MP4 Converter on macOS with a video drop area and settings for channel layout, alpha and encoding quality" width="100%">
</picture>

## Download the app

Choose x64 on Windows. On Mac, check Apple menu  → **About This Mac** for your processor. All ZIPs include the media tools. You don't need to install FFmpeg or Node.js.

| Platform | OS | Download v1.2.0 |
| --- | --- | --- |
| Mac · Apple silicon (M series) | macOS 14+ | [Download for Apple silicon](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/Dual-Channel-MP4-Converter-1.2.0-arm64.zip) |
| Mac · Intel | macOS 13+ | [Download for Intel](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/Dual-Channel-MP4-Converter-1.2.0-x86_64.zip) |
| Windows · Intel / AMD x64 | Windows 10 / 11 | [Download Windows portable ZIP](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/Dual-Channel-MP4-Converter-1.2.0-win32-x64.zip) |

## Install

### Windows

1. Download the Windows ZIP. In PowerShell, open the download directory and run `Get-FileHash .\Dual-Channel-MP4-Converter-1.2.0-win32-x64.zip -Algorithm SHA256`. Compare the hash with [SHA256SUMS.txt](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/SHA256SUMS.txt).
2. Right-click the ZIP, choose **Extract All**, open the extracted folder and run **Dual Channel MP4 Converter.exe**. Keep all files together, including DLLs, `locales` and `resources`.
3. Windows may display an unknown publisher warning because this build is unsigned. Verify the download source and checksum. Stop if verification fails or a threat is detected.

### macOS

1. Download the ZIP for your Mac. To verify it, type `shasum -a 256 ` in Terminal, drag the ZIP into the window and press Return. Compare the result with the matching filename in [SHA256SUMS.txt](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/SHA256SUMS.txt). Stop if the values differ.
2. Double-click the ZIP, drag **双通道 MP4 转换器.app** into **Applications**, then open it.
3. This release is ad hoc signed and has not been notarized by Apple. If macOS cannot verify the developer, check the download source and checksum. Only if you trust the app, go to **System Settings → Privacy & Security → Open Anyway** and confirm. Stop if macOS reports malware or a damaged file. [Apple’s guide](https://support.apple.com/en-us/102445)

## Convert a video

Use the top-right controls to switch between Simplified Chinese and English and choose Light, Dark or System. The app remembers these choices locally. Click the version beside the app name to open About.

1. Click **Choose files** to add ProRes 4444 MOV, VP9 Alpha WebM or regular MP4 files.
2. Set the channel order, straight or premultiplied alpha, encoding quality and audio preference. For a video without alpha, keep it opaque, try black background removal or block conversion.
3. The app saves beside the source by default. Click **Choose folder** to change the destination, then **Start conversion**. Output filenames normally end in `-dual.mp4`.
4. Click the play icon on a completed item to preview transparency on a checkerboard, white or black. The folder icon reveals the file in File Explorer or Finder. A conventional player shows two images side by side. Use the sampling example below to restore transparency.

| Batch conversion queue | Transparency preview |
| :---: | :---: |
| [![Five completed MOV, WebM and MP4 conversions](docs/screenshots/queue-en.webp)](docs/screenshots/queue-en.webp) | [![Pink blossoms and petals over a checkerboard showing transparent areas](docs/screenshots/preview-en.webp)](docs/screenshots/preview-en.webp) |

## Update

Check the version next to the app name and compare it with the [latest release](https://github.com/JasonSean/dual-channel-mp4-converter/releases/latest). Updates are manual. Finish any active conversions, quit the app, download and verify the new ZIP for your platform. On Windows, extract to a new folder and run the new EXE. On Mac, drag the extracted app into **Applications** and choose **Replace**. Reopen and confirm the version.

## Restore transparency in WebGL

The default layout stores RGB on the left and a grayscale alpha mask on the right. White is opaque and black is transparent. A 720 × 1280 source becomes a 1440 × 1280 MP4. Display the result at 720 × 1280.

This GLSL example assumes straight alpha and the default channel order. Swap the sample coordinates for alpha on the left.

```glsl
vec4 sampleDualMP4(sampler2D video, vec2 uv) {
    vec2 left = vec2(uv.x * 0.5, uv.y);
    vec3 rgb = texture2D(video, left).rgb;
    float alpha = texture2D(video, left + vec2(0.5, 0.0)).r;
    return vec4(rgb, alpha);
}
```

macOS uses VideoToolbox and Windows uses the x264 software encoder. Speed and file size may differ. Both use H.264 Main, `yuv420p` and MP4 faststart. Audio is encoded as AAC when retained. The doubled width must fit the encoder’s limits.

## Run from source

### Windows x64

Install Node.js 22.19+ and pnpm 11. Use PowerShell for the commands below. Before starting the app, copy `ffmpeg.exe` and `ffprobe.exe` from `resources/bin/` in the extracted Windows release to `vendor/bin-win32-x64/` in the project.

```powershell
git clone https://github.com/JasonSean/dual-channel-mp4-converter.git
cd dual-channel-mp4-converter
pnpm install --frozen-lockfile
pnpm test
# Start after copying the two tools
pnpm dev
```

### macOS

Use macOS 13+ on Intel or 14+ on Apple silicon, Xcode Command Line Tools, Node.js 22+ and pnpm 11. Run a native shell and Node.js build for your Mac.

```bash
git clone https://github.com/JasonSean/dual-channel-mp4-converter.git
cd dual-channel-mp4-converter
pnpm install --frozen-lockfile
pnpm test
bash scripts/build-media.sh
pnpm dev
```

The build script downloads and verifies libvpx 1.14.1 and FFmpeg 7.1.1, compiles them and replaces the tools in `vendor/bin/`. For offline media builds, put `libvpx-1.14.1.tar.gz` and `ffmpeg-7.1.1.tar.gz` in `vendor/sources/`. Run `pnpm dev` for subsequent launches.

Unit tests only require Node.js. Integration tests require the media tools and one or more input files. Results go to `work/integration-output/`.

```bash
node scripts/integration-test.cjs sample.mov sample.webm sample.mp4
```

## Package

### Windows x64

With both EXEs in place, run `pnpm package:win` on Windows or macOS to create a portable ZIP in `dist/win32-x64/`. The script downloads and verifies Electron. For offline packaging, put `electron-v33.4.11-win32-x64.zip` in `vendor/`.

To build the Windows media tools from source on macOS, install Xcode Command Line Tools, put the [LLVM-MinGW](https://github.com/mstorsjo/llvm-mingw/releases/tag/20261215) UCRT bin directory and NASM 2.16.03 on PATH, then run `bash scripts/build-media-win.sh`. It verifies and compiles FFmpeg, libvpx and x264 into `vendor/bin-win32-x64/`.

### macOS

Run the command matching the build machine after completing the steps above. Packaging replaces the app and ZIP of the same name in the output directory.

| Build machine | Command | Output |
| --- | --- | --- |
| Mac · Intel | `pnpm package:mac` | `dist/` |
| Mac · Apple silicon | `bash scripts/package-mac.sh --arm64` | `dist/arm64/` |

To change the icon, replace the square PNG at `assets/AppIcon-source.png`, run `swift scripts/generate_icon.swift` and repackage.

## License

The application source is licensed under [GNU GPL v3.0 only](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for FFmpeg, libvpx, x264, Electron, Chromium and Lucide.
