/**
 * Thin isolation layer over the `sepay-pg-node` vendor SDK.
 *
 * Why this exists:
 *  - Keeps the vendor `require()` in exactly one place.
 *  - Makes payment logic unit-testable (this module can be mocked, the vendor
 *    SDK does not need to be).
 *  - Normalizes SePay's order-detail response, whose envelope shape varies by
 *    API version (`{order:{...}}` vs `{data:{...}}` vs bare object).
 */
import type { SepayConfig } from '../settings';

export interface AuthoritativeOrder {
    paid: boolean;
    amount?: number;
    currency?: string;
    rawStatus: string;
}

/** Create a configured SePay client. Throws if the SDK is unavailable. */
export function createSepayClient(cfg: SepayConfig): any {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { SePayPgClient } = require('sepay-pg-node');
    return new SePayPgClient({
        env: cfg.env,
        merchant_id: cfg.merchant_id,
        secret_key: cfg.secret_key,
    });
}

/** SePay statuses that mean "money captured". */
const PAID_STATUSES = new Set(['CAPTURED', 'PAID', 'SUCCESS', 'COMPLETED']);

/**
 * Fetch the authoritative order from SePay's Open API.
 * Throws on transport/SDK failure so callers can distinguish
 * "not paid" (definitive) from "could not verify" (retryable).
 */
export async function retrieveAuthoritativeOrder(
    cfg: SepayConfig,
    invoiceNumber: string,
): Promise<AuthoritativeOrder> {
    const client = createSepayClient(cfg);
    const resp = await client.order.retrieve(invoiceNumber);
    const body = resp?.data ?? {};
    const order = body.order ?? body.data ?? body;
    const rawStatus = String(order?.order_status ?? order?.status ?? '').toUpperCase();
    const amountRaw = Number(order?.order_amount ?? order?.amount);
    return {
        paid: PAID_STATUSES.has(rawStatus),
        amount: Number.isFinite(amountRaw) ? amountRaw : undefined,
        currency: order?.currency,
        rawStatus,
    };
}
