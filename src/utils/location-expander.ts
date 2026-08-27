import axios from 'axios';

type LocationLevel = 'unknown' | 'province' | 'district' | 'ward';
type CoverageSource = 'exact' | 'province_children' | 'district_children' | 'ward_siblings' | 'adaptive_wave';
type KeywordSource = 'original' | 'variant' | 'intent' | 'near_me' | 'adaptive';

interface WardNode {
    name: string;
    normalized: string;
}

interface DistrictNode {
    name: string;
    normalized: string;
    wards: WardNode[];
}

interface ProvinceNode {
    name: string;
    normalized: string;
    districts: DistrictNode[];
}

export interface LocationResolution {
    input: string;
    normalizedInput: string;
    level: LocationLevel;
    confidence: number;
    province?: string;
    district?: string;
    ward?: string;
    reason: string;
}

export interface CoverageLocation {
    location: string;
    level: LocationLevel | 'exact';
    priority: number;
    source: CoverageSource;
}

export interface CoverageKeyword {
    keyword: string;
    priority: number;
    source: KeywordSource;
}

export interface CoverageQuery {
    keyword: string;
    location: string;
    normalizedLocation: string;
    source: string;
    keywordSource: KeywordSource;
    locationSource: CoverageSource;
    priority: number;
}

export interface CoveragePlan {
    resolution: LocationResolution;
    locations: CoverageLocation[];
    keywords: CoverageKeyword[];
    queries: CoverageQuery[];
}

let cachedProvinces: ProvinceNode[] | null = null;

const ADMIN_PREFIX_REGEX = /\b(tinh|thanh pho|tp|tp\.|quan|huyen|thi xa|thi tran|phuong|xa)\b/g;

export function normalizeLocationText(value: string): string {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[-,.;:/()]/g, ' ')
        .replace(ADMIN_PREFIX_REGEX, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

async function loadProvinces(): Promise<ProvinceNode[]> {
    if (cachedProvinces) return cachedProvinces;

    cachedProvinces = [];

    try {
        const res = await axios.get('https://provinces.open-api.vn/api/?depth=3', { timeout: 8000 });
        if (res.data && Array.isArray(res.data)) {
            cachedProvinces = res.data.map((province: any) => ({
                name: province.name,
                normalized: normalizeLocationText(province.name),
                districts: Array.isArray(province.districts) ? province.districts.map((district: any) => ({
                    name: district.name,
                    normalized: normalizeLocationText(district.name),
                    wards: Array.isArray(district.wards) ? district.wards.map((ward: any) => ({
                        name: ward.name,
                        normalized: normalizeLocationText(ward.name),
                    })) : [],
                })) : [],
            }));
        }
    } catch {
        // No hardcoded administrative fallback: if the data source is unavailable,
        // keep the exact user input and let the scraper run that query only.
    }

    return cachedProvinces;
}

function includesWholeToken(input: string, target: string): boolean {
    if (!input || !target) return false;
    if (input === target) return true;
    return input.split(' ').join(' ').includes(target);
}

function matchScore(input: string, target: string): number {
    if (!input || !target) return 0;
    if (input === target) return 1;
    if (input.includes(target)) return Math.min(0.95, target.length / Math.max(input.length, target.length) + 0.35);
    if (target.includes(input)) return Math.min(0.8, input.length / Math.max(input.length, target.length) + 0.2);
    return 0;
}

function uniqueCoverageLocations(locations: CoverageLocation[]): CoverageLocation[] {
    const seen = new Set<string>();
    const result: CoverageLocation[] = [];
    for (const item of locations.sort((a, b) => b.priority - a.priority)) {
        const key = normalizeLocationText(item.location);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        result.push(item);
    }
    return result;
}

function normalizeKeywordText(value: string): string {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[-,.;:/()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function hasAnyToken(normalized: string, tokens: string[]): boolean {
    return tokens.some(token => new RegExp(`(^|\\s)${token}(\\s|$)`).test(normalized));
}

export function createKeywordPlan(keyword: string, target: number): CoverageKeyword[] {
    const original = keyword.trim();
    const normalized = normalizeKeywordText(original);
    const keywords: CoverageKeyword[] = [{ keyword: original, priority: 1000, source: 'original' }];

    if (!original || target < 200) return keywords;

    const add = (value: string, priority: number, source: KeywordSource) => {
        const clean = value.trim().replace(/\s+/g, ' ');
        if (!clean) return;
        const key = normalizeKeywordText(clean);
        if (keywords.some(item => normalizeKeywordText(item.keyword) === key)) return;
        keywords.push({ keyword: clean, priority, source });
    };

    if (hasAnyToken(normalized, ['cafe', 'coffee', 'ca phe'])) {
        add('quán cà phê', 920, 'variant');
        add('cafe', 900, 'variant');
        add('coffee shop', 860, 'variant');
        if (target >= 500) {
            add('cà phê take away', 790, 'intent');
            add('trà sữa cafe', 760, 'intent');
        }
    } else if (hasAnyToken(normalized, ['nha hang', 'restaurant', 'quan an', 'an uong'])) {
        add('nhà hàng', 920, 'variant');
        add('quán ăn', 890, 'variant');
        add('restaurant', 850, 'variant');
        if (target >= 500) {
            add('quán ăn gia đình', 780, 'intent');
            add('đồ ăn', 740, 'intent');
        }
    } else if (hasAnyToken(normalized, ['spa', 'tham my', 'beauty', 'salon'])) {
        add('spa', 920, 'variant');
        add('thẩm mỹ viện', 880, 'variant');
        add('beauty salon', 840, 'variant');
        if (target >= 500) {
            add('chăm sóc da', 760, 'intent');
            add('nail spa', 730, 'intent');
        }
    } else if (hasAnyToken(normalized, ['khach san', 'hotel', 'homestay', 'resort'])) {
        add('khách sạn', 920, 'variant');
        add('hotel', 880, 'variant');
        add('homestay', 820, 'variant');
        if (target >= 500) add('resort', 760, 'intent');
    } else if (target >= 500) {
        add(`${original} gần đây`, 760, 'near_me');
    }

    return keywords.sort((a, b) => b.priority - a.priority).slice(0, target >= 500 ? 6 : 3);
}

export function createCoverageQueries(locations: CoverageLocation[], keywords: CoverageKeyword[], target: number): CoverageQuery[] {
    const maxQueries = target >= 1000 ? 80 : target >= 500 ? 48 : target >= 200 ? 24 : 12;
    const queries: CoverageQuery[] = [];
    const seen = new Set<string>();

    for (const keyword of keywords) {
        for (const location of locations) {
            const normalizedLocation = normalizeLocationText(location.location);
            const key = `${normalizeKeywordText(keyword.keyword)}|${normalizedLocation}`;
            if (seen.has(key)) continue;
            seen.add(key);
            queries.push({
                keyword: keyword.keyword,
                location: location.location,
                normalizedLocation: `${normalizeKeywordText(keyword.keyword)}__${normalizedLocation}`,
                source: keyword.source === 'original' ? location.source : `keyword_${keyword.source}`,
                keywordSource: keyword.source,
                locationSource: location.source,
                priority: keyword.priority + location.priority,
            });
        }
    }

    return queries.sort((a, b) => b.priority - a.priority).slice(0, maxQueries);
}

export async function resolveLocation(location: string): Promise<LocationResolution> {
    const input = location.trim();
    const normalizedInput = normalizeLocationText(input);
    const provinces = await loadProvinces();

    let best: LocationResolution = {
        input,
        normalizedInput,
        level: 'unknown',
        confidence: 0,
        reason: 'No administrative match from provider data',
    };

    for (const province of provinces) {
        const provinceScore = matchScore(normalizedInput, province.normalized);
        if (provinceScore > best.confidence) {
            best = {
                input,
                normalizedInput,
                level: 'province',
                province: province.name,
                confidence: provinceScore,
                reason: 'Matched province from provider data',
            };
        }

        for (const district of province.districts) {
            const districtWithProvince = `${district.normalized} ${province.normalized}`;
            const districtScore = Math.max(
                matchScore(normalizedInput, districtWithProvince),
                includesWholeToken(normalizedInput, district.normalized) && includesWholeToken(normalizedInput, province.normalized) ? 0.92 : 0,
                matchScore(normalizedInput, district.normalized) * 0.82,
            );

            if (districtScore > best.confidence) {
                best = {
                    input,
                    normalizedInput,
                    level: 'district',
                    province: province.name,
                    district: district.name,
                    confidence: districtScore,
                    reason: 'Matched district and province from provider data',
                };
            }

            for (const ward of district.wards) {
                const wardWithDistrict = `${ward.normalized} ${district.normalized}`;
                const wardWithDistrictProvince = `${ward.normalized} ${district.normalized} ${province.normalized}`;
                const wardScore = Math.max(
                    matchScore(normalizedInput, wardWithDistrictProvince),
                    matchScore(normalizedInput, wardWithDistrict),
                    includesWholeToken(normalizedInput, ward.normalized) && includesWholeToken(normalizedInput, district.normalized) ? 0.96 : 0,
                    matchScore(normalizedInput, ward.normalized) * 0.72,
                );

                if (wardScore > best.confidence) {
                    best = {
                        input,
                        normalizedInput,
                        level: 'ward',
                        province: province.name,
                        district: district.name,
                        ward: ward.name,
                        confidence: wardScore,
                        reason: 'Matched ward/district/province from provider data',
                    };
                }
            }
        }
    }

    return best;
}

export async function createCoveragePlan(location: string, target: number, keyword = ''): Promise<CoveragePlan> {
    const exactLocation = location.trim();
    const resolution = await resolveLocation(exactLocation);
    const provinces = await loadProvinces();
    const locations: CoverageLocation[] = [{ location: exactLocation, level: 'exact', priority: 1000, source: 'exact' }];

    if (!exactLocation || target <= 70 || resolution.confidence < 0.5) {
        const uniqueLocations = uniqueCoverageLocations(locations);
        const keywords = createKeywordPlan(keyword, target);
        return { resolution, locations: uniqueLocations, keywords, queries: createCoverageQueries(uniqueLocations, keywords, target) };
    }

    const province = provinces.find(item => item.name === resolution.province);
    const district = province?.districts.find(item => item.name === resolution.district);

    if (resolution.level === 'ward' && province && district) {
        const ward = district.wards.find(item => item.name === resolution.ward);
        if (ward) {
            locations.push({ location: `${ward.name}, ${district.name}, ${province.name}`, level: 'ward', priority: 950, source: 'exact' });
        }
        locations.push(...district.wards.map((item, index) => ({
            location: `${item.name}, ${district.name}, ${province.name}`,
            level: 'ward' as const,
            priority: 800 - index,
            source: 'ward_siblings' as const,
        })));
    } else if (resolution.level === 'district' && province && district) {
        locations.push(...district.wards.map((ward, index) => ({
            location: `${ward.name}, ${district.name}, ${province.name}`,
            level: 'ward' as const,
            priority: 900 - index,
            source: 'district_children' as const,
        })));
        locations.push({ location: `${district.name}, ${province.name}`, level: 'district', priority: 850, source: 'exact' });
    } else if (resolution.level === 'province' && province) {
        locations.push(...province.districts.map((item, index) => ({
            location: `${item.name}, ${province.name}`,
            level: 'district' as const,
            priority: 850 - index,
            source: 'province_children' as const,
        })));
    }

    const uniqueLocations = uniqueCoverageLocations(locations);
    const keywords = createKeywordPlan(keyword, target);
    return { resolution, locations: uniqueLocations, keywords, queries: createCoverageQueries(uniqueLocations, keywords, target) };
}

export async function expandLocation(location: string, limit: number): Promise<string[]> {
    const plan = await createCoveragePlan(location, limit);
    return plan.locations.map(item => item.location);
}

export async function getAdaptiveExpansionLocations(location: string, target: number, currentFound: number): Promise<string[]> {
    if (currentFound >= target) return [];
    const expanded = await expandLocation(location, target);
    return expanded.slice(1);
}
