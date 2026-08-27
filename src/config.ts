import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export interface AppConfig {
    proxy: {
        mode: 'none' | 'file' | 'api';
        apiUrl: string;
        filePath: string;
    };
    supabase: {
        url: string;
        anonKey: string;
        serviceKey: string;
    };
    scraping: {
        headless: boolean;
        maxResults: number;
        delayMin: number;
        delayMax: number;
        extractEmails: boolean;
        requestTimeout: number;
        concurrency: number;
    };
    logging: {
        level: string;
    };
    paths: {
        database: string;
        exports: string;
    };
    google: {
        clientId: string;
        clientSecret: string;
        redirectUri: string;
        tokenEncryptionKey: string;
    };
}

export function loadConfig(): AppConfig {
    return {
        proxy: {
            mode: (process.env.PROXY_MODE as 'none' | 'file' | 'api') || 'none',
            apiUrl: process.env.PROXY_API_URL || '',
            filePath: path.resolve(process.cwd(), 'proxies.txt'),
        },
        supabase: {
            url: process.env.SUPABASE_URL || '',
            anonKey: process.env.SUPABASE_KEY || '',
            serviceKey: process.env.SUPABASE_SERVICE_KEY || '',
        },
        scraping: {
            headless: process.env.HEADLESS !== 'false',
            maxResults: parseInt(process.env.MAX_RESULTS || '200', 10),
            delayMin: parseInt(process.env.DELAY_MIN || '3000', 10),
            delayMax: parseInt(process.env.DELAY_MAX || '8000', 10),
            extractEmails: process.env.EXTRACT_EMAILS !== 'false',
            requestTimeout: parseInt(process.env.REQUEST_TIMEOUT || '30000', 10),
            concurrency: parseInt(process.env.CONCURRENCY || '3', 10),
        },
        logging: {
            level: process.env.LOG_LEVEL || 'info',
        },
        paths: {
            database: path.resolve(process.cwd(), 'data', 'leads.db'),
            exports: path.resolve(process.cwd(), 'data', 'exports'),
        },
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID || '',
            clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
            redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3456/api/integrations/google/callback',
            tokenEncryptionKey: process.env.TOKEN_ENCRYPTION_KEY || process.env.SUPABASE_SERVICE_KEY || '',
        },
    };
}

export const config = loadConfig();
