import { BrowserContext } from 'playwright';
import logger from '../utils/logger';

/**
 * Inject các script anti-detection để trình duyệt không bị phát hiện là bot.
 * Dựa trên puppeteer-extra-plugin-stealth patterns, áp dụng cho Playwright.
 */
export async function applyStealth(context: BrowserContext): Promise<void> {
    await context.addInitScript(() => {
        // 1. Xóa navigator.webdriver
        Object.defineProperty(navigator, 'webdriver', {
            get: () => undefined,
        });

        // 2. Override navigator.plugins (Chrome luôn có plugins)
        Object.defineProperty(navigator, 'plugins', {
            get: () => {
                return [
                    { name: 'Chrome PDF Plugin', filename: 'internal-pdf-viewer', description: 'Portable Document Format' },
                    { name: 'Chrome PDF Viewer', filename: 'mhjfbmdgcfjbbpaeojofohoefgiehjai', description: '' },
                    { name: 'Native Client', filename: 'internal-nacl-plugin', description: '' },
                ];
            },
        });

        // 3. Override navigator.languages
        Object.defineProperty(navigator, 'languages', {
            get: () => ['vi-VN', 'vi', 'en-US', 'en'],
        });

        // 4. Fake window.chrome object
        if (!(window as any).chrome) {
            (window as any).chrome = {
                runtime: {
                    connect: () => { },
                    sendMessage: () => { },
                },
                loadTimes: () => ({}),
                csi: () => ({}),
            };
        }

        // 5. Override permissions query
        const originalQuery = window.navigator.permissions.query.bind(window.navigator.permissions);
        window.navigator.permissions.query = (parameters: PermissionDescriptor): Promise<PermissionStatus> => {
            if (parameters.name === 'notifications') {
                return Promise.resolve({ state: 'denied', onchange: null } as PermissionStatus);
            }
            return originalQuery(parameters);
        };

        // 6. Fake canvas fingerprint (thêm noise nhỏ)
        const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
        HTMLCanvasElement.prototype.toDataURL = function (type?: string, quality?: any): string {
            const context = this.getContext('2d');
            if (context) {
                const imageData = context.getImageData(0, 0, this.width, this.height);
                for (let i = 0; i < imageData.data.length; i += 4) {
                    // Thêm noise ±1 pixel
                    imageData.data[i] = imageData.data[i] ^ (Math.random() > 0.5 ? 1 : 0);
                }
                context.putImageData(imageData, 0, 0);
            }
            return originalToDataURL.call(this, type, quality);
        };

        // 7. Override WebGL vendor & renderer
        const getParameterOrig = WebGLRenderingContext.prototype.getParameter;
        WebGLRenderingContext.prototype.getParameter = function (parameter: number): any {
            const UNMASKED_VENDOR_WEBGL = 0x9245;
            const UNMASKED_RENDERER_WEBGL = 0x9246;
            if (parameter === UNMASKED_VENDOR_WEBGL) return 'Google Inc. (Intel)';
            if (parameter === UNMASKED_RENDERER_WEBGL) return 'ANGLE (Intel, Intel(R) UHD Graphics 630, OpenGL 4.5)';
            return getParameterOrig.call(this, parameter);
        };

        // 8. Giấu phát hiện headless qua screen dimensions
        Object.defineProperty(screen, 'availWidth', { get: () => window.innerWidth });
        Object.defineProperty(screen, 'availHeight', { get: () => window.innerHeight });
    });

    logger.debug('[Stealth] Anti-detection scripts injected');
}

/**
 * Danh sách User-Agent thực tế (Chrome trên Windows).
 */
const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
];

const VIEWPORTS = [
    { width: 1920, height: 1080 },
    { width: 1366, height: 768 },
    { width: 1536, height: 864 },
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
];

export function randomUserAgent(): string {
    return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

export function randomViewport(): { width: number; height: number } {
    return VIEWPORTS[Math.floor(Math.random() * VIEWPORTS.length)];
}
