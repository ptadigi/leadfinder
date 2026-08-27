import { Lead } from '../models/lead';
import { ExportPreset, ExcelExporter } from '../storage/excel-exporter';
import { fetchWithRetry } from '../utils/fetch-with-retry';

export interface WebhookSyncResult {
    endpoint: string;
    rowsSent: number;
    statusCode: number;
    responseText: string;
}

export class WebhookSyncService {
    private exporter = new ExcelExporter();

    async testConnection(integration: any): Promise<{ ok: boolean; message: string }> {
        const endpoint = integration.config?.webhookUrl;
        if (!endpoint || typeof endpoint !== 'string') throw new Error('Webhook URL chưa được cấu hình');
        if (!/^https?:\/\//i.test(endpoint)) throw new Error('Webhook URL không hợp lệ');
        const response = await fetchWithRetry(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'User-Agent': 'LeadFinder-Webhook/1.0' },
            body: JSON.stringify({ source: 'LeadFinder', event: 'connection.test', sentAt: new Date().toISOString() }),
        });
        const text = await response.text().catch(() => '');
        if (!response.ok) throw new Error(`Webhook trả về HTTP ${response.status}: ${text.slice(0, 300)}`);
        return { ok: true, message: 'Webhook nhận dữ liệu thành công' };
    }

    async sync(integration: any, leads: Lead[], preset: ExportPreset): Promise<WebhookSyncResult> {
        const endpoint = integration.config?.webhookUrl;
        if (!endpoint || typeof endpoint !== 'string') throw new Error('Webhook URL chưa được cấu hình');
        if (!/^https?:\/\//i.test(endpoint)) throw new Error('Webhook URL không hợp lệ');

        const rows = this.exporter.toRows(leads, preset);
        const response = await fetchWithRetry(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'LeadFinder-Webhook/1.0',
            },
            body: JSON.stringify({
                source: 'LeadFinder',
                integrationId: integration.id,
                preset,
                sentAt: new Date().toISOString(),
                count: rows.length,
                leads: rows,
            }),
        });
        const responseText = await response.text().catch(() => '');
        if (!response.ok) throw new Error(`Webhook trả về HTTP ${response.status}: ${responseText.slice(0, 300)}`);
        return {
            endpoint,
            rowsSent: rows.length,
            statusCode: response.status,
            responseText: responseText.slice(0, 500),
        };
    }
}
