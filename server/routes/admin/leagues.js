import express from 'express';
import League from '../../models/League.js';
import Season from '../../models/Season.js';
import { auth, requireAdmin } from '../../middleware/auth.js';

const router = express.Router();

router.use(auth, requireAdmin);

/**
 * @swagger
 * /api/admin/leagues:
 *   get:
 *     summary: List all leagues (admin only)
 *     tags: [Admin/Leagues]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.includeInactive !== 'true') {
      filter.isActive = true;
    }
    const leagues = await League.find(filter)
      .populate('commissioner')
      .sort({ createdAt: -1 });
    res.json({ leagues: leagues.map((l) => l.toPublicJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/leagues/{id}:
 *   get:
 *     summary: Get a single league
 *     tags: [Admin/Leagues]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id', async (req, res) => {
  try {
    const league = await League.findById(req.params.id).populate('commissioner');
    if (!league) {
      return res.status(404).json({ error: 'League not found' });
    }
    return res.json({ league: league.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'League not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/leagues:
 *   post:
 *     summary: Create a new league
 *     tags: [Admin/Leagues]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', async (req, res) => {
  try {
    const {
      name, description, tier, establishedYear, commissioner,
      discordUrl, discordWebhookUrl, instagramUrl,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'League name is required' });
    }

    const league = new League({
      name: name.trim(),
      description: description || '',
      tier: tier || 'Inaugural',
      establishedYear: establishedYear || undefined,
      commissioner: commissioner || null,
      discordUrl: (discordUrl || '').trim(),
      discordWebhookUrl: (discordWebhookUrl || '').trim(),
      instagramUrl: (instagramUrl || '').trim(),
    });
    await league.save();
    await league.populate('commissioner');

    return res.status(201).json({ league: league.toPublicJSON() });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 11000) {
      return res.status(400).json({ error: 'A league with this name already exists' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/leagues/{id}:
 *   patch:
 *     summary: Update a league
 *     tags: [Admin/Leagues]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/:id', async (req, res) => {
  try {
    const league = await League.findById(req.params.id);
    if (!league) {
      return res.status(404).json({ error: 'League not found' });
    }

    const {
      name, description, tier, establishedYear, commissioner,
      discordUrl, discordWebhookUrl, instagramUrl, isActive,
    } = req.body;

    if (name !== undefined) league.name = name.trim();
    if (description !== undefined) league.description = description;
    if (tier !== undefined && ['Inaugural'].includes(tier)) {
      league.tier = tier;
    }
    if (establishedYear !== undefined) {
      league.establishedYear = establishedYear || undefined;
    }
    if (commissioner !== undefined) {
      league.commissioner = commissioner || null;
    }
    if (discordUrl !== undefined) league.discordUrl = (discordUrl || '').trim();
    if (discordWebhookUrl !== undefined) {
      league.discordWebhookUrl = (discordWebhookUrl || '').trim();
    }
    if (instagramUrl !== undefined) league.instagramUrl = (instagramUrl || '').trim();
    if (isActive !== undefined) league.isActive = !!isActive;

    await league.save();
    await league.populate('commissioner');

    return res.json({ league: league.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'League not found' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 11000) {
      return res.status(400).json({ error: 'A league with this name already exists' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/leagues/{id}:
 *   delete:
 *     summary: Soft-delete a league (sets isActive=false)
 *     tags: [Admin/Leagues]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', async (req, res) => {
  try {
    const league = await League.findById(req.params.id);
    if (!league) {
      return res.status(404).json({ error: 'League not found' });
    }
    league.isActive = false;
    await league.save();
    await league.populate('commissioner');
    return res.json({ league: league.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'League not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/leagues/{id}/hard:
 *   delete:
 *     summary: Permanently delete a league (removes the document).
 *       Fails if any Seasons reference the league.
 *     tags: [Admin/Leagues]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id/hard', async (req, res) => {
  try {
    const league = await League.findById(req.params.id);
    if (!league) {
      return res.status(404).json({ error: 'League not found' });
    }

    const seasonCount = await Season.countDocuments({ league: league.id });
    if (seasonCount > 0) {
      return res.status(400).json({
        error: `Can\u2019t permanently delete \u2014 this league has ${seasonCount} season${seasonCount === 1 ? '' : 's'} referencing it. Delete those first.`,
      });
    }

    await League.deleteOne({ _id: league.id });
    return res.json({ ok: true });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'League not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

export default router;
