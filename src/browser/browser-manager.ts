import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { applyStealth, randomUserAgent, randomViewport } from './stealth';
import { ProxyRotator } from './proxy-rotator';
import { config } from '../config';
import logger from '../utils/logger';

/**
 * Quản lý vòng đời trình duyệt Playwright.
 * Mỗi instance = 1 browser context với UA/viewport/proxy riêng.
 */
export class BrowserManager {
    private browser: Browser | null = null;
    private proxyRotator: ProxyRotator;

    constructor(proxyRotator: ProxyRotator) {
        this.proxyRotator = proxyRotator;
    }

    /**
     * Khởi tạo browser + context + page với stealth mode.
     */
    async launch(headless: boolean = true): Promise<{ context: BrowserContext; page: Page }> {
        const proxy = this.proxyRotator.getNext();
        const ua = randomUserAgent();
        const viewport = randomViewport();

        const launchOptions: any = {
            headless,
            args: [
                '--disable-blink-features=AutomationControlled',
                '--disable-dev-shm-usage',
                '--no-sandbox',
                '--disable-infobars',
                '--disable-extensions',
                '--disable-gpu',
                '--window-size=' + viewport.width + ',' + viewport.height,
            ],
        };

        if (proxy) {
            launchOptions.proxy = {
                server: proxy.url,
                ...(proxy.username && { username: proxy.username }),
                ...(proxy.password && { password: proxy.password }),
            };
            logger.info(`[Browser] Launching with proxy: ${proxy.url}`);
        } else {
            logger.info('[Browser] Launching direct (no proxy)');
        }

        this.browser = await chromium.launch(launchOptions);

        const context = await this.browser.newContext({
            userAgent: ua,
            viewport,
            locale: 'vi-VN',
            timezoneId: 'Asia/Ho_Chi_Minh',
            geolocation: { latitude: 10.8231, longitude: 106.6297 }, // HCM mặc định
            permissions: ['geolocation'],
            bypassCSP: true,
        });

        // Inject stealth scripts
        await applyStealth(context);

        const page = await context.newPage();

        // Block unnecessary resources để tăng tốc
        await page.route('**/*.{png,jpg,jpeg,gif,svg,woff,woff2,ttf}', route => {
            // Chỉ block fonts, vẫn load ảnh cho thumbnail
            if (route.request().resourceType() === 'font') {
                route.abort();
            } else {
                route.continue();
            }
        });

        logger.info(`[Browser] Ready — UA: ${ua.substring(0, 50)}... | Viewport: ${viewport.width}x${viewport.height}`);
        return { context, page };
    }

    /**
     * Tạo một page mới trong browser hiện tại (cho đa luồng).
     * Mỗi page có context riêng với fingerprint khác nhau.
     */
    async createNewContext(headless: boolean = true): Promise<{ context: BrowserContext; page: Page }> {
        if (!this.browser) {
            return this.launch(headless);
        }

        const proxy = this.proxyRotator.getNext();
        const ua = randomUserAgent();
        const viewport = randomViewport();

        const contextOptions: any = {
            userAgent: ua,
            viewport,
            locale: 'vi-VN',
            timezoneId: 'Asia/Ho_Chi_Minh',
            geolocation: { latitude: 10.8231, longitude: 106.6297 },
            permissions: ['geolocation'],
            bypassCSP: true,
        };

        if (proxy) {
            contextOptions.proxy = {
                server: proxy.url,
                ...(proxy.username && { username: proxy.username }),
                ...(proxy.password && { password: proxy.password }),
            };
        }

        const context = await this.browser.newContext(contextOptions);
        await applyStealth(context);
        const page = await context.newPage();

        await page.route('**/*.{woff,woff2,ttf}', route => route.abort());

        logger.debug(`[Browser] New context created — UA: ${ua.substring(0, 40)}...`);
        return { context, page };
    }

    /**
     * Đóng toàn bộ browser.
     */
    async close(): Promise<void> {
        if (this.browser) {
            await this.browser.close();
            this.browser = null;
            logger.info('[Browser] Closed');
        }
    }
}
