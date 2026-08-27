export type PhoneType = 'mobile' | 'landline' | 'hotline' | 'invalid' | 'missing';
export type PhoneQualityStatus = 'valid' | 'invalid' | 'missing' | 'suspicious';

export interface PhoneQuality {
    original: string | null;
    normalized: string | null;
    national: string | null;
    type: PhoneType;
    status: PhoneQualityStatus;
    reason: string | null;
}

const VIETNAM_MOBILE_PREFIXES = new Set([
    '032', '033', '034', '035', '036', '037', '038', '039',
    '070', '076', '077', '078', '079',
    '081', '082', '083', '084', '085', '086', '088', '089',
    '090', '091', '092', '093', '094', '096', '097', '098', '099',
]);

const VIETNAM_LANDLINE_AREA_CODES = new Set([
    '0203', '0204', '0205', '0206', '0207', '0208', '0209',
    '0210', '0211', '0212', '0213', '0214', '0215', '0216', '0218', '0219',
    '0220', '0221', '0222', '0225', '0226', '0227', '0228', '0229',
    '0232', '0233', '0234', '0235', '0236', '0237', '0238', '0239',
    '0251', '0252', '0254', '0255', '0256', '0257', '0258', '0259',
    '0260', '0261', '0262', '0263', '0269',
    '0270', '0271', '0272', '0273', '0274', '0275', '0276', '0277',
    '028', '0290', '0291', '0292', '0293', '0294', '0296', '0297', '0299',
]);

const HOTLINE_PREFIXES = ['1800', '1900'];

function digitsOnly(input: string): string {
    return input.replace(/[^0-9+]/g, '').replace(/(?!^)\+/g, '');
}

function toVietnamNationalNumber(raw: string): string | null {
    let value = digitsOnly(raw).replace(/^\+/, '');
    if (!value) return null;

    if (value.startsWith('0084')) value = value.slice(2);
    if (value.startsWith('84') && value.length >= 11) value = `0${value.slice(2)}`;

    return value;
}

function classifyVietnamPhone(national: string): Pick<PhoneQuality, 'type' | 'status' | 'reason'> {
    if (HOTLINE_PREFIXES.some(prefix => national.startsWith(prefix))) {
        if (national.length >= 8 && national.length <= 10) {
            return { type: 'hotline', status: 'valid', reason: null };
        }
        return { type: 'hotline', status: 'suspicious', reason: 'Hotline length is unusual' };
    }

    if (!national.startsWith('0')) {
        return { type: 'invalid', status: 'invalid', reason: 'Vietnam phone number must start with 0 or +84' };
    }

    if (national.length === 10 && VIETNAM_MOBILE_PREFIXES.has(national.slice(0, 3))) {
        return { type: 'mobile', status: 'valid', reason: null };
    }

    const landlineAreaCode = national.startsWith('02')
        ? [...VIETNAM_LANDLINE_AREA_CODES].find(code => national.startsWith(code))
        : null;

    if (landlineAreaCode && national.length >= 10 && national.length <= 11) {
        return { type: 'landline', status: 'valid', reason: null };
    }

    if (national.length < 8 || national.length > 11) {
        return { type: 'invalid', status: 'invalid', reason: 'Phone length is invalid' };
    }

    return { type: 'invalid', status: 'suspicious', reason: 'Phone prefix is not recognized' };
}

export function analyzePhone(input: string | null | undefined): PhoneQuality {
    const original = input?.trim() || null;
    if (!original) {
        return { original: null, normalized: null, national: null, type: 'missing', status: 'missing', reason: 'Phone is missing' };
    }

    const national = toVietnamNationalNumber(original);
    if (!national) {
        return { original, normalized: null, national: null, type: 'invalid', status: 'invalid', reason: 'Phone has no digits' };
    }

    const classification = classifyVietnamPhone(national);
    const normalized = classification.status === 'invalid' ? null : `+84${national.startsWith('0') ? national.slice(1) : national}`;

    return {
        original,
        normalized,
        national,
        ...classification,
    };
}

export function normalizePhone(input: string | null | undefined): string | null {
    const result = analyzePhone(input);
    return result.status === 'valid' ? result.normalized : null;
}
