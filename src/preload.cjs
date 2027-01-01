'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('converterAPI', {
  version: require('../package.json').version,
  platform: process.platform,
  showAbout: () => ipcRenderer.send('ui:about'),
  setPreferences: (options) => ipcRenderer.send('ui:preferences', options),
  chooseFiles: () => ipcRenderer.invoke('dialog:choose-files'),
  chooseOutputDirectory: () => ipcRenderer.invoke('dialog:choose-output-directory'),
  droppedFilePath: (file) => webUtils.getPathForFile(file),
  probe: (filePath) => ipcRenderer.invoke('media:probe', filePath),
  startConversion: (payload) => ipcRenderer.invoke('conversion:start', payload),
  cancelConversion: () => ipcRenderer.invoke('conversion:cancel'),
  reveal: (filePath) => ipcRenderer.invoke('system:reveal', filePath),
  fileURL: (filePath) => ipcRenderer.invoke('system:file-url', filePath),
  onConversionEvent: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('conversion:event', listener);
    return () => ipcRenderer.removeListener('conversion:event', listener);
  },
  onOpenFiles: (callback) => {
    const listener = (_event, paths) => callback(paths);
    ipcRenderer.on('app:open-files', listener);
    return () => ipcRenderer.removeListener('app:open-files', listener);
  }
});
