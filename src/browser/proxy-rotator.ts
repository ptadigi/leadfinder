import fs from 'fs';
import { ProxyConfig } from '../models/lead';
import { config } from '../config';
import logger from '../utils/logger';

/**
 * Quản lý pool proxy, hỗ trợ round-robin và đánh dấu proxy lỗi.
 * Hỗ trợ 3 chế độ: none (direct), file (proxies.txt), api (rotating proxy URL).
 */
export class ProxyRotator {
    private proxies: ProxyConfig[] = [];
    private currentIndex: number = 0;
    private failedProxies: Set<string> = new Set();

    constructor() {
        this.loadProxies();
    }

    private loadProxies(): void {
        if (config.proxy.mode === 'none') {
            logger.info('[Proxy] Chế độ: DIRECT (không proxy)');
            return;
        }

        if (config.proxy.mode === 'api') {
            // Rotating proxy API — chỉ 1 endpoint, tự xoay IP
            this.proxies = [{ url: config.proxy.apiUrl }];
            logger.info(`[Proxy] Chế độ: API rotating — ${config.proxy.apiUrl}`);
            return;
        }

        if (config.proxy.mode === 'file') {
            try {
                const content = fs.readFileSync(config.proxy.filePath, 'utf-8');
                const lines = content.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));

                this.proxies = lines.map(line => {
                    // Parse format: protocol://user:pass@host:port or protocol://host:port
                    const match = line.match(/^(https?|socks[45]?):\/\/(?:([^:]+):([^@]+)@)?(.+)$/);
                    if (match) {
                        return {
                            url: `${match[1]}://${match[4]}`,
                            username: match[2],
                            password: match[3],
                        };
                    }
                    return { url: line };
                });

                logger.info(`[Proxy] Chế độ: FILE — Loaded ${this.proxies.length} proxies từ ${config.proxy.filePath}`);
            } catch (error) {
                logger.warn(`[Proxy] Không tìm thấy file ${config.proxy.filePath}. Chạy direct.`);
                this.proxies = [];
            }
        }
    }

    /**
     * Lấy proxy tiếp theo (round-robin). Trả null nếu không có proxy.
     */
    getNext(): ProxyConfig | null {
        if (this.proxies.length === 0) return null;

        const available = this.proxies.filter(p => !this.failedProxies.has(p.url));
        if (available.length === 0) {
            logger.warn('[Proxy] Tất cả proxy đều đã fail. Reset lại danh sách.');
            this.failedProxies.clear();
            return this.proxies[0];
        }

        const proxy = available[this.currentIndex % available.length];
        this.currentIndex++;
        return proxy;
    }

    /**
     * Đánh dấu proxy lỗi để bỏ qua.
     */
    markFailed(proxyUrl: string): void {
        this.failedProxies.add(proxyUrl);
        logger.warn(`[Proxy] Đánh dấu lỗi: ${proxyUrl}. Còn lại: ${this.proxies.length - this.failedProxies.size}/${this.proxies.length}`);
    }

    /**
     * Kiểm tra có đang dùng proxy không.
     */
    hasProxies(): boolean {
        return this.proxies.length > 0;
    }
}
