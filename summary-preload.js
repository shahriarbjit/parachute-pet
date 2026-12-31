const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('day', {
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
  act: (what, arg) => ipcRenderer.send('summary', what, arg),
});
