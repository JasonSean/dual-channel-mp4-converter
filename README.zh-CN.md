[English](README.md) · **简体中文**

<img src="assets/AppIcon.png" width="96" alt="">

# 双通道 MP4 转换器

**v1.2.0** · [GitHub 仓库](https://github.com/JasonSean/dual-channel-mp4-converter) · [GitHub Release](https://github.com/JasonSean/dual-channel-mp4-converter/releases/tag/v1.2.0) · [GPL-3.0-only](LICENSE)

**双通道 MP4 转换器**是一款面向 UI 设计师、动效设计师和前端开发者的桌面工具，支持 macOS 和 Windows。

你可以将 After Effects 导出的 MOV（ProRes 4444 MOV）、WebM（如 Figma 导出的 VP9 Alpha WebM）或普通 MP4 批量转换为适合 WebGL 播放的带透明背景的 MP4 格式（双通道 H.264 MP4）。

默认情况下，转换器将每一帧的彩色画面（RGB）放在左半边，将表示透明度的灰度蒙版（Alpha）放在右半边。网页只需解码一个视频，就能通过 WebGL 着色器合成两部分，还原透明效果。例如，你可以把同一段花瓣飘落的动画叠加在不同的网页背景上，无需为每张背景图重新导出视频。

应用提供简体中文和英文界面，所有转换都在本机完成，素材无需上传。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark-zh-CN.webp">
  <img src="docs/screenshots/home-light-zh-CN.webp" alt="双通道 MP4 转换器的 macOS 主界面，左侧可拖入视频，右侧可设置通道布局、透明度和编码质量" width="100%">
</picture>

## 下载应用

Windows 请选 x64 版。Mac 可在苹果菜单  →「关于本机」查看芯片或处理器。安装包已包含转码工具，无需另外安装 FFmpeg 或 Node.js。

| 平台 | 系统 | 下载 v1.2.0 |
| --- | --- | --- |
| Mac · Apple Silicon（M 系列） | macOS 14+ | [下载 Apple Silicon 版](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/Dual-Channel-MP4-Converter-1.2.0-arm64.zip) |
| Mac · Intel | macOS 13+ | [下载 Intel 版](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/Dual-Channel-MP4-Converter-1.2.0-x86_64.zip) |
| Windows · Intel / AMD x64 | Windows 10 / 11 | [下载 Windows 免安装版](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/Dual-Channel-MP4-Converter-1.2.0-win32-x64.zip) |

## 安装

### Windows

1. 下载 Windows ZIP，在下载目录打开 PowerShell，运行 `Get-FileHash .\Dual-Channel-MP4-Converter-1.2.0-win32-x64.zip -Algorithm SHA256`，与 [SHA-256 校验值](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/SHA256SUMS.txt) 核对。
2. 右键选择「全部解压」，打开解压后的文件夹，双击 **Dual Channel MP4 Converter.exe**。请保留同目录的 DLL、`locales` 和 `resources` 等文件。
3. 此版本未做 Windows 代码签名，系统可能提示发布者未知。请确认下载来源与校验值，校验失败或出现安全威胁警告时请停止运行。

### macOS

1. 下载对应的 ZIP。可在「终端」输入 `shasum -a 256 `，将 ZIP 拖入窗口后回车，与 [SHA-256 校验值](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.2.0/SHA256SUMS.txt) 中同名文件的记录核对。如果不一致，请勿打开。
2. 双击解压，把「双通道 MP4 转换器.app」拖入「应用程序」，再双击打开。
3. 这个版本采用本地临时签名，未经 Apple 公证。如果系统提示无法验证开发者，请先确认下载来源和校验值。仅在信任此应用时，前往「系统设置」→「隐私与安全性」→「仍要打开」，再确认打开。若系统提示恶意软件或文件损坏，请停止安装。[Apple 官方说明](https://support.apple.com/zh-cn/102445)

## 使用

右上角可切换简体中文和 English，并选择浅色、深色或跟随系统。应用会在本机记住这些设置。点击左上角应用名称旁的版本号即可打开「关于」。

1. 点「选择文件」，添加一个或多个 ProRes 4444 MOV、VP9 Alpha WebM 或普通 MP4。
2. 选择通道顺序、直通或预乘 Alpha、编码质量和音频选项。对没有透明通道的视频，可保持不透明、尝试黑底抠像或阻止转换。
3. 默认保存到源文件所在目录。可点「选择文件夹」更换位置，再点「开始转换」。输出文件名默认以 `-dual.mp4` 结尾。
4. 点击已完成项的播放图标，可在透明、白色或黑色背景下预览。文件夹图标可在文件资源管理器或 Finder 中定位输出文件。普通播放器会显示左右两幅画面，这是正常现象。要还原透明效果，请按下方示例在播放端合成。

| 批量转换队列 | 透明合成预览 |
| :---: | :---: |
| [![五个 MOV、WebM 和 MP4 文件均已转换完成](docs/screenshots/queue-zh-CN.webp)](docs/screenshots/queue-zh-CN.webp) | [![棋盘格背景上的花朵和花瓣，展示透明区域](docs/screenshots/preview-zh-CN.webp)](docs/screenshots/preview-zh-CN.webp) |

## 更新

在应用名称旁查看版本号，与 [最新发布版](https://github.com/JasonSean/dual-channel-mp4-converter/releases/latest) 比较。更新需手动完成。等待当前转换结束并退出应用，下载对应平台的新版 ZIP 并校验。Windows 请解压到新目录，运行其中的 EXE。Mac 请将解压后的应用拖入「应用程序」并选择「替换」。重新打开，再核对版本号。

## 播放端如何还原透明度

默认布局左侧为 RGB，右侧为灰度 Alpha，白色可见、黑色透明。例如 720 × 1280 的素材输出为 1440 × 1280，播放时仍以 720 × 1280 显示。

以下 GLSL 片段适用于默认布局和直通 Alpha。若选择 Alpha 在左，交换两处采样坐标。

```glsl
vec4 sampleDualMP4(sampler2D video, vec2 uv) {
    vec2 left = vec2(uv.x * 0.5, uv.y);
    vec3 rgb = texture2D(video, left).rgb;
    float alpha = texture2D(video, left + vec2(0.5, 0.0)).r;
    return vec4(rgb, alpha);
}
```

Mac 通过 VideoToolbox 编码，Windows 使用 x264 软件编码。两者的速度和文件大小可能不同，均输出 H.264 Main、`yuv420p` 和 MP4 faststart。保留音频时转为 AAC。视频宽度翻倍后需在设备编码能力以内。

## 从源码运行

### Windows x64

安装 Node.js 22.19+ 和 pnpm 11，在 PowerShell 运行下方命令。将本版 Windows ZIP 解压后，从 `resources/bin/` 复制 `ffmpeg.exe` 和 `ffprobe.exe` 到项目的 `vendor/bin-win32-x64/`，再启动应用。

```powershell
git clone https://github.com/JasonSean/dual-channel-mp4-converter.git
cd dual-channel-mp4-converter
pnpm install --frozen-lockfile
pnpm test
# 放入上述两个 EXE 后运行
pnpm dev
```

### macOS

需要 macOS（Intel 13+ 或 Apple Silicon 14+）、Xcode Command Line Tools、Node.js 22+ 和 pnpm 11。使用与芯片匹配的原生终端和 Node.js。

```bash
git clone https://github.com/JasonSean/dual-channel-mp4-converter.git
cd dual-channel-mp4-converter
pnpm install --frozen-lockfile
pnpm test
bash scripts/build-media.sh
pnpm dev
```

首次构建会下载并校验 libvpx 1.14.1 和 FFmpeg 7.1.1 源码，在本机编译后写入 `vendor/bin/`，替换其中同名工具。后续启动只需运行 `pnpm dev`。若已有这两个版本的源码归档，可将其放入 `vendor/sources/`，分别命名为 `libvpx-1.14.1.tar.gz` 和 `ffmpeg-7.1.1.tar.gz`。

单元测试只需 Node.js。集成测试需要上述转码工具和自备素材，可传入一个或多个文件，输出在 `work/integration-output/`。

```bash
node scripts/integration-test.cjs sample.mov sample.webm sample.mp4
```

## 打包

### Windows x64

在 Windows 或 macOS 上准备好上述两个 EXE 后执行 `pnpm package:win`，免安装 ZIP 输出到 `dist/win32-x64/`。脚本自动下载并校验对应版本的 Electron。也可把 `electron-v33.4.11-win32-x64.zip` 放入 `vendor/` 供离线打包使用。

若要自行编译 Windows 转码工具，请在 macOS 上安装 Xcode Command Line Tools，将 [LLVM-MinGW](https://github.com/mstorsjo/llvm-mingw/releases/tag/20261215) UCRT 的 bin 目录和 NASM 2.16.03 加入 PATH，然后执行 `bash scripts/build-media-win.sh`。脚本校验并编译 FFmpeg、libvpx 和 x264，输出到 `vendor/bin-win32-x64/`。

### macOS

完成上述构建后，在目标架构的 Mac 上运行对应命令。脚本会替换输出目录内的同名应用和 ZIP。应用采用本地临时签名，未经 Apple 公证。

| 本机芯片 | 命令 | 输出目录 |
| --- | --- | --- |
| Mac · Intel | `pnpm package:mac` | `dist/` |
| Mac · Apple Silicon | `bash scripts/package-mac.sh --arm64` | `dist/arm64/` |

如需替换图标，更新方形原图 `assets/AppIcon-source.png`，运行 `swift scripts/generate_icon.swift` 后重新打包。

## 许可

应用源码采用 [GNU GPL v3.0 only](LICENSE)。FFmpeg、libvpx、x264、Electron、Chromium 和 Lucide 的许可信息见 [第三方声明](THIRD_PARTY_NOTICES.md)。
