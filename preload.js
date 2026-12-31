const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pet', {
  hover: (over) => ipcRenderer.send('hover', over),
  drag: (on) => ipcRenderer.send('drag', on),
  menu: () => ipcRenderer.send('menu'),
  onCursor: (cb) => ipcRenderer.on('cursor', (_e, x, y) => cb(x, y)),
  onMoved: (cb) => ipcRenderer.on('moved', () => cb()),
  onReset: (cb) => ipcRenderer.on('reset', () => cb()),
  onDo: (cb) => ipcRenderer.on('do', (_e, what, arg) => cb(what, arg)),
  ask: (kind) => ipcRenderer.send('ask', kind),
  told: (ok) => ipcRenderer.send('told', ok),
  signAt: (x) => ipcRenderer.send('sign-at', x),
});
