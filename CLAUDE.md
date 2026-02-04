# CLAUDE.md - REST Forwarder Development Guide

This document provides essential context for AI assistants (Claude, Copilot, etc.) working on this codebase.

## Project Overview

**REST Forwarder** is an Electron-based desktop application that acts as a REST API proxy/forwarder. It listens for incoming HTTP/HTTPS requests and forwards them to a configured target server, with support for authentication, IP filtering, and route whitelisting.

### Author
- **Name:** Simone Montanari
- **License:** MIT

## Architecture

```
rest-forwarder/
├── src/
│   ├── main/           # Electron main process
│   │   ├── main.js     # Application entry point, window/tray management
│   │   └── proxy-server.js  # HTTP proxy server implementation
│   ├── preload/        # Preload scripts for IPC bridge
│   │   └── preload.js  # Secure API exposure to renderer
│   └── renderer/       # Frontend UI
│       ├── index.html  # Main HTML structure
│       ├── app.js      # UI logic and state management
│       └── styles/
│           └── main.css # Modern dark theme styling
├── assets/             # Icons and images
├── build/              # Build configuration files
├── package.json        # Dependencies and build config
├── README.md           # User documentation
└── CLAUDE.md           # This file
```

## Key Technologies

- **Electron** v28+ - Desktop application framework
- **electron-store** - Persistent settings storage
- **electron-builder** - Cross-platform packaging
- **Native Node.js** http/https modules - Proxy server implementation

## Core Components

### 1. Main Process (`src/main/main.js`)

Handles:
- Application lifecycle (single instance lock, quit behavior)
- System tray integration with context menu
- Window management (minimize to tray, start minimized)
- IPC communication with renderer
- Auto-start configuration
- Settings persistence via electron-store

**Important IPC Handlers:**
- `get-settings` / `save-settings` - Settings CRUD
- `start-server` / `stop-server` - Proxy control
- `get-server-status` - Status polling

### 2. Proxy Server (`src/main/proxy-server.js`)

A pure Node.js HTTP/HTTPS proxy implementation.

**Features:**
- Request forwarding with full header manipulation
- Basic Authentication validation
- Bearer Token validation
- IP whitelist with CIDR notation support
- Route whitelist with wildcard patterns
- SSL/TLS support (both server and target)
- Certificate verification bypass option
- Structured logging

**Key Methods:**
- `start()` / `stop()` - Server lifecycle
- `handleRequest()` - Main request handler
- `isIpAllowed()` - IP whitelist check
- `isRouteAllowed()` - Route whitelist check
- `isAuthenticated()` - Auth validation
- `forwardRequest()` - Actual proxying logic

### 3. Renderer (`src/renderer/`)

Modern single-page UI with:
- Dashboard with real-time stats and logs
- Settings forms for all configuration options
- Tag-based whitelist management
- Toast notifications

**State Management:**
- Centralized `state` object in `app.js`
- Settings synced with main process via IPC
- Log entries stored in memory (max 500)

## Build Commands

```bash
# Development
npm start           # Run in development mode
npm run dev         # Run with NODE_ENV=development

# Production builds
npm run build:win   # Windows (NSIS installer + portable)
npm run build:mac   # macOS (DMG + ZIP, x64 + ARM64)
npm run build:linux # Linux (AppImage + DEB)
npm run build       # All platforms
```

## Configuration Schema

Settings are stored via electron-store with this default schema:

```javascript
{
    // Server
    listenPort: 8080,
    listenHost: '0.0.0.0',
    targetUrl: 'http://localhost:3000',

    // Authentication
    authEnabled: false,
    authType: 'none',  // 'none' | 'basic' | 'bearer'
    basicUsername: '',
    basicPassword: '',
    bearerToken: '',

    // Whitelists
    ipWhitelistEnabled: false,
    ipWhitelist: [],           // ['192.168.1.0/24', '10.0.*.*']
    routeWhitelistEnabled: false,
    routeWhitelist: [],        // ['GET /api/*', '/health']

    // SSL/TLS
    useHttps: false,
    httpsKeyPath: '',
    httpsCertPath: '',
    skipCertVerification: false,
    targetUseHttps: false,

    // Application
    autoStart: false,
    startMinimized: false,
    serverAutoStart: false,
    loggingEnabled: true,
    logLevel: 'info'
}
```

## Development Notes

### Adding New Settings

1. Add default value in `main.js` electron-store defaults
2. Add IPC handler if custom logic needed
3. Add UI elements in `index.html`
4. Add JS handlers in `app.js`
5. Update save function to include new setting

### Modifying Proxy Behavior

All proxy logic is in `proxy-server.js`. Key extension points:
- `handleRequest()` - Add pre-processing
- `forwardRequest()` - Modify header manipulation
- Add new validation methods following `isIpAllowed()` pattern

### UI Styling

Uses CSS custom properties (variables) for theming. Main variables:
- `--bg-*` - Background colors
- `--text-*` - Text colors
- `--accent-*` - Brand/accent colors
- `--border-*` - Border styling

### Security Considerations

1. **Context Isolation** - Renderer cannot access Node APIs directly
2. **Preload Bridge** - Only specific APIs exposed via `contextBridge`
3. **CSP Headers** - Content Security Policy in HTML head
4. **Input Validation** - All user inputs validated before use
5. **XSS Prevention** - HTML escaping in `app.js`

## Testing Locally

1. Start a target server (e.g., `npx json-server --port 3000`)
2. Run `npm start`
3. Configure target URL to `http://localhost:3000`
4. Start the proxy
5. Make requests to `http://localhost:8080/your-endpoint`

## Common Issues

### Port Already in Use
The proxy checks port availability. If port is busy, error is returned to UI.

### Certificate Issues
For local HTTPS targets with self-signed certs, enable "Skip Certificate Verification".

### Auto-start Not Working
Requires proper application installation (not dev mode). Uses `app.setLoginItemSettings()`.

## Release Checklist

1. Update version in `package.json`
2. Update CHANGELOG if maintained
3. Test on target platforms
4. Run `npm run build`
5. Verify installers work correctly
6. Create GitHub release with artifacts
