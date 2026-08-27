import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { applyStealth, randomUserAgent, randomViewport } from '../browser/stealth';
import { ProxyRotator } from '../browser/proxy-rotator';
import { config } from '../config';
import logger from '../utils/logger';

/**
 * Browser Pool Manager — quản lý pool Chromium instances.
 * Mỗi browser chạy nhiều tabs (contexts) → tiết kiệm RAM.
 * 
 * 1 browser ~500MB, 1 tab ~80MB extra.
 * 6 browsers × 8 tabs = 48 jobs đồng thời trên VPS 16GB.
 */

interface BrowserSlot {
    browser: Browser;
    activeTabs: number;
    maxTabs: number;
    createdAt: number;
    lastUsedAt: number;  // BUG #23 FIX: Track thời điểm sử dụng cuối
    proxyUrl?: string;   // Proxy this browser launched with (for failure attribution)
}

interface TabLease {
    browserId: number;
    context: BrowserContext;
    page: Page;
}

export class BrowserPool {
    private browsers: Map<number, BrowserSlot> = new Map();
    private nextId = 0;
    private maxBrowsers: number;
    private maxTabsPerBrowser: number;
    private proxyRotator: ProxyRotator;
    private headless: boolean;
    private shuttingDown = false;
    private closingBrowserIds = new Set<number>(); // intentional idle cleanup / shutdown

    constructor(options?: {
        maxBrowsers?: number;
        maxTabsPerBrowser?: number;
        headless?: boolean;
    }) {
        this.maxBrowsers = options?.maxBrowsers ?? parseInt(process.env.MAX_BROWSERS || '3');
        this.maxTabsPerBrowser = options?.maxTabsPerBrowser ?? parseInt(process.env.MAX_TABS_PER_BROWSER || '8');
        this.headless = options?.headless ?? config.scraping.headless;
        this.proxyRotator = new ProxyRotator();

        logger.info(`[BrowserPool] Init: max ${this.maxBrowsers} browsers × ${this.maxTabsPerBrowser} tabs = ${this.maxBrowsers * this.maxTabsPerBrowser} concurrent jobs`);
    }

    /** Tổng số jobs có thể chạy đồng thời */
    get capacity(): number {
        return this.maxBrowsers * this.maxTabsPerBrowser;
    }

    /** Số jobs đang chạy */
    get activeJobs(): number {
        let total = 0;
        for (const slot of this.browsers.values()) {
            total += slot.activeTabs;
        }
        return total;
    }

    /** Còn slot trống không? */
    get hasAvailableSlot(): boolean {
        // Check existing browsers for free tabs
        for (const slot of this.browsers.values()) {
            if (slot.activeTabs < slot.maxTabs) return true;
        }
        // Can create new browser?
        return this.browsers.size < this.maxBrowsers;
    }

    /**
     * Mượn 1 tab (page) từ pool.
     * - Tìm browser có tab trống → tạo tab mới
     * - Nếu tất cả đầy → tạo browser mới (nếu < max)
     * - Nếu hết quota → return null (job phải chờ)
     */
    async acquireTab(): Promise<TabLease | null> {
        // 1. Tìm browser có slot trống
        for (const [id, slot] of this.browsers) {
            if (slot.activeTabs < slot.maxTabs) {
                const lease = await this.createTab(id, slot);
                if (lease) return lease;
            }
        }

        // 2. Tạo browser mới nếu chưa đạt max
        if (this.browsers.size < this.maxBrowsers) {
            const id = this.nextId++;
            const slot = await this.launchBrowser(id);
            if (slot) {
                const lease = await this.createTab(id, slot);
                if (lease) return lease;
            }
        }

        // 3. Hết capacity
        logger.warn(`[BrowserPool] No available slots (${this.activeJobs}/${this.capacity})`);
        return null;
    }

    /**
     * Trả tab về pool khi job hoàn thành.
     */
    async releaseTab(lease: TabLease): Promise<void> {
        try {
            await lease.context.close();
        } catch (e) {
            // Context có thể đã bị đóng
        }

        const slot = this.browsers.get(lease.browserId);
        if (slot) {
            slot.activeTabs = Math.max(0, slot.activeTabs - 1);
            slot.lastUsedAt = Date.now(); // BUG #23 FIX: Update lastUsedAt khi release
            logger.debug(`[BrowserPool] Released tab from browser #${lease.browserId} (active: ${slot.activeTabs}/${slot.maxTabs})`);

            // Đóng browser nếu idle quá lâu (đuợc cleanup bởi timer)
        }
    }

    /** Tạo browser mới */
    private async launchBrowser(id: number): Promise<BrowserSlot | null> {
        const proxy = this.proxyRotator.getNext();
        try {
            const launchOptions: any = {
                headless: this.headless,
                args: [
                    '--disable-blink-features=AutomationControlled',
                    '--disable-dev-shm-usage',
                    '--no-sandbox',
                    '--disable-infobars',
                    '--disable-extensions',
                    '--disable-gpu',
                ],
            };

            if (proxy) {
                launchOptions.proxy = {
                    server: proxy.url,
                    ...(proxy.username && { username: proxy.username }),
                    ...(proxy.password && { password: proxy.password }),
                };
                logger.info(`[BrowserPool] Browser #${id} launching with proxy: ${proxy.url}`);
            }

            const browser = await chromium.launch(launchOptions);

            const slot: BrowserSlot = {
                browser,
                activeTabs: 0,
                maxTabs: this.maxTabsPerBrowser,
                createdAt: Date.now(),
                lastUsedAt: Date.now(),
                proxyUrl: proxy?.url,
            };

            this.browsers.set(id, slot);
            logger.info(`[BrowserPool] Browser #${id} launched (total: ${this.browsers.size}/${this.maxBrowsers})`);

            // Auto-close nếu browser crash. An unexpected disconnect on a proxied
            // browser likely means the proxy is bad → mark it so rotation skips it.
            browser.on('disconnected', () => {
                logger.warn(`[BrowserPool] Browser #${id} disconnected`);
                this.browsers.delete(id);
                const intentional = this.shuttingDown || this.closingBrowserIds.has(id);
                this.closingBrowserIds.delete(id);
                if (!intentional && slot.proxyUrl) {
                    this.proxyRotator.markFailed(slot.proxyUrl);
                }
            });

            return slot;
        } catch (error) {
            logger.error(`[BrowserPool] Failed to launch browser #${id}: ${error}`);
            // Launch failure with a proxy configured → the proxy is the prime suspect.
            if (proxy?.url) {
                this.proxyRotator.markFailed(proxy.url);
            }
            return null;
        }
    }

    /** Tạo tab mới trong browser có sẵn */
    private async createTab(browserId: number, slot: BrowserSlot): Promise<TabLease | null> {
        try {
            const ua = randomUserAgent();
            const viewport = randomViewport();

            const context = await slot.browser.newContext({
                userAgent: ua,
                viewport,
                locale: 'vi-VN',
                timezoneId: 'Asia/Ho_Chi_Minh',
                geolocation: { latitude: 10.8231, longitude: 106.6297 },
                permissions: ['geolocation'],
                bypassCSP: true,
            });

            await applyStealth(context);
            const page = await context.newPage();

            // Block fonts để tăng tốc
            await page.route('**/*.{woff,woff2,ttf}', route => route.abort());

            slot.activeTabs++;
            slot.lastUsedAt = Date.now(); // BUG #23 FIX: Update lastUsedAt
            logger.debug(`[BrowserPool] Tab created in browser #${browserId} (active: ${slot.activeTabs}/${slot.maxTabs})`);

            return { browserId, context, page };
        } catch (error) {
            logger.error(`[BrowserPool] Failed to create tab in browser #${browserId}: ${error}`);
            return null;
        }
    }

    /** Cleanup idle browsers (gọi định kỳ) */
    // BUG #23 FIX: Dùng lastUsedAt thay vì createdAt để tránh đóng browser đang active
    async cleanupIdle(maxIdleMs: number = 300000): Promise<void> {
        for (const [id, slot] of this.browsers) {
            if (slot.activeTabs === 0 && Date.now() - slot.lastUsedAt > maxIdleMs) {
                this.closingBrowserIds.add(id); // intentional — don't blame the proxy
                try {
                    await slot.browser.close();
                } catch (e) { }
                this.browsers.delete(id);
                logger.info(`[BrowserPool] Closed idle browser #${id}`);
            }
        }
    }

    /** Đóng tất cả browsers */
    async shutdown(): Promise<void> {
        this.shuttingDown = true; // intentional teardown — never blame proxies
        logger.info(`[BrowserPool] Shutting down ${this.browsers.size} browsers...`);
        for (const [id, slot] of this.browsers) {
            try {
                await slot.browser.close();
            } catch (e) { }
        }
        this.browsers.clear();
        logger.info('[BrowserPool] All browsers closed');
    }

    /** Thống kê pool */
    getStats() {
        const browsers: any[] = [];
        for (const [id, slot] of this.browsers) {
            browsers.push({
                id,
                activeTabs: slot.activeTabs,
                maxTabs: slot.maxTabs,
                ageMs: Date.now() - slot.createdAt,
            });
        }
        return {
            totalBrowsers: this.browsers.size,
            maxBrowsers: this.maxBrowsers,
            activeJobs: this.activeJobs,
            capacity: this.capacity,
            browsers,
        };
    }
}
