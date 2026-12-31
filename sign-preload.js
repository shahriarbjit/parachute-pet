const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('sign', {
  onShow: (cb) => ipcRenderer.on('show', (_e, data) => cb(data)),
  act: (what, data) => ipcRenderer.send('sign', what, data),
});
