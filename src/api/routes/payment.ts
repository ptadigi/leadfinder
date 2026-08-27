/**
 * Payment routes — SePay integration, IPN webhook, order status.
 */
import { createHmac, timingSafeEqual } from 'crypto';
import { Router } from 'express';
import { db, safeError, logger } from '../shared';
import { getPlans, getSepayConfig as getSepayCfg } from '../../settings';
import { validateBody, paymentCreateSchema } from '../middleware/validation';
import { retrieveAuthoritativeOrder } from '../sepay-client';

const router = Router();

// Source-code access token TTL (hours). Bank transfers can settle slowly, so the
// delivery link must stay valid long enough for a legit buyer to pay + return.
const SOURCE_TOKEN_TTL_HOURS = parseInt(process.env.SEPAY_ACCESS_TOKEN_TTL_HOURS || '168', 10);

/**
 * Dedicated secret for source-code access tokens. FAIL-CLOSED: no hardcoded
 * fallback. Throwing here yields a 500 at the route rather than issuing a
 * forgeable token. Deploy must set SEPAY_ACCESS_SECRET (>=16 chars).
 */
function getAccessSecret(): string {
    const s = process.env.SEPAY_ACCESS_SECRET;
    if (!s || s.length < 16) {
        throw new Error('SEPAY_ACCESS_SECRET is required (>=16 chars) — refusing to issue/verify source access token');
    }
    return s;
}

/** Constant-time comparison of two hex/ascii strings (length-guarded). */
function safeEqual(a: string, b: string): boolean {
    const ab = Buffer.from(a);
    const bb = Buffer.from(b);
    if (ab.length !== bb.length) return false;
    return timingSafeEqual(ab, bb);
}

function getPlanPricing(): Record<string, { amount: number; name: string }> {
    const plans = getPlans();
    const result: Record<string, { amount: number; name: string }> = {};
    for (const [key, plan] of Object.entries(plans)) {
        if (key !== 'free' && plan.price > 0) {
            result[key] = { amount: plan.price, name: `Gói ${plan.name}` };
        }
    }
    return result;
}

const SOURCE_CODE_PRODUCT = {
    plan: 'source_code',
    amount: 799000,
    name: 'Source code LeadFinder',
};

function getPublicBaseUrl(req: any): string {
    return process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
}

function getZaloInviteUrl(): string {
    return process.env.ZALO_GROUP_URL || 'https://zalo.me/g/ge67ua1qpssapl9jwvbj';
}

/**
 * Signed, expiring capability token gating source-code delivery links.
 * Format: "<invoiceNumber>.<expUnixSeconds>.<hmacHex>" — full-length HMAC-SHA256,
 * no truncation, dedicated secret (never a payment-gateway secret), bounded TTL.
 */
export function getSourceAccessToken(invoiceNumber: string): string {
    const secret = getAccessSecret();
    const exp = Math.floor(Date.now() / 1000) + SOURCE_TOKEN_TTL_HOURS * 3600;
    const payload = `${invoiceNumber}.${exp}`;
    const mac = createHmac('sha256', secret).update(payload).digest('hex');
    return `${payload}.${mac}`;
}

export function isValidSourceAccessToken(invoiceNumber: string, token: unknown): boolean {
    if (typeof token !== 'string') return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [tokenInvoice, expStr, mac] = parts;
    if (tokenInvoice !== invoiceNumber) return false;
    const exp = parseInt(expStr, 10);
    if (!Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000)) return false;

    let secret: string;
    try {
        secret = getAccessSecret();
    } catch {
        return false; // fail-closed: unconfigured secret can never verify
    }
    const expectedMac = createHmac('sha256', secret).update(`${tokenInvoice}.${expStr}`).digest('hex');
    return safeEqual(mac, expectedMac);
}

async function requireUser(req: any, res: any) {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Unauthorized' });
        return null;
    }
    const token = authHeader.split(' ')[1];
    const verified = await db.verifyToken(token);
    if (!verified) {
        res.status(401).json({ error: 'Invalid token' });
        return null;
    }
    return verified;
}

// POST /api/payment/create
router.post('/payment/create', validateBody(paymentCreateSchema), async (req, res) => {
    const verified = await requireUser(req, res);
    if (!verified) return;
    const userId = verified.user.id;

    // M3: plan already validated by Zod (must be 'pro' or 'business')
    const { plan } = req.body;
    const planPricing = getPlanPricing();
    if (!planPricing[plan]) {
        return res.status(400).json({ error: 'Plan không hợp lệ (pro/business)' });
    }

    const pricing = planPricing[plan];
    const invoiceNumber = `LH-${plan.toUpperCase()}-${Date.now()}`;

    await db.getClient().from('orders').insert({
        user_id: userId, plan, amount: pricing.amount,
        invoice_number: invoiceNumber, status: 'pending',
    });

    const sepayConfig = getSepayCfg();
    if (!sepayConfig.merchant_id || !sepayConfig.secret_key) {
        return res.status(503).json({ error: 'Cổng thanh toán chưa được cấu hình. Liên hệ admin.' });
    }

    try {
        const { SePayPgClient } = require('sepay-pg-node');
        const client = new SePayPgClient({
            env: sepayConfig.env, merchant_id: sepayConfig.merchant_id,
            secret_key: sepayConfig.secret_key,
        });

        const baseUrl = getPublicBaseUrl(req);
        const checkoutURL = client.checkout.initCheckoutUrl();
        const formFields = client.checkout.initOneTimePaymentFields({
            operation: 'PURCHASE', payment_method: 'BANK_TRANSFER',
            order_invoice_number: invoiceNumber, order_amount: pricing.amount,
            currency: 'VND',
            order_description: `Lead Hunter — ${pricing.name} (${verified.user.email})`,
            customer_id: userId,
            success_url: `${baseUrl}/payment-result?status=success&invoice=${invoiceNumber}`,
            error_url: `${baseUrl}/payment-result?status=error&invoice=${invoiceNumber}`,
            cancel_url: `${baseUrl}/payment-result?status=cancel&invoice=${invoiceNumber}`,
            custom_data: JSON.stringify({ userId, plan }),
        });

        logger.info(`[Payment] Order created: ${invoiceNumber} — ${pricing.name} (${pricing.amount}đ) for ${userId}`);
        res.json({ checkoutURL, formFields, invoiceNumber });
    } catch (e) {
        logger.error(`[Payment] SePay SDK error: ${e}`);
        res.status(500).json({ error: 'Lỗi tạo thanh toán. Vui lòng thử lại sau.' });
    }
});

// POST /api/payment/source-code/create — bán source code LeadFinder
router.post('/payment/source-code/create', async (req, res) => {
    const authHeader = req.headers.authorization;
    let userId: string | null = null;
    let customerEmail = 'guest';
    if (authHeader?.startsWith('Bearer ')) {
        const verified = await db.verifyToken(authHeader.split(' ')[1]);
        if (verified) {
            userId = verified.user.id;
            customerEmail = verified.user.email || 'guest';
        }
    }

    const invoiceNumber = `LH-SOURCE-${Date.now()}`;
    const accessToken = getSourceAccessToken(invoiceNumber);

    await db.getClient().from('orders').insert({
        user_id: userId,
        plan: SOURCE_CODE_PRODUCT.plan,
        amount: SOURCE_CODE_PRODUCT.amount,
        invoice_number: invoiceNumber,
        status: 'pending',
    });

    const sepayConfig = getSepayCfg();
    if (!sepayConfig.merchant_id || !sepayConfig.secret_key) {
        return res.status(503).json({ error: 'Cổng thanh toán chưa được cấu hình. Liên hệ admin.' });
    }

    try {
        const { SePayPgClient } = require('sepay-pg-node');
        const client = new SePayPgClient({
            env: sepayConfig.env,
            merchant_id: sepayConfig.merchant_id,
            secret_key: sepayConfig.secret_key,
        });

        const baseUrl = getPublicBaseUrl(req);
        const checkoutURL = client.checkout.initCheckoutUrl();
        const formFields = client.checkout.initOneTimePaymentFields({
            operation: 'PURCHASE',
            payment_method: 'BANK_TRANSFER',
            order_invoice_number: invoiceNumber,
            order_amount: SOURCE_CODE_PRODUCT.amount,
            currency: 'VND',
            order_description: `LeadFinder — ${SOURCE_CODE_PRODUCT.name} (${customerEmail})`,
            customer_id: userId || invoiceNumber,
            success_url: `${baseUrl}/payment-result?status=success&type=source-code&invoice=${invoiceNumber}&token=${accessToken}`,
            error_url: `${baseUrl}/payment-result?status=error&type=source-code&invoice=${invoiceNumber}&token=${accessToken}`,
            cancel_url: `${baseUrl}/payment-result?status=cancel&type=source-code&invoice=${invoiceNumber}&token=${accessToken}`,
            custom_data: JSON.stringify({ userId, plan: SOURCE_CODE_PRODUCT.plan, product: SOURCE_CODE_PRODUCT.name }),
        });

        logger.info(`[Payment] Source code order created: ${invoiceNumber} — ${SOURCE_CODE_PRODUCT.amount}đ for ${userId || 'guest'}`);
        res.json({ checkoutURL, formFields, invoiceNumber });
    } catch (e) {
        logger.error(`[Payment] SePay SDK error: ${e}`);
        res.status(500).json({ error: 'Lỗi tạo thanh toán. Vui lòng thử lại sau.' });
    }
});

// GET /api/payment/source-code/zalo/:invoice — trả link Zalo khi đã thanh toán
router.get('/payment/source-code/zalo/:invoice', async (req, res) => {
    const invoiceNumber = req.params.invoice;
    if (!isValidSourceAccessToken(invoiceNumber, req.query.token)) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const { data } = await db.getClient().from('orders')
        .select('*')
        .eq('invoice_number', invoiceNumber)
        .eq('plan', SOURCE_CODE_PRODUCT.plan)
        .limit(1);

    const order = data?.[0];
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.status !== 'paid') return res.status(402).json({ error: 'Đơn hàng chưa thanh toán' });

    res.json({ zaloUrl: getZaloInviteUrl() });
});

/**
 * Fetch authoritative order state from SePay and confirm it is paid.
 * Defense-in-depth: the shared secret authenticates the SENDER; this call
 * proves the payment actually happened (body could be spoofed/tampered).
 * Returns null on any failure so the caller can 5xx and let SePay retry.
 */
async function fetchAuthoritativeOrder(invoiceNumber: string): Promise<{ paid: boolean; amount?: number; currency?: string } | null> {
    const cfg = getSepayCfg();
    if (!cfg.merchant_id || !cfg.secret_key) return null;
    try {
        return await retrieveAuthoritativeOrder(cfg, invoiceNumber);
    } catch (e) {
        logger.error(`[IPN] Order re-fetch failed for ${invoiceNumber}: ${e}`);
        return null;
    }
}

// POST /api/payment/ipn — SePay webhook
// Auth: X-Secret-Key (SePay PG IPN). FAIL-CLOSED — missing config rejects.
// Response codes: 200 = verified+persisted (incl. dup), 401 = bad secret,
// 5xx = transient (SePay retries).
router.post('/payment/ipn', async (req, res) => {
    const data = req.body ?? {};
    const invoiceNumber = data.order?.order_invoice_number;
    logger.info(`[IPN] Received: ${data.notification_type} — invoice: ${invoiceNumber}`);

    // --- 1. Fail-closed authentication ---
    const sepayConfig = getSepayCfg();
    const ipnSecret = sepayConfig.ipn_secret || sepayConfig.secret_key;
    if (!ipnSecret) {
        logger.error('[IPN] Rejected: no ipn_secret/secret_key configured (fail-closed)');
        return res.status(500).json({ error: 'IPN not configured' });
    }
    const readHeader = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
    const incomingSecret = readHeader(req.headers['x-secret-key']) || readHeader(req.headers.authorization);
    if (!incomingSecret || !safeEqual(incomingSecret, ipnSecret)) {
        logger.warn(`[IPN] Secret mismatch from ${req.ip}`);
        return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
        if (data.notification_type === 'ORDER_PAID' && data.order) {
            const { data: orders } = await db.getClient().from('orders')
                .select('*').eq('invoice_number', invoiceNumber).limit(1);

            const order = orders?.[0];
            if (!order) {
                logger.warn(`[IPN] Order not found: ${invoiceNumber}`);
                return res.json({ success: true, message: 'Order not found' });
            }

            // --- 2. Idempotency ---
            if (order.status === 'paid') {
                logger.warn(`[IPN] Duplicate IPN for already-paid order: ${invoiceNumber}`);
                return res.json({ success: true, message: 'Already processed' });
            }
            if (order.status !== 'pending') {
                logger.warn(`[IPN] Order not in pending state (${order.status}): ${invoiceNumber}`);
                return res.json({ success: true, message: 'Order not pending' });
            }

            // --- 3. Defense-in-depth: re-fetch authoritative order from SePay ---
            const authoritative = await fetchAuthoritativeOrder(invoiceNumber);
            if (!authoritative) {
                // transient — let SePay retry
                logger.warn(`[IPN] Could not verify order authoritatively: ${invoiceNumber}`);
                return res.status(503).json({ error: 'Verification unavailable, retry' });
            }
            if (!authoritative.paid) {
                logger.warn(`[IPN] Authoritative order not paid, ignoring: ${invoiceNumber}`);
                return res.json({ success: true, message: 'Order not paid upstream' });
            }
            if (authoritative.amount !== undefined && Number(authoritative.amount) !== Number(order.amount)) {
                logger.warn(`[IPN] Amount mismatch ${invoiceNumber}: order=${order.amount} upstream=${authoritative.amount}`);
                return res.json({ success: true, message: 'Amount mismatch — ignored' });
            }

            // --- 4. Atomic pending -> paid (guards against concurrent IPNs) ---
            const { data: updated, error: updateErr } = await db.getClient().from('orders').update({
                status: 'paid', sepay_order_id: data.order.order_id,
                transaction_id: data.transaction?.id ?? data.transaction?.transaction_id ?? null,
                payment_method: data.transaction?.payment_method,
                paid_at: new Date().toISOString(),
            }).eq('id', order.id).eq('status', 'pending').select();

            if (updateErr) {
                logger.error(`[IPN] Update error for ${invoiceNumber}: ${updateErr.message}`);
                return res.status(500).json({ error: 'Update failed, retry' });
            }
            if (!updated || updated.length === 0) {
                logger.warn(`[IPN] Concurrent update detected for order: ${invoiceNumber}`);
                return res.json({ success: true, message: 'Concurrent update — skipped' });
            }

            // --- 5. Grant entitlement ---
            if (order.plan !== SOURCE_CODE_PRODUCT.plan) {
                await db.updateProfileTier(order.user_id, order.plan);
                logger.info(`[IPN] ✅ Payment confirmed! User ${order.user_id} upgraded to ${order.plan}`);
            } else {
                logger.info(`[IPN] ✅ Source code payment confirmed for user ${order.user_id}`);
            }
        }

        return res.json({ success: true });
    } catch (e) {
        // Transient/internal error: 5xx so SePay retries (do NOT swallow as 200).
        logger.error(`[IPN] Error: ${e}`);
        return res.status(500).json({ error: 'Internal error, retry' });
    }
});

// GET /api/payment/status/:invoice
router.get('/payment/status/:invoice', async (req, res) => {
    const invoiceNumber = req.params.invoice;
    if (isValidSourceAccessToken(invoiceNumber, req.query.token)) {
        const { data } = await db.getClient().from('orders')
            .select('*')
            .eq('invoice_number', invoiceNumber)
            .eq('plan', SOURCE_CODE_PRODUCT.plan)
            .limit(1);
        if (data && data.length > 0) return res.json(data[0]);
        return res.status(404).json({ error: 'Order not found' });
    }

    const verified = await requireUser(req, res);
    if (!verified) return;

    const { data } = await db.getClient().from('orders')
        .select('*').eq('invoice_number', invoiceNumber).eq('user_id', verified.user.id).limit(1);
    if (data && data.length > 0) {
        res.json(data[0]);
    } else {
        res.status(404).json({ error: 'Order not found' });
    }
});

// GET /api/payment/history — User xem lịch sử thanh toán
router.get('/payment/history', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
    const token = authHeader.split(' ')[1];
    const verified = await db.verifyToken(token);
    if (!verified) return res.status(401).json({ error: 'Invalid token' });

    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);

    const { data, total } = await db.getOrders(verified.user.id, page, limit);
    res.json({ data, total, page, limit });
});

export default router;
