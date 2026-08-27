import { Lead } from '../models/lead';

export interface DuplicateGroup {
    key: string;
    reason: 'phone' | 'name_address';
    leadIds: number[];
    primaryId: number;
    score: number;
}

function normalize(value: string | null | undefined): string {
    return String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function normalizePhone(value: string | null | undefined): string {
    return String(value || '').replace(/\D/g, '').replace(/^84/, '0');
}

function completeness(lead: Lead): number {
    return [lead.phone, lead.email, lead.website, lead.address, lead.rating, lead.review_count, lead.thumbnail_url]
        .reduce<number>((score, value) => score + (value ? 1 : 0), 0);
}

function choosePrimary(leads: Lead[]): Lead {
    return [...leads].sort((a, b) => completeness(b) - completeness(a) || Number(b.review_count || 0) - Number(a.review_count || 0) || Number(b.rating || 0) - Number(a.rating || 0))[0];
}

export function findDuplicateGroups(leads: Lead[]): DuplicateGroup[] {
    const groups = new Map<string, { reason: DuplicateGroup['reason']; leads: Lead[] }>();
    for (const lead of leads) {
        const phone = normalizePhone(lead.phone);
        if (phone.length >= 9) {
            const key = `phone:${phone}`;
            groups.set(key, { reason: 'phone', leads: [...(groups.get(key)?.leads || []), lead] });
        }

        const name = normalize(lead.name);
        const address = normalize(lead.address);
        if (name.length >= 4 && address.length >= 8) {
            const key = `name_address:${name}|${address.slice(0, 80)}`;
            groups.set(key, { reason: 'name_address', leads: [...(groups.get(key)?.leads || []), lead] });
        }
    }

    return Array.from(groups.entries())
        .filter(([, group]) => group.leads.length > 1)
        .map(([key, group]) => {
            const primary = choosePrimary(group.leads);
            return {
                key,
                reason: group.reason,
                leadIds: group.leads.map(lead => Number(lead.id)).filter(Boolean),
                primaryId: Number(primary.id),
                score: group.reason === 'phone' ? 95 : 82,
            };
        });
}
