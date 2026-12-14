import express from 'express';
import Spotlight from '../../models/Spotlight.js';
import User from '../../models/User.js';
import { auth, requireAdmin } from '../../middleware/auth.js';

const router = express.Router();

router.use(auth, requireAdmin);

/**
 * @swagger
 * /api/admin/spotlights:
 *   get:
 *     summary: List all spotlights (newest first).
 *     tags: [Admin/Spotlights]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', async (req, res) => {
  try {
    const list = await Spotlight.find()
      .sort({ createdAt: -1 })
      .populate({ path: 'player', populate: { path: 'currentTeam' } });
    res.json({ spotlights: list.map((s) => s.toPublicJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/spotlights:
 *   post:
 *     summary: Create a new spotlight.
 *     tags: [Admin/Spotlights]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', async (req, res) => {
  try {
    const {
      player, blurb, weekStarting, isActive,
    } = req.body || {};
    if (!player) return res.status(400).json({ error: 'player is required' });
    if (!blurb || !blurb.trim()) return res.status(400).json({ error: 'Blurb is required' });

    const exists = await User.exists({ _id: player, isActive: true });
    if (!exists) return res.status(400).json({ error: 'Player not found' });

    const spotlight = new Spotlight({
      player,
      blurb: blurb.trim(),
      weekStarting: weekStarting ? new Date(weekStarting) : new Date(),
      isActive: isActive === undefined ? true : !!isActive,
      createdBy: req.user.id,
    });
    await spotlight.save();
    await spotlight.populate({ path: 'player', populate: { path: 'currentTeam' } });
    return res.status(201).json({ spotlight: spotlight.toPublicJSON() });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/spotlights/{id}:
 *   patch:
 *     summary: Edit a spotlight (toggle isActive, edit blurb/weekStarting).
 *     tags: [Admin/Spotlights]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/:id', async (req, res) => {
  try {
    const spotlight = await Spotlight.findById(req.params.id);
    if (!spotlight) return res.status(404).json({ error: 'Spotlight not found' });

    const { blurb, weekStarting, isActive } = req.body || {};
    if (blurb !== undefined) spotlight.blurb = String(blurb).trim();
    if (weekStarting !== undefined) {
      spotlight.weekStarting = weekStarting ? new Date(weekStarting) : new Date();
    }
    if (isActive !== undefined) spotlight.isActive = !!isActive;

    await spotlight.save();
    await spotlight.populate({ path: 'player', populate: { path: 'currentTeam' } });
    return res.json({ spotlight: spotlight.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Spotlight not found' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/spotlights/{id}:
 *   delete:
 *     summary: Hard-delete a spotlight.
 *     tags: [Admin/Spotlights]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', async (req, res) => {
  try {
    const spotlight = await Spotlight.findById(req.params.id);
    if (!spotlight) return res.status(404).json({ error: 'Spotlight not found' });
    await spotlight.deleteOne();
    return res.json({ deleted: true, id: spotlight.id });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Spotlight not found' });
    return res.status(500).json({ error: error.message });
  }
});

export default router;
