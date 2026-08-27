#!/usr/bin/env node
// ==============================================================
// Lead Hunter — Setup Script
// Chạy: node scripts/setup.js
// Kiểm tra config và xác nhận môi trường sẵn sàng
// ==============================================================

const fs = require('fs');
const path = require('path');

const RESET = '\x1b[0m';
const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const BLUE = '\x1b[34m';
const BOLD = '\x1b[1m';

function ok(msg) { console.log(`${GREEN}✅ ${msg}${RESET}`); }
function err(msg) { console.log(`${RED}❌ ${msg}${RESET}`); }
function warn(msg) { console.log(`${YELLOW}⚠️  ${msg}${RESET}`); }
function info(msg) { console.log(`${BLUE}ℹ️  ${msg}${RESET}`); }
function title(msg) { console.log(`\n${BOLD}${msg}${RESET}`); }

let hasErrors = false;

title('🚀 Lead Hunter — Kiểm tra cấu hình\n' + '='.repeat(45));

// ===== Bước 1: Kiểm tra file .env =====
title('📋 Bước 1: Kiểm tra file .env');

const envPath = path.join(__dirname, '..', '.env');
if (!fs.existsSync(envPath)) {
    err('.env không tồn tại!');
    info('Chạy lệnh: cp .env.example .env  rồi điền thông tin');
    process.exit(1);
}
ok('.env tồn tại');

// Load .env
const envContent = fs.readFileSync(envPath, 'utf-8');
const envVars = {};
envContent.split('\n').forEach(line => {
    line = line.trim();
    if (line && !line.startsWith('#')) {
        const [key, ...rest] = line.split('=');
        if (key) envVars[key.trim()] = rest.join('=').trim();
    }
});

// ===== Bước 2: Kiểm tra biến bắt buộc =====
title('📋 Bước 2: Kiểm tra biến môi trường bắt buộc');

const required = [
    { key: 'SUPABASE_URL', hint: 'https://xxxxx.supabase.co' },
    { key: 'SUPABASE_KEY', hint: 'anon/public key từ Supabase → Settings → API' },
    { key: 'SUPABASE_SERVICE_KEY', hint: 'service_role key từ Supabase → Settings → API' },
];

for (const { key, hint } of required) {
    const val = envVars[key];
    if (!val || val.includes('xxxx') || val.endsWith('...')) {
        err(`${key} chưa được cấu hình`);
        info(`Hint: ${hint}`);
        hasErrors = true;
    } else {
        ok(`${key} = ${val.substring(0, 30)}...`);
    }
}

// ===== Bước 3: Kiểm tra biến tùy chọn =====
title('📋 Bước 3: Kiểm tra biến tùy chọn');

const optional = [
    { key: 'PORT', default: '3456' },
    { key: 'HEADLESS', default: 'true' },
    { key: 'DELAY_MIN', default: '3000' },
    { key: 'DELAY_MAX', default: '8000' },
    { key: 'LOG_LEVEL', default: 'info' },
];

for (const { key, default: def } of optional) {
    const val = envVars[key];
    if (!val) {
        warn(`${key} chưa set → dùng mặc định: ${def}`);
    } else {
        ok(`${key} = ${val}`);
    }
}

// ===== Bước 4: Kiểm tra node_modules =====
title('📋 Bước 4: Kiểm tra dependencies');
const nodeModulesPath = path.join(__dirname, '..', 'node_modules');
if (!fs.existsSync(nodeModulesPath)) {
    err('node_modules chưa được cài!');
    info('Chạy lệnh: npm install');
    hasErrors = true;
} else {
    ok('node_modules đã tồn tại');
}

// ===== Bước 5: Kiểm tra Playwright =====
const playwrightPath = path.join(__dirname, '..', 'node_modules', 'playwright');
if (!fs.existsSync(playwrightPath)) {
    err('Playwright chưa được cài');
    info('Chạy lệnh: npx playwright install chromium');
    hasErrors = true;
} else {
    ok('Playwright đã cài');
}

// ===== Bước 6: Kiểm tra config/settings.json =====
title('📋 Bước 5: Kiểm tra cấu hình bảng giá');
const settingsPath = path.join(__dirname, '..', 'config', 'settings.json');
if (!fs.existsSync(settingsPath)) {
    warn('config/settings.json chưa tồn tại → sẽ tự tạo khi khởi động server');
} else {
    ok('config/settings.json đã tồn tại');
    try {
        const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));
        if (settings.plans) ok(`Bảng giá: ${Object.keys(settings.plans).join(', ')}`);
    } catch {
        warn('config/settings.json bị lỗi JSON → xóa file này để tự tạo lại');
    }
}

// ===== Kết quả =====
title('='.repeat(45));
if (hasErrors) {
    err('CÓ LỖI cần xử lý trước khi chạy server!');
    console.log(`\n${YELLOW}Sau khi sửa xong, chạy lại: node scripts/setup.js${RESET}`);
    process.exit(1);
} else {
    ok('Tất cả kiểm tra đạt! Sẵn sàng khởi động.');
    console.log(`\n${GREEN}${BOLD}▶ Khởi động server:${RESET}`);
    console.log('   npm run dev');
    console.log(`\n${GREEN}${BOLD}▶ Sau khi server chạy:${RESET}`);
    console.log('   1. Truy cập http://localhost:3456');
    console.log('   2. Đăng ký tài khoản admin đầu tiên');
    console.log('   3. Vào http://localhost:3456/admin.html để cấu hình');
    console.log('      - Bảng giá: 💎 Cấu hình Bảng giá');
    console.log('      - Thanh toán SePay: 💳 Cấu hình Thanh toán');
    console.log('');
}
