const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("flux", {
  listVersions: () => ipcRenderer.invoke("versions:list"),
  login: () => ipcRenderer.invoke("auth:login"),
  launch: options => ipcRenderer.invoke("game:launch", options),
  openOfficial: () => ipcRenderer.invoke("app:openOfficial"),
  onLog: cb => ipcRenderer.on("log", (_event, value) => cb(value)),
  onProgress: cb => ipcRenderer.on("progress", (_event, value) => cb(value))
});
