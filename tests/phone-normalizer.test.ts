import { describe, expect, it } from 'vitest';
import { analyzePhone, normalizePhone } from '../src/utils/phone-normalizer';

describe('Phone normalizer', () => {
  it('normalizes Vietnam mobile numbers to E.164 format', () => {
    expect(normalizePhone('0912 345 678')).toBe('+84912345678');
    expect(normalizePhone('+84 912 345 678')).toBe('+84912345678');
    expect(normalizePhone('84 912 345 678')).toBe('+84912345678');
  });

  it('classifies mobile, landline, and hotline numbers', () => {
    expect(analyzePhone('0988 111 222')).toMatchObject({ type: 'mobile', status: 'valid' });
    expect(analyzePhone('(028) 1234 5678')).toMatchObject({ type: 'landline', status: 'valid' });
    expect(analyzePhone('1900 1234')).toMatchObject({ type: 'hotline', status: 'valid' });
  });

  it('returns missing status for empty input', () => {
    expect(analyzePhone('')).toMatchObject({ type: 'missing', status: 'missing', normalized: null });
    expect(analyzePhone(null)).toMatchObject({ type: 'missing', status: 'missing', normalized: null });
  });

  it('marks unknown prefixes as suspicious instead of valid', () => {
    expect(analyzePhone('0123 456 789')).toMatchObject({ type: 'invalid', status: 'suspicious', normalized: '+84123456789' });
  });

  it('rejects invalid length numbers', () => {
    expect(analyzePhone('09123')).toMatchObject({ type: 'invalid', status: 'invalid', normalized: null });
    expect(normalizePhone('09123')).toBeNull();
  });
});
