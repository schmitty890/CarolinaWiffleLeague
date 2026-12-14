import express from 'express';
import Spotlight from '../models/Spotlight.js';

const router = express.Router();

/**
 * @swagger
 * /api/spotlights/current:
 *   get:
 *     summary: The most recent active player spotlight (or 404 if none).
 *     tags: [Spotlights]
 */
router.get('/current', async (req, res) => {
  try {
    const spotlight = await Spotlight.findOne({ isActive: true })
      .sort({ createdAt: -1 })
      .populate({ path: 'player', populate: { path: 'currentTeam' } });
    if (!spotlight) return res.status(404).json({ error: 'No active spotlight' });
    return res.json({ spotlight: spotlight.toPublicJSON() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
