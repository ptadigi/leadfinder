import { Command } from 'commander';
import { Controller } from './controller';
import { config } from './config';
import logger from './utils/logger';

const program = new Command();

program
    .name('leadfinder')
    .description('🔍 Lead Hunter — Tìm kiếm thông tin doanh nghiệp trên Google Maps')
    .version('1.0.0');

// ===== SCRAPE command =====
program
    .command('scrape')
    .description('Quét thông tin doanh nghiệp từ Google Maps')
    .requiredOption('-k, --keyword <keyword>', 'Từ khóa ngành nghề (VD: "spa", "nhà hàng")')
    .requiredOption('-l, --location <location>', 'Khu vực tìm kiếm (VD: "Hà Nội", "TP HCM")')
    .option('-n, --limit <number>', 'Số lượng kết quả tối đa', String(config.scraping.maxResults))
    .option('--skip-emails', 'Tắt quét email từ website doanh nghiệp', false)
    .option('--no-headless', 'Hiển thị trình duyệt (debug mode)')
    .option('-c, --concurrency <number>', 'Số luồng chạy đồng thời', String(config.scraping.concurrency))
    .action(async (opts) => {
        const controller = new Controller();

        try {
            const leads = await controller.scrape({
                keyword: opts.keyword,
                location: opts.location,
                limit: parseInt(opts.limit, 10),
                extractEmails: !opts.skipEmails,
                headless: opts.headless !== false,
                concurrency: parseInt(opts.concurrency, 10),
            });

            // Tự động xuất Excel sau khi quét
            if (leads.length > 0) {
                const excelPath = await controller.exportExcel(opts.keyword);
                if (excelPath) {
                    logger.info(`📊 Excel: ${excelPath}`);
                }
            }

            // Tự động sync Supabase (nếu đã cấu hình)
            const syncedCount = await controller.syncToSupabase();
            if (syncedCount > 0) {
                logger.info(`☁️ Supabase: ${syncedCount} leads đã đồng bộ`);
            }

            // Hiển thị thống kê
            const stats = controller.getStats();
            console.log('\n');
            console.log('╔══════════════════════════════════════════╗');
            console.log('║          📊 THỐNG KÊ KẾT QUẢ            ║');
            console.log('╠══════════════════════════════════════════╣');
            console.log(`║  Tổng leads trong DB : ${String(stats.total).padStart(5)}              ║`);
            console.log(`║  Có Số Điện Thoại    : ${String(stats.withPhone).padStart(5)}              ║`);
            console.log(`║  Có Email            : ${String(stats.withEmail).padStart(5)}              ║`);
            console.log('╚══════════════════════════════════════════╝');
            console.log('\n');

        } finally {
            await controller.cleanup();
        }
    });

// ===== EXPORT command =====
program
    .command('export')
    .description('Xuất leads ra file Excel (.xlsx)')
    .option('-k, --keyword <keyword>', 'Lọc theo từ khóa (bỏ trống = tất cả)')
    .option('-o, --output <path>', 'Đường dẫn file output')
    .action(async (opts) => {
        const controller = new Controller();
        try {
            const filePath = await controller.exportExcel(opts.keyword, opts.output);
            if (filePath) {
                console.log(`\n✅ Đã xuất Excel: ${filePath}\n`);
            } else {
                console.log('\n⚠️ Không có dữ liệu để xuất.\n');
            }
        } finally {
            await controller.cleanup();
        }
    });

// ===== SYNC command =====
program
    .command('sync')
    .description('Đồng bộ leads lên Supabase')
    .action(async () => {
        const controller = new Controller();
        try {
            const count = await controller.syncToSupabase();
            if (count > 0) {
                console.log(`\n☁️ Đã đồng bộ ${count} leads lên Supabase.\n`);
            } else {
                console.log('\n✅ Tất cả leads đã được đồng bộ hoặc Supabase chưa cấu hình.\n');
            }
        } finally {
            await controller.cleanup();
        }
    });

// ===== STATS command =====
program
    .command('stats')
    .description('Hiển thị thống kê database')
    .action(async () => {
        const controller = new Controller();
        try {
            const stats = controller.getStats();
            console.log('\n╔══════════════════════════════════════════╗');
            console.log('║          📊 THỐNG KÊ DATABASE            ║');
            console.log('╠══════════════════════════════════════════╣');
            console.log(`║  Tổng leads          : ${String(stats.total).padStart(5)}              ║`);
            console.log(`║  Có Số Điện Thoại    : ${String(stats.withPhone).padStart(5)}              ║`);
            console.log(`║  Có Email            : ${String(stats.withEmail).padStart(5)}              ║`);
            console.log('╚══════════════════════════════════════════╝\n');
        } finally {
            await controller.cleanup();
        }
    });

// Parse and execute
program.parse(process.argv);
