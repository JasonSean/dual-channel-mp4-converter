'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, shell } = require('electron');
const {
  makePlan,
  probeMedia,
  runConversion,
  validateOutput
} = require('./converter.cjs');

const appIcon = path.join(__dirname, '..', 'assets', 'AppIcon.png');
const windows = process.platform === 'win32';
if (windows) app.setAppUserModelId('JasonSean.DualChannelMP4Converter');
let language = 'zh';
function t(zh, en) {
  return language === 'en' ? en : zh;
}

let mainWindow = null;
let activeProcess = null;
let cancellationRequested = false;
let queueRunning = false;

function hardwareLabel() {
  if (windows) return require('node:os').cpus()[0]?.model?.trim() || 'Windows x64';
  if (process.arch === 'arm64') return 'Apple Silicon';
  const readFlag = (key) => {
    try {
      return execFileSync('/usr/sbin/sysctl', ['-n', key], {
        encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore']
      }).trim() === '1';
    } catch {
      return false;
    }
  };
  if (readFlag('hw.optional.arm64') || readFlag('sysctl.proc_translated')) return 'Apple Silicon';
  return process.arch === 'x64' ? 'Intel' : t('未知', 'Unknown');
}

function showAbout() {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    icon: appIcon,
    title: t('关于双通道 MP4 转换器', 'About Dual-Channel MP4 Converter'),
    message: t(app.name, 'Dual-Channel MP4 Converter'),
    detail: language === 'en' ? `Version ${app.getVersion()}\nChip: ${hardwareLabel()}\n\nVideos are processed locally.` : `版本：${app.getVersion()}\n芯片：${hardwareLabel()}\n\n本地转码 · 素材不上传`,
    buttons: [t('好', 'OK')]
  });
}

function toolPath(name) {
  const bin = app.isPackaged ? path.join(process.resourcesPath, 'bin')
    : path.join(__dirname, '..', 'vendor', windows ? 'bin-win32-x64' : 'bin');
  return path.join(bin, windows ? name + '.exe' : name);
}

function assertBundledTools() {
  for (const name of ['ffmpeg', 'ffprobe']) {
    const executable = toolPath(name);
    if (!fs.existsSync(executable)) throw new Error(t(`内置 ${name} 不存在：${executable}`, `Missing bundled ${name} at ${executable}`));
  }
}

function windowControls() {
  return nativeTheme.shouldUseDarkColors
    ? { color: '#1c212c', symbolColor: '#eef3ff', height: 63 }
    : { color: '#ffffff', symbolColor: '#192338', height: 63 };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    icon: appIcon,
    width: 1180,
    height: 780,
    minWidth: 1040,
    minHeight: 700,
    show: false,
    title: '双通道 MP4 转换器',
    ...(windows ? {
      titleBarStyle: 'hidden',
      titleBarOverlay: windowControls(),
      autoHideMenuBar: true
    } : {
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: { x: 18, y: 25 }
    }),
    backgroundColor: '#f5f5f4',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault();
  });
}

async function chooseMediaFiles() {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: t('添加视频素材', 'Add videos'),
    buttonLabel: t('添加', 'Add'),
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: t('支持的视频', 'Supported videos'), extensions: ['mov', 'webm', 'mp4'] }
    ]
  });
  return result.canceled ? [] : result.filePaths;
}

function installMenu() {
  const template = [
    {
      label: t(app.name, 'Dual-Channel MP4 Converter'),
      submenu: [
        { label: t('关于双通道 MP4 转换器', 'About Dual-Channel MP4 Converter'), click: showAbout },
        { type: 'separator' },
        ...(windows ? [] : [
          { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }
        ]),
        { role: 'quit' }
      ]
    },
    {
      label: t('文件', 'File'),
      submenu: [
        {
          label: t('添加素材…', 'Add videos…'),
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const paths = await chooseMediaFiles();
            if (paths.length) mainWindow?.webContents.send('app:open-files', paths);
          }
        },
        { type: 'separator' },
        { role: 'close' }
      ]
    },
    {
      label: t('编辑', 'Edit'),
      submenu: [
        { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }
      ]
    },
    ...(windows ? [] : [{
      label: t('窗口', 'Window'),
      submenu: [{ role: 'minimize' }, { role: 'zoom' }, { role: 'front' }]
    }])
  ];
  const labels = {
    hide: ['隐藏转换器', 'Hide Converter'], hideOthers: ['隐藏其他', 'Hide Others'],
    unhide: ['全部显示', 'Show All'], quit: ['退出转换器', 'Quit Converter'],
    close: ['关闭窗口', 'Close Window'], undo: ['撤销', 'Undo'], redo: ['重做', 'Redo'],
    cut: ['剪切', 'Cut'], copy: ['复制', 'Copy'], paste: ['粘贴', 'Paste'],
    selectAll: ['全选', 'Select All'], minimize: ['最小化', 'Minimize'],
    zoom: ['缩放', 'Zoom'], front: ['全部置于顶层', 'Bring All to Front']
  };
  for (const menu of template) {
    for (const item of menu.submenu) {
      if (labels[item.role]) item.label = t(...labels[item.role]);
    }
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function registerIPC() {
  ipcMain.on('ui:about', event => {
    if (event.sender === mainWindow?.webContents) showAbout();
  });
  ipcMain.on('ui:preferences', (event, options) => {
    if (event.sender !== mainWindow?.webContents) return;
    if (['light', 'dark', 'system'].includes(options.theme)) {
      nativeTheme.themeSource = options.theme;
    }
    if (['zh', 'en'].includes(options.language) && options.language !== language) {
      language = options.language;
      installMenu();
    }
  });
  ipcMain.handle('dialog:choose-files', chooseMediaFiles);
  ipcMain.handle('dialog:choose-output-directory', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: t('选择输出文件夹', 'Choose output folder'),
      buttonLabel: t('选择', 'Choose'),
      properties: ['openDirectory', 'createDirectory']
    });
    return result.canceled ? null : result.filePaths[0];
  });
  ipcMain.handle('media:probe', async (_event, filePath) => {
    assertBundledTools();
    const metadata = await probeMedia(filePath, toolPath('ffprobe'));
    const stat = fs.statSync(filePath);
    return { ...metadata, fileSize: stat.size };
  });
  ipcMain.handle('system:reveal', (_event, filePath) => shell.showItemInFolder(filePath));
  ipcMain.handle('system:file-url', (_event, filePath) => pathToFileURL(filePath).href);

  ipcMain.handle('conversion:cancel', () => {
    cancellationRequested = true;
    if (activeProcess && !activeProcess.killed) activeProcess.kill('SIGTERM');
    return true;
  });

  ipcMain.handle('conversion:start', async (event, payload) => {
    if (queueRunning) throw new Error('已有转换队列在运行。');
    assertBundledTools();
    queueRunning = true;
    cancellationRequested = false;
    const results = [];

    try {
      for (const job of payload.jobs || []) {
        if (cancellationRequested) break;
        const plan = makePlan(job, payload.options || {});
        event.sender.send('conversion:event', { type: 'start', id: job.id, outputPath: plan.destinationPath });

        try {
          const execution = runConversion(plan, toolPath('ffmpeg'), {
            onProgress: (progress) => event.sender.send('conversion:event', { type: 'progress', id: job.id, progress }),
            onLog: (log) => event.sender.send('conversion:event', { type: 'log', id: job.id, log })
          });
          activeProcess = execution.child;
          await execution.promise;
          activeProcess = null;

          event.sender.send('conversion:event', { type: 'validating', id: job.id });
          const outputMetadata = await validateOutput(plan.destinationPath, plan, toolPath('ffprobe'));
          const outputUrl = pathToFileURL(plan.destinationPath).href;
          results.push({ id: job.id, outputPath: plan.destinationPath, outputUrl, metadata: outputMetadata });
          event.sender.send('conversion:event', {
            type: 'complete',
            id: job.id,
            outputPath: plan.destinationPath,
            outputUrl,
            metadata: outputMetadata
          });
        } catch (error) {
          activeProcess = null;
          if (fs.existsSync(plan.destinationPath)) {
            try { fs.unlinkSync(plan.destinationPath); } catch { /* keep the original error */ }
          }
          const cancelled = Boolean(error.cancelled || cancellationRequested);
          event.sender.send('conversion:event', {
            type: cancelled ? 'cancelled' : 'error',
            id: job.id,
            message: error.message
          });
          if (cancelled) break;
        }
      }
      return results;
    } finally {
      activeProcess = null;
      cancellationRequested = false;
      queueRunning = false;
    }
  });
}

app.whenReady().then(() => {
  app.setName('双通道 MP4 转换器');
  // Packaged builds use the same native ICNS in the Dock and Launchpad.
  if (!app.isPackaged && app.dock) {
    app.dock.setIcon(path.join(__dirname, '..', 'assets', 'AppIcon.iconset', 'icon_512x512@2x.png'));
  }
  if (windows) nativeTheme.on('updated', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setTitleBarOverlay(windowControls());
  });
  registerIPC();
  installMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
