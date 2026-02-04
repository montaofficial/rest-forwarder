# REST Forwarder

<p align="center">
  <img src="assets/icon.png" alt="REST Forwarder Logo" width="128" height="128">
</p>

<p align="center">
  <strong>A powerful, modern REST API proxy and forwarder with authentication and security features</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#installation">Installation</a> •
  <a href="#usage">Usage</a> •
  <a href="#configuration">Configuration</a> •
  <a href="#building">Building</a> •
  <a href="#license">License</a>
</p>

---

## Overview

**REST Forwarder** is a cross-platform desktop application built with Electron that allows you to proxy and forward REST API requests to a target server. It's perfect for:

- 🔒 Adding authentication to APIs that don't have it
- 🌐 Exposing local services on specific network interfaces
- 🛡️ Restricting access by IP address or route
- 🔧 Development and testing of API integrations
- 📊 Monitoring and logging API traffic

## Features

### Core Functionality
- ✅ **HTTP/HTTPS Request Forwarding** - Forward any HTTP method (GET, POST, PUT, DELETE, PATCH, etc.)
- ✅ **All Network Interfaces** - Listen on any interface (localhost, LAN, all interfaces)
- ✅ **Header Preservation** - Maintains original request headers with proper forwarding headers

### Authentication
- ✅ **Basic Authentication** - Username/password protection with HTTP Basic Auth
- ✅ **Bearer Token** - API key/token authentication support
- ✅ **No Authentication** - Option to run without any authentication

### Security
- ✅ **IP Whitelisting** - Restrict access to specific IP addresses
- ✅ **CIDR Notation** - Support for IP ranges (e.g., `192.168.1.0/24`)
- ✅ **Wildcard Patterns** - Flexible IP matching (e.g., `192.168.*.*`)
- ✅ **Route Whitelisting** - Allow only specific API endpoints
- ✅ **Method Filtering** - Restrict by HTTP method (e.g., `GET /api/users`)

### SSL/TLS
- ✅ **HTTPS Server** - Run the proxy with SSL/TLS encryption
- ✅ **Certificate Support** - Use your own SSL certificates
- ✅ **Skip Verification** - Bypass certificate validation for self-signed certs
- ✅ **Force HTTPS** - Always use HTTPS when connecting to target

### Application
- ✅ **System Tray** - Runs minimized in system tray
- ✅ **Auto-start** - Launch on system startup
- ✅ **Start Minimized** - Option to start hidden in tray
- ✅ **Persistent Settings** - All configurations saved automatically
- ✅ **Real-time Logging** - View request logs in real-time
- ✅ **Cross-platform** - Works on Windows and macOS

## Screenshots

<p align="center">
  <img src="docs/screenshot-dashboard.png" alt="Dashboard" width="800">
  <br><em>Dashboard with server controls and real-time logging</em>
</p>

<p align="center">
  <img src="docs/screenshot-settings.png" alt="Settings" width="800">
  <br><em>Comprehensive settings for proxy, authentication, and security</em>
</p>

## Installation

### Download Pre-built Binaries

Download the latest release for your platform from the [Releases](https://github.com/simonemontanari/rest-forwarder/releases) page:

| Platform | Download |
|----------|----------|
| Windows (Installer) | `REST-Forwarder-Setup-x.x.x.exe` |
| Windows (Portable) | `REST-Forwarder-x.x.x-portable.exe` |
| macOS (Intel) | `REST-Forwarder-x.x.x-x64.dmg` |
| macOS (Apple Silicon) | `REST-Forwarder-x.x.x-arm64.dmg` |
| Linux (AppImage) | `REST-Forwarder-x.x.x.AppImage` |
| Linux (Debian) | `rest-forwarder_x.x.x_amd64.deb` |

### Build from Source

```bash
# Clone the repository
git clone https://github.com/simonemontanari/rest-forwarder.git
cd rest-forwarder

# Install dependencies
npm install

# Run in development mode
npm start

# Build for your platform
npm run build:win   # Windows
npm run build:mac   # macOS
npm run build:linux # Linux
```

## Usage

### Quick Start

1. **Launch** REST Forwarder
2. **Configure** your target URL (e.g., `http://localhost:3000`)
3. **Set** the listen port (default: 8080)
4. **Start** the server
5. **Send** requests to `http://localhost:8080/your-endpoint`

### Example Use Cases

#### Adding Authentication to a Local API

Your local API server runs on port 3000 without authentication. You want to expose it with Basic Auth:

1. Set **Target URL**: `http://localhost:3000`
2. Set **Listen Port**: `8080`
3. Enable **Authentication** → **Basic Auth**
4. Set **Username** and **Password**
5. Start the server

Now clients must authenticate to access your API:

```bash
curl -u username:password http://localhost:8080/api/data
```

#### Exposing API on LAN with IP Restriction

You want team members on your network to access an API, but only from specific IPs:

1. Set **Listen Host**: `0.0.0.0` (all interfaces)
2. Enable **IP Whitelist**
3. Add allowed IPs: `192.168.1.0/24` (entire subnet) or specific IPs
4. Start the server

#### Proxying to HTTPS with Self-Signed Certificate

Your target server uses a self-signed certificate:

1. Set **Target URL**: `https://internal-server:8443`
2. Enable **Skip Certificate Verification**
3. Start the server

## Configuration

### Server Settings

| Setting | Default | Description |
|---------|---------|-------------|
| Listen Host | `0.0.0.0` | Network interface to bind to |
| Listen Port | `8080` | Port to listen on |
| Target URL | `http://localhost:3000` | URL to forward requests to |

### Authentication

| Setting | Options | Description |
|---------|---------|-------------|
| Auth Type | None, Basic, Bearer | Type of authentication required |
| Username | - | Username for Basic auth |
| Password | - | Password for Basic auth |
| Bearer Token | - | Token for Bearer auth |

### IP Whitelist

Supports multiple formats:
- Single IP: `192.168.1.100`
- CIDR notation: `192.168.1.0/24`
- Wildcard: `192.168.*.*`
- Localhost: `127.0.0.1`

### Route Whitelist

Format: `[METHOD] /path`

Examples:
- `/api/*` - Any method, any path starting with /api/
- `GET /api/users` - Only GET requests to /api/users
- `POST /api/data` - Only POST requests to /api/data
- `/health` - Any method to /health endpoint

### SSL/TLS

| Setting | Description |
|---------|-------------|
| Enable HTTPS | Run proxy server with HTTPS |
| SSL Key Path | Path to your SSL private key file |
| SSL Cert Path | Path to your SSL certificate file |
| Force HTTPS to Target | Always use HTTPS for target connection |
| Skip Cert Verification | Ignore SSL certificate errors |

### Application Settings

| Setting | Description |
|---------|-------------|
| Start with System | Launch automatically on login |
| Start Minimized | Start in system tray |
| Auto-start Server | Start proxy server automatically |
| Enable Logging | Log requests to the dashboard |
| Log Level | Error, Warning, Info, Debug |

## API Headers

REST Forwarder adds the following headers to forwarded requests:

| Header | Description |
|--------|-------------|
| `X-Forwarded-For` | Original client IP address |
| `X-Forwarded-Proto` | Original protocol (http/https) |
| `X-Forwarded-Host` | Original host header |

## Building

### Prerequisites

- Node.js 18+ and npm
- For macOS builds: macOS with Xcode Command Line Tools
- For Windows builds: Windows or wine on Linux

### Build Commands

```bash
# Install dependencies
npm install

# Development
npm start
npm run dev  # with NODE_ENV=development

# Production builds
npm run build:win    # Windows (NSIS + Portable)
npm run build:mac    # macOS (DMG + ZIP)
npm run build:linux  # Linux (AppImage + DEB)
npm run build        # All platforms

# Package without building installer
npm run pack
```

### Build Output

Built files are placed in the `dist/` directory:

```
dist/
├── win-unpacked/           # Windows unpacked app
├── REST Forwarder Setup x.x.x.exe  # Windows NSIS installer
├── REST Forwarder x.x.x.exe        # Windows portable
├── mac/                    # macOS app
├── REST Forwarder-x.x.x.dmg        # macOS DMG
├── REST Forwarder-x.x.x-mac.zip    # macOS ZIP
└── REST Forwarder-x.x.x.AppImage   # Linux AppImage
```

## Troubleshooting

### Port Already in Use

If you see "EADDRINUSE" error:
- Choose a different port
- Check what's using the port: `netstat -an | findstr :8080` (Windows) or `lsof -i :8080` (macOS/Linux)

### Connection Refused to Target

- Verify target URL is correct
- Check if target server is running
- If using HTTPS, try enabling "Skip Certificate Verification"

### Auto-start Not Working

Auto-start only works with installed application, not in development mode.

### macOS Security Warning

On first launch, macOS may block the app:
1. Open **System Preferences** → **Security & Privacy**
2. Click **Open Anyway** for REST Forwarder

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Author

**Simone Montanari**

- GitHub: [@simonemontanari](https://github.com/simonemontanari)

## Acknowledgments

- Built with [Electron](https://www.electronjs.org/)
- Settings persistence with [electron-store](https://github.com/sindresorhus/electron-store)
- Packaging with [electron-builder](https://www.electron.build/)

---

<p align="center">
  Made with ❤️ by Simone Montanari
</p>
