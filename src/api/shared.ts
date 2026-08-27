/**
 * Shared utilities for all API route modules.
 * Single source of truth for db instance, auth, error handling, sanitization.
 */
import { SupabaseDB } from '../storage/supabase-db';
import logger from '../utils/logger';

// Singleton DB instance â€” shared across all routes
export const db = new SupabaseDB();

/** Safe error response â€” never expose internal details to the client */
export function safeError(error: unknown): string {
    if (error instanceof Error) {
        logger.error(`[Server] ${error.message}\n${error.stack}`);
    } else {
        logger.error(`[Server] ${String(error)}`);
    }
    return 'ÄÃ£ xáº£y ra lá»—i há»‡ thá»‘ng. Vui lÃ²ng thá»­ láº¡i sau.';
}

/** Input sanitization â€” strip HTML tags and dangerous characters */
export function sanitizeInput(input: string, maxLength: number = 200): string {
    if (!input || typeof input !== 'string') return '';
    return input
        .replace(/<[^>]*>/g, '')           // Strip HTML tags
        .replace(/[<>"'`;(){}]/g, '')       // Remove dangerous chars
        .trim()
        .substring(0, maxLength);
}

/** Extract userId from JWT â€” returns null and sends 401 if auth fails */
export async function requireAuth(req: any, res: any): Promise<string | null> {
    const authHeader = req.headers.authorization;
    let token = '';

    if (authHeader?.startsWith('Bearer ')) {
        token = authHeader.split(' ')[1];
    } else if (req.query.token) {
        token = req.query.token as string;
    }

    if (!token) {
        res.status(401).json({ error: 'Vui lÃ²ng Ä‘Äƒng nháº­p' });
        return null;
    }

    const verified = await db.verifyToken(token);
    if (!verified) {
        res.status(401).json({ error: 'PhiÃªn Ä‘Äƒng nháº­p háº¿t háº¡n' });
        return null;
    }
    return verified.user.id;
}

/** Require admin tier â€” returns null and sends 403 if not admin */
export async function requireAdmin(req: any, res: any): Promise<string | null> {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) { res.status(401).json({ error: 'Unauthorized' }); return null; }
    const token = authHeader.split(' ')[1];
    const verified = await db.verifyToken(token);
    if (!verified) { res.status(401).json({ error: 'Invalid token' }); return null; }
    const userId = verified.user.id;
    const profile = await db.getProfile(userId);
    if (profile?.tier !== 'admin') { res.status(403).json({ error: 'Admin only' }); return null; }
    return userId;
}

export { logger };

// ==================== M5: Error handling ====================

/** Custom error for database operations â€” includes operation context */
export class DatabaseError extends Error {
    public operation: string;
    public original: unknown;
    constructor(operation: string, original: unknown) {
        const msg = original instanceof Error ? original.message : String(original);
        super(`DB Error [${operation}]: ${msg}`);
        this.name = 'DatabaseError';
        this.operation = operation;
        this.original = original;
    }
}

/**
 * Global error handler middleware â€” mount after all routes.
 * Catches unhandled errors and returns consistent JSON responses.
 */
export function globalErrorHandler(err: Error, req: any, res: any, _next: any) {
    // Zod validation error
    if (err.name === 'ZodError') {
        return res.status(400).json({ error: 'Dá»¯ liá»‡u khÃ´ng há»£p lá»‡' });
    }
    // Database error
    if (err instanceof DatabaseError) {
        logger.error(`[DBError] ${err.operation}: ${err.message}`);
        return res.status(500).json({ error: 'Lá»—i cÆ¡ sá»Ÿ dá»¯ liá»‡u. Vui lÃ²ng thá»­ láº¡i.' });
    }
    // Unknown error
    logger.error(`[Server] Unhandled error: ${err.message}\n${err.stack}`);
    res.status(500).json({ error: 'ÄÃ£ xáº£y ra lá»—i há»‡ thá»‘ng.' });
}
