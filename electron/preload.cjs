const { contextBridge, ipcRenderer } = require('electron');

const backendUrl = ipcRenderer.sendSync('get-backend-url') || 'http://127.0.0.1:5000';

contextBridge.exposeInMainWorld('electronAPI', {
  backendUrl,
  openFiles:       () => ipcRenderer.invoke('dialog:openFiles'),
  openFolder:      () => ipcRenderer.invoke('dialog:openFolder'),
  selectDirectory: () => ipcRenderer.invoke('dialog:selectDirectory'),
  openDefaultApps: () => ipcRenderer.invoke('system:openDefaultApps'),
  minimize:        () => ipcRenderer.send('win:minimize'),
  maximize:        () => ipcRenderer.send('win:maximize'),
  close:           () => ipcRenderer.send('win:close'),
  reload:          () => ipcRenderer.send('win:reload'),
  onTrayAction: (cb) => {
    const handler = (_, action) => cb(action);
    ipcRenderer.on('tray:action', handler);
    return () => ipcRenderer.removeListener('tray:action', handler);
  },
  onOpenExternalFile: (cb) => {
    const handler = (_, item) => cb(item);
    ipcRenderer.on('open-external-file', handler);
    return () => ipcRenderer.removeListener('open-external-file', handler);
  },
  getAppVersion:    () => ipcRenderer.invoke('updater:getVersion'),
  checkForUpdates:  () => ipcRenderer.invoke('updater:check'),
  installUpdateNow: () => ipcRenderer.invoke('updater:install'),
  openExternalUrl:  (url) => ipcRenderer.invoke('system:openExternal', url),
  onUpdateStatus: (cb) => {
    const handler = (_, payload) => cb(payload);
    ipcRenderer.on('updater:status', handler);
    return () => ipcRenderer.removeListener('updater:status', handler);
  },
});
