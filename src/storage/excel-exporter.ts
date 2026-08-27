import ExcelJS from 'exceljs';
import path from 'path';
import fs from 'fs';
import { Lead } from '../models/lead';
import { config } from '../config';
import logger from '../utils/logger';
import { analyzeLeadQuality, LeadQualityLabel } from '../utils/lead-quality';

export type ExportPreset = 'full' | 'call' | 'zalo' | 'crm' | 'review';

/**
 * Xuất leads ra file Excel (.xlsx) với styling chuyên nghiệp.
 */
export class ExcelExporter {
    private getQualityColor(label: LeadQualityLabel): string {
        if (label === 'Hot Lead') return 'FF0D8043';
        if (label === 'Good Lead') return 'FF1A73E8';
        if (label === 'Need Review') return 'FFF29900';
        return 'FF5F6368';
    }

    getColumns(preset: ExportPreset): Partial<ExcelJS.Column>[] {
        const base = [
            { header: 'STT', key: 'stt', width: 6 },
            { header: 'Tên Doanh Nghiệp', key: 'name', width: 35 },
            { header: 'Số Điện Thoại', key: 'phone', width: 20 },
            { header: 'Quality Score', key: 'quality_score', width: 14 },
            { header: 'Quality Label', key: 'quality_label', width: 16 },
            { header: 'Địa Chỉ', key: 'address', width: 45 },
        ];

        if (preset === 'call') {
            return [
                ...base,
                { header: 'Phone Type', key: 'phone_type', width: 14 },
                { header: 'Rating', key: 'rating', width: 8 },
                { header: 'Danh Mục', key: 'category', width: 20 },
                { header: 'Ghi Chú Gọi', key: 'call_note', width: 36 },
                { header: 'Google Maps', key: 'google_maps_url', width: 40 },
            ];
        }

        if (preset === 'zalo') {
            return [
                { header: 'STT', key: 'stt', width: 6 },
                { header: 'Tên', key: 'name', width: 35 },
                { header: 'SĐT Zalo', key: 'phone', width: 20 },
                { header: 'Quality', key: 'quality_label', width: 16 },
                { header: 'Điểm', key: 'quality_score', width: 10 },
                { header: 'Ngành', key: 'category', width: 20 },
                { header: 'Địa chỉ', key: 'address', width: 45 },
                { header: 'Tin nhắn gợi ý', key: 'zalo_note', width: 48 },
            ];
        }

        if (preset === 'crm') {
            return [
                { header: 'Company Name', key: 'name', width: 35 },
                { header: 'Phone', key: 'phone', width: 20 },
                { header: 'Email', key: 'email', width: 30 },
                { header: 'Website', key: 'website', width: 35 },
                { header: 'Address', key: 'address', width: 45 },
                { header: 'Category', key: 'category', width: 20 },
                { header: 'Lead Score', key: 'quality_score', width: 12 },
                { header: 'Lead Status', key: 'quality_label', width: 16 },
                { header: 'Source', key: 'source', width: 18 },
                { header: 'Google Maps URL', key: 'google_maps_url', width: 40 },
            ];
        }

        if (preset === 'review') {
            return [
                ...base,
                { header: 'Email', key: 'email', width: 30 },
                { header: 'Website', key: 'website', width: 35 },
                { header: 'Phone Status', key: 'phone_status', width: 14 },
                { header: 'Email Status', key: 'email_status', width: 14 },
                { header: 'Quality Reasons', key: 'quality_reasons', width: 50 },
                { header: 'Google Maps', key: 'google_maps_url', width: 40 },
            ];
        }

        return [
            { header: 'STT', key: 'stt', width: 6 },
            { header: 'Tên Doanh Nghiệp', key: 'name', width: 35 },
            { header: 'Quality Score', key: 'quality_score', width: 14 },
            { header: 'Quality Label', key: 'quality_label', width: 16 },
            { header: 'Phone Type', key: 'phone_type', width: 14 },
            { header: 'Phone Status', key: 'phone_status', width: 14 },
            { header: 'Email Status', key: 'email_status', width: 14 },
            { header: 'Quality Reasons', key: 'quality_reasons', width: 42 },
            { header: 'Số Điện Thoại', key: 'phone', width: 20 },
            { header: 'Email', key: 'email', width: 30 },
            { header: 'Website', key: 'website', width: 35 },
            { header: 'Địa Chỉ', key: 'address', width: 45 },
            { header: 'Rating', key: 'rating', width: 8 },
            { header: 'Số Đánh Giá', key: 'review_count', width: 14 },
            { header: 'Danh Mục', key: 'category', width: 20 },
            { header: 'Giờ Mở Cửa', key: 'opening_hours', width: 30 },
            { header: 'Thumbnail', key: 'thumbnail_url', width: 40 },
            { header: 'Google Maps', key: 'google_maps_url', width: 40 },
        ];
    }

    toRows(leads: Lead[], preset: ExportPreset = 'full'): Record<string, unknown>[] {
        return leads.map((lead, index) => {
            const quality = analyzeLeadQuality(lead);
            const googleMapsUrl = lead.google_place_id ? `https://www.google.com/maps/search/?api=1&query=Google&query_place_id=${lead.google_place_id}` : '';
            return {
                stt: index + 1,
                name: lead.name,
                quality_score: quality.score,
                quality_label: quality.label,
                phone_type: quality.phoneType,
                phone_status: quality.phoneStatus,
                email_status: quality.emailStatus,
                quality_reasons: quality.reasons.join('; '),
                phone: lead.phone || '',
                email: lead.email || '',
                website: lead.website || '',
                address: lead.address || '',
                rating: lead.rating || '',
                review_count: lead.review_count || '',
                category: lead.category || '',
                opening_hours: lead.opening_hours || '',
                thumbnail_url: lead.thumbnail_url || '',
                google_maps_url: googleMapsUrl,
                source: 'LeadFinder / Google Maps',
                call_note: `${quality.label} - ưu tiên gọi nếu SĐT hợp lệ. ${quality.reasons.join('; ')}`,
                zalo_note: `Chào anh/chị, em thấy ${lead.name} trên Google Maps và muốn liên hệ trao đổi thêm thông tin.`,
            };
        });
    }

    toSheetValues(leads: Lead[], preset: ExportPreset = 'full'): string[][] {
        const columns = this.getColumns(preset);
        const rows = this.toRows(leads, preset);
        const headers = columns.map((column) => String(column.header || column.key || ''));
        const values = rows.map((row) => columns.map((column) => String(row[String(column.key)] ?? '')));
        return [headers, ...values];
    }

    /**
     * Xuất danh sách leads ra file Excel.
     */
    async exportToExcel(leads: Lead[], outputPath?: string, preset: ExportPreset = 'full'): Promise<string> {
        const exportDir = config.paths.exports;
        if (!fs.existsSync(exportDir)) {
            fs.mkdirSync(exportDir, { recursive: true });
        }

        const filePath = outputPath || path.join(exportDir, `leads_${preset}_${Date.now()}.xlsx`);
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Lead Hunter';
        workbook.created = new Date();

        const sheet = workbook.addWorksheet(preset === 'full' ? 'Leads' : `Leads - ${preset}`, {
            views: [{ state: 'frozen', ySplit: 1 }],
        });

        sheet.columns = this.getColumns(preset);

        const headerRow = sheet.getRow(1);
        headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Calibri' };
        headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A73E8' } };
        headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
        headerRow.height = 28;

        this.toRows(leads, preset).forEach((data, index) => {
            const quality = analyzeLeadQuality(leads[index]);
            const row = sheet.addRow(data);

            if (index % 2 === 0) {
                row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F9FA' } };
            }

            row.font = { size: 10, name: 'Calibri' };
            row.alignment = { vertical: 'middle', wrapText: true };

            if (row.getCell('quality_score')) row.getCell('quality_score').font = { bold: true, color: { argb: this.getQualityColor(quality.label) }, size: 10, name: 'Calibri' };
            if (row.getCell('quality_label')) row.getCell('quality_label').font = { bold: true, color: { argb: this.getQualityColor(quality.label) }, size: 10, name: 'Calibri' };
            if (leads[index].phone && row.getCell('phone')) {
                row.getCell('phone').font = { bold: true, color: { argb: 'FF0D8043' }, size: 10, name: 'Calibri' };
            }
        });

        const borderStyle: Partial<ExcelJS.Borders> = {
            top: { style: 'thin', color: { argb: 'FFE0E0E0' } },
            bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } },
            left: { style: 'thin', color: { argb: 'FFE0E0E0' } },
            right: { style: 'thin', color: { argb: 'FFE0E0E0' } },
        };

        sheet.eachRow((row) => {
            row.eachCell((cell) => {
                cell.border = borderStyle;
            });
        });

        await workbook.xlsx.writeFile(filePath);
        logger.info(`[Excel] Xuất ${leads.length} leads (${preset}) → ${filePath}`);
        return filePath;
    }
}
