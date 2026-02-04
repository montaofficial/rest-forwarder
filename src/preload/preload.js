/**
 * REST Forwarder - Preload Script
 *
 * @author Simone Montanari
 * @license MIT
 *
 * This script runs in the renderer process before DOM loads.
 * It exposes a secure API for communicating with the main process.
 */

const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('api', {
    // Settings management
    getSettings: () => ipcRenderer.invoke('get-settings'),
    saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),

    // Server control
    startServer: () => ipcRenderer.invoke('start-server'),
    stopServer: () => ipcRenderer.invoke('stop-server'),
    getServerStatus: () => ipcRenderer.invoke('get-server-status'),

    // App info
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),
    openExternal: (url) => ipcRenderer.invoke('open-external', url),

    // Event listeners
    onServerStatus: (callback) => {
        const subscription = (event, data) => callback(data);
        ipcRenderer.on('server-status', subscription);
        return () => ipcRenderer.removeListener('server-status', subscription);
    },

    onProxyLog: (callback) => {
        const subscription = (event, data) => callback(data);
        ipcRenderer.on('proxy-log', subscription);
        return () => ipcRenderer.removeListener('proxy-log', subscription);
    }
});
