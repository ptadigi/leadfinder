import { describe, expect, it } from 'vitest';
import { analyzeEmail, formatEmailsForStorage, getPrimaryEmail, mergeLeadEmails, normalizeEmailList } from '../src/utils/email-normalizer';

describe('Email normalizer', () => {
  it('keeps only valid email addresses and normalizes case', () => {
    expect(normalizeEmailList([
      'INFO@AcmeLead.COM',
      'not-an-email',
      'user@.com',
      'hello@domain..com',
      'sales@company.vn',
    ])).toEqual(['info@acmelead.com', 'sales@company.vn']);
  });

  it('deduplicates repeated addresses from a comma separated string', () => {
    expect(normalizeEmailList('Info@AcmeLead.com, info@acmelead.com; contact@acmelead.com')).toEqual([
      'info@acmelead.com',
      'contact@acmelead.com',
    ]);
  });

  it('returns the first valid email as the primary email', () => {
    expect(getPrimaryEmail('bad-email, support@leadhunter.vn, sales@leadhunter.vn')).toBe('support@leadhunter.vn');
  });

  it('returns null when no valid email exists', () => {
    expect(getPrimaryEmail('website@, @domain.com, user@domain')).toBeNull();
  });

  it('keeps one maps email and one website email without duplicates', () => {
    expect(mergeLeadEmails('maps@business.vn, extra@maps.vn', ['website@business.vn', 'other@business.vn'])).toEqual([
      'maps@business.vn',
      'website@business.vn',
    ]);
  });

  it('does not duplicate the same maps and website email', () => {
    expect(mergeLeadEmails('INFO@business.vn', ['info@business.vn', 'sales@business.vn'])).toEqual([
      'info@business.vn',
    ]);
  });

  it('formats at most two valid emails for storage', () => {
    expect(formatEmailsForStorage('bad, maps@business.vn, website@business.vn, third@business.vn')).toBe(
      'maps@business.vn, website@business.vn',
    );
  });

  it('marks placeholder and system emails as suspicious', () => {
    expect(analyzeEmail('noreply@example.com')).toMatchObject({ status: 'suspicious', normalized: null });
    expect(analyzeEmail('assets@googleapis.com')).toMatchObject({ status: 'suspicious', normalized: null });
  });

  it('marks asset-like emails as suspicious', () => {
    expect(analyzeEmail('logo.png@business.vn')).toMatchObject({ status: 'suspicious', normalized: null });
  });
});
