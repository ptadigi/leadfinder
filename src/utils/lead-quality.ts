import { Lead } from '../models/lead';
import { analyzeEmail, EmailQualityStatus } from './email-normalizer';
import { analyzePhone, PhoneQualityStatus, PhoneType } from './phone-normalizer';

export type LeadQualityLabel = 'Hot Lead' | 'Good Lead' | 'Need Review' | 'Low Quality';

export interface LeadQualityScore {
    score: number;
    label: LeadQualityLabel;
    phoneType: PhoneType;
    phoneStatus: PhoneQualityStatus;
    emailStatus: EmailQualityStatus;
    reasons: string[];
    breakdown: {
        phone: number;
        industry: number;
        entity: number;
        contactability: number;
        activity: number;
        uniqueness: number;
    };
}

const MAX_SCORE = 100;

function clampScore(score: number): number {
    return Math.max(0, Math.min(MAX_SCORE, Math.round(score)));
}

function hasText(value: string | null | undefined): boolean {
    return Boolean(value && value.trim().length > 0);
}

function scorePhone(status: PhoneQualityStatus, type: PhoneType): number {
    if (status === 'valid' && type === 'mobile') return 35;
    if (status === 'valid' && type === 'hotline') return 30;
    if (status === 'valid' && type === 'landline') return 26;
    if (status === 'suspicious') return 12;
    return 0;
}

function scoreIndustry(lead: Pick<Lead, 'category' | 'search_keyword'>): number {
    const category = lead.category?.toLowerCase() || '';
    const keyword = lead.search_keyword?.toLowerCase() || '';

    if (!category && !keyword) return 0;
    if (category && keyword && (category.includes(keyword) || keyword.includes(category))) return 25;
    if (category) return 18;
    return 10;
}

function scoreEntity(lead: Pick<Lead, 'name' | 'address' | 'google_place_id'>): number {
    let score = 0;
    if (hasText(lead.name) && lead.name.trim().length >= 3) score += 7;
    if (hasText(lead.address)) score += 5;
    if (hasText(lead.google_place_id)) score += 3;
    return score;
}

function scoreContactability(lead: Pick<Lead, 'email' | 'website'>, emailStatus: EmailQualityStatus): number {
    let score = 0;
    if (emailStatus === 'valid') score += 5;
    if (hasText(lead.website)) score += 5;
    return score;
}

function scoreActivity(lead: Pick<Lead, 'rating' | 'review_count'>): number {
    const reviewCount = lead.review_count || 0;
    const rating = lead.rating || 0;

    if (reviewCount >= 50 && rating >= 4) return 10;
    if (reviewCount >= 10 && rating >= 3.5) return 8;
    if (reviewCount > 0) return 5;
    if (rating > 0) return 3;
    return 0;
}

function scoreUniqueness(lead: Pick<Lead, 'google_place_id'>): number {
    return hasText(lead.google_place_id) ? 5 : 0;
}

function labelFromScore(score: number): LeadQualityLabel {
    if (score >= 80) return 'Hot Lead';
    if (score >= 60) return 'Good Lead';
    if (score >= 35) return 'Need Review';
    return 'Low Quality';
}

function buildReasons(lead: Lead, quality: Omit<LeadQualityScore, 'reasons' | 'label'>): string[] {
    const reasons: string[] = [];

    if (quality.phoneStatus === 'valid') reasons.push(`Phone is valid (${quality.phoneType})`);
    else if (quality.phoneStatus === 'suspicious') reasons.push('Phone needs review');
    else reasons.push('Missing or invalid phone');

    if (quality.emailStatus === 'valid') reasons.push('Email is valid');
    else if (quality.emailStatus === 'suspicious') reasons.push('Email looks suspicious');

    if (!hasText(lead.category)) reasons.push('Missing business category');
    if (!hasText(lead.website)) reasons.push('Missing website');
    if (!lead.review_count) reasons.push('No review activity');

    return reasons;
}

export function analyzeLeadQuality(lead: Lead): LeadQualityScore {
    const phoneQuality = analyzePhone(lead.phone);
    const emailQuality = analyzeEmail(lead.email);

    const breakdown = {
        phone: scorePhone(phoneQuality.status, phoneQuality.type),
        industry: scoreIndustry(lead),
        entity: scoreEntity(lead),
        contactability: scoreContactability(lead, emailQuality.status),
        activity: scoreActivity(lead),
        uniqueness: scoreUniqueness(lead),
    };

    const score = clampScore(Object.values(breakdown).reduce((sum, value) => sum + value, 0));
    const baseQuality = {
        score,
        phoneType: phoneQuality.type,
        phoneStatus: phoneQuality.status,
        emailStatus: emailQuality.status,
        breakdown,
    };

    return {
        ...baseQuality,
        label: labelFromScore(score),
        reasons: buildReasons(lead, baseQuality),
    };
}
