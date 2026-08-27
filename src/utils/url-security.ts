import dns from 'dns/promises';
import net from 'net';

const BLOCKED_HOSTS = new Set(['localhost', 'localhost.localdomain']);

function isPrivateIPv4(ip: string): boolean {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    return a === 10 || a === 127 || a === 0 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127);
}

function isPrivateIPv6(ip: string): boolean {
    const normalized = ip.toLowerCase();
    return normalized === '::1' || normalized === '::' || normalized.startsWith('fc') ||
        normalized.startsWith('fd') || normalized.startsWith('fe80:');
}

export function isBlockedIp(ip: string): boolean {
    const version = net.isIP(ip);
    if (version === 4) return isPrivateIPv4(ip);
    if (version === 6) return isPrivateIPv6(ip);
    return true;
}

export async function assertSafeOutboundUrl(rawUrl: string): Promise<URL> {
    let parsed: URL;
    try {
        parsed = new URL(rawUrl);
    } catch {
        throw new Error('URL không hợp lệ');
    }

    if (parsed.protocol !== 'https:') {
        throw new Error('Chỉ hỗ trợ HTTPS URL cho tích hợp bên ngoài');
    }

    const hostname = parsed.hostname.toLowerCase();
    if (BLOCKED_HOSTS.has(hostname) || hostname.endsWith('.local')) {
        throw new Error('Không cho phép URL nội bộ');
    }

    if (net.isIP(hostname) && isBlockedIp(hostname)) {
        throw new Error('Không cho phép IP nội bộ/private');
    }

    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    if (!records.length || records.some((record) => isBlockedIp(record.address))) {
        throw new Error('Domain trỏ về IP nội bộ/private không được phép');
    }

    parsed.username = '';
    parsed.password = '';
    return parsed;
}
