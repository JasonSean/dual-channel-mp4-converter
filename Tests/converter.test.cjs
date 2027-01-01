'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {
  buildFFmpegArgs,
  buildFilterGraph,
  metadataFromProbe,
  normalizeOptions,
  outputDimensions,
  parseRate,
  targetBitrate
} = require('../src/converter.cjs');

const proresMetadata = {
  codec: 'prores',
  width: 1080,
  height: 2334,
  frameRate: 60,
  duration: 6.6,
  hasAlpha: true,
  hasAudio: true,
  automaticAlphaMode: 'premultiplied'
};

const webmMetadata = {
  codec: 'vp9',
  width: 590,
  height: 738,
  frameRate: 30,
  duration: 4.033,
  hasAlpha: true,
  hasAudio: false,
  automaticAlphaMode: 'straight'
};

function plan(metadata, overrides = {}) {
  return {
    sourcePath: '/tmp/input.mov',
    destinationPath: '/tmp/output.mp4',
    metadata,
    sourceAlphaMode: 'automatic',
    options: { ...normalizeOptions(), ...overrides }
  };
}

test('parses rational frame rates', () => {
  assert.equal(parseRate('60/1'), 60);
  assert.equal(parseRate('30000/1001').toFixed(3), '29.970');
  assert.equal(parseRate('0/0'), 0);
});

test('detects ProRes and VP9 alpha metadata', () => {
  const root = {
    streams: [{
      codec_type: 'video', codec_name: 'vp9', width: 590, height: 738,
      pix_fmt: 'yuv420p', avg_frame_rate: '30/1', tags: { alpha_mode: '1' }
    }],
    format: { duration: '4.033', format_name: 'matroska,webm' }
  };
  const metadata = metadataFromProbe(root, '/tmp/sample.webm');
  assert.equal(metadata.hasAlpha, true);
  assert.equal(metadata.automaticAlphaMode, 'straight');
  assert.equal(metadata.fileName, 'sample.webm');
});

test('unpremultiplies ProRes when target output is straight alpha', () => {
  const graph = buildFilterGraph(plan(proresMetadata, { outputAlphaMode: 'straight' }));
  assert.match(graph, /unpremultiply=inplace=1/);
  assert.match(graph, /\[colorSource\]format=rgb24,setsar=1/);
  assert.match(graph, /\[alphaSource\]alphaextract,format=gray,setsar=1/);
  assert.match(graph, /\[color\]\[alpha\]hstack/);
});

test('premultiplies VP9 alpha when target output is premultiplied', () => {
  const graph = buildFilterGraph(plan(webmMetadata, { outputAlphaMode: 'premultiplied' }));
  assert.match(graph, /premultiply=inplace=1/);
});

test('generates an opaque alpha mask for ordinary MP4', () => {
  const metadata = { ...proresMetadata, codec: 'h264', hasAlpha: false, automaticAlphaMode: 'straight' };
  const graph = buildFilterGraph(plan(metadata, { noAlphaPolicy: 'opaque' }));
  assert.match(graph, /lut=y=255/);
  assert.match(graph, /alphaextract/);
  assert.doesNotMatch(graph, /scale=w=/);
});

test('doubles source width while packing full-size channels', () => {
  assert.deepEqual(outputDimensions(proresMetadata), { width: 2160, height: 2334 });
  assert.deepEqual(outputDimensions({ ...webmMetadata, width: 591, height: 739 }), { width: 1182, height: 739 });
  assert.ok(targetBitrate(proresMetadata, 'high') >= 30_000_000);

  const alphaLeftGraph = buildFilterGraph(plan(webmMetadata, { layout: 'alpha-left' }));
  assert.doesNotMatch(alphaLeftGraph, /scale=w=/);
  assert.match(alphaLeftGraph, /\[alpha\]\[color\]hstack/);

  const args = buildFFmpegArgs(plan(webmMetadata, { preserveAudio: true }), 'darwin');
  assert.ok(args.indexOf('libvpx-vp9') < args.indexOf('-i'));
  assert.ok(args.includes('h264_videotoolbox'));
  assert.ok(args.includes('yuv420p'));
  assert.ok(args.includes('+faststart'));
  assert.equal(path.basename(args.at(-1)), 'output.mp4');
});

test('Windows uses the same channel graph and a CPU encoder at all three quality levels', () => {
  for (const [quality, crf] of [['balanced', '21'], ['high', '17'], ['maximum', '14']]) {
    const job = plan(proresMetadata, { quality, layout: 'alpha-left' });
    const win = buildFFmpegArgs(job, 'win32');
    const mac = buildFFmpegArgs(job, 'darwin');
    assert.equal(win[win.indexOf('-filter_complex') + 1], mac[mac.indexOf('-filter_complex') + 1]);
    assert.equal(win[win.indexOf('-crf') + 1], crf);
    assert.ok(!win.includes('h264_videotoolbox'));
    for (const option of ['libx264', 'main', 'aac', 'yuv420p', '+faststart']) assert.ok(win.includes(option));
  }
});

test('Windows handles spaces, Unicode, VP9 alpha and disabled audio', () => {
  const job = plan(webmMetadata, { preserveAudio: false, outputAlphaMode: 'premultiplied' });
  job.sourcePath = String.raw`C:\测试 素材\示例 & 1.webm`;
  const args = buildFFmpegArgs(job, 'win32');
  assert.equal(args[args.indexOf('-i') + 1], job.sourcePath);
  assert.ok(args.includes('libvpx-vp9'));
  assert.ok(args.includes('-an'));
  assert.ok(args.includes('libx264'));
  assert.throws(() => buildFFmpegArgs(plan({ ...webmMetadata, hasAlpha: false }, {noAlphaPolicy:'reject'}), 'win32'), /Alpha/);
});
