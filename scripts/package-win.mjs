import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { unzipSync, zipSync } from 'fflate';
import { NtExecutable, NtExecutableResource, Resource, Data } from 'resedit';

const require = createRequire(import.meta.url);
const { version, author } = require('../package.json');
const runtime = require('electron/package.json').version;
const root = path.resolve(import.meta.dirname, '..');
process.chdir(root);
const name = 'Dual Channel MP4 Converter';
const archive = 'electron-v' + runtime + '-win32-x64.zip';
const cached = path.join('vendor', archive);
const out = path.resolve(process.env.DIST_DIR || 'dist/win32-x64');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const read = file => fs.readFileSync(file);
const binary = file => read(path.join('vendor/bin-win32-x64', file));

function verifyX64(bytes, label) {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const pe = data.readUInt32LE(0x3c);
  if (data.toString('ascii', 0, 2) !== 'MZ' || data.readUInt32LE(pe) !== 0x4550 ||
      data.readUInt16LE(pe + 4) !== 0x8664 || data.readUInt16LE(pe + 24) !== 0x20b) {
    throw new Error('Expected Windows x64 executable for ' + label);
  }
}

function customize(bytes) {
  const exe = NtExecutable.from(bytes, { ignoreCert: true });
  const resources = NtExecutableResource.from(exe);
  const { entries } = resources;
  const icons = [16, 32, 64, 128, 256].map(size => {
    const filename = size === 64 ? 'icon_32x32@2x' : 'icon_' + size + 'x' + size;
    return Data.RawIconItem.from(read('assets/AppIcon.iconset/' + filename + '.png'), size, size, 32);
  });
  const groups = Resource.IconGroupEntry.fromEntries(entries);
  const versions = Resource.VersionInfo.fromEntries(entries);
  if (!groups.length || !versions.length) throw new Error('Missing Electron resources');
  for (const group of groups) {
    Resource.IconGroupEntry.replaceIconsForResource(entries, group.id, group.lang, icons);
  }
  for (const info of versions) {
    info.setFileVersion(version);
    info.setProductVersion(version);
    for (const language of info.getAllLanguagesForStringValues()) {
      info.setStringValues(language, {
        ProductName: name, FileDescription: name, CompanyName: author,
        FileVersion: version, ProductVersion: version, InternalName: name,
        OriginalFilename: name + '.exe', LegalCopyright: 'Copyright ' + author
      });
    }
    info.outputToResourceEntries(entries);
  }
  resources.outputResource(exe);
  return new Uint8Array(exe.generate());
}

const ffmpeg = binary('ffmpeg.exe');
const ffprobe = binary('ffprobe.exe');
verifyX64(ffmpeg, 'ffmpeg');
verifyX64(ffprobe, 'ffprobe');
if (!fs.existsSync(cached)) {
  execFileSync('curl', ['--retry', '3', '-fsSL',
    'https://github.com/electron/electron/releases/download/v' + runtime + '/' + archive,
    '-o', cached], { stdio: 'inherit' });
}
const bytes = read(cached);
if (sha256(bytes) !== require('electron/checksums.json')[archive]) {
  throw new Error('Electron checksum mismatch. Check or remove ' + cached);
}
const files = unzipSync(bytes, { filter: entry => !entry.name.endsWith('/') });
files[name + '.exe'] = customize(files['electron.exe']);
delete files['electron.exe'];
delete files['resources/default_app.asar'];
verifyX64(files[name + '.exe'], name);
for (const file of ['package.json', 'src/main.cjs', 'src/preload.cjs', 'src/converter.cjs',
  'src/renderer/index.html', 'src/renderer/app.js', 'src/renderer/styles.css',
  'assets/AppIcon.png', 'node_modules/lucide/dist/umd/lucide.js']) {
  files['resources/app/' + file] = read(file);
}
files['resources/bin/ffmpeg.exe'] = ffmpeg;
files['resources/bin/ffprobe.exe'] = ffprobe;
files['resources/THIRD_PARTY_NOTICES.md'] = read('THIRD_PARTY_NOTICES.md');
files['resources/licenses/GPL-3.0.txt'] = read('LICENSE');
files['resources/licenses/lucide.LICENSE'] = read('node_modules/lucide/LICENSE');
for (const file of ['ffmpeg.LICENSE', 'libvpx.LICENSE', 'x264.COPYING', 'COPYING.winpthreads.txt', 'COPYING.MinGW-w64-runtime.txt', 'COPYING.LGPLv2.1']) {
  files['resources/licenses/' + file] = read('vendor/licenses/' + file);
}
fs.mkdirSync(out, { recursive: true });
const zip = path.join(out, 'Dual-Channel-MP4-Converter-' + version + '-win32-x64.zip');
fs.writeFileSync(zip, zipSync({ [name]: files }, { level: 6 }));
console.log(zip);
