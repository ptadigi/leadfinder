import { Request, Response, NextFunction } from 'express';
import { SupabaseDB } from '../../storage/supabase-db';
import logger from '../../utils/logger';

/**
 * API Key Authentication Middleware
 * 
 * Header: Authorization: Bearer sk_xxxx
 * 
 * Dashboard (no auth) → internal mode
 * API key → lookup Supabase → attach req.apiKey
 */

// Extend Express Request
declare global {
    namespace Express {
        interface Request {
            apiKey?: {
                id: number;
                key: string;
                name: string;
                tier: string;
                user_id: string | null;
                max_concurrent: number;
                daily_limit: number;
                requests_today: number;
                is_active: boolean;
            };
            isInternal?: boolean;
            userId?: string;
        }
    }
}

const db = new SupabaseDB();

/**
 * Auth middleware cho Public API routes (/api/v1)
 * - Nếu có Authorization header → validate API key
 * - Nếu không có → reject (401)
 */
export async function requireApiKey(req: Request, res: Response, next: NextFunction): Promise<void> {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'API key required. Use header: Authorization: Bearer sk_xxx' },
        });
        return;
    }

    const key = authHeader.substring(7);

    // Check if it's a Supabase JWT token (starts with eyJ)
    if (key.startsWith('eyJ')) {
        const result = await db.verifyToken(key);
        if (result?.user) {
            req.userId = result.user.id;
            req.isInternal = false;
            next();
            return;
        } else {
            res.status(401).json({
                success: false,
                error: { code: 'INVALID_TOKEN', message: 'Token hết hạn hoặc không hợp lệ' },
            });
            return;
        }
    }

    // Otherwise treat as API key
    const apiKey = await db.validateApiKey(key);

    if (!apiKey) {
        res.status(403).json({
            success: false,
            error: { code: 'INVALID_API_KEY', message: 'Invalid or deactivated API key' },
        });
        return;
    }

    req.apiKey = apiKey;
    req.userId = apiKey.user_id || undefined;
    next();
}

/**
 * Optional auth — cho dashboard routes
 * Nếu có API key/JWT → attach, nếu không → mark as internal
 */
export async function optionalAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
        const key = authHeader.substring(7);

        if (key.startsWith('eyJ')) {
            const result = await db.verifyToken(key);
            if (result?.user) {
                req.userId = result.user.id;
            }
        } else {
            const apiKey = await db.validateApiKey(key);
            if (apiKey) {
                req.apiKey = apiKey;
                req.userId = apiKey.user_id || undefined;
            }
        }
    } else {
        req.isInternal = true;
    }

    next();
}
