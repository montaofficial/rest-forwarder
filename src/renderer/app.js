/**
 * REST Forwarder - Renderer Application
 *
 * @author Simone Montanari
 * @license MIT
 *
 * This script handles:
 * - UI interactions
 * - Settings management
 * - Server control
 * - Log display
 */

// Wait for DOM to be ready
document.addEventListener('DOMContentLoaded', async () => {
    // Initialize the application
    await initApp();
});

/**
 * Application state
 */
const state = {
    settings: {},
    serverRunning: false,
    logs: [],
    maxLogs: 500,
    uptimeInterval: null,
    serverStartTime: null
};

/**
 * Initialize the application
 */
async function initApp() {
    // Load settings from main process
    await loadSettings();

    // Set up navigation
    setupNavigation();

    // Set up event listeners
    setupEventListeners();

    // Set up IPC listeners
    setupIPCListeners();

    // Check server status
    await checkServerStatus();

    // Update version info
    await updateVersionInfo();

    // Populate UI with loaded settings
    populateUI();
}

/**
 * Load settings from main process
 */
async function loadSettings() {
    try {
        state.settings = await window.api.getSettings();
        console.log('Settings loaded:', state.settings);
    } catch (error) {
        console.error('Failed to load settings:', error);
        showToast('error', 'Failed to load settings');
    }
}

/**
 * Save settings to main process
 */
async function saveSettings(settings) {
    try {
        const result = await window.api.saveSettings(settings);
        if (result.success) {
            Object.assign(state.settings, settings);
            showToast('success', 'Settings saved successfully');
            updateDashboardStats();
        } else {
            showToast('error', `Failed to save settings: ${result.error}`);
        }
    } catch (error) {
        console.error('Failed to save settings:', error);
        showToast('error', 'Failed to save settings');
    }
}

/**
 * Set up navigation between sections
 */
function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const sectionId = item.dataset.section;

            // Update active nav item
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            // Show corresponding section
            document.querySelectorAll('.content-section').forEach(section => {
                section.classList.remove('active');
            });
            document.getElementById(`section-${sectionId}`).classList.add('active');
        });
    });
}

/**
 * Set up all event listeners
 */
function setupEventListeners() {
    // Server control buttons
    document.getElementById('btnStart').addEventListener('click', startServer);
    document.getElementById('btnStop').addEventListener('click', stopServer);

    // Log controls
    document.getElementById('btnClearLogs').addEventListener('click', clearLogs);

    // Proxy settings
    document.getElementById('btnSaveProxy').addEventListener('click', saveProxySettings);
    document.getElementById('btnResetProxy').addEventListener('click', () => populateUI());

    // Authentication settings
    document.getElementById('authEnabled').addEventListener('change', updateAuthUI);
    document.getElementById('authType').addEventListener('change', updateAuthUI);
    document.getElementById('btnSaveAuth').addEventListener('click', saveAuthSettings);

    // Whitelist settings
    document.getElementById('btnAddIp').addEventListener('click', addIpToWhitelist);
    document.getElementById('ipWhitelistInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addIpToWhitelist();
    });
    document.getElementById('btnAddRoute').addEventListener('click', addRouteToWhitelist);
    document.getElementById('routeWhitelistInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addRouteToWhitelist();
    });
    document.getElementById('btnSaveWhitelist').addEventListener('click', saveWhitelistSettings);

    // SSL settings
    document.getElementById('useHttps').addEventListener('change', updateSSLUI);
    document.getElementById('btnSaveSsl').addEventListener('click', saveSSLSettings);

    // Application settings
    document.getElementById('btnSaveSettings').addEventListener('click', saveAppSettings);

    // About section links
    document.getElementById('btnGithub').addEventListener('click', () => {
        window.api.openExternal('https://github.com/simonemontanari/rest-forwarder');
    });
    document.getElementById('btnIssues').addEventListener('click', () => {
        window.api.openExternal('https://github.com/simonemontanari/rest-forwarder/issues');
    });
}

/**
 * Set up IPC event listeners
 */
function setupIPCListeners() {
    // Server status updates
    window.api.onServerStatus((data) => {
        state.serverRunning = data.running;
        updateServerStatusUI();

        if (data.running) {
            state.serverStartTime = Date.now();
            startUptimeCounter();
        } else {
            stopUptimeCounter();
        }
    });

    // Proxy logs
    window.api.onProxyLog((log) => {
        addLogEntry(log);
    });
}

/**
 * Check server status
 */
async function checkServerStatus() {
    try {
        const status = await window.api.getServerStatus();
        state.serverRunning = status.running;
        updateServerStatusUI();

        if (status.running) {
            state.serverStartTime = Date.now();
            startUptimeCounter();
        }
    } catch (error) {
        console.error('Failed to check server status:', error);
    }
}

/**
 * Update version info
 */
async function updateVersionInfo() {
    try {
        const version = await window.api.getAppVersion();
        document.getElementById('versionInfo').textContent = `v${version}`;
        document.getElementById('aboutVersion').textContent = version;
    } catch (error) {
        console.error('Failed to get version:', error);
    }
}

/**
 * Populate UI with loaded settings
 */
function populateUI() {
    const s = state.settings;

    // Proxy settings
    document.getElementById('listenHost').value = s.listenHost || '0.0.0.0';
    document.getElementById('listenPort').value = s.listenPort || 8080;
    document.getElementById('targetUrl').value = s.targetUrl || 'http://localhost:3000';

    // Authentication settings
    document.getElementById('authEnabled').checked = s.authEnabled || false;
    document.getElementById('authType').value = s.authType || 'none';
    document.getElementById('basicUsername').value = s.basicUsername || '';
    document.getElementById('basicPassword').value = s.basicPassword || '';
    document.getElementById('bearerToken').value = s.bearerToken || '';
    updateAuthUI();

    // Whitelist settings
    document.getElementById('ipWhitelistEnabled').checked = s.ipWhitelistEnabled || false;
    document.getElementById('routeWhitelistEnabled').checked = s.routeWhitelistEnabled || false;
    renderIpWhitelistTags();
    renderRouteWhitelistTags();

    // SSL settings
    document.getElementById('useHttps').checked = s.useHttps || false;
    document.getElementById('httpsKeyPath').value = s.httpsKeyPath || '';
    document.getElementById('httpsCertPath').value = s.httpsCertPath || '';
    document.getElementById('targetUseHttps').checked = s.targetUseHttps || false;
    document.getElementById('skipCertVerification').checked = s.skipCertVerification || false;
    updateSSLUI();

    // Application settings
    document.getElementById('autoStart').checked = s.autoStart || false;
    document.getElementById('startMinimized').checked = s.startMinimized || false;
    document.getElementById('serverAutoStart').checked = s.serverAutoStart || false;
    document.getElementById('loggingEnabled').checked = s.loggingEnabled !== false;
    document.getElementById('logLevel').value = s.logLevel || 'info';

    // Update dashboard
    updateDashboardStats();
}

/**
 * Update dashboard statistics
 */
function updateDashboardStats() {
    const s = state.settings;

    document.getElementById('statListenPort').textContent = s.listenPort || '8080';

    try {
        const targetUrl = new URL(s.targetUrl || 'http://localhost:3000');
        document.getElementById('statTargetPort').textContent = targetUrl.port || (targetUrl.protocol === 'https:' ? '443' : '80');
    } catch {
        document.getElementById('statTargetPort').textContent = '--';
    }

    const authTypes = { none: 'None', basic: 'Basic', bearer: 'Bearer' };
    document.getElementById('statAuthType').textContent = s.authEnabled ? authTypes[s.authType] || 'None' : 'None';

    document.getElementById('infoListenAddress').textContent = `${s.listenHost || '0.0.0.0'}:${s.listenPort || 8080}`;
    document.getElementById('infoTargetUrl').textContent = s.targetUrl || 'http://localhost:3000';
    document.getElementById('infoProtocol').textContent = s.useHttps ? 'HTTPS' : 'HTTP';
}

/**
 * Update server status UI
 */
function updateServerStatusUI() {
    const statusDot = document.getElementById('statusDot');
    const statusText = document.getElementById('statusText');
    const btnStart = document.getElementById('btnStart');
    const btnStop = document.getElementById('btnStop');

    if (state.serverRunning) {
        statusDot.classList.add('running');
        statusText.textContent = 'Running';
        btnStart.disabled = true;
        btnStop.disabled = false;
    } else {
        statusDot.classList.remove('running');
        statusText.textContent = 'Stopped';
        btnStart.disabled = false;
        btnStop.disabled = true;
        document.getElementById('statUptime').textContent = '--:--:--';
    }
}

/**
 * Start the proxy server
 */
async function startServer() {
    try {
        const result = await window.api.startServer();
        if (result.success) {
            showToast('success', 'Server started successfully');
        } else {
            showToast('error', `Failed to start server: ${result.error}`);
        }
    } catch (error) {
        console.error('Failed to start server:', error);
        showToast('error', 'Failed to start server');
    }
}

/**
 * Stop the proxy server
 */
async function stopServer() {
    try {
        const result = await window.api.stopServer();
        if (result.success) {
            showToast('success', 'Server stopped');
        } else {
            showToast('error', `Failed to stop server: ${result.error}`);
        }
    } catch (error) {
        console.error('Failed to stop server:', error);
        showToast('error', 'Failed to stop server');
    }
}

/**
 * Start uptime counter
 */
function startUptimeCounter() {
    stopUptimeCounter();

    state.uptimeInterval = setInterval(() => {
        if (state.serverStartTime) {
            const elapsed = Date.now() - state.serverStartTime;
            document.getElementById('statUptime').textContent = formatUptime(elapsed);
        }
    }, 1000);
}

/**
 * Stop uptime counter
 */
function stopUptimeCounter() {
    if (state.uptimeInterval) {
        clearInterval(state.uptimeInterval);
        state.uptimeInterval = null;
    }
}

/**
 * Format uptime in HH:MM:SS
 */
function formatUptime(ms) {
    const seconds = Math.floor(ms / 1000);
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

/**
 * Add log entry to display
 */
function addLogEntry(log) {
    state.logs.unshift(log);

    // Limit log entries
    if (state.logs.length > state.maxLogs) {
        state.logs.pop();
    }

    renderLogs();
}

/**
 * Render log entries
 */
function renderLogs() {
    const logContent = document.getElementById('logContent');

    if (state.logs.length === 0) {
        logContent.innerHTML = '<div class="log-empty">No log entries yet. Start the server to see activity.</div>';
        return;
    }

    const logsHtml = state.logs.map(log => {
        const time = new Date(log.timestamp).toLocaleTimeString();
        const level = log.level.toUpperCase();
        let message = log.message;

        // Add extra info
        if (log.method) message += ` ${log.method}`;
        if (log.path) message += ` ${log.path}`;
        if (log.statusCode) message += ` → ${log.statusCode}`;
        if (log.duration) message += ` (${log.duration})`;
        if (log.clientIp) message += ` [${log.clientIp}]`;
        if (log.error) message += ` - ${log.error}`;

        return `
            <div class="log-entry">
                <span class="log-time">${time}</span>
                <span class="log-level ${log.level}">${level}</span>
                <span class="log-message">${escapeHtml(message)}</span>
            </div>
        `;
    }).join('');

    logContent.innerHTML = logsHtml;
}

/**
 * Clear logs
 */
function clearLogs() {
    state.logs = [];
    renderLogs();
}

/**
 * Update authentication UI based on settings
 */
function updateAuthUI() {
    const authEnabled = document.getElementById('authEnabled').checked;
    const authType = document.getElementById('authType').value;

    document.getElementById('authType').disabled = !authEnabled;
    document.getElementById('basicAuthCard').style.display = (authEnabled && authType === 'basic') ? 'block' : 'none';
    document.getElementById('bearerAuthCard').style.display = (authEnabled && authType === 'bearer') ? 'block' : 'none';
}

/**
 * Update SSL UI based on settings
 */
function updateSSLUI() {
    const useHttps = document.getElementById('useHttps').checked;
    document.getElementById('httpsSettings').style.display = useHttps ? 'block' : 'none';
}

/**
 * Save proxy settings
 */
function saveProxySettings() {
    const settings = {
        listenHost: document.getElementById('listenHost').value.trim() || '0.0.0.0',
        listenPort: parseInt(document.getElementById('listenPort').value) || 8080,
        targetUrl: document.getElementById('targetUrl').value.trim()
    };

    if (!settings.targetUrl) {
        showToast('error', 'Target URL is required');
        return;
    }

    saveSettings(settings);
}

/**
 * Save authentication settings
 */
function saveAuthSettings() {
    const authEnabled = document.getElementById('authEnabled').checked;
    const authType = document.getElementById('authType').value;

    const settings = {
        authEnabled,
        authType,
        basicUsername: document.getElementById('basicUsername').value,
        basicPassword: document.getElementById('basicPassword').value,
        bearerToken: document.getElementById('bearerToken').value
    };

    if (authEnabled) {
        if (authType === 'basic' && (!settings.basicUsername || !settings.basicPassword)) {
            showToast('error', 'Username and password are required for Basic auth');
            return;
        }
        if (authType === 'bearer' && !settings.bearerToken) {
            showToast('error', 'Token is required for Bearer auth');
            return;
        }
    }

    saveSettings(settings);
}

/**
 * Add IP to whitelist
 */
function addIpToWhitelist() {
    const input = document.getElementById('ipWhitelistInput');
    const ip = input.value.trim();

    if (!ip) return;

    if (!state.settings.ipWhitelist) {
        state.settings.ipWhitelist = [];
    }

    if (!state.settings.ipWhitelist.includes(ip)) {
        state.settings.ipWhitelist.push(ip);
        renderIpWhitelistTags();
    }

    input.value = '';
}

/**
 * Remove IP from whitelist
 */
function removeIpFromWhitelist(ip) {
    state.settings.ipWhitelist = state.settings.ipWhitelist.filter(i => i !== ip);
    renderIpWhitelistTags();
}

/**
 * Render IP whitelist tags
 */
function renderIpWhitelistTags() {
    const container = document.getElementById('ipWhitelistTags');
    const ips = state.settings.ipWhitelist || [];

    container.innerHTML = ips.map(ip => `
        <span class="tag">
            ${escapeHtml(ip)}
            <button class="tag-remove" onclick="removeIpFromWhitelist('${escapeHtml(ip)}')">×</button>
        </span>
    `).join('');
}

/**
 * Add route to whitelist
 */
function addRouteToWhitelist() {
    const input = document.getElementById('routeWhitelistInput');
    const route = input.value.trim();

    if (!route) return;

    if (!state.settings.routeWhitelist) {
        state.settings.routeWhitelist = [];
    }

    if (!state.settings.routeWhitelist.includes(route)) {
        state.settings.routeWhitelist.push(route);
        renderRouteWhitelistTags();
    }

    input.value = '';
}

/**
 * Remove route from whitelist
 */
function removeRouteFromWhitelist(route) {
    state.settings.routeWhitelist = state.settings.routeWhitelist.filter(r => r !== route);
    renderRouteWhitelistTags();
}

/**
 * Render route whitelist tags
 */
function renderRouteWhitelistTags() {
    const container = document.getElementById('routeWhitelistTags');
    const routes = state.settings.routeWhitelist || [];

    container.innerHTML = routes.map(route => `
        <span class="tag">
            ${escapeHtml(route)}
            <button class="tag-remove" onclick="removeRouteFromWhitelist('${escapeHtml(route)}')">×</button>
        </span>
    `).join('');
}

/**
 * Save whitelist settings
 */
function saveWhitelistSettings() {
    const settings = {
        ipWhitelistEnabled: document.getElementById('ipWhitelistEnabled').checked,
        ipWhitelist: state.settings.ipWhitelist || [],
        routeWhitelistEnabled: document.getElementById('routeWhitelistEnabled').checked,
        routeWhitelist: state.settings.routeWhitelist || []
    };

    saveSettings(settings);
}

/**
 * Save SSL settings
 */
function saveSSLSettings() {
    const useHttps = document.getElementById('useHttps').checked;

    const settings = {
        useHttps,
        httpsKeyPath: document.getElementById('httpsKeyPath').value,
        httpsCertPath: document.getElementById('httpsCertPath').value,
        targetUseHttps: document.getElementById('targetUseHttps').checked,
        skipCertVerification: document.getElementById('skipCertVerification').checked
    };

    if (useHttps && (!settings.httpsKeyPath || !settings.httpsCertPath)) {
        showToast('error', 'SSL key and certificate paths are required when HTTPS is enabled');
        return;
    }

    saveSettings(settings);
}

/**
 * Save application settings
 */
function saveAppSettings() {
    const settings = {
        autoStart: document.getElementById('autoStart').checked,
        startMinimized: document.getElementById('startMinimized').checked,
        serverAutoStart: document.getElementById('serverAutoStart').checked,
        loggingEnabled: document.getElementById('loggingEnabled').checked,
        logLevel: document.getElementById('logLevel').value
    };

    saveSettings(settings);
}

/**
 * Show toast notification
 */
function showToast(type, message) {
    const container = document.getElementById('toastContainer');

    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <span class="toast-icon">${icons[type] || icons.info}</span>
        <span class="toast-message">${escapeHtml(message)}</span>
        <button class="toast-close" onclick="this.parentElement.remove()">×</button>
    `;

    container.appendChild(toast);

    // Auto-remove after 5 seconds
    setTimeout(() => {
        toast.classList.add('hide');
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Expose functions to window for inline event handlers
window.removeIpFromWhitelist = removeIpFromWhitelist;
window.removeRouteFromWhitelist = removeRouteFromWhitelist;
