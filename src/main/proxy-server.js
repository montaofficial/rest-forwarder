/**
 * REST Forwarder - Proxy Server Module
 *
 * @author Simone Montanari
 * @license MIT
 *
 * This module handles:
 * - HTTP/HTTPS server creation
 * - Request proxying and forwarding
 * - Authentication (Basic/Bearer)
 * - IP whitelisting
 * - Route filtering
 * - SSL/TLS certificate handling
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const dns = require('dns');
const { URL } = require('url');

// Force IPv4 first for DNS lookups (fixes localhost resolving to ::1)
dns.setDefaultResultOrder('ipv4first');

class ProxyServer {
    /**
     * Creates a new ProxyServer instance
     * @param {Object} config - Server configuration
     * @param {Function} logCallback - Callback for logging messages
     */
    constructor(config, logCallback) {
        this.config = config;
        this.logCallback = logCallback || (() => {});
        this.server = null;
        this.requestCount = 0;
        this.startTime = null;
    }

    /**
     * Logs a message with timestamp and level
     * @param {string} level - Log level (info, warn, error, debug)
     * @param {string} message - Message to log
     * @param {Object} data - Additional data
     */
    log(level, message, data = {}) {
        if (!this.config.loggingEnabled) return;

        const logEntry = {
            timestamp: new Date().toISOString(),
            level,
            message,
            ...data
        };

        this.logCallback(logEntry);
    }

    /**
     * Validates incoming request IP against whitelist
     * @param {string} ip - Client IP address
     * @returns {boolean} - Whether IP is allowed
     */
    isIpAllowed(ip) {
        if (!this.config.ipWhitelistEnabled || !this.config.ipWhitelist.length) {
            return true;
        }

        // Normalize IPv6 localhost to IPv4
        const normalizedIp = ip === '::1' ? '127.0.0.1' : ip.replace(/^::ffff:/, '');

        return this.config.ipWhitelist.some(allowedIp => {
            // Handle CIDR notation
            if (allowedIp.includes('/')) {
                return this.isIpInCidr(normalizedIp, allowedIp);
            }
            // Handle wildcard patterns
            if (allowedIp.includes('*')) {
                const pattern = allowedIp.replace(/\./g, '\\.').replace(/\*/g, '.*');
                return new RegExp(`^${pattern}$`).test(normalizedIp);
            }
            return normalizedIp === allowedIp;
        });
    }

    /**
     * Checks if an IP is within a CIDR range
     * @param {string} ip - IP address to check
     * @param {string} cidr - CIDR notation (e.g., 192.168.1.0/24)
     * @returns {boolean}
     */
    isIpInCidr(ip, cidr) {
        const [range, bits] = cidr.split('/');
        const mask = ~(2 ** (32 - parseInt(bits)) - 1);

        const ipNum = this.ipToNumber(ip);
        const rangeNum = this.ipToNumber(range);

        return (ipNum & mask) === (rangeNum & mask);
    }

    /**
     * Converts IP address to numeric representation
     * @param {string} ip - IP address
     * @returns {number}
     */
    ipToNumber(ip) {
        return ip.split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet), 0) >>> 0;
    }

    /**
     * Validates incoming request path against route whitelist
     * @param {string} path - Request path
     * @param {string} method - HTTP method
     * @returns {boolean} - Whether route is allowed
     */
    isRouteAllowed(path, method) {
        if (!this.config.routeWhitelistEnabled || !this.config.routeWhitelist.length) {
            return true;
        }

        return this.config.routeWhitelist.some(route => {
            // Route format: "METHOD /path" or just "/path" (any method) or "GET /api/*"
            const parts = route.trim().split(/\s+/);

            let routeMethod = '*';
            let routePath = route;

            if (parts.length >= 2) {
                routeMethod = parts[0].toUpperCase();
                routePath = parts.slice(1).join(' ');
            }

            // Check method
            if (routeMethod !== '*' && routeMethod !== method.toUpperCase()) {
                return false;
            }

            // Check path with wildcard support
            if (routePath.includes('*')) {
                const pattern = routePath.replace(/\*/g, '.*');
                return new RegExp(`^${pattern}$`).test(path);
            }

            return path === routePath || path.startsWith(routePath + '/');
        });
    }

    /**
     * Validates authentication credentials
     * @param {Object} req - HTTP request object
     * @returns {boolean} - Whether authentication is valid
     */
    isAuthenticated(req) {
        if (!this.config.authEnabled || this.config.authType === 'none') {
            return true;
        }

        const authHeader = req.headers['authorization'];

        if (!authHeader) {
            return false;
        }

        if (this.config.authType === 'basic') {
            if (!authHeader.startsWith('Basic ')) {
                return false;
            }

            const credentials = Buffer.from(authHeader.slice(6), 'base64').toString();
            const [username, password] = credentials.split(':');

            return username === this.config.basicUsername &&
                   password === this.config.basicPassword;
        }

        if (this.config.authType === 'bearer') {
            if (!authHeader.startsWith('Bearer ')) {
                return false;
            }

            const token = authHeader.slice(7);
            return token === this.config.bearerToken;
        }

        return false;
    }

    /**
     * Gets client IP from request
     * @param {Object} req - HTTP request object
     * @returns {string} - Client IP address
     */
    getClientIp(req) {
        return req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
               req.headers['x-real-ip'] ||
               req.socket.remoteAddress ||
               'unknown';
    }

    /**
     * Forwards request to target server
     * @param {Object} req - Incoming request
     * @param {Object} res - Outgoing response
     */
    forwardRequest(req, res) {
        const clientIp = this.getClientIp(req);
        const startTime = Date.now();
        this.requestCount++;

        // Parse target URL
        let targetUrl;
        try {
            targetUrl = new URL(this.config.targetUrl);
        } catch (e) {
            this.log('error', 'Invalid target URL', { targetUrl: this.config.targetUrl });
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Invalid target URL configuration' }));
            return;
        }

        // Build target path
        const targetPath = targetUrl.pathname === '/'
            ? req.url
            : targetUrl.pathname + req.url;

        // Prepare headers (remove hop-by-hop headers)
        const headers = { ...req.headers };
        delete headers['host'];
        delete headers['connection'];
        delete headers['keep-alive'];
        delete headers['proxy-authenticate'];
        delete headers['proxy-authorization'];
        delete headers['te'];
        delete headers['trailers'];
        delete headers['transfer-encoding'];
        delete headers['upgrade'];

        // Set forwarding headers
        headers['host'] = targetUrl.host;
        headers['x-forwarded-for'] = clientIp;
        headers['x-forwarded-proto'] = this.config.useHttps ? 'https' : 'http';
        headers['x-forwarded-host'] = req.headers['host'];

        // Determine protocol
        const isTargetHttps = targetUrl.protocol === 'https:' || this.config.targetUseHttps;
        const httpModule = isTargetHttps ? https : http;

        // Resolve hostname - use 127.0.0.1 for localhost to avoid IPv6 issues
        let resolvedHostname = targetUrl.hostname;
        if (resolvedHostname === 'localhost') {
            resolvedHostname = '127.0.0.1';
        }

        const options = {
            hostname: resolvedHostname,
            port: targetUrl.port || (isTargetHttps ? 443 : 80),
            path: targetPath,
            method: req.method,
            headers: headers,
            timeout: 30000,
            // Force IPv4 for local addresses to avoid ::1 resolution issues
            family: 4
        };

        // Skip certificate verification if configured
        if (isTargetHttps && this.config.skipCertVerification) {
            options.rejectUnauthorized = false;
            options.requestCert = false;
        }

        this.log('info', 'Forwarding request', {
            method: req.method,
            path: req.url,
            target: `${targetUrl.origin}${targetPath}`,
            clientIp,
            requestId: this.requestCount
        });

        const proxyReq = httpModule.request(options, (proxyRes) => {
            // Copy response headers
            const responseHeaders = { ...proxyRes.headers };

            // Remove problematic headers
            delete responseHeaders['transfer-encoding'];

            res.writeHead(proxyRes.statusCode, responseHeaders);
            proxyRes.pipe(res);

            proxyRes.on('end', () => {
                const duration = Date.now() - startTime;
                this.log('info', 'Request completed', {
                    method: req.method,
                    path: req.url,
                    statusCode: proxyRes.statusCode,
                    duration: `${duration}ms`,
                    clientIp,
                    requestId: this.requestCount
                });
            });
        });

        proxyReq.on('error', (error) => {
            const duration = Date.now() - startTime;
            this.log('error', 'Proxy request failed', {
                method: req.method,
                path: req.url,
                error: error.message,
                duration: `${duration}ms`,
                clientIp,
                requestId: this.requestCount
            });

            if (!res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    error: 'Bad Gateway',
                    message: error.message
                }));
            }
        });

        proxyReq.on('timeout', () => {
            proxyReq.destroy();
            this.log('error', 'Proxy request timeout', {
                method: req.method,
                path: req.url,
                clientIp,
                requestId: this.requestCount
            });

            if (!res.headersSent) {
                res.writeHead(504, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    error: 'Gateway Timeout',
                    message: 'Target server did not respond in time'
                }));
            }
        });

        // Pipe request body
        req.pipe(proxyReq);
    }

    /**
     * Handles incoming requests
     * @param {Object} req - HTTP request
     * @param {Object} res - HTTP response
     */
    handleRequest(req, res) {
        const clientIp = this.getClientIp(req);

        // CORS preflight handling
        if (req.method === 'OPTIONS') {
            res.writeHead(200, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
                'Access-Control-Max-Age': '86400'
            });
            res.end();
            return;
        }

        // Check IP whitelist
        if (!this.isIpAllowed(clientIp)) {
            this.log('warn', 'IP blocked', { clientIp, path: req.url });
            res.writeHead(403, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                error: 'Forbidden',
                message: 'Your IP is not whitelisted'
            }));
            return;
        }

        // Check route whitelist
        if (!this.isRouteAllowed(req.url, req.method)) {
            this.log('warn', 'Route blocked', {
                clientIp,
                method: req.method,
                path: req.url
            });
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                error: 'Not Found',
                message: 'This route is not allowed'
            }));
            return;
        }

        // Check authentication
        if (!this.isAuthenticated(req)) {
            this.log('warn', 'Authentication failed', { clientIp, path: req.url });

            const headers = { 'Content-Type': 'application/json' };
            if (this.config.authType === 'basic') {
                headers['WWW-Authenticate'] = 'Basic realm="REST Forwarder"';
            }

            res.writeHead(401, headers);
            res.end(JSON.stringify({
                error: 'Unauthorized',
                message: 'Authentication required'
            }));
            return;
        }

        // Forward the request
        this.forwardRequest(req, res);
    }

    /**
     * Starts the proxy server
     */
    start() {
        const requestHandler = (req, res) => this.handleRequest(req, res);

        if (this.config.useHttps) {
            // HTTPS server
            try {
                const httpsOptions = {
                    key: fs.readFileSync(this.config.httpsKeyPath),
                    cert: fs.readFileSync(this.config.httpsCertPath)
                };
                this.server = https.createServer(httpsOptions, requestHandler);
            } catch (error) {
                throw new Error(`Failed to load SSL certificates: ${error.message}`);
            }
        } else {
            // HTTP server
            this.server = http.createServer(requestHandler);
        }

        this.server.on('error', (error) => {
            this.log('error', 'Server error', { error: error.message });
            throw error;
        });

        this.server.listen(this.config.listenPort, this.config.listenHost, () => {
            this.startTime = new Date();
            this.log('info', 'Server started', {
                host: this.config.listenHost,
                port: this.config.listenPort,
                protocol: this.config.useHttps ? 'HTTPS' : 'HTTP',
                target: this.config.targetUrl
            });
        });
    }

    /**
     * Stops the proxy server
     */
    stop() {
        if (this.server) {
            this.server.close(() => {
                this.log('info', 'Server stopped', {
                    uptime: this.startTime ? `${Date.now() - this.startTime.getTime()}ms` : 'N/A',
                    totalRequests: this.requestCount
                });
            });
            this.server = null;
        }
    }

    /**
     * Returns whether the server is currently running
     * @returns {boolean}
     */
    isRunning() {
        return this.server !== null && this.server.listening;
    }

    /**
     * Returns server statistics
     * @returns {Object}
     */
    getStats() {
        return {
            running: this.isRunning(),
            requestCount: this.requestCount,
            startTime: this.startTime,
            uptime: this.startTime ? Date.now() - this.startTime.getTime() : 0
        };
    }
}

module.exports = ProxyServer;
