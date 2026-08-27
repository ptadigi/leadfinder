export interface FetchWithRetryOptions extends RequestInit {
    timeoutMs?: number;
    retries?: number;
    retryDelayMs?: number;
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithRetry(url: string, options: FetchWithRetryOptions = {}): Promise<Response> {
    const { timeoutMs = 15000, retries = 2, retryDelayMs = 800, ...requestOptions } = options;
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(url, { ...requestOptions, signal: controller.signal });
            if (response.status < 500 && response.status !== 429) return response;
            lastError = new Error(`HTTP ${response.status}: ${await response.text().catch(() => '')}`);
        } catch (error) {
            lastError = error;
        } finally {
            clearTimeout(timer);
        }
        if (attempt < retries) await sleep(retryDelayMs * (attempt + 1));
    }

    throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
