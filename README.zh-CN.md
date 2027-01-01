[English](README.md) · **简体中文**

<img src="assets/AppIcon.png" width="96" alt="">

# 双通道 MP4 转换器

**v1.1.0** · [GitHub 仓库](https://github.com/JasonSean/dual-channel-mp4-converter) · [GitHub Release](https://github.com/JasonSean/dual-channel-mp4-converter/releases/tag/v1.1.0) · [GPL-3.0-only](LICENSE)

**双通道 MP4 转换器**是一款面向 UI 设计师、动效设计师和前端开发者的桌面工具，支持 macOS 和 Windows（Windows 版正在开发中）。

你可以将 After Effects 导出的 MOV（ProRes 4444 MOV）、WebM（如 Figma 导出的 VP9 Alpha WebM）或普通 MP4 批量转换为适合 WebGL 播放的带透明背景的 MP4 格式（双通道 H.264 MP4）。

默认情况下，转换器将每一帧的彩色画面（RGB）放在左半边，将表示透明度的灰度蒙版（Alpha）放在右半边。网页只需解码一个视频，就能通过 WebGL 着色器合成两部分，还原透明效果。例如，你可以把同一段花瓣飘落的动画叠加在不同的网页背景上，无需为每张背景图重新导出视频。

应用提供简体中文和英文界面，所有转换都在本机完成，素材无需上传。

## 下载应用

在苹果菜单  →「关于本机」查看芯片或处理器，选择对应的 ZIP。安装包已包含转码工具，无需另外安装 FFmpeg 或 Node.js。

| Mac 芯片 | 最低系统 | 下载 v1.1.0 |
| --- | --- | --- |
| Apple Silicon（M 系列） | macOS 14 | [下载 Apple Silicon 版](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.1.0/Dual-Channel-MP4-Converter-1.1.0-arm64.zip) |
| Intel | macOS 13 | [下载 Intel 版](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.1.0/Dual-Channel-MP4-Converter-1.1.0-x86_64.zip) |

**Windows 版本正在开发中，敬请期待！**

## 安装

1. 下载对应的 ZIP。可在「终端」输入 `shasum -a 256 `，将 ZIP 拖入窗口后回车，与 [SHA-256 校验值](https://github.com/JasonSean/dual-channel-mp4-converter/releases/download/v1.1.0/SHA256SUMS.txt) 中同名文件的记录核对。如果不一致，请勿打开。
2. 双击解压，把「双通道 MP4 转换器.app」拖入「应用程序」，再双击打开。
3. 这个版本采用本地临时签名，未经 Apple 公证。如果系统提示无法验证开发者，请先确认下载来源和校验值。仅在信任此应用时，前往「系统设置」→「隐私与安全性」→「仍要打开」，再确认打开。若系统提示恶意软件或文件损坏，请停止安装。[Apple 官方说明](https://support.apple.com/zh-cn/102445)

## 使用

1. 点「选择文件」，添加一个或多个 ProRes 4444 MOV、VP9 Alpha WebM 或普通 MP4。
2. 选择通道顺序、直通或预乘 Alpha、编码质量和音频选项。对没有透明通道的视频，可保持不透明、尝试黑底抠像或阻止转换。
3. 默认保存到源文件所在目录。可点「选择文件夹」更换位置，再点「开始转换」。输出文件名默认以 `-dual.mp4` 结尾。
4. 普通播放器会显示左右两幅画面，这是正常现象。要还原透明效果，请按下方示例在播放端合成。

## 更新

在应用菜单的「关于双通道 MP4 转换器」查看版本号，与 [最新发布版](https://github.com/JasonSean/dual-channel-mp4-converter/releases/latest) 比较。更新需手动完成。等待当前转换结束并退出应用，下载对应芯片的新版 ZIP，校验并解压后，将新应用拖入「应用程序」并选择「替换」。重新打开，再核对版本号。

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

编码使用 VideoToolbox、H.264 Main、`yuv420p` 和 MP4 faststart。保留音频时转为 AAC。视频宽度翻倍后需在设备编码能力以内。

## 从源码运行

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

完成上述构建后，在目标架构的 Mac 上运行对应命令。脚本会替换输出目录内的同名应用和 ZIP。应用采用本地临时签名，未经 Apple 公证。

| 本机芯片 | 命令 | 输出目录 |
| --- | --- | --- |
| Intel | `pnpm package:mac` | `dist/` |
| Apple Silicon | `bash scripts/package-mac.sh --arm64` | `dist/arm64/` |

如需替换图标，更新方形原图 `assets/AppIcon-source.png`，运行 `swift scripts/generate_icon.swift` 后重新打包。

## 许可

应用源码采用 [GNU GPL v3.0 only](LICENSE)。FFmpeg、libvpx、Electron、Chromium 和 Lucide 的许可信息见 [第三方声明](THIRD_PARTY_NOTICES.md)。
