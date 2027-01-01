'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

function parseRate(value) {
  if (!value) return 0;
  const [numerator, denominator] = String(value).split('/').map(Number);
  if (Number.isFinite(numerator) && Number.isFinite(denominator) && denominator !== 0) {
    return numerator / denominator;
  }
  return Number(value) || 0;
}

function hasAlphaPixelFormat(pixelFormat) {
  return ['yuva', 'rgba', 'argb', 'bgra', 'abgr', 'gbrap', 'ya']
    .some((value) => String(pixelFormat).toLowerCase().includes(value));
}

function metadataFromProbe(root, filePath) {
  const streams = Array.isArray(root.streams) ? root.streams : [];
  const video = streams.find((stream) => stream.codec_type === 'video');
  if (!video) throw new Error('未找到视频轨道。');
  const format = root.format || {};
  const tags = video.tags || {};
  const width = Number(video.width) || 0;
  const height = Number(video.height) || 0;
  const duration = Number(format.duration) || Number(video.duration) || 0;
  const frameRate = parseRate(video.avg_frame_rate) || parseRate(video.r_frame_rate);
  if (!width || !height || !duration || !frameRate) {
    throw new Error('无法读取视频尺寸、帧率或时长。');
  }
  const pixelFormat = video.pix_fmt || 'unknown';
  const alphaTag = String(tags.alpha_mode || tags.ALPHA_MODE || '') === '1';
  const hasAlpha = alphaTag || hasAlphaPixelFormat(pixelFormat);
  const codec = video.codec_name || 'unknown';

  return {
    filePath,
    fileName: path.basename(filePath),
    extension: path.extname(filePath).slice(1).toLowerCase(),
    codec,
    codecLongName: video.codec_long_name || '',
    profile: video.profile || '',
    container: format.format_name || '',
    pixelFormat,
    width,
    height,
    duration,
    frameRate,
    hasAlpha,
    alphaTag,
    hasAudio: streams.some((stream) => stream.codec_type === 'audio'),
    sourceBitrate: Number(format.bit_rate) || null,
    automaticAlphaMode: codec === 'prores' ? 'premultiplied' : 'straight'
  };
}

function runCapture(executable, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const stdout = [];
    const stderr = [];
    child.stdout.on('data', (chunk) => stdout.push(chunk));
    child.stderr.on('data', (chunk) => stderr.push(chunk));
    child.once('error', reject);
    child.once('close', (code) => {
      const output = Buffer.concat(stdout).toString('utf8');
      const error = Buffer.concat(stderr).toString('utf8');
      if (code === 0) resolve({ stdout: output, stderr: error });
      else reject(new Error(error.trim() || `进程退出码 ${code}`));
    });
  });
}

async function probeMedia(filePath, ffprobePath) {
  const { stdout } = await runCapture(ffprobePath, [
    '-v', 'error',
    '-show_streams',
    '-show_format',
    '-of', 'json',
    filePath
  ]);
  return metadataFromProbe(JSON.parse(stdout), filePath);
}

function normalizeOptions(options = {}) {
  return {
    layout: options.layout === 'alpha-left' ? 'alpha-left' : 'color-left',
    outputAlphaMode: options.outputAlphaMode === 'premultiplied' ? 'premultiplied' : 'straight',
    noAlphaPolicy: ['opaque', 'black-key', 'reject'].includes(options.noAlphaPolicy)
      ? options.noAlphaPolicy
      : 'opaque',
    quality: ['balanced', 'high', 'maximum'].includes(options.quality) ? options.quality : 'high',
    preserveAudio: options.preserveAudio !== false,
    outputDirectory: options.outputDirectory || null
  };
}

function resolveSourceAlphaMode(metadata, requestedMode) {
  if (requestedMode === 'straight' || requestedMode === 'premultiplied') return requestedMode;
  return metadata.automaticAlphaMode;
}

function buildFilterGraph(plan) {
  const { metadata, options } = plan;
  const colorFilter = '[colorSource]format=rgb24,setsar=1[color];';
  const alphaFilter = '[alphaSource]alphaextract,format=gray,setsar=1,format=rgb24[alpha];';
  const channels = options.layout === 'alpha-left' ? '[alpha][color]' : '[color][alpha]';
  // Explicit chroma conversion avoids corrupted rows in the Intel RGB24 fast path.
  const stack = channels + 'hstack=inputs=2,setsar=1,' +
    'scale=iw:ih:flags=accurate_rnd+full_chroma_int:out_color_matrix=bt709,format=yuv420p[out]';

  if (!metadata.hasAlpha && options.noAlphaPolicy === 'opaque') {
    return '[0:v]format=rgba,split=2[colorSource][alphaSource];' +
      colorFilter +
      '[alphaSource]alphaextract,format=gray,lut=y=255,setsar=1,format=rgb24[alpha];' +
      stack;
  }

  const sourceMode = metadata.hasAlpha
    ? resolveSourceAlphaMode(metadata, plan.sourceAlphaMode)
    : 'premultiplied';
  let preparation = metadata.hasAlpha
    ? '[0:v]format=gbrap'
    : '[0:v]format=rgba,colorkey=black:0.08:0.05,format=gbrap';

  if (sourceMode === 'premultiplied' && options.outputAlphaMode === 'straight') {
    preparation += ',unpremultiply=inplace=1';
  } else if (sourceMode === 'straight' && options.outputAlphaMode === 'premultiplied') {
    preparation += ',premultiply=inplace=1';
  }

  preparation += ',format=rgba,split=2[colorSource][alphaSource];';
  return preparation + colorFilter + alphaFilter + stack;
}

function outputDimensions(metadata) {
  return { width: metadata.width * 2, height: metadata.height };
}

function targetBitrate(metadata, quality) {
  const dimensions = outputDimensions(metadata);
  const configs = {
    balanced: { factor: 0.08, floor: 6_000_000 },
    high: { factor: 0.12, floor: 10_000_000 },
    maximum: { factor: 0.18, floor: 16_000_000 }
  };
  const config = configs[quality] || configs.high;
  const calculated = dimensions.width * dimensions.height * metadata.frameRate * config.factor;
  return Math.min(Math.max(Math.round(calculated), config.floor), 80_000_000);
}

function buildFFmpegArgs(plan, platform = process.platform) {
  const { metadata, options, sourcePath, destinationPath } = plan;
  if (!metadata.hasAlpha && options.noAlphaPolicy === 'reject') {
    throw new Error('该素材没有 Alpha，当前策略已设置为阻止转换。');
  }

  const args = ['-hide_banner', '-y'];
  if (metadata.codec === 'vp9' && metadata.hasAlpha) args.push('-c:v', 'libvpx-vp9');
  args.push('-i', sourcePath, '-filter_complex', buildFilterGraph(plan), '-map', '[out]');

  if (options.preserveAudio && metadata.hasAudio) {
    args.push('-map', '0:a?', '-c:a', 'aac', '-b:a', '192k', '-shortest');
  } else {
    args.push('-an');
  }

  if (platform === 'win32') {
    const crf = { balanced: '21', high: '17', maximum: '14' };
    args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', crf[options.quality]);
  } else {
    args.push('-c:v', 'h264_videotoolbox', '-b:v', String(targetBitrate(metadata, options.quality)));
  }
  args.push(
    '-profile:v', 'main',
    '-pix_fmt', 'yuv420p',
    '-tag:v', 'avc1',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-metadata', 'comment=Dual-channel MP4 generated locally',
    '-movflags', '+faststart',
    '-progress', 'pipe:1',
    '-nostats',
    destinationPath
  );
  return args;
}

function uniqueDestination(sourcePath, outputDirectory) {
  const directory = outputDirectory || path.dirname(sourcePath);
  const base = `${path.basename(sourcePath, path.extname(sourcePath))}-dual`;
  let candidate = path.join(directory, `${base}.mp4`);
  let suffix = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(directory, `${base}-${suffix}.mp4`);
    suffix += 1;
  }
  return candidate;
}

function makePlan(job, options) {
  const normalized = normalizeOptions(options);
  const destinationPath = uniqueDestination(job.filePath, normalized.outputDirectory);
  return {
    sourcePath: job.filePath,
    destinationPath,
    metadata: job.metadata,
    sourceAlphaMode: job.sourceAlphaMode || 'automatic',
    options: normalized
  };
}

function runConversion(plan, ffmpegPath, handlers = {}) {
  const args = buildFFmpegArgs(plan);
  const child = spawn(ffmpegPath, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let progressBuffer = '';
  let stderr = '';

  child.stdout.on('data', (chunk) => {
    progressBuffer += chunk.toString('utf8');
    const lines = progressBuffer.split(/\r?\n/);
    progressBuffer = lines.pop() || '';
    for (const line of lines) {
      const [key, value] = line.split('=', 2);
      if ((key === 'out_time_us' || key === 'out_time_ms') && Number(value)) {
        const progress = Math.min(Number(value) / 1_000_000 / plan.metadata.duration, 0.995);
        handlers.onProgress?.(Math.max(progress, 0));
      } else if (key === 'progress' && value === 'end') {
        handlers.onProgress?.(1);
      }
    }
  });

  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString('utf8');
    if (stderr.length > 48_000) stderr = stderr.slice(-48_000);
    handlers.onLog?.(stderr);
  });

  const promise = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => {
      if (code === 0) {
        handlers.onProgress?.(1);
        resolve(plan.destinationPath);
      } else {
        const detail = stderr.trim().split('\n').slice(-10).join('\n');
        const error = new Error(signal === 'SIGTERM' ? '转换已取消。' : detail || `FFmpeg 退出码 ${code}`);
        error.cancelled = signal === 'SIGTERM';
        reject(error);
      }
    });
  });
  return { child, promise, args };
}

async function validateOutput(outputPath, plan, ffprobePath) {
  const output = await probeMedia(outputPath, ffprobePath);
  const expected = outputDimensions(plan.metadata);
  if (output.codec !== 'h264') throw new Error('输出编码不是 H.264。');
  if (output.width !== expected.width || output.height !== expected.height) {
    throw new Error(`输出尺寸 ${output.width}×${output.height}，预期 ${expected.width}×${expected.height}。`);
  }
  if (output.pixelFormat !== 'yuv420p') throw new Error(`输出像素格式为 ${output.pixelFormat}，预期 yuv420p。`);
  const tolerance = Math.max(0.25, 2 / Math.max(plan.metadata.frameRate, 1));
  if (Math.abs(output.duration - plan.metadata.duration) > tolerance) {
    throw new Error(`输出时长 ${output.duration.toFixed(2)} 秒，预期 ${plan.metadata.duration.toFixed(2)} 秒。`);
  }
  return output;
}

module.exports = {
  buildFFmpegArgs,
  buildFilterGraph,
  hasAlphaPixelFormat,
  makePlan,
  metadataFromProbe,
  normalizeOptions,
  outputDimensions,
  parseRate,
  probeMedia,
  resolveSourceAlphaMode,
  runConversion,
  targetBitrate,
  uniqueDestination,
  validateOutput
};
