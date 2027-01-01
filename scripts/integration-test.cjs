'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  makePlan,
  probeMedia,
  runConversion,
  validateOutput
} = require('../src/converter.cjs');

const root = path.resolve(__dirname, '..');
const bin = process.env.BIN_DIR || path.join(root, 'vendor', process.platform === 'win32' ? 'bin-win32-x64' : 'bin');
const ffmpeg = path.join(bin, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
const ffprobe = path.join(bin, process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');
const outputDirectory = path.join(root, 'work/integration-output');
const inputs = process.argv.slice(2);
if (!inputs.length) {
  console.error('Usage: node scripts/integration-test.cjs <video> [video...]');
  process.exit(1);
}
const fixtures = inputs
  .map(filePath => ({ filePath: path.resolve(filePath), sourceAlphaMode: 'automatic', noAlphaPolicy: 'opaque' }));

async function main() {
  for (const { filePath } of fixtures) {
    if (!fs.existsSync(filePath)) throw new Error(`找不到测试素材：${filePath}。请通过命令行传入素材路径。`);
  }
  fs.mkdirSync(outputDirectory, { recursive: true });
  for (const fixture of fixtures) {
    const metadata = await probeMedia(fixture.filePath, ffprobe);
    const plan = makePlan(
      { ...fixture, metadata },
      {
        layout: 'color-left',
        outputAlphaMode: 'straight',
        noAlphaPolicy: fixture.noAlphaPolicy,
        quality: 'balanced',
        preserveAudio: true,
        outputDirectory
      }
    );
    let lastProgress = -1;
    const execution = runConversion(plan, ffmpeg, {
      onProgress(progress) {
        const rounded = Math.floor(progress * 10) * 10;
        if (rounded !== lastProgress) {
          lastProgress = rounded;
          process.stdout.write(`${path.basename(fixture.filePath)} ${rounded}%\n`);
        }
      }
    });
    await execution.promise;
    const output = await validateOutput(plan.destinationPath, plan, ffprobe);
    process.stdout.write(JSON.stringify({
      input: path.basename(fixture.filePath),
      output: path.basename(plan.destinationPath),
      codec: output.codec,
      pixelFormat: output.pixelFormat,
      width: output.width,
      height: output.height,
      duration: output.duration,
      frameRate: output.frameRate,
      audio: output.hasAudio
    }) + '\n');
  }
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
