<img src="assets/AppIcon.png" width="96" alt="">

# 双通道 MP4 转换器

**Dual-Channel MP4 Converter** · macOS · [GPL-3.0-only](LICENSE)

将透明动效转成 WebGL 可播放的 H.264 MP4。应用把彩色画面和透明度蒙版并排写入同一帧，播放端只需解码一个视频。支持批量转换和中英文界面，素材在本机处理。

## 使用

1. 添加 After Effects 导出的 ProRes 4444 MOV、Figma 导出的 VP9 Alpha WebM 或普通 MP4。
2. 选择通道顺序、直通或预乘 Alpha、编码质量和音频选项。普通视频可以保持不透明、尝试黑底抠像或阻止转换。
3. 选择输出目录并开始转换。默认文件名以 `-dual.mp4` 结尾。

## 播放端如何还原透明度

默认布局左侧为 RGB，右侧为灰度 Alpha，白色可见、黑色透明。例如 720 × 1280 的素材输出为 1440 × 1280，播放时仍以 720 × 1280 显示。普通播放器会看到两幅并排的画面。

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
