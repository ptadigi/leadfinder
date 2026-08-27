import { Page } from 'playwright';
import logger from '../utils/logger';
import { normalizeEmailList } from '../utils/email-normalizer';

/**
 * TrÃ­ch xuáº¥t email VÃ€ sá»‘ Ä‘iá»‡n thoáº¡i tá»« website doanh nghiá»‡p.
 * SÄT lÃ  Æ°u tiÃªn cao nháº¥t â€” náº¿u Google Maps khÃ´ng cÃ³ SÄT, sáº½ tÃ¬m trÃªn website.
 *
 * PhÆ°Æ¡ng phÃ¡p:
 * 1. mailto: links â†’ email
 * 2. tel: links â†’ SÄT
 * 3. Regex trÃªn HTML â†’ email + SÄT
 * 4. Auto-discover trang liÃªn há»‡ náº¿u trang chá»§ khÃ´ng cÃ³
 */
export class EmailExtractor {
    private emailRegex = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;

    // FIX: Regex siáº¿t cháº·t cho SÄT Viá»‡t Nam â€” chá»‰ match 10-11 sá»‘ báº¯t Ä‘áº§u 0 hoáº·c +84
    private phoneRegex = /(?:\+84|0)(?:\s?[.-]?)?(?:3[2-9]|5[2689]|7[06-9]|8[1-9]|9[0-9])(?:\s?[.-]?)?\d{3}(?:\s?[.-]?)?\d{4}/g;

    /**
     * Truy cáº­p website vÃ  trÃ­ch xuáº¥t email + SÄT.
     * Return: { emails: string[], phones: string[] }
     */
    async extract(websiteUrl: string, page: Page): Promise<{ emails: string[]; phones: string[] }> {
        if (!websiteUrl) return { emails: [], phones: [] };

        try {
            let url = websiteUrl;
            if (!url.startsWith('http')) url = 'https://' + url;

            logger.debug(`[EmailExtractor] Äang quÃ©t: ${url}`);

            await page.goto(url, { timeout: 10000, waitUntil: 'domcontentloaded' });
            await new Promise(resolve => setTimeout(resolve, 1000));

            const html = await page.content();
            const emails = new Set<string>();
            const phones = new Set<string>();

            // ===== Láº¤Y EMAIL =====
            // PhÆ°Æ¡ng phÃ¡p 1: mailto: links
            try {
                const mailtoEmails = await page.$$eval(
                    'a[href^="mailto:"]',
                    links => links.map(a => {
                        const href = a.getAttribute('href') || '';
                        return href.replace('mailto:', '').split('?')[0].trim().toLowerCase();
                    })
                );
                mailtoEmails.forEach(e => emails.add(e));
            } catch { /* no mailto */ }

            // PhÆ°Æ¡ng phÃ¡p 2: Regex email trÃªn HTML
            const regexEmails = html.match(this.emailRegex) || [];
            regexEmails.forEach(e => emails.add(e.toLowerCase()));

            // ===== Láº¤Y Sá» ÄIá»†N THOáº I (Æ°u tiÃªn cao) =====
            // PhÆ°Æ¡ng phÃ¡p 1: tel: links
            try {
                const telPhones = await page.$$eval(
                    'a[href^="tel:"]',
                    links => links.map(a => {
                        const href = a.getAttribute('href') || '';
                        return href.replace('tel:', '').replace(/\s+/g, '').trim();
                    })
                );
                telPhones.forEach(p => phones.add(this.normalizePhone(p)));
            } catch { /* no tel links */ }

            // PhÆ°Æ¡ng phÃ¡p 2: Regex SÄT VN trÃªn text content (chÃ­nh xÃ¡c hÆ¡n quÃ©t HTML)
            try {
                const textContent = await page.evaluate(() => document.body.innerText);
                const vnPhones = textContent.match(this.phoneRegex) || [];
                vnPhones.forEach(p => {
                    const normalized = this.normalizePhone(p);
                    // FIX: Chá»‰ cháº¥p nháº­n SÄT VN há»£p lá»‡ (10-11 chá»¯ sá»‘)
                    const digits = normalized.replace(/\D/g, '');
                    if (digits.length >= 10 && digits.length <= 11) {
                        phones.add(normalized);
                    }
                });
            } catch { /* fallback: regex on HTML */
                const vnPhones = html.match(this.phoneRegex) || [];
                vnPhones.forEach(p => phones.add(this.normalizePhone(p)));
            }

            // ===== TÃŒM TRANG LIÃŠN Há»† Náº¾U Cáº¦N =====
            if (emails.size === 0 && phones.size === 0) {
                const contactUrls = await this.findContactPage(page);
                for (const contactUrl of contactUrls) {
                    try {
                        await page.goto(contactUrl, { timeout: 8000, waitUntil: 'domcontentloaded' });
                        await new Promise(resolve => setTimeout(resolve, 800));
                        const contactHtml = await page.content();

                        // Email tá»« trang liÃªn há»‡
                        const contactEmails = contactHtml.match(this.emailRegex) || [];
                        contactEmails.forEach(e => emails.add(e.toLowerCase()));

                        // SÄT tá»« trang liÃªn há»‡
                        const contactPhones = contactHtml.match(this.phoneRegex) || [];
                        contactPhones.forEach(p => phones.add(this.normalizePhone(p)));

                        // tel: links tá»« trang liÃªn há»‡
                        try {
                            const telLinks = await page.$$eval(
                                'a[href^="tel:"]',
                                links => links.map(a => (a.getAttribute('href') || '').replace('tel:', '').trim())
                            );
                            telLinks.forEach(p => phones.add(this.normalizePhone(p)));
                        } catch { /* no tel */ }

                        if (emails.size > 0 || phones.size > 0) break;
                    } catch { continue; }
                }
            }

            // Lá»c email há»£p lá»‡
            const filteredEmails = normalizeEmailList(Array.from(emails), 5);

            // FIX: Lá»c SÄT há»£p lá»‡ â€” chá»‰ VN (10-11 sá»‘), giá»›i háº¡n 3
            const filteredPhones = Array.from(phones).filter(phone => {
                const clean = phone.replace(/\D/g, '');
                // Chá»‰ cháº¥p nháº­n SÄT VN: 10 sá»‘ (0xxx) hoáº·c 11-12 sá»‘ (+84xxx)
                return (clean.length >= 10 && clean.length <= 12) &&
                       (clean.startsWith('0') || clean.startsWith('84'));
            }).slice(0, 3);

            if (filteredEmails.length > 0 || filteredPhones.length > 0) {
                logger.info(`[EmailExtractor] ${url} â†’ ${filteredPhones.length} SÄT, ${filteredEmails.length} email`);
            }

            return { emails: filteredEmails, phones: filteredPhones };
        } catch (error) {
            logger.debug(`[EmailExtractor] KhÃ´ng truy cáº­p Ä‘Æ°á»£c ${websiteUrl}: ${error}`);
            return { emails: [], phones: [] };
        }
    }

    /**
     * Chuáº©n hÃ³a SÄT: loáº¡i bá» kÃ½ tá»± thá»«a, giá»¯ dáº¡ng sá»‘.
     */
    private normalizePhone(phone: string): string {
        return phone.replace(/[\s.\-()]/g, '').trim();
    }

    /**
     * TÃ¬m URL trang liÃªn há»‡ (Contact/About) tá»« trang hiá»‡n táº¡i.
     */
    private async findContactPage(page: Page): Promise<string[]> {
        try {
            const links = await page.$$eval('a', anchors => {
                const patterns = /\b(contact|lien-he|lien_he|about|gioi-thieu|ve-chung-toi)\b/i;
                return anchors
                    .filter(a => {
                        const href = a.getAttribute('href') || '';
                        const text = (a.textContent || '').toLowerCase();
                        return patterns.test(href) || patterns.test(text) ||
                            text.includes('liÃªn há»‡') || text.includes('contact') || text.includes('about');
                    })
                    .map(a => {
                        const href = a.getAttribute('href') || '';
                        if (href.startsWith('http')) return href;
                        if (href.startsWith('/')) return new URL(href, window.location.origin).toString();
                        return '';
                    })
                    .filter(Boolean)
                    .slice(0, 3);
            });
            return links;
        } catch {
            return [];
        }
    }
}
