import os from 'os';
import logger from './logger';

/**
 * Auto-Concurrency Calculator
 * Tự động tính số luồng tối ưu dựa trên:
 * 1. Số lượng leads cần quét
 * 2. RAM khả dụng trên server
 * 3. CPU cores
 * 4. Số jobs đang chạy đồng thời
 * 
 * Mỗi tab Playwright ~80-150MB RAM.
 * Quy tắc:
 *   - <50 leads → 2 luồng (nhẹ nhàng)
 *   - 50-100 leads → 3 luồng (cân bằng) 
 *   - 100-300 leads → 4-5 luồng (nhanh)
 *   - 300-500 leads → 5-6 luồng (tối ưu cao)
 *   - >500 leads → 6-8 luồng (tối đa, nếu RAM cho phép)
 * 
 * Hệ thống TỰ giảm nếu phát hiện RAM thấp → tránh treo.
 */

const RAM_PER_TAB_MB = 120; // ~120MB mỗi tab Playwright
const MIN_FREE_RAM_MB = 512; // Luôn giữ tối thiểu 512MB free
const MIN_CONCURRENCY = 1;
const MAX_CONCURRENCY = 8;

export interface ConcurrencyInfo {
    concurrency: number;
    reason: string;
    systemInfo: {
        totalRamMB: number;
        freeRamMB: number;
        cpuCores: number;
        usedPercent: number;
    };
}

/**
 * Tính concurrency tối ưu dựa trên limit + tài nguyên hệ thống.
 * @param limitCount Số leads muốn quét
 * @param runningJobs Số jobs đang chạy đồng thời trên server
 */
export function calculateAutoConcurrency(limitCount: number, runningJobs: number = 0): ConcurrencyInfo {
    const totalRamMB = Math.round(os.totalmem() / 1024 / 1024);
    const freeRamMB = Math.round(os.freemem() / 1024 / 1024);
    const cpuCores = os.cpus().length;
    const usedPercent = Math.round((1 - os.freemem() / os.totalmem()) * 100);

    // === Bước 1: Concurrency dựa trên số leads ===
    let baseConcurrency: number;
    if (limitCount <= 30) {
        baseConcurrency = 2;
    } else if (limitCount <= 100) {
        baseConcurrency = 3;
    } else if (limitCount <= 200) {
        baseConcurrency = 4;
    } else if (limitCount <= 300) {
        baseConcurrency = 5;
    } else if (limitCount <= 500) {
        baseConcurrency = 6;
    } else {
        baseConcurrency = 8;
    }

    // === Bước 2: Giới hạn bởi CPU (tối đa = cores - 1, tối thiểu 2) ===
    const cpuLimit = Math.max(2, cpuCores - 1);
    
    // === Bước 3: Giới hạn bởi RAM khả dụng ===
    // Trừ RAM cho jobs đang chạy (ước tính mỗi job dùng ~3 tabs)
    const ramUsedByOtherJobs = runningJobs * 3 * RAM_PER_TAB_MB;
    const availableForThisJob = freeRamMB - MIN_FREE_RAM_MB - ramUsedByOtherJobs;
    const ramLimit = Math.max(MIN_CONCURRENCY, Math.floor(availableForThisJob / RAM_PER_TAB_MB));

    // === Bước 4: Lấy min(base, cpu, ram) ===
    let finalConcurrency = Math.min(baseConcurrency, cpuLimit, ramLimit);
    
    // === Bước 5: Emergency brake — nếu RAM <20% free → giảm xuống 1-2 ===
    if (usedPercent > 80) {
        finalConcurrency = Math.min(finalConcurrency, 2);
    }
    if (usedPercent > 90) {
        finalConcurrency = MIN_CONCURRENCY;
    }

    // Clamp
    finalConcurrency = Math.max(MIN_CONCURRENCY, Math.min(MAX_CONCURRENCY, finalConcurrency));

    // Build reason string
    const reasons: string[] = [];
    if (finalConcurrency < baseConcurrency) {
        if (ramLimit < baseConcurrency) reasons.push(`RAM hạn chế (${freeRamMB}MB free)`);
        if (cpuLimit < baseConcurrency) reasons.push(`CPU ${cpuCores} cores`);
        if (usedPercent > 80) reasons.push(`RAM usage ${usedPercent}%`);
        if (runningJobs > 0) reasons.push(`${runningJobs} jobs đang chạy`);
    }
    const reason = reasons.length > 0
        ? `${finalConcurrency} luồng (giảm từ ${baseConcurrency} vì ${reasons.join(', ')})`
        : `${finalConcurrency} luồng (tối ưu cho ${limitCount} leads)`;

    logger.info(`[AutoConcurrency] ${limitCount} leads → ${reason} | RAM: ${freeRamMB}/${totalRamMB}MB (${usedPercent}%) | CPU: ${cpuCores} cores | Running jobs: ${runningJobs}`);

    return {
        concurrency: finalConcurrency,
        reason,
        systemInfo: { totalRamMB, freeRamMB, cpuCores, usedPercent },
    };
}
