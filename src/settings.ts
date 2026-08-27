import fs from 'fs';
import path from 'path';
import logger from './utils/logger';

const SETTINGS_FILE = path.join(__dirname, '..', 'config', 'settings.json');

export interface PlanConfig {
    name: string;
    price: number;
    daily_jobs: number;
    concurrent_jobs: number;
    max_leads: number;
    features: string[];
}

export interface SepayConfig {
    merchant_id: string;
    secret_key: string;
    ipn_secret?: string;
    env: string;
}

export interface AppSettings {
    plans: Record<string, PlanConfig>;
    sepay: SepayConfig;
}

const DEFAULT_SETTINGS: AppSettings = {
    plans: {
        free: { name: 'Free', price: 0, daily_jobs: 3, concurrent_jobs: 1, max_leads: 100, features: ['3 jobs/ngày', '1 job đồng thời', '100 leads tối đa', 'Export Excel'] },
        pro: { name: 'Pro', price: 199000, daily_jobs: 50, concurrent_jobs: 5, max_leads: 10000, features: ['50 jobs/ngày', '5 jobs đồng thời', '10,000 leads', 'Export Excel', 'API access'] },
        business: { name: 'Business', price: 499000, daily_jobs: 500, concurrent_jobs: 20, max_leads: -1, features: ['500 jobs/ngày', '20 jobs đồng thời', 'Unlimited leads', 'Export Excel', 'Priority support'] },
    },
    sepay: { merchant_id: '', secret_key: '', ipn_secret: '', env: 'sandbox' },
};

// BUG #12 FIX: Cache in-memory, chỉ reload khi saveSettings()
let _cachedSettings: AppSettings | null = null;

export function loadSettings(): AppSettings {
    // Trả cache nếu có
    if (_cachedSettings) return _cachedSettings;

    try {
        if (fs.existsSync(SETTINGS_FILE)) {
            _cachedSettings = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
            return _cachedSettings!;
        }
    } catch (e) {
        logger.error(`[Settings] Load error: ${e}`);
    }
    // Create default file
    saveSettings(DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
}

export function saveSettings(settings: AppSettings): void {
    const dir = path.dirname(SETTINGS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8');
    // Invalidate cache sau khi save
    _cachedSettings = settings;
    logger.info('[Settings] Saved & cache updated');
}

export function getPlans(): Record<string, PlanConfig> {
    return loadSettings().plans;
}

export function getSepayConfig(): SepayConfig {
    return loadSettings().sepay;
}
