/**
 * Zod v4 validation schemas & middleware for Lead Hunter API.
 * M3 FIX: Request body validation cho tất cả endpoints.
 */
import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';

// ==================== SCHEMAS ====================

/** POST /api/scrape — tạo job scraping mới */
export const scrapeSchema = z.object({
    keyword: z.string().trim().min(1, 'Keyword là bắt buộc').max(200),
    location: z.string().trim().min(1, 'Location là bắt buộc').max(200),
    limit: z.coerce.number().int().min(1).max(10000).default(20),
    concurrency: z.coerce.number().int().min(1).max(10).default(3),
});

/** POST /api/payment/create — tạo đơn thanh toán */
export const paymentCreateSchema = z.object({
    plan: z.enum(['pro', 'business']),
});

/** PUT /api/admin/users/:id/tier — đổi tier user */
export const tierUpdateSchema = z.object({
    tier: z.enum(['free', 'pro', 'business', 'admin']),
});

/** POST /api/admin/sepay-config — cập nhật SePay config */
export const sepayConfigSchema = z.object({
    sepay_merchant_id: z.string().min(1, 'Merchant ID là bắt buộc'),
    sepay_secret_key: z.string().min(1, 'Secret key là bắt buộc'),
    sepay_env: z.enum(['sandbox', 'production']).default('sandbox'),
});

/** PUT /api/account/profile — cập nhật profile */
export const profileUpdateSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    avatar_url: z.string().url().optional(),
});

/** POST /api/account/keys — tạo API key mới */
export const apiKeyCreateSchema = z.object({
    name: z.string().min(1).max(50).default('Default Key'),
});

/** GET /api/leads — query params validation */
export const leadsQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().optional(),
    keyword: z.string().optional(),
    jobId: z.string().optional(),
    hasPhone: z.coerce.boolean().optional(),
    hasEmail: z.coerce.boolean().optional(),
    sortBy: z.enum(['name', 'rating', 'created_at']).default('created_at'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ==================== MIDDLEWARE ====================

interface ZodIssue {
    path: (string | number)[];
    message: string;
}

/**
 * Tạo middleware validate request body bằng Zod schema.
 * Nếu validation fail → trả 400 với chi tiết lỗi.
 * Nếu pass → gán parsed data vào req.body và next().
 */
export function validateBody<T extends z.ZodType>(schema: T) {
    return (req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            const issues = (result.error as { issues?: ZodIssue[] }).issues || [];
            return res.status(400).json({
                error: 'Dữ liệu không hợp lệ',
                details: issues.map((e: ZodIssue) => ({
                    field: e.path.join('.'),
                    message: e.message,
                })),
            });
        }
        req.body = result.data;
        next();
    };
}

/**
 * Tạo middleware validate query params bằng Zod schema.
 */
export function validateQuery<T extends z.ZodType>(schema: T) {
    return (req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.query);
        if (!result.success) {
            const issues = (result.error as { issues?: ZodIssue[] }).issues || [];
            return res.status(400).json({
                error: 'Query params không hợp lệ',
                details: issues.map((e: ZodIssue) => ({
                    field: e.path.join('.'),
                    message: e.message,
                })),
            });
        }
        // Don't reassign req.query (type mismatch) — attach to req body instead
        (req as any).validatedQuery = result.data;
        next();
    };
}
