/**
 * Account routes — API keys + Profile.
 * FIX C4: Unified auth pattern using requireAuth().
 */
import { Router } from 'express';
import { db, requireAuth, sanitizeInput, safeError } from '../shared';

const router = Router();

// ===== API KEYS =====
router.get('/keys', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const keys = await db.getApiKeys(userId);
        res.json({ data: keys });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

router.post('/keys', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const profile = await db.getProfile(userId);
        const tier = profile?.tier || 'free';
        const name = req.body.name || 'Default Key';
        const key = await db.createApiKey(name, tier, userId);
        res.json({ data: { key, name, tier } });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

router.delete('/keys/:id', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const keyId = parseInt(req.params.id);
        await db.deleteApiKey(keyId, userId);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

// ===== PROFILE =====
router.get('/profile', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const profile = await db.getProfile(userId);
        res.json({ data: profile });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

router.put('/profile', async (req, res) => {
    try {
        const userId = await requireAuth(req, res);
        if (!userId) return;
        const { name } = req.body;
        await db.updateProfile(userId, { name: sanitizeInput(name, 100) });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: safeError(e) }); }
});

export default router;
