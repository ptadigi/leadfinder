import { config } from '../config';
import { Lead } from '../models/lead';
import { fetchWithRetry } from '../utils/fetch-with-retry';
import { ExportPreset, ExcelExporter } from '../storage/excel-exporter';
import { SupabaseDB } from '../storage/supabase-db';

interface GoogleSyncResult {
    spreadsheetId: string;
    spreadsheetUrl: string;
    folderId: string;
    folderName: string;
    rowsWritten: number;
}

export class GoogleSheetsSyncService {
    private exporter = new ExcelExporter();

    constructor(private db: SupabaseDB) {}

    async sync(userId: string, integration: any, leads: Lead[], preset: ExportPreset): Promise<GoogleSyncResult> {
        const accessToken = await this.getAccessToken(userId);
        const folderName = integration.config?.folderName || 'LeadFinder Exports';
        const folderId = integration.config?.folderId || await this.findOrCreateFolder(accessToken, folderName);
        const spreadsheetId = integration.config?.spreadsheetId || await this.createSpreadsheet(accessToken, folderId, this.buildFileName(preset, leads));
        const sheetName = integration.config?.sheetName || 'Leads';
        const values = this.exporter.toSheetValues(leads, preset);

        await this.ensureSheet(accessToken, spreadsheetId, sheetName);
        await this.writeValues(accessToken, spreadsheetId, sheetName, values);

        return {
            spreadsheetId,
            spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
            folderId,
            folderName,
            rowsWritten: Math.max(0, values.length - 1),
        };
    }

    async listFolders(userId: string, query = ''): Promise<Array<{ id: string; name: string }>> {
        const accessToken = await this.getAccessToken(userId);
        const escaped = query.trim().replace(/'/g, "\\'");
        const nameFilter = escaped ? ` and name contains '${escaped}'` : '';
        const driveQuery = `mimeType='application/vnd.google-apps.folder' and trashed=false${nameFilter}`;
        const response = await fetchWithRetry(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(driveQuery)}&fields=files(id,name)&orderBy=modifiedTime desc&pageSize=20&spaces=drive`, {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!response.ok) throw new Error(`Google Drive folder list failed: ${await response.text()}`);
        const data: any = await response.json();
        return data.files || [];
    }

    async createFolder(userId: string, folderName: string): Promise<{ id: string; name: string }> {
        const accessToken = await this.getAccessToken(userId);
        const id = await this.findOrCreateFolder(accessToken, folderName || 'LeadFinder Exports');
        return { id, name: folderName || 'LeadFinder Exports' };
    }

    private async getAccessToken(userId: string): Promise<string> {
        const account = await this.db.getGoogleAccountWithTokens(userId);
        if (!account?.refresh_token && !account?.access_token) throw new Error('Google account chua ket noi');

        const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
        if (account.access_token && expiresAt > Date.now() + 60_000) return account.access_token;
        if (!account.refresh_token) return account.access_token;

        const response = await fetchWithRetry('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                client_id: config.google.clientId,
                client_secret: config.google.clientSecret,
                refresh_token: account.refresh_token,
                grant_type: 'refresh_token',
            }),
        });
        if (!response.ok) throw new Error(`Google token refresh failed: ${await response.text()}`);
        const data: any = await response.json();
        await this.db.updateGoogleTokens(userId, {
            accessToken: data.access_token,
            expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000).toISOString() : undefined,
        });
        return data.access_token;
    }

    private async findOrCreateFolder(accessToken: string, folderName: string): Promise<string> {
        const query = `mimeType='application/vnd.google-apps.folder' and name='${folderName.replace(/'/g, "\\'")}' and trashed=false`;
        const search = await fetchWithRetry(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&spaces=drive`, {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!search.ok) throw new Error(`Google Drive folder search failed: ${await search.text()}`);
        const searchData: any = await search.json();
        if (searchData.files?.[0]?.id) return searchData.files[0].id;

        const create = await fetchWithRetry('https://www.googleapis.com/drive/v3/files?fields=id,name', {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: folderName, mimeType: 'application/vnd.google-apps.folder' }),
        });
        if (!create.ok) throw new Error(`Google Drive folder create failed: ${await create.text()}`);
        const createData: any = await create.json();
        return createData.id;
    }

    private async createSpreadsheet(accessToken: string, folderId: string, name: string): Promise<string> {
        const create = await fetchWithRetry('https://sheets.googleapis.com/v4/spreadsheets', {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ properties: { title: name }, sheets: [{ properties: { title: 'Leads' } }] }),
        });
        if (!create.ok) throw new Error(`Google Sheets create failed: ${await create.text()}`);
        const sheetData: any = await create.json();
        const spreadsheetId = sheetData.spreadsheetId;

        const move = await fetchWithRetry(`https://www.googleapis.com/drive/v3/files/${spreadsheetId}?addParents=${folderId}&fields=id,parents`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        });
        if (!move.ok) throw new Error(`Google Drive move spreadsheet failed: ${await move.text()}`);
        return spreadsheetId;
    }

    private async ensureSheet(accessToken: string, spreadsheetId: string, sheetName: string): Promise<void> {
        const meta = await fetchWithRetry(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`, {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!meta.ok) throw new Error(`Google Sheets metadata failed: ${await meta.text()}`);
        const data: any = await meta.json();
        if (data.sheets?.some((sheet: any) => sheet.properties?.title === sheetName)) return;

        const add = await fetchWithRetry(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ requests: [{ addSheet: { properties: { title: sheetName } } }] }),
        });
        if (!add.ok) throw new Error(`Google Sheets add sheet failed: ${await add.text()}`);
    }

    private async writeValues(accessToken: string, spreadsheetId: string, sheetName: string, values: string[][]): Promise<void> {
        const range = encodeURIComponent(`${sheetName}!A1`);
        // Clear the complete export area, not just A1, so stale rows/cells from a
        // previous larger export don't linger after a smaller sync.
        const clearRange = encodeURIComponent(`${sheetName}!A:ZZ`);
        const clear = await fetchWithRetry(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${clearRange}:clear`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        });
        if (!clear.ok) throw new Error(`Google Sheets clear failed: ${await clear.text()}`);

        // RAW is a security boundary: scraped names/addresses starting with =,+,-,@
        // are written as literal text instead of being executed as formulas.
        const update = await fetchWithRetry(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=RAW`, {
            method: 'PUT',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ values }),
        });
        if (!update.ok) throw new Error(`Google Sheets write failed: ${await update.text()}`);
    }

    private buildFileName(preset: ExportPreset, leads: Lead[]): string {
        const date = new Date().toISOString().slice(0, 10);
        const first = leads[0];
        const context = first?.search_keyword && first?.search_location ? ` - ${first.search_keyword} ${first.search_location}` : '';
        return `LeadFinder - ${preset}${context} - ${date}`.slice(0, 180);
    }
}
