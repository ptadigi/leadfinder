import logger from './logger';

/**
 * Retry một async function với exponential backoff.
 */
export async function retry<T>(
    fn: () => Promise<T>,
    options: {
        retries?: number;
        initialDelay?: number;
        maxDelay?: number;
        label?: string;
    } = {}
): Promise<T> {
    const { retries = 3, initialDelay = 1000, maxDelay = 30000, label = 'operation' } = options;

    let lastError: Error | undefined;
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error instanceof Error ? error : new Error(String(error));

            if (attempt === retries) {
                logger.error(`[Retry] ${label} failed after ${retries} attempts: ${lastError.message}`);
                throw lastError;
            }

            const delay = Math.min(initialDelay * Math.pow(2, attempt - 1), maxDelay);
            const jitter = delay * (0.5 + Math.random() * 0.5); // Add jitter

            logger.warn(`[Retry] ${label} attempt ${attempt}/${retries} failed: ${lastError.message}. Retrying in ${Math.round(jitter)}ms...`);
            await new Promise(resolve => setTimeout(resolve, jitter));
        }
    }

    throw lastError;
}
