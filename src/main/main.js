/**
 * REST Forwarder - Main Process
 *
 * @author Simone Montanari
 * @license MIT
 *
 * This is the main Electron process that handles:
 * - Application lifecycle
 * - System tray management
 * - Window management
 * - IPC communication with renderer
 * - Proxy server management
 */

const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, shell } = require('electron');
const path = require('path');
const Store = require('electron-store');
const ProxyServer = require('./proxy-server');

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
}

// Initialize electron store for settings persistence
const store = new Store({
    name: 'rest-forwarder-settings',
    defaults: {
        // Server settings
        listenPort: 8080,
        listenHost: '0.0.0.0',
        targetUrl: 'http://localhost:3000',

        // Authentication
        authEnabled: false,
        authType: 'none', // 'none', 'basic', 'bearer'
        basicUsername: '',
        basicPassword: '',
        bearerToken: '',

        // Security
        ipWhitelistEnabled: false,
        ipWhitelist: [],
        routeWhitelistEnabled: false,
        routeWhitelist: [],

        // SSL/TLS
        useHttps: false,
        httpsKeyPath: '',
        httpsCertPath: '',
        skipCertVerification: false,
        targetUseHttps: false,

        // Application settings
        autoStart: false,
        startMinimized: false,
        serverAutoStart: false,

        // Logging
        loggingEnabled: true,
        logLevel: 'info',

        // Window state
        windowBounds: { width: 1000, height: 700 }
    }
});

// Global references
let mainWindow = null;
let tray = null;
let proxyServer = null;
let isQuitting = false;

/**
 * Creates the main application window
 */
function createWindow() {
    const bounds = store.get('windowBounds');

    mainWindow = new BrowserWindow({
        width: bounds.width,
        height: bounds.height,
        minWidth: 800,
        minHeight: 600,
        show: false,
        icon: getAppIcon(),
        title: 'REST Forwarder',
        backgroundColor: '#1a1a2e',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, '../preload/preload.js')
        }
    });

    // Remove the default menu bar (File, Edit, View, etc.)
    mainWindow.setMenuBarVisibility(false);
    mainWindow.setMenu(null);

    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

    // Show window when ready (unless start minimized)
    mainWindow.once('ready-to-show', () => {
        if (!store.get('startMinimized')) {
            mainWindow.show();
        }
    });

    // Handle window close - minimize to tray instead of quitting
    mainWindow.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            mainWindow.hide();
        }
    });

    // Save window bounds on resize
    mainWindow.on('resize', () => {
        const bounds = mainWindow.getBounds();
        store.set('windowBounds', { width: bounds.width, height: bounds.height });
    });

    // Open external links in default browser
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: 'deny' };
    });
}

/**
 * Gets the appropriate app icon based on platform
 */
function getAppIcon() {
    const iconPath = process.platform === 'win32'
        ? path.join(__dirname, '../../assets/icon.ico')
        : path.join(__dirname, '../../assets/icon.png');

    try {
        return nativeImage.createFromPath(iconPath);
    } catch (e) {
        return null;
    }
}

/**
 * Creates the system tray icon and menu
 */
function createTray() {
    const trayIconPath = process.platform === 'win32'
        ? path.join(__dirname, '../../assets/tray-icon.ico')
        : path.join(__dirname, '../../assets/tray-icon.png');

    let trayIcon;
    try {
        trayIcon = nativeImage.createFromPath(trayIconPath);
        if (trayIcon.isEmpty()) {
            // Create a simple colored icon as fallback
            trayIcon = nativeImage.createFromDataURL(
                'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAABHNCSVQICAgIfAhkiAAAAAlwSFlzAAAA7AAAAOwBeShxvQAAABl0RVh0U29mdHdhcmUAd3d3Lmlua3NjYXBlLm9yZ5vuPBoAAAGISURBVFiF7ZYxTsNAEEXfrkMRCiooKJDgBByAE3AEzsAZOANnoECioqOgoIMCkVBEkrXDsOtZO7bDOkn0peTP/v9m1rN2IiKsceq1el8bKEO5Z+l/tqD8wwJl6JlBknrAReAicAq4CJwCPgF8qnWdC8AnEpHP2TYiIm/d3NwwGo3Y3t5+/M3vLjCfz3l4eGA2m9VhB+q8AH12d3cZj8fVcxGh2WzWYkPVCRART548YTQaPV4Wj9dqtVq12FAlYWGJ6HQ6dLvd6r1+v8/Ozk4tNlRJOEpCT7vdptVqVe/t7++zt7dXiw1VEoaSSKfTYTAYVO/1ej22trZqsaFKwjAJPc1ms7K32+3Gv0IYdUgYJKGn0WhU9m5ubkZf7BpJGCShp16vV9m7sbFBp9OpxYaqJBwmoef2BZubmywWi1psqJJwmITX19c0Go3q/dlsxtXVVS02VEk4TMKbmxtEJHpvOp1ydnZWiw1VEg6T8O7ujqOjo+q9yWTCyclJLTZUJeFoKr68vERVq/dOT0+jL/b/5BuCvI2Pw3EBRQAAAABJRU5ErkJggg=='
            );
        }
    } catch (e) {
        // Create fallback icon
        trayIcon = nativeImage.createFromDataURL(
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAABHNCSVQICAgIfAhkiAAAAAlwSFlzAAAA7AAAAOwBeShxvQAAABl0RVh0U29mdHdhcmUAd3d3Lmlua3NjYXBlLm9yZ5vuPBoAAAGISURBVFiF7ZYxTsNAEEXfrkMRCiooKJDgBByAE3AEzsAZOANnoECioqOgoIMCkVBEkrXDsOtZO7bDOkn0peTP/v9m1rN2IiKsceq1el8bKEO5Z+l/tqD8wwJl6JlBknrAReAicAq4CJwCPgF8qnWdC8AnEpHP2TYiIm/d3NwwGo3Y3t5+/M3vLjCfz3l4eGA2m9VhB+q8AH12d3cZj8fVcxGh2WzWYkPVCRART548YTQaPV4Wj9dqtVq12FAlYWGJ6HQ6dLvd6r1+v8/Ozk4tNlRJOEpCT7vdptVqVe/t7++zt7dXiw1VEoaSSKfTYTAYVO/1ej22trZqsaFKwjAJPc1ms7K32+3Gv0IYdUgYJKGn0WhU9m5ubkZf7BpJGCShp16vV9m7sbFBp9OpxYaqJBwmoef2BZubmywWi1psqJJwmITX19c0Go3q/dlsxtXVVS02VEk4TMKbmxtEJHpvOp1ydnZWiw1VEg6T8O7ujqOjo+q9yWTCyclJLTZUJeFoKr68vERVq/dOT0+jL/b/5BuCvI2Pw3EBRQAAAABJRU5ErkJggg=='
        );
    }

    tray = new Tray(trayIcon);
    tray.setToolTip('REST Forwarder');

    updateTrayMenu();

    tray.on('double-click', () => {
        if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
        }
    });
}

/**
 * Updates the tray context menu based on server state
 */
function updateTrayMenu() {
    const isRunning = proxyServer && proxyServer.isRunning();

    const contextMenu = Menu.buildFromTemplate([
        {
            label: 'REST Forwarder',
            enabled: false,
            icon: getAppIcon()?.resize({ width: 16, height: 16 })
        },
        { type: 'separator' },
        {
            label: 'Open',
            click: () => {
                if (mainWindow) {
                    mainWindow.show();
                    mainWindow.focus();
                }
            }
        },
        { type: 'separator' },
        {
            label: isRunning ? '● Server Running' : '○ Server Stopped',
            enabled: false
        },
        {
            label: isRunning ? 'Stop Server' : 'Start Server',
            click: () => {
                if (isRunning) {
                    stopProxyServer();
                } else {
                    startProxyServer();
                }
            }
        },
        { type: 'separator' },
        {
            label: 'Quit',
            click: () => {
                isQuitting = true;
                if (proxyServer) {
                    proxyServer.stop();
                }
                app.quit();
            }
        }
    ]);

    tray.setContextMenu(contextMenu);
}

/**
 * Starts the proxy server with current settings
 */
function startProxyServer() {
    if (proxyServer && proxyServer.isRunning()) {
        return { success: false, error: 'Server is already running' };
    }

    try {
        const config = {
            listenPort: store.get('listenPort'),
            listenHost: store.get('listenHost'),
            targetUrl: store.get('targetUrl'),
            authEnabled: store.get('authEnabled'),
            authType: store.get('authType'),
            basicUsername: store.get('basicUsername'),
            basicPassword: store.get('basicPassword'),
            bearerToken: store.get('bearerToken'),
            ipWhitelistEnabled: store.get('ipWhitelistEnabled'),
            ipWhitelist: store.get('ipWhitelist'),
            routeWhitelistEnabled: store.get('routeWhitelistEnabled'),
            routeWhitelist: store.get('routeWhitelist'),
            useHttps: store.get('useHttps'),
            httpsKeyPath: store.get('httpsKeyPath'),
            httpsCertPath: store.get('httpsCertPath'),
            skipCertVerification: store.get('skipCertVerification'),
            targetUseHttps: store.get('targetUseHttps'),
            loggingEnabled: store.get('loggingEnabled'),
            logLevel: store.get('logLevel')
        };

        proxyServer = new ProxyServer(config, (log) => {
            if (mainWindow && mainWindow.webContents) {
                mainWindow.webContents.send('proxy-log', log);
            }
        });

        proxyServer.start();
        updateTrayMenu();

        if (mainWindow && mainWindow.webContents) {
            mainWindow.webContents.send('server-status', { running: true });
        }

        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

/**
 * Stops the proxy server
 */
function stopProxyServer() {
    if (proxyServer) {
        proxyServer.stop();
        proxyServer = null;
        updateTrayMenu();

        if (mainWindow && mainWindow.webContents) {
            mainWindow.webContents.send('server-status', { running: false });
        }

        return { success: true };
    }
    return { success: false, error: 'Server is not running' };
}

/**
 * Sets up auto-start on system boot
 */
function setupAutoStart() {
    const autoStart = store.get('autoStart');

    app.setLoginItemSettings({
        openAtLogin: autoStart,
        openAsHidden: store.get('startMinimized'),
        path: app.getPath('exe')
    });
}

// IPC Handlers
ipcMain.handle('get-settings', () => {
    return store.store;
});

ipcMain.handle('save-settings', (event, settings) => {
    try {
        Object.keys(settings).forEach(key => {
            store.set(key, settings[key]);
        });

        // Update auto-start if changed
        if ('autoStart' in settings || 'startMinimized' in settings) {
            setupAutoStart();
        }

        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

ipcMain.handle('start-server', () => {
    return startProxyServer();
});

ipcMain.handle('stop-server', () => {
    return stopProxyServer();
});

ipcMain.handle('get-server-status', () => {
    return { running: proxyServer && proxyServer.isRunning() };
});

ipcMain.handle('get-app-version', () => {
    return app.getVersion();
});

ipcMain.handle('open-external', (event, url) => {
    shell.openExternal(url);
});

// App lifecycle events
app.on('ready', () => {
    createWindow();
    createTray();
    setupAutoStart();

    // Auto-start server if configured
    if (store.get('serverAutoStart')) {
        startProxyServer();
    }
});

app.on('second-instance', () => {
    if (mainWindow) {
        if (mainWindow.isMinimized()) {
            mainWindow.restore();
        }
        mainWindow.show();
        mainWindow.focus();
    }
});

app.on('window-all-closed', () => {
    // Don't quit on window close - keep running in tray
});

app.on('activate', () => {
    if (mainWindow) {
        mainWindow.show();
    }
});

app.on('before-quit', () => {
    isQuitting = true;
});
