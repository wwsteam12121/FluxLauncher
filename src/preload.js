const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('flux', {
  readSettings: () => ipcRenderer.invoke('settings:read'),
  saveSettings: settings => ipcRenderer.invoke('settings:write', settings),
  listVersions: () => ipcRenderer.invoke('versions:list'),
  openExternal: url => ipcRenderer.invoke('app:openExternal', url)
});