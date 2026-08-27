/**
 * Lead Hunter â€” Express Server Entry Point
 *
 * Refactored from 975-line monolith to modular route architecture.
 * All business logic is in src/api/routes/*.ts
 * Shared utilities (db, auth, errors) are in src/api/shared.ts
 */
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import cors from 'cors';
import { db, logger, globalErrorHandler } from './api/shared';
import apiV1Router from './api/routes/v1';

// Route modules
import healthRoutes from './api/routes/health';
import leadsRoutes from './api/routes/leads';
import jobsRoutes from './api/routes/jobs';
import scrapeRoutes from './api/routes/scrape';
import accountRoutes from './api/routes/account';
import adminRoutes from './api/routes/admin';
import paymentRoutes from './api/routes/payment';
import exportRoutes from './api/routes/export';
import integrationsRoutes from './api/routes/integrations';
import auditRoutes from './api/routes/audit';
import analyticsRoutes from './api/routes/analytics';
import { applySaasSeo } from './seoTemplates';
import fs from 'fs';
import crypto from 'crypto';

const app = express();
app.set('x-powered-by', false);
app.set('trust proxy', 1);
const PORT = parseInt(process.env.PORT || '3456', 10);
const supabaseUrl = process.env.SUPABASE_URL || '';
const isSaasLanding = process.env.VITE_LANDING_MODE === 'saas';

function sendIndex(req: Request, res: Response) {
    const indexPath = path.join(__dirname, '..', 'public', 'index.html');
    if (!isSaasLanding) return res.sendFile(indexPath);
    const html = applySaasSeo(fs.readFileSync(indexPath, 'utf8'), req.path);
    const etag = `W/"${crypto.createHash('sha1').update(html).digest('hex')}"`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) return res.status(304).end();
    return res.send(html);
}

// ===== Security Headers =====
app.use((_req: Request, res: Response, next: NextFunction) => {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const scriptSrc = isSaasLanding ? "'self' 'unsafe-inline' https://apis.google.com" : "'self' 'unsafe-inline' https://cdn.jsdelivr.net https://unpkg.com https://static.cloudflareinsights.com https://apis.google.com";
    const styleSrc = isSaasLanding ? "'self' 'unsafe-inline'" : "'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com";
    const fontSrc = isSaasLanding ? "'self' https://cdn.jsdelivr.net" : "'self' https://fonts.gstatic.com https://cdn.jsdelivr.net";
    res.setHeader('Content-Security-Policy', `default-src 'self'; script-src ${scriptSrc}; style-src ${styleSrc}; font-src ${fontSrc}; img-src 'self' data: https:; connect-src 'self' ${supabaseUrl} https://*.supabase.co https://www.googleapis.com https://oauth2.googleapis.com; frame-src 'self' https://accounts.google.com https://*.supabase.co https://docs.google.com https://drive.google.com; base-uri 'self'; form-action 'self'; object-src 'none'`);
    next();
});

// ===== CORS =====
// Localhost dev origins are always allowed. Production origins come from the
// ALLOWED_ORIGINS env var (comma-separated), e.g. "https://yourdomain.com".
const ALLOWED_ORIGINS = [
    'http://localhost:3456', 'http://localhost:3457', 'http://localhost:3000', 'http://localhost:5173',
    ...(process.env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean),
];
app.use(cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
        callback(null, false);
    },
    credentials: true,
}));

// ===== Rate Limit =====
const rateLimit = require('express-rate-limit');
const createApiLimiter = (windowMs: number, max: number) => rateLimit({
    windowMs,
    max,
    message: { error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' },
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/admin/', createApiLimiter(5 * 60 * 1000, 60));
app.use('/api/payment/', createApiLimiter(5 * 60 * 1000, 40));
app.use('/api/scrape', createApiLimiter(1 * 60 * 1000, 30));
app.use('/api/', createApiLimiter(1 * 60 * 1000, 120));

// ===== Body parser + Static files =====
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '..', 'public'), {
    index: false,
    dotfiles: 'allow',
    setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', isSaasLanding ? 'public, max-age=300, stale-while-revalidate=86400' : 'no-cache, no-store, must-revalidate');
            if (!isSaasLanding) {
                res.setHeader('Pragma', 'no-cache');
                res.setHeader('Expires', '0');
            }
        } else {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
    }
}));

// ===== Mount API Routes =====
app.use('/api', healthRoutes);
app.use('/api', leadsRoutes);
app.use('/api', jobsRoutes);
app.use('/api', scrapeRoutes);
app.use('/api', accountRoutes);
app.use('/api', adminRoutes);
app.use('/api', paymentRoutes);
app.use('/api', exportRoutes);
app.use('/api', integrationsRoutes);
app.use('/api', auditRoutes);
app.use('/api', analyticsRoutes);
app.use('/api/v1', apiV1Router);

// ===== API 404 Fallback =====
app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint không tồn tại' });
});

// ===== SPA Fallback =====
app.get('/', (req, res) => {
    sendIndex(req, res);
});

app.all('{*path}', (req: Request, res: Response) => {
    if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: 'API endpoint không tồn tại' });
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    return sendIndex(req, res);
});

// ===== M5: Global Error Handler (after all routes) =====
app.use(globalErrorHandler);

// ===== Global Error Handlers =====
process.on('uncaughtException', (err) => {
    logger.error(`[CRITICAL] Uncaught Exception: ${err.message}`);
    logger.error(err.stack || '');
});

process.on('unhandledRejection', (reason: any) => {
    logger.error(`[CRITICAL] Unhandled Rejection: ${reason?.message || reason}`);
    if (reason?.stack) logger.error(reason.stack);
});

// ===== Graceful Shutdown =====
function gracefulShutdown(signal: string) {
    logger.info(`[Server] ${signal} received â€” shutting down gracefully...`);
    db.close();
    process.exit(0);
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// ===== Start Server =====
const server = app.listen(PORT, () => {
    logger.info(`ðŸš€ Lead Hunter Dashboard: http://localhost:${PORT}`);

    // Worker chạy riêng bằng PM2/ecosystem. Chỉ auto-start khi bật rõ ràng cho dev cục bộ.
    if (process.env.AUTO_START_WORKER !== 'true') return;
    try {
        const { fork } = require('child_process');
        const workerPath = path.join(__dirname, 'worker', 'worker.ts');
        const tsNodePath = require.resolve('ts-node/register');
        let restartCount = 0;
        const MAX_RESTARTS = 5;
        const BASE_RESTART_DELAY = 5000;
        function startWorker() {
            const w = fork(workerPath, [], {
                execArgv: ['-r', tsNodePath],
                env: { ...process.env, WORKER_CODE_VERSION: 'coverage-v1' },
                stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
            });
            w.stdout?.on('data', (d: Buffer) => { const m = d.toString().trim(); if (m) logger.info(`[Worker] ${m}`); });
            w.stderr?.on('data', (d: Buffer) => { const m = d.toString().trim(); if (m) logger.error(`[Worker] ${m}`); });
            w.on('exit', (code: number) => {
                restartCount++;
                if (restartCount > MAX_RESTARTS) {
                    logger.error(`[Worker] ÄÃ£ restart ${MAX_RESTARTS} láº§n liÃªn tiáº¿p. Dá»«ng tá»± Ä‘á»™ng restart.`);
                    return;
                }
                const delay = BASE_RESTART_DELAY * restartCount;
                logger.warn(`[Worker] Process exited (code ${code}). Restart láº§n ${restartCount}/${MAX_RESTARTS} sau ${delay / 1000}s...`);
                setTimeout(() => startWorker(), delay);
            });
            setTimeout(() => { if (w.exitCode === null) restartCount = 0; }, 30000);
            return w;
        }
        startWorker();
        logger.info('ðŸ”§ Worker process auto-started');
    } catch (e) {
        logger.error(`[Worker] Failed to start: ${e}`);
        logger.info('[Worker] Start manually: npx ts-node src/worker/worker.ts');
    }
});
server.setTimeout(30000);

export default app;
