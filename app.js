import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';
import { createHash, randomBytes } from 'crypto';
import os from 'os';
import crypto from 'crypto';

// Import routes
import authRoutes from './routes/auth.js';
import passkeyRoutes from './routes/passkeys.js';
import itemsRoutes from './routes/items.js';
import categoriesRoutes from './routes/categories.js';
import roomsRoutes from './routes/rooms.js';
import locationsRoutes from './routes/locations.js';
import boxesRoutes from './routes/boxes.js';
import barcodeRoutes from './routes/barcode.js';
import emailRoutes from './routes/email.js';
import adminRoutes from './routes/admin.js';
import housesRoutes from './routes/houses.js';
import backupRoutes from './routes/backup.js';
import instanceBackupRoutes, { startInstanceBackupScheduler } from './routes/instanceBackups.js';
import { startTrashPurge } from './utils/itemTrash.js';
import vaultRoutes from './routes/vault.js';
import borrowRequestsRoutes from './routes/borrowRequests.js';
import maintenanceRoutes from './routes/maintenance.js';
import shoppingRoutes from './routes/shopping.js';
import activityRoutes from './routes/activity.js';
import notificationsRoutes from './routes/notifications.js';
import passport from 'passport';
import { BRAND_NAME, SUPPORT_EMAIL } from './utils/branding.js';
import { renderStartupSummary } from './utils/devConsole.js';
import { getUploadsRoot } from './utils/runtimePaths.js';

// Public v2 release line: Express app shell, security middleware, and API routing.

// Import KVKK-compliant logger
import { errorMiddleware, notFoundHandler } from './utils/logger.js';

// Import i18n configuration
import { i18nMiddleware, initI18n } from './config/i18n.js';

// Initialize i18n
await initI18n();

// Initialize database (this will create tables if they don't exist)
import './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const requestedClientDist = String(process.env.APP_CLIENT_DIST_DIR || 'dist').trim();
if (!/^dist(?:-[a-z0-9-]+)?$/i.test(requestedClientDist)) {
    throw new Error('APP_CLIENT_DIST_DIR must be a safe client build directory name such as dist or dist-custom.');
}
const clientDist = join(__dirname, 'client', requestedClientDist);
const NODE_ENV = process.env.NODE_ENV || 'development';
const clientIndexPath = join(clientDist, 'index.html');
if (NODE_ENV === 'production' && !fs.existsSync(clientIndexPath)) {
    throw new Error(`Production client build is missing: ${clientIndexPath}. Build the selected brand before starting the server.`);
}
const LOCAL_HTTP = process.env.HOMEINVENTORY_LOCAL_HTTP === 'true';
// The page shell sets the theme before the first paint with a small inline script.
// Allow exactly the scripts this build ships, by hash, instead of any inline code.
const shellScriptHashes = NODE_ENV === 'production'
    ? [...fs.readFileSync(clientIndexPath, 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)]
        .map(([, code]) => `'sha256-${createHash('sha256').update(code.replace(/\r\n?/g, '\n')).digest('base64')}'`)
    : [];
const SITE_URL = String(
    process.env.SITE_URL ||
    process.env.INDEXNOW_BASE_URL ||
    'http://localhost:5173'
).trim().replace(/\/+$/, '');

function logLegalConfigurationWarnings() {
    if (NODE_ENV !== 'production') {
        return;
    }

    let host = '';
    try {
        host = new URL(SITE_URL).hostname.replace(/^www\./, '');
    } catch {
        host = '';
    }

    if (!host || /(^|\.)localhost$/.test(host) || host === '127.0.0.1') {
        return;
    }

    const missingRequired = [
        ['APP_DATA_CONTROLLER_NAME', process.env.APP_DATA_CONTROLLER_NAME],
        ['APP_DATA_CONTROLLER_ADDRESS', process.env.APP_DATA_CONTROLLER_ADDRESS],
        ['SUPPORT_EMAIL', process.env.SUPPORT_EMAIL]
    ]
        .filter(([, value]) => !String(value || '').trim())
        .map(([name]) => name);

    const missingRecommended = [
        ['APP_DPO_EMAIL', process.env.APP_DPO_EMAIL],
        ['APP_PRIVACY_TRANSFER_DISCLOSURE', process.env.APP_PRIVACY_TRANSFER_DISCLOSURE],
        ['APP_PRIVACY_COMPLAINT_AUTHORITY', process.env.APP_PRIVACY_COMPLAINT_AUTHORITY]
    ]
        .filter(([, value]) => !String(value || '').trim())
        .map(([name]) => name);

    if (!missingRequired.length && !missingRecommended.length) {
        return;
    }

    console.warn('[Privacy] Production legal configuration is incomplete for this public deployment.');

    if (missingRequired.length) {
        console.warn(`[Privacy] Missing required identity/contact settings: ${missingRequired.join(', ')}`);
    }

    if (missingRecommended.length) {
        console.warn(`[Privacy] Missing recommended privacy disclosure settings: ${missingRecommended.join(', ')}`);
    }
}

function parseTrustProxySetting(value) {
    const normalized = String(value || '').trim();

    if (!normalized) {
        return false;
    }

    if (['false', '0', 'off', 'no'].includes(normalized.toLowerCase())) {
        return false;
    }

    if (['true', 'on', 'yes'].includes(normalized.toLowerCase())) {
        return true;
    }

    if (/^\d+$/.test(normalized)) {
        return Number.parseInt(normalized, 10);
    }

    return normalized;
}

const app = express();
app.disable('x-powered-by');
logLegalConfigurationWarnings();

// SECURITY: Trust proxy must match the real network topology.
// Default to disabled and let deployments opt in explicitly with TRUST_PROXY.
app.set('trust proxy', parseTrustProxySetting(process.env.TRUST_PROXY));

const siteOrigins = [];
try {
    const parsedSiteUrl = new URL(SITE_URL);
    siteOrigins.push(parsedSiteUrl.origin);
    if (!parsedSiteUrl.hostname.startsWith('www.')) {
        siteOrigins.push(`${parsedSiteUrl.protocol}//www.${parsedSiteUrl.host}`);
    }
} catch {
    // Ignore invalid env input and fall back to localhost-only dev origins below.
}

// SECURITY: Helmet helps secure Express apps by setting various HTTP headers
app.use(helmet({
    contentSecurityPolicy: NODE_ENV === 'production' ? {
        useDefaults: true,
        directives: {
            "default-src": ["'self'"],
            "connect-src": ["'self'", ...siteOrigins],
            "img-src": ["'self'", "data:", "blob:"],
            "style-src": ["'self'", "'unsafe-inline'"],
            // The nonce is never written into our pages. A proxy such as Cloudflare
            // reads it from this header to mark the bot check it adds itself.
            "script-src": ["'self'", ...shellScriptHashes, () => `'nonce-${randomBytes(16).toString('base64')}'`],
            "font-src": ["'self'", "data:"],
            ...(LOCAL_HTTP ? { "upgrade-insecure-requests": null } : {})
        }
    } : false,
    hsts: LOCAL_HTTP ? false : undefined,
    crossOriginEmbedderPolicy: false
}));
const PORT = process.env.PORT || 3001;
const FRONTEND_PORT = process.env.FRONTEND_PORT || 5173;
const HOST = process.env.HOST || (NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
// 250 MiB of media expands to roughly 334 MiB when embedded as base64 JSON.
// This is intentionally route-specific; regular API requests remain small.
const FULL_BACKUP_JSON_LIMIT = '360mb';

// Get local network IP address
function getLocalIP() {
    const interfaces = os.networkInterfaces();
    let fallback = 'localhost';
    
    for (const name of Object.keys(interfaces)) {
        if (/virtual|vmware|vbox|loopback|tunnel|tailscale/i.test(name)) {
            continue;
        }
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                if (iface.address.startsWith('169.254.')) {
                    continue;
                }
                return iface.address;
            }
        }
    }
    
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                if (iface.address.startsWith('169.254.')) {
                    continue;
                }
                return iface.address;
            }
        }
    }
    
    return fallback;
}

// Ensure uploads directory exists
const uploadsDir = getUploadsRoot(__dirname);
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Middleware
app.use(compression());

// SECURITY: Restricted CORS - only allow specific origins
const localIP = getLocalIP();
const allowedOrigins = [
    ...siteOrigins,
    'http://localhost:3000',
    `http://localhost:${FRONTEND_PORT}`,
    'http://127.0.0.1:3000',
    `http://127.0.0.1:${FRONTEND_PORT}`,
    `http://${localIP}:3000`,
    `http://${localIP}:${FRONTEND_PORT}`
];
const devLanOriginRegex = /^http:\/\/((localhost|127\.0\.0\.1)|((10|192\.168)\.\d{1,3}\.\d{1,3})|(172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}))(:\d+)?$/;
app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            callback(null, true);
        } else if (NODE_ENV !== 'production' && devLanOriginRegex.test(origin)) {
            callback(null, true);
        } else {
            // Do not throw a server error for disallowed origins.
            // Return no CORS headers so browsers block the request.
            callback(null, false);
        }
    },
    credentials: true
}));

app.use('/assets', express.static(join(clientDist, 'assets'), {
    immutable: true,
    maxAge: '1y',
    setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
}));
app.use('/brand-local', express.static(join(clientDist, 'brand-local'), {
    maxAge: '30d',
    setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=2592000');
    }
}));
app.use('/locales', express.static(join(clientDist, 'locales'), {
    maxAge: '30d',
    setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=2592000');
    }
}));

function getCanonicalSiteUrl() {
    try {
        const url = new URL(SITE_URL);
        if (!['http:', 'https:'].includes(url.protocol)) {
            throw new Error('Unsupported SITE_URL protocol');
        }

        url.hash = '';
        url.search = '';
        return url.toString().replace(/\/+$/, '');
    } catch {
        return 'http://localhost:5173';
    }
}

function sanitizeMetadataValue(value) {
    return String(value || '').replace(/[\r\n]+/g, ' ').trim();
}

function escapeXml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&apos;');
}

const canonicalSiteUrl = getCanonicalSiteUrl();

// Public metadata must be served before the language detector. Otherwise its
// Set-Cookie response makes these static resources ineligible for edge caching.
app.get('/robots.txt', (_req, res) => {
    const body = [
        'User-agent: *',
        'Allow: /',
        '',
        `Sitemap: ${canonicalSiteUrl}/sitemap.xml`,
        ''
    ].join('\n');

    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.type('text/plain; charset=utf-8').send(body);
});

app.get('/sitemap.xml', (_req, res) => {
    const entries = [
        ['/', 'daily', '1.0'],
        ['/landing', 'weekly', '0.9'],
        ['/login', 'weekly', '0.8'],
        ['/register', 'weekly', '0.8']
    ];
    const urls = entries.map(([pathname, changefreq, priority]) => [
        '  <url>',
        `    <loc>${escapeXml(`${canonicalSiteUrl}${pathname}`)}</loc>`,
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${priority}</priority>`,
        '  </url>'
    ].join('\n')).join('\n');
    const body = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        urls,
        '</urlset>',
        ''
    ].join('\n');

    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.type('application/xml; charset=utf-8').send(body);
});

app.get('/.well-known/security.txt', (_req, res) => {
    const configuredContact = sanitizeMetadataValue(process.env.SECURITY_CONTACT);
    const contact = configuredContact || `mailto:${sanitizeMetadataValue(SUPPORT_EMAIL)}`;
    const policy = sanitizeMetadataValue(
        process.env.SECURITY_POLICY_URL ||
        'https://github.com/asdteke/HomeInventory/security/policy'
    );
    const expires = new Date(Date.now() + (180 * 24 * 60 * 60 * 1000)).toISOString();
    const body = [
        `Contact: ${contact}`,
        `Expires: ${expires}`,
        'Preferred-Languages: tr, en',
        `Canonical: ${canonicalSiteUrl}/.well-known/security.txt`,
        `Policy: ${policy}`,
        ''
    ].join('\n');

    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.type('text/plain; charset=utf-8').send(body);
});

// Serve concrete public files without running request-language detection. The
// SPA shell itself still falls through to the existing localized catch-all.
app.use(express.static(clientDist, {
    index: false,
    maxAge: '1h',
    setHeaders: (res, filePath) => {
        const fileName = filePath.split(/[\\/]/).pop();
        if (fileName === 'sw.js' || fileName === 'index.html') {
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
        }
    }
}));

// The service worker answers shares from an installed phone app; without one the
// form still opens, just without the photo.
app.post('/share-target', (_req, res) => res.redirect(303, '/items/new'));

app.use('/api/backup/import', express.json({ limit: FULL_BACKUP_JSON_LIMIT }));
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(passport.initialize());

// i18n middleware - enables req.t() for translations
app.use(i18nMiddleware);

function buildRateLimitKey(req) {
    const token = String(req.cookies?.token || '').trim();
    if (!token) {
        return req.ip;
    }

    const tokenFingerprint = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex')
        .slice(0, 24);

    return `${req.ip}:${tokenFingerprint}`;
}

function createLocalizedRateLimitHandler({
    translationKey,
    fallback,
    code,
    retryAfterMinutes
}) {
    return (req, res, _next, options) => {
        let error = fallback;

        try {
            const translated = req?.t?.(translationKey);
            if (typeof translated === 'string' && translated.trim() && translated !== translationKey) {
                error = translated;
            }
        } catch {}

        return res.status(options?.statusCode || 429).json({
            error,
            code,
            retryAfterMinutes
        });
    };
}

// SECURITY: Keep a generous interactive limiter for day-to-day app usage,
// but avoid punishing normal inventory flows with long lockouts.
const interactiveApiLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: (req) => {
        if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
            return 600;
        }

        return 240;
    },
    handler: createLocalizedRateLimitHandler({
        translationKey: 'rate_limit.too_many_requests',
        fallback: 'Too many actions in a short time. Please try again in a few minutes.',
        code: 'API_RATE_LIMITED',
        retryAfterMinutes: 5
    }),
    standardHeaders: true,
    legacyHeaders: false,
    validate: false,
    keyGenerator: buildRateLimitKey
});

// Stricter limit for auth endpoints (login/register)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // Only 20 attempts per 15 minutes for auth
    handler: createLocalizedRateLimitHandler({
        translationKey: 'rate_limit.too_many_login_attempts',
        fallback: 'Too many login attempts. Please try again in 15 minutes.',
        code: 'AUTH_RATE_LIMITED',
        retryAfterMinutes: 15
    }),
    standardHeaders: true,
    legacyHeaders: false,
});

// Apply rate limiting to interactive app routes.
// Sensitive routes such as auth/reset, backup, and admin mail keep their own stricter policies.
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/auth/passkeys/login', authLimiter);
app.use('/api/auth/passkeys', interactiveApiLimiter);
app.use('/api/items', interactiveApiLimiter);
app.use('/api/categories', interactiveApiLimiter);
app.use('/api/rooms', interactiveApiLimiter);
app.use('/api/locations', interactiveApiLimiter);
app.use('/api/boxes', interactiveApiLimiter);
app.use('/api/houses', interactiveApiLimiter);
app.use('/api/barcode', interactiveApiLimiter);
app.use('/api/vault', interactiveApiLimiter);
app.use('/api/borrow-requests', interactiveApiLimiter);
app.use('/api/maintenance', interactiveApiLimiter);
app.use('/api/shopping', interactiveApiLimiter);
app.use('/api/activity', interactiveApiLimiter);
app.use('/api/notifications', interactiveApiLimiter);

// API Routes
app.use('/api/auth/passkeys', passkeyRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/items', itemsRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/locations', locationsRoutes);
app.use('/api/boxes', boxesRoutes);
app.use('/api/barcode', barcodeRoutes);
app.use('/api/email', emailRoutes);
app.use('/api/admin/backups', instanceBackupRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/houses', housesRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/vault', vaultRoutes);
app.use('/api/borrow-requests', borrowRequestsRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/shopping', shoppingRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/notifications', notificationsRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Server info endpoint for QR code generation
app.get('/api/server-info', (req, res) => {
    if (NODE_ENV === 'production' && process.env.EXPOSE_SERVER_INFO !== 'true') {
        return res.status(200).json({
            status: 'disabled',
            message: 'Server info endpoint is disabled in production'
        });
    }

    const localIP = getLocalIP();
    res.json({
        ip: localIP,
        backendPort: PORT,
        frontendPort: FRONTEND_PORT,
        frontendUrl: `http://${localIP}:${FRONTEND_PORT}`,
        timestamp: new Date().toISOString()
    });
});

app.use('/api', notFoundHandler);

// IndexNow key verification file endpoint: https://<host>/<INDEXNOW_KEY>.txt
app.get(/^\/([A-Za-z0-9-]{8,128})\.txt$/, (req, res) => {
    const configuredKey = (process.env.INDEXNOW_KEY || '').trim();
    const requestedKey = req.params[0];

    if (!configuredKey || requestedKey !== configuredKey) {
        return res.status(404).type('text/plain; charset=utf-8').send('Not found');
    }

    return res.status(200).type('text/plain; charset=utf-8').send(configuredKey);
});

// Handle SPA routing - return index.html for all non-API routes
app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Sayfa bulunamadı' });
    }
    // The SPA shell names the client chunk set. Never let a browser reuse an
    // older shell after a deploy or a local production rebuild.
    res.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');
    res.sendFile(clientIndexPath, { cacheControl: false });
});

// Error handling middleware (KVKK uyumlu)
app.use(errorMiddleware);

// Start server on configurable host; defaults to all network interfaces.
app.listen(PORT, HOST, () => {
    // In production the server also serves the built client, so the app
    // lives on PORT; FRONTEND_PORT is only the Vite dev server.
    const isProduction = NODE_ENV === 'production';
    const appPort = isProduction ? PORT : FRONTEND_PORT;
    const frontendUrl = String(process.env.SITE_URL || `http://localhost:${appPort}`)
        .trim()
        .replace(/\/+$/, '');
    const backendUrl = `http://localhost:${PORT}`;
    const hasLanAddress = localIP && localIP !== 'localhost' && localIP !== '127.0.0.1';
    const networkBackendUrl = hasLanAddress ? `http://${localIP}:${PORT}` : null;
    const networkFrontendUrl = hasLanAddress ? `http://${localIP}:${appPort}` : null;

    console.log(renderStartupSummary({
        appName: BRAND_NAME,
        status: 'Ready',
        frontendUrl,
        backendUrl,
        lanAppUrl: networkFrontendUrl,
        lanApiUrl: networkBackendUrl,
        mode: isProduction ? 'Production' : 'Development',
        helpText: 'Use Ctrl+C to stop'
    }));

    startInstanceBackupScheduler();
    startTrashPurge();
});
