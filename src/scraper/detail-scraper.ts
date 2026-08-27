import { Page } from 'playwright';
import { SELECTORS } from './selectors';
import { Lead } from '../models/lead';
import logger from '../utils/logger';
import { humanDelay } from '../utils/delay';

/**
 * Trích xuất chi tiết doanh nghiệp từ panel chi tiết Google Maps.
 */
export class DetailScraper {
    /**
     * Lấy text nội dung từ một selector, thử primary rồi alt.
     */
    private async getText(page: Page, primary: string, alt?: string): Promise<string | null> {
        try {
            const el = await page.$(primary);
            if (el) {
                const text = await el.innerText();
                return text?.trim() || null;
            }
            if (alt) {
                const elAlt = await page.$(alt);
                if (elAlt) {
                    const text = await elAlt.innerText();
                    return text?.trim() || null;
                }
            }
        } catch {
            // Silent fail
        }
        return null;
    }

    /**
     * Chọn ảnh cover thật của địa điểm, tránh logo/icon/avatar nhỏ của Google Maps.
     */
    private async getThumbnailUrl(page: Page): Promise<string | null> {
        try {
            const images = await page.$$eval('img', (items) => items.map((img) => {
                const rect = img.getBoundingClientRect();
                return {
                    src: img.getAttribute('src') || '',
                    width: rect.width || img.naturalWidth || 0,
                    height: rect.height || img.naturalHeight || 0,
                    alt: img.getAttribute('alt') || '',
                    visible: rect.width > 0 && rect.height > 0,
                };
            }));

            const candidates = images
                .filter((item) => item.visible)
                .filter((item) => /^https?:\/\//i.test(item.src))
                .filter((item) => !/\/maps\/vt|\/maps\/api\/staticmap|gstatic\.com\/images\/icons|googlelogo|data=/i.test(item.src))
                .filter((item) => item.width >= 96 && item.height >= 72)
                .sort((a, b) => {
                    const aGooglePhoto = /googleusercontent\.com|lh3\.googleusercontent\.com/i.test(a.src) ? 1 : 0;
                    const bGooglePhoto = /googleusercontent\.com|lh3\.googleusercontent\.com/i.test(b.src) ? 1 : 0;
                    if (aGooglePhoto !== bGooglePhoto) return bGooglePhoto - aGooglePhoto;
                    return (b.width * b.height) - (a.width * a.height);
                });

            return candidates[0]?.src || null;
        } catch {
            return null;
        }
    }

    /**
     * Trích xuất toàn bộ thông tin doanh nghiệp từ trang chi tiết.
     */
    async extractDetail(page: Page, keyword: string, location: string): Promise<Partial<Lead> | null> {
        try {
            await page.waitForSelector(SELECTORS.businessName, { timeout: 8000 })
                .catch(() => page.waitForSelector(SELECTORS.businessNameAlt, { timeout: 3000 }));

            const name = await this.getText(page, SELECTORS.businessName, SELECTORS.businessNameAlt);
            if (!name) {
                logger.warn('[DetailScraper] Không tìm thấy tên doanh nghiệp');
                return null;
            }

            // Rating
            let rating: number | null = null;
            const ratingText = await this.getText(page, SELECTORS.rating, SELECTORS.ratingAlt);
            if (ratingText) {
                const parsed = parseFloat(ratingText.replace(',', '.'));
                if (!isNaN(parsed)) rating = parsed;
            }

            // Review count
            let reviewCount: number | null = null;
            const reviewText = await this.getText(page, SELECTORS.reviewCount, SELECTORS.reviewCountAlt);
            if (reviewText) {
                const match = reviewText.match(/[\d.,]+/);
                if (match) {
                    reviewCount = parseInt(match[0].replace(/[.,]/g, ''), 10);
                }
            }

            // Category
            const category = await this.getText(page, SELECTORS.category, SELECTORS.categoryAlt);

            // Address
            const address = await this.getText(page, SELECTORS.address, SELECTORS.addressAlt);

            // Phone — extract chỉ 1 số hợp lệ đầu tiên
            let phone: string | null = null;
            const rawPhone = await this.getText(page, SELECTORS.phone, SELECTORS.phoneAlt);
            if (rawPhone) {
                // Match VN phone (+84 xxx, 0xxx) hoặc international (7+ digits)
                const phoneMatch = rawPhone.match(/(\+?\d[\d\s\-().]{6,}\d)/);
                phone = phoneMatch ? phoneMatch[1].replace(/[\s\-().]/g, '').replace(/^(\+84)0?/, '+84') : rawPhone.trim();
            }

            // Website
            let website: string | null = null;
            try {
                const websiteEl = await page.$(SELECTORS.websiteAlt) || await page.$(SELECTORS.website);
                if (websiteEl) {
                    website = await websiteEl.getAttribute('href');
                }
            } catch { /* no website */ }

            // Thumbnail: lấy ảnh cover thật thay vì selector cũ dễ dính icon/logo sau khi Google đổi UI.
            const thumbnailUrl = await this.getThumbnailUrl(page);

            // Place ID from URL — FIX: Extract more stable identifier
            let googlePlaceId = '';
            const url = page.url();
            // Ưu tiên: lấy ChIJ... place ID từ URL data params (ổn định nhất)
            const chiMatch = url.match(/(ChIJ[a-zA-Z0-9_-]{20,})/);
            if (chiMatch) {
                googlePlaceId = chiMatch[1];
            } else {
                // Fallback: place path + coordinates
                const placeMatch = url.match(/place\/([^/]+)\//);
                const coordMatch2 = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
                if (placeMatch) {
                    googlePlaceId = coordMatch2
                        ? `${placeMatch[1]}_${coordMatch2[1]}_${coordMatch2[2]}`
                        : placeMatch[1];
                }
            }
            // Fallback cuối: normalized name + address
            if (!googlePlaceId) {
                const normalized = `${name}_${address || ''}`.toLowerCase().replace(/\s+/g, '_').substring(0, 100);
                googlePlaceId = normalized;
            }

            // Coordinates from URL
            let latitude: number | null = null;
            let longitude: number | null = null;
            const coordMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
            if (coordMatch) {
                latitude = parseFloat(coordMatch[1]);
                longitude = parseFloat(coordMatch[2]);
            }

            // Opening hours
            let openingHours: string | null = null;
            try {
                const hoursEl = await page.$(SELECTORS.openingHours) || await page.$(SELECTORS.openingHoursAlt);
                if (hoursEl) {
                    openingHours = await hoursEl.innerText();
                }
            } catch { /* no hours */ }

            const now = new Date().toISOString();

            return {
                google_place_id: googlePlaceId,
                name,
                phone,
                email: null, // Sẽ được EmailExtractor bổ sung
                website,
                address,
                rating,
                review_count: reviewCount,
                category,
                thumbnail_url: thumbnailUrl,
                latitude,
                longitude,
                opening_hours: openingHours,
                search_keyword: keyword,
                search_location: location,
                synced_to_cloud: 0,
                created_at: now,
                updated_at: now,
            };
        } catch (error) {
            logger.error(`[DetailScraper] Lỗi trích xuất: ${error}`);
            return null;
        }
    }
}
