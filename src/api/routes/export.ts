/**
 * Export routes — Excel export for leads.
 */
import { Router } from 'express';
import { db, requireAuth, safeError } from '../shared';
import { ExcelExporter, ExportPreset } from '../../storage/excel-exporter';
import fs from 'fs';

const router = Router();

// GET /api/export
router.get('/export', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const keyword = req.query.keyword as string;
        const search = req.query.search as string;
        const jobId = req.query.jobId as string;
        const hasPhone = req.query.hasPhone === 'true';
        const hasEmail = req.query.hasEmail === 'true';
        const qualityLabel = req.query.qualityLabel as string | undefined;
        const phoneType = req.query.phoneType as string | undefined;
        const preset = (req.query.preset as ExportPreset) || 'full';

        if (jobId) {
            const job = await db.getJob(jobId);
            if (!job || job.user_id !== userId) return res.status(403).json({ error: 'Forbidden' });
        }

        const leads = await db.getLeadsForExport(userId, {
            keyword,
            search,
            jobId,
            hasPhone,
            hasEmail,
            qualityLabel,
            phoneType,
            limit: 10000,
        });

        if (!leads || leads.length === 0) {
            return res.status(404).json({ error: 'Không có dữ liệu để xuất' });
        }

        await db.addAuditLog({ userId, action: 'leads.export', resourceType: 'lead_export', resourceId: jobId || null, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { preset, count: leads.length, hasPhone, hasEmail, qualityLabel, phoneType } });
        const exporter = new ExcelExporter();
        const filePath = await exporter.exportToExcel(leads, undefined, preset);
        res.download(filePath, () => {
            setTimeout(() => { try { fs.unlinkSync(filePath); } catch {} }, 5000);
        });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

// POST /api/export-selected
router.post('/export-selected', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const { ids } = req.body;
        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 lead' });
        }
        const exporter = new ExcelExporter();
        const ownedLeads = await db.getLeadsByIdsForUser(ids, userId);
        if (ownedLeads.length === 0) {
            return res.status(404).json({ error: 'Không tìm thấy leads' });
        }
        await db.addAuditLog({ userId, action: 'leads.export_selected', resourceType: 'lead_export', ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata: { count: ownedLeads.length } });
        const filePath = await exporter.exportToExcel(ownedLeads);
        res.download(filePath, () => {
            setTimeout(() => { try { fs.unlinkSync(filePath); } catch {} }, 5000);
        });
    } catch (error) {
        res.status(500).json({ error: safeError(error) });
    }
});

export default router;
