const { contextBridge, ipcRenderer } = require('electron');

// Ensure is-desktop-app class is set on <html> immediately to avoid titlebar CLS jump
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem('mhent_is_desktop', '1');
  }
} catch (e) {}

if (typeof document !== 'undefined') {
  if (document.documentElement) {
    document.documentElement.classList.add('is-desktop-app');
  }
  window.addEventListener('DOMContentLoaded', () => {
    if (document.documentElement) document.documentElement.classList.add('is-desktop-app');
    if (document.body) document.body.classList.add('is-desktop-app');
  });
}

contextBridge.exposeInMainWorld('MHEntDesktop', {
  isDesktop: true,
  platform: process.platform,

  // Window Controls
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  onWindowState: (callback) => ipcRenderer.on('desktop:window-state', (_event, isMax) => callback(isMax)),

  // Ecosystem Account Sync (MHEnt. Link)
  openExternal: (url) => ipcRenderer.invoke('desktop:open-external', url),
  getEcosystemProfile: () => ipcRenderer.invoke('desktop:get-ecosystem-profile'),
  saveEcosystemProfile: (profile) => ipcRenderer.invoke('desktop:save-ecosystem-profile', profile),
  clearEcosystemProfile: () => ipcRenderer.invoke('desktop:clear-ecosystem-profile'),
  onAccountChange: (callback) => ipcRenderer.on('desktop:account-changed', (_event, profile) => callback(profile)),

  // Discord Rich Presence (RPC)
  discord: {
    setActivity: (activity) => ipcRenderer.invoke('discord:set-activity', activity),
    clearActivity: () => ipcRenderer.invoke('discord:clear-activity'),
    getStatus: () => ipcRenderer.invoke('discord:get-status'),
    setClientId: (clientId) => ipcRenderer.invoke('discord:set-client-id', clientId)
  }
});
