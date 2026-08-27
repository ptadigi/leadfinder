import { Lead } from '../models/lead';
import { ExportPreset, ExcelExporter } from '../storage/excel-exporter';
import { fetchWithRetry } from '../utils/fetch-with-retry';

export interface CrmSyncResult {
    crmProvider: 'getfly' | 'misa_amis';
    rowsSent: number;
    statusCode?: number;
    responseText?: string;
}

export class CrmSyncService {
    private exporter = new ExcelExporter();

    async testConnection(integration: any): Promise<{ ok: boolean; message: string }> {
        const crmProvider = integration.config?.crmProvider;
        if (crmProvider === 'getfly') {
            const baseUrl = this.cleanBaseUrl(integration.config?.baseUrl);
            const apiKey = integration.config?.apiKey;
            if (!baseUrl || !apiKey) throw new Error('Getfly cần Domain và API key');
            const response = await fetchWithRetry(`${baseUrl}/api/customers/search/test`, { headers: { authtoken: apiKey } });
            if (response.status === 401 || response.status === 403) throw new Error('API key Getfly không hợp lệ');
            return { ok: true, message: 'Kết nối Getfly hợp lệ' };
        }
        if (crmProvider === 'misa_amis') {
            const apiBaseUrl = this.cleanBaseUrl(integration.config?.apiBaseUrl || 'https://amisapp.misa.vn/crm/gc/api/public/api/v2');
            const clientId = integration.config?.clientId;
            const clientSecret = integration.config?.clientSecret;
            if (!clientId || !clientSecret) throw new Error('MISA AMIS cần AppID và mã bảo mật');
            await this.getMisaToken(apiBaseUrl, clientId, clientSecret);
            return { ok: true, message: 'Kết nối MISA AMIS hợp lệ' };
        }
        throw new Error('Chưa chọn CRM cần kiểm tra');
    }

    async sync(integration: any, leads: Lead[], preset: ExportPreset): Promise<CrmSyncResult> {
        const crmProvider = integration.config?.crmProvider;
        if (crmProvider === 'getfly') return this.syncGetfly(integration, leads, preset);
        if (crmProvider === 'misa_amis') return this.syncMisaAmis(integration, leads, preset);
        throw new Error('Chưa chọn CRM cần đồng bộ');
    }

    private async syncGetfly(integration: any, leads: Lead[], preset: ExportPreset): Promise<CrmSyncResult> {
        const baseUrl = this.cleanBaseUrl(integration.config?.baseUrl);
        const apiKey = integration.config?.apiKey;
        const target = integration.config?.target || 'customers';
        if (!baseUrl || !apiKey) throw new Error('Getfly cần Base URL và API key');
        const rows = this.exporter.toRows(leads, preset);
        let sent = 0;
        let lastStatus = 0;
        let lastResponse = '';

        for (const row of rows) {
            const endpoint = target === 'leads' ? `${baseUrl}/api/leads` : `${baseUrl}/api/customers`;
            const body = target === 'leads' ? this.toGetflyLead(row) : this.toGetflyCustomer(row);
            const response = await fetchWithRetry(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', authtoken: apiKey },
                body: JSON.stringify(body),
            });
            lastStatus = response.status;
            lastResponse = await response.text().catch(() => '');
            if (!response.ok) throw new Error(`Getfly trả về HTTP ${response.status}: ${lastResponse.slice(0, 300)}`);
            sent += 1;
        }

        return { crmProvider: 'getfly', rowsSent: sent, statusCode: lastStatus, responseText: lastResponse.slice(0, 500) };
    }

    private async syncMisaAmis(integration: any, leads: Lead[], preset: ExportPreset): Promise<CrmSyncResult> {
        const apiBaseUrl = this.cleanBaseUrl(integration.config?.apiBaseUrl || 'https://amisapp.misa.vn/crm/gc/api/public/api/v2');
        const clientId = integration.config?.clientId;
        const clientSecret = integration.config?.clientSecret;
        if (!clientId || !clientSecret) throw new Error('MISA AMIS cần AppID và mã bảo mật');

        const token = await this.getMisaToken(apiBaseUrl, clientId, clientSecret);
        const rows = this.exporter.toRows(leads, preset);
        let sent = 0;
        let lastStatus = 0;
        let lastResponse = '';

        for (const row of rows) {
            const response = await fetchWithRetry(`${apiBaseUrl}/Customers`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: token,
                    Clientid: clientId,
                },
                body: JSON.stringify(this.toMisaCustomer(row)),
            });
            lastStatus = response.status;
            lastResponse = await response.text().catch(() => '');
            if (!response.ok) throw new Error(`MISA AMIS trả về HTTP ${response.status}: ${lastResponse.slice(0, 300)}`);
            sent += 1;
        }

        return { crmProvider: 'misa_amis', rowsSent: sent, statusCode: lastStatus, responseText: lastResponse.slice(0, 500) };
    }

    private async getMisaToken(apiBaseUrl: string, clientId: string, clientSecret: string): Promise<string> {
        const response = await fetchWithRetry(`${apiBaseUrl}/Account`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ client_id: clientId, client_secret: clientSecret }),
        });
        const text = await response.text();
        if (!response.ok) throw new Error(`Không lấy được token MISA AMIS: ${text.slice(0, 300)}`);
        const data = JSON.parse(text);
        const token = data?.data || data?.Data || data?.access_token;
        if (!token) throw new Error('MISA AMIS không trả về token hợp lệ');
        return String(token).startsWith('Bearer ') ? String(token) : `Bearer ${token}`;
    }

    private toGetflyCustomer(row: Record<string, unknown>): Record<string, unknown> {
        return {
            company: row.name,
            phonenumber: row.phone,
            website: row.website,
            address: row.address,
            city: '',
            default_language: 'vietnamese',
            description: this.note(row),
        };
    }

    private toGetflyLead(row: Record<string, unknown>): Record<string, unknown> {
        return {
            name: row.name,
            phonenumber: row.phone,
            email: row.email,
            website: row.website,
            address: row.address,
            source: 'LeadFinder',
            status: 'new',
            description: this.note(row),
        };
    }

    private toMisaCustomer(row: Record<string, unknown>): Record<string, unknown> {
        return {
            async_id: row.google_maps_url || row.phone || row.name,
            account_name: row.name,
            phone: row.phone,
            email: row.email,
            website: row.website,
            address: row.address,
            description: this.note(row),
            source: 'LeadFinder',
        };
    }

    private note(row: Record<string, unknown>): string {
        return [
            `Nguồn: LeadFinder`,
            `Điểm: ${row.quality_score || ''}`,
            `Chất lượng: ${row.quality_label || ''}`,
            `Danh mục: ${row.category || ''}`,
            `Google Maps: ${row.google_maps_url || ''}`,
        ].filter(Boolean).join('\n');
    }

    private cleanBaseUrl(value: unknown): string {
        if (!value || typeof value !== 'string') return '';
        return value.replace(/\/+$/, '');
    }
}
