const EMAIL_CANDIDATE_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,24}$/;

export type EmailQualityStatus = 'valid' | 'invalid' | 'missing' | 'suspicious';

export interface EmailQuality {
    original: string | null;
    normalized: string | null;
    status: EmailQualityStatus;
    reason: string | null;
}

const EMAIL_BLACKLIST_PATTERNS = [
    'example.com',
    'test.com',
    'email.com',
    'domain.com',
    'yourdomain.com',
    'noreply@',
    'no-reply@',
    'do-not-reply@',
    'donotreply@',
    'mailer-daemon@',
    'wixpress.com',
    'sentry.io',
    'googleapis.com',
    'gstatic.com',
    'googleusercontent.com',
    'cloudfront.net',
    'w3.org',
    'schema.org',
    'facebook.com',
    'google.com',
];

const EMAIL_ASSET_EXTENSIONS = [
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico',
    '.css', '.js', '.map', '.json', '.xml', '.woff', '.woff2', '.ttf',
];

function splitEmailCandidates(input: string | string[]): string[] {
    if (Array.isArray(input)) return input;
    return input.match(EMAIL_CANDIDATE_REGEX) || [];
}

function cleanEmailCandidate(email: string): string {
    return email
        .replace(/^mailto:/i, '')
        .split('?')[0]
        .trim()
        .toLowerCase()
        .replace(/^[<("'[\s]+/, '')
        .replace(/[>)"'\],.;:\s]+$/, '');
}

export function analyzeEmail(email: string | null | undefined): EmailQuality {
    const original = email?.trim() || null;
    if (!original) {
        return { original: null, normalized: null, status: 'missing', reason: 'Email is missing' };
    }

    const cleaned = cleanEmailCandidate(original);
    if (!cleaned || cleaned.length > 100) {
        return { original, normalized: null, status: 'invalid', reason: 'Email is empty or too long' };
    }

    if (!STRICT_EMAIL_REGEX.test(cleaned)) {
        return { original, normalized: null, status: 'invalid', reason: 'Email format is invalid' };
    }

    if (EMAIL_BLACKLIST_PATTERNS.some(pattern => cleaned.includes(pattern))) {
        return { original, normalized: null, status: 'suspicious', reason: 'Email matches a blocked system or placeholder pattern' };
    }

    if (EMAIL_ASSET_EXTENSIONS.some(extension => cleaned.includes(extension))) {
        return { original, normalized: null, status: 'suspicious', reason: 'Email looks like it came from an asset URL' };
    }

    const [localPart, domain] = cleaned.split('@');
    if (!localPart || !domain) {
        return { original, normalized: null, status: 'invalid', reason: 'Email local part or domain is missing' };
    }

    if (localPart.startsWith('.') || localPart.endsWith('.') || localPart.includes('..')) {
        return { original, normalized: null, status: 'invalid', reason: 'Email local part is invalid' };
    }

    const labels = domain.split('.');
    if (labels.some(label => !label || label.startsWith('-') || label.endsWith('-'))) {
        return { original, normalized: null, status: 'invalid', reason: 'Email domain is invalid' };
    }

    return { original, normalized: cleaned, status: 'valid', reason: null };
}

export function isValidEmail(email: string): boolean {
    return analyzeEmail(email).status === 'valid';
}

export function normalizeEmailList(
    input: string | string[] | null | undefined,
    maxEmails: number = 5
): string[] {
    if (!input || maxEmails <= 0) return [];

    const seen = new Set<string>();
    const result: string[] = [];

    for (const candidate of splitEmailCandidates(input)) {
        const email = cleanEmailCandidate(candidate);
        if (!isValidEmail(email) || seen.has(email)) continue;

        seen.add(email);
        result.push(email);
        if (result.length >= maxEmails) break;
    }

    return result;
}

export function getPrimaryEmail(input: string | string[] | null | undefined): string | null {
    return normalizeEmailList(input, 1)[0] || null;
}

export function mergeLeadEmails(
    mapsEmail: string | string[] | null | undefined,
    websiteEmail: string | string[] | null | undefined
): string[] {
    const result: string[] = [];
    const seen = new Set<string>();

    const mapsPrimary = normalizeEmailList(mapsEmail, 1)[0];
    if (mapsPrimary) {
        result.push(mapsPrimary);
        seen.add(mapsPrimary);
    }

    const websitePrimary = normalizeEmailList(websiteEmail, 1)[0];
    if (websitePrimary && !seen.has(websitePrimary)) {
        result.push(websitePrimary);
    }

    return result;
}

export function formatEmailsForStorage(input: string | string[] | null | undefined): string | null {
    const emails = normalizeEmailList(input, 2);
    return emails.length > 0 ? emails.join(', ') : null;
}

export function formatMergedLeadEmailsForStorage(
    mapsEmail: string | string[] | null | undefined,
    websiteEmail: string | string[] | null | undefined
): string | null {
    const emails = mergeLeadEmails(mapsEmail, websiteEmail);
    return emails.length > 0 ? emails.join(', ') : null;
}
