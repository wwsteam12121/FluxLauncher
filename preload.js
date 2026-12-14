const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("flux", {
  status: () => ipcRenderer.invoke("app:status"),
  listVersions: () => ipcRenderer.invoke("versions:list"),
  login: () => ipcRenderer.invoke("auth:login"),
  logout: () => ipcRenderer.invoke("auth:logout"),
  launch: options => ipcRenderer.invoke("game:launch", options),
  openOfficial: () => ipcRenderer.invoke("app:openOfficial"),
  onLog: cb => ipcRenderer.on("log", (_event, value) => cb(value)),
  onProgress: cb => ipcRenderer.on("progress", (_event, value) => cb(value)),
  onClosed: cb => ipcRenderer.on("game:closed", (_event, value) => cb(value))
});
