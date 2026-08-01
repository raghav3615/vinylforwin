/**
 * Vinyl for Windows — Preload Script
 * Exposes a safe IPC bridge to the renderer process via contextBridge.
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Receive track metadata updates
  onTrackUpdate: (callback) => {
    ipcRenderer.on('trackUpdate', (_event, data) => callback(data));
  },
  // Receive playback state (true/false)
  onPlaybackState: (callback) => {
    ipcRenderer.on('playbackState', (_event, data) => callback(data));
  },
  // Receive progress/elapsed time updates
  onProgressUpdate: (callback) => {
    ipcRenderer.on('progressUpdate', (_event, data) => callback(data));
  },
  // Receive settings updates
  onSettings: (callback) => {
    ipcRenderer.on('settingsUpdate', (_event, data) => callback(data));
  },
  // Request current settings
  getSettings: () => ipcRenderer.invoke('getSettings'),
  // Request currently playing track & playback state
  getCurrentTrack: () => ipcRenderer.invoke('getCurrentTrack'),
  // Save settings
  saveSettings: (settings) => ipcRenderer.send('saveSettings', settings),
  // Open URL in default browser
  openExternal: (url) => ipcRenderer.send('openExternal', url),
  // Move the main window
  moveWindow: (x, y) => ipcRenderer.send('moveWindow', x, y)
});
