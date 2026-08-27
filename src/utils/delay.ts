import { Page } from 'playwright';

/**
 * Random delay giữa min-max ms, mô phỏng hành vi người dùng thật.
 */
export async function humanDelay(minMs: number = 2000, maxMs: number = 5000): Promise<void> {
    const delay = Math.floor(Math.random() * (maxMs - minMs)) + minMs;
    await new Promise(resolve => setTimeout(resolve, delay));
}

/**
 * Giả lập di chuyển chuột và click vào element — giống người dùng thật.
 */
export async function humanClick(page: Page, selector: string): Promise<void> {
    const element = await page.$(selector);
    if (!element) return;

    const box = await element.boundingBox();
    if (!box) return;

    // Di chuột tới vị trí ngẫu nhiên trong phạm vi element
    const x = box.x + Math.random() * box.width;
    const y = box.y + Math.random() * box.height;

    await page.mouse.move(x, y, { steps: randomInt(5, 15) });
    await humanDelay(200, 600);
    await page.mouse.click(x, y);
}

/**
 * Cuộn trang mượt mà — mô phỏng scrolling tự nhiên.
 */
export async function humanScroll(page: Page, selector: string, distance: number = 500): Promise<void> {
    const element = await page.$(selector);
    if (!element) return;

    await element.evaluate((el, dist) => {
        el.scrollBy({ top: dist, behavior: 'smooth' });
    }, distance);

    await humanDelay(800, 2000);
}

/**
 * Random integer giữa min-max (inclusive).
 */
export function randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}
