import { Page, BrowserContext } from 'playwright';
import { SELECTORS } from './selectors';
import { DetailScraper } from './detail-scraper';
import { EmailExtractor } from './email-extractor';
import { Lead } from '../models/lead';
import { config } from '../config';
import { humanDelay, humanScroll, humanClick } from '../utils/delay';
import logger from '../utils/logger';
import { retry } from '../utils/retry';
import { scrapeEvents } from '../events';
import { jobRegistry } from '../job-registry';

function emitSSE(data: any) {
    scrapeEvents.emit('update', data);
}

/**
 * Google Maps Scraper chính.
 * Pipeline: Search → Auto-scroll danh sách → Click từng item → Trích xuất chi tiết → Email/Phone.
 */
export class MapsScraper {
    private detailScraper: DetailScraper;
    private emailExtractor: EmailExtractor;

    constructor() {
        this.detailScraper = new DetailScraper();
        this.emailExtractor = new EmailExtractor();
    }

    /**
     * Quét Google Maps theo keyword + location.
     * Trả về danh sách leads đã trích xuất.
     */
    async scrape(
        page: Page,
        keyword: string,
        location: string,
        limit: number = 20,
        extractEmails: boolean = false,
        context?: BrowserContext,
        jobId?: string,
        onLeadFound?: (lead: Lead) => Promise<void>,
        concurrency: number = 3,
        currentOffset: number = 0,
        globalLimit: number = limit
    ): Promise<Lead[]> {
        const searchQuery = `${keyword} ${location}`;
        let leadsCount = 0; // FIX RC3: Counter duy nhất, không dùng array.length

        logger.info(`[MapsScraper] Bắt đầu quét: "${searchQuery}" (limit: ${limit})${jobId ? ` [Job: ${jobId.slice(0, 8)}]` : ''}`);
        emitSSE({ type: 'log', jobId, message: `Bắt đầu quét: "${searchQuery}"`, timestamp: Date.now() });

        // Bước 1: Mở Google Maps (dùng domcontentloaded vì Maps không bao giờ networkidle)
        await retry(
            async () => {
                await page.goto('https://www.google.com/maps', {
                    timeout: config.scraping.requestTimeout,
                    waitUntil: 'domcontentloaded',
                });
            },
            { retries: 3, label: 'Load Google Maps' }
        );
        // Đợi trang render đầy đủ
        await humanDelay(3000, 5000);

        // Bước 1.5: Dismiss cookie/consent banner nếu có
        await this.dismissConsent(page);
        emitSSE({ type: 'log', jobId, message: '🌐 Đã mở Google Maps, đang tìm kiếm...', timestamp: Date.now() });

        // Bước 2: Nhập từ khóa tìm kiếm
        await this.search(page, searchQuery);
        logger.info(`[MapsScraper] Đã search: "${searchQuery}"`);
        await humanDelay(3000, 5000);

        // Bước 3: Đợi danh sách kết quả loading
        try {
            await page.waitForSelector(SELECTORS.resultsList, { timeout: 15000 });
        } catch {
            logger.warn('[MapsScraper] Không tìm thấy danh sách kết quả. Thử selector phụ...');
            try {
                await page.waitForSelector(SELECTORS.resultItemAlt, { timeout: 10000 });
            } catch {
                logger.error('[MapsScraper] Không có kết quả nào. Dừng.');
                return [];
            }
        }

        // Bước 4: Auto-scroll để load thêm kết quả
        emitSSE({ type: 'log', jobId, message: `📜 Đang scroll tải danh sách kết quả...`, timestamp: Date.now() });
        const urls = await this.scrollAndCollectUrls(page, limit, jobId);
        logger.info(`[MapsScraper] Thu thập được ${urls.length} URLs từ danh sách`);
        emitSSE({ type: 'log', jobId, message: `Tìm thấy ${urls.length} doanh nghiệp, bắt đầu trích xuất...`, timestamp: Date.now() });

        // Bước 5: Truy cập từng URL và trích xuất chi tiết (Đã nâng cấp Đa luồng/Chunks)
        const effectiveConcurrency = context ? Math.min(concurrency, 10) : 1; // Fallback 1 tab if no context
        logger.info(`[MapsScraper] Bắt đầu xử lý ${urls.length} URLs với độ song song ${effectiveConcurrency} tabs/lô`);

        const chunks: string[][] = [];
        for (let i = 0; i < urls.length; i += effectiveConcurrency) {
            chunks.push(urls.slice(i, i + effectiveConcurrency));
        }

        let processedCount = 0;
        // leadsCount đã khai báo ở đầu function (FIX RC3)

        for (let c = 0; c < chunks.length && leadsCount < limit; c++) {
            // === Job Control: Check abort/pause ===
            if (jobId && jobRegistry.isAborted(jobId)) {
                logger.info(`[MapsScraper] Job ${jobId.slice(0, 8)} bị STOP — dừng quét`);
                emitSSE({ type: 'log', jobId, message: 'Job bị dừng bởi người dùng', timestamp: Date.now() });
                break;
            }
            if (jobId) {
                await jobRegistry.waitIfPaused(jobId);
                if (jobRegistry.isAborted(jobId)) break;
            }

            const chunkUrls = chunks[c];
            
            // Xử lý song song tất cả URLs trong 1 lô
            await Promise.all(chunkUrls.map(async (url, idx) => {
                if (leadsCount >= limit) return; // BUG #10 FIX: Dùng counter thay vì leads.length

                const i = c * effectiveConcurrency + idx;
                let detailPage: Page | null = null;

                try {
                    logger.info(`[MapsScraper] [${i + 1}/${urls.length}] Đang xử lý... (${url.substring(0, 50)}...)`);

                    if (context) {
                        detailPage = await context.newPage();
                    } else {
                        detailPage = page; // Fallback chạy tuần tự trên 1 tab chính
                    }

                    // Tối ưu chặn tải tài nguyên thừa trên tab con
                    await detailPage.route('**/*.{png,jpg,jpeg,webp,gif,css,woff,woff2}', route => route.abort()).catch(()=>{});

                    await detailPage.goto(url, {
                        timeout: config.scraping.requestTimeout,
                        waitUntil: 'domcontentloaded',
                    });
                    
                    // humanDelay ngắn hơn do chạy song song sẽ tốn thời gian mạng
                    await humanDelay(1500, 2500);

                    // Trích xuất chi tiết
                    const detail = await this.detailScraper.extractDetail(detailPage, keyword, location);
                    if (!detail || !detail.name) {
                        logger.warn(`[MapsScraper] [${i + 1}] Bỏ qua — không trích xuất được tên`);
                        return;
                    }

                    // Quét email + SĐT từ website (nếu bật)
                    if (extractEmails && detail.website) {
                        let extractPage: Page | null = null;
                        try {
                            if (context) {
                                extractPage = await context.newPage();
                            } else {
                                extractPage = detailPage;
                            }

                            const { emails, phones } = await this.emailExtractor.extract(detail.website, extractPage);

                            if (emails.length > 0) {
                                detail.email = emails.join(', ');
                            }
                            // FIX: Chỉ giữ 1 SĐT chính — không nối nhiều số
                            if (!detail.phone && phones.length > 0) {
                                detail.phone = phones[0];
                                logger.info(`[MapsScraper] [${i + 1}] Lấy SĐT từ website: ${detail.phone}`);
                            }
                            // Không concatenate thêm phone từ website nữa — tránh "phone1, phone2, phone3"
                        } catch (error) {
                            logger.debug(`[MapsScraper] [${i + 1}] Lỗi quét email/phone: ${error}`);
                        } finally {
                            // FIX RC1: LUÔN close extractPage — tránh leak ~80MB/page
                            if (extractPage && extractPage !== detailPage) {
                                await extractPage.close().catch(()=>{});
                            }
                        }
                    }

                    // Lưu dữ liệu Lead
                    const lead = detail as Lead;
                    // FIX RC3: Check TRƯỚC increment — không có await giữa check và ++
                    // nên trong JS single-thread, đây là atomic
                    if (leadsCount >= limit) return;
                    leadsCount++;
                    processedCount++;
                    if (jobId) jobRegistry.incrementLeads(jobId);

                    // Callback save DB (realtime — không giữ array)
                    if (onLeadFound) {
                        await onLeadFound(lead).catch(e => logger.error(`[MapsScraper] onLeadFound error: ${e}`));
                    }

                    logger.info(`[MapsScraper] ✅ [${leadsCount}/${limit}] ${lead.name} | SĐT: ${lead.phone || 'N/A'} | Email: ${lead.email || 'N/A'}`);

                    // Bắn stream SSE
                    emitSSE({
                        type: 'lead_found',
                        jobId,
                        lead: {
                            name: lead.name,
                            phone: lead.phone || null,
                            email: lead.email || null,
                            category: lead.category || null,
                            address: lead.address || null,
                            rating: lead.rating || null,
                            website: lead.website || null,
                        },
                        progress: { current: currentOffset + leadsCount, total: globalLimit },
                        timestamp: Date.now(),
                    });

                } catch (error) {
                    logger.error(`[MapsScraper] [${i + 1}] Lỗi: ${error}`);
                    // Fallback logic check captcha omitted for individual chunk items to avoid blocking the whole chunk
                } finally {
                    // Đóng tab con để không tràn RAM
                    if (detailPage && detailPage !== page) {
                        await detailPage.close().catch(()=>{});
                    }
                }
            }));

            // Random delay GIỮA CÁC LÔ (Chunks) để tránh Google ban IP
            await humanDelay(config.scraping.delayMin, config.scraping.delayMax);
        }

        logger.info(`[MapsScraper] Hoàn thành! Tổng: ${leadsCount} leads`);
        return []; // FIX RC2: Không giữ leads array — đã save realtime qua onLeadFound
    }

    /**
     * Dismiss cookie/consent banner nếu có (EU/VN regions).
     */
    private async dismissConsent(page: Page): Promise<void> {
        const consentSelectors = [
            'button:has-text("Accept all")',
            'button:has-text("Đồng ý tất cả")',
            'button:has-text("Chấp nhận tất cả")',
            'button:has-text("I agree")',
            'form[action*="consent"] button',
        ];
        for (const sel of consentSelectors) {
            try {
                const btn = await page.$(sel);
                if (btn) {
                    await btn.click();
                    logger.info('[MapsScraper] Đã dismiss consent banner');
                    await humanDelay(1000, 2000);
                    break;
                }
            } catch {
                // ignore
            }
        }
    }

    /**
     * Nhập từ khóa vào ô tìm kiếm Google Maps.
     * Hỗ trợ nhiều fallback selector vì Google hay đổi UI.
     */
    private async search(page: Page, query: string): Promise<void> {
        // Thử nhiều selector khác nhau cho ô tìm kiếm
        const searchSelectors = [
            '#searchboxinput',
            'input[name="q"]',
            'input.fontBodyMedium[type="text"]',
            'input[aria-label*="Search"], input[aria-label*="Tìm kiếm"]',
        ];

        let searchBox = null;
        for (const sel of searchSelectors) {
            try {
                searchBox = await page.waitForSelector(sel, { timeout: 5000 });
                if (searchBox) {
                    logger.info(`[MapsScraper] Tìm thấy ô search bằng selector: ${sel}`);
                    break;
                }
            } catch {
                logger.debug(`[MapsScraper] Selector "${sel}" không khớp, thử tiếp...`);
            }
        }

        if (!searchBox) {
            // Fallback cuối: click vào vùng search bar bằng tọa độ rồi gõ
            logger.warn('[MapsScraper] Không tìm thấy ô search bằng selector. Thử click tọa độ...');
            await page.mouse.click(300, 35);
            await humanDelay(500, 1000);
        } else {
            await searchBox.click();
        }

        await humanDelay(300, 600);

        // Clear ô search trước
        await page.keyboard.press('Control+a');
        await humanDelay(100, 200);

        // Gõ từng ký tự (giống người thật)
        for (const char of query) {
            await page.keyboard.type(char, { delay: 50 + Math.random() * 100 });
        }

        await humanDelay(500, 1000);
        await page.keyboard.press('Enter');
    }

    /**
     * Auto-scroll panel bên trái để load thêm kết quả.
     * Thu thập tất cả URLs doanh nghiệp.
     */
    private async scrollAndCollectUrls(page: Page, limit: number, jobId?: string): Promise<string[]> {
        const urls = new Set<string>();
        let noNewResultCount = 0;
        let endMarkerCount = 0;
        const maxAttempts = Math.max(80, Math.ceil(limit * 1.5));
        const maxNoNewResults = limit > 100 ? 18 : 8;
        const maxEndMarkerConfirmations = limit > 100 ? 6 : 2;
        const startTime = Date.now();

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            // Thu thập URLs hiện tại
            const currentUrls = await page.$$eval(
                'a[href*="/maps/place/"]',
                anchors => anchors.map(a => a.getAttribute('href')).filter(Boolean) as string[]
            );

            const prevSize = urls.size;
            currentUrls.forEach(url => {
                if (url && !url.includes('contribute')) {
                    // Đảm bảo URL đầy đủ
                    const fullUrl = url.startsWith('http') ? url : `https://www.google.com${url}`;
                    urls.add(fullUrl);
                }
            });

            // Kiểm tra đủ limit chưa
            if (urls.size >= limit) {
                logger.info(`[MapsScraper] Đạt ${urls.size} URLs (≥ limit ${limit}). Dừng scroll.`);
                break;
            }

            // Google Maps sometimes renders the end marker before lazy loading finishes.
            // Confirm it across several aggressive scroll cycles before stopping.
            const endMarker = await page.$(SELECTORS.endOfListText).catch(() => null);
            if (endMarker) {
                endMarkerCount++;
                logger.info(`[MapsScraper] Thấy end marker lần ${endMarkerCount}/${maxEndMarkerConfirmations} (${urls.size}/${limit} URLs)`);
                if (endMarkerCount >= maxEndMarkerConfirmations && noNewResultCount >= Math.floor(maxNoNewResults / 2)) {
                    logger.info('[MapsScraper] Xác nhận đã hết kết quả sau nhiều lần scroll. Dừng.');
                    break;
                }
            } else {
                endMarkerCount = 0;
            }

            // Kiểm tra có kết quả mới không
            if (urls.size === prevSize) {
                noNewResultCount++;
                if (noNewResultCount >= maxNoNewResults) {
                    logger.info(`[MapsScraper] Không có kết quả mới sau ${noNewResultCount} lần scroll sâu. Dừng.`);
                    break;
                }
            } else {
                noNewResultCount = 0;
                endMarkerCount = 0;
            }

            const elapsedSecs = Math.floor((Date.now() - startTime) / 1000);
            logger.debug(`[MapsScraper] Scroll ${attempt + 1}: ${urls.size} URLs (${elapsedSecs}s)`);
            
            // Emit progress liên tục để User khỏi sốt ruột
            emitSSE({ 
                type: 'log', 
                jobId, 
                message: `⏳ Đang cuộn tìm doanh nghiệp (${elapsedSecs}s) — Đã thấy ${urls.size}/${limit} địa chỉ...`, 
                timestamp: Date.now() 
            });

            // Scroll sâu bằng nhiều kỹ thuật vì Google Maps virtual-list hay load chậm hoặc bỏ qua smooth scroll.
            await this.aggressiveScrollResults(page, attempt);
            await humanDelay(1200, 2800);
        }

        return Array.from(urls).slice(0, limit);
    }

    private async aggressiveScrollResults(page: Page, attempt: number): Promise<void> {
        const distance = attempt % 3 === 0 ? 1800 : 1200;

        await page.evaluate(({ selector, dist }) => {
            const feed = document.querySelector(selector) as HTMLElement | null;
            if (!feed) return;
            feed.scrollBy({ top: dist, behavior: 'auto' });
            feed.scrollTop = feed.scrollTop + dist;
        }, { selector: SELECTORS.scrollContainer, dist: distance }).catch(() => undefined);

        await page.mouse.wheel(0, distance).catch(() => undefined);

        if (attempt % 4 === 0) {
            await page.keyboard.press('PageDown').catch(() => undefined);
        }
    }
}
