import express from 'express';
import { findCurrentSeason } from '../lib/currentSeason.js';

const router = express.Router();

/**
 * @swagger
 * /api/seasons/signup:
 *   get:
 *     summary: The season currently open for preseason team registration
 *       (primary league, status "upcoming", registrationOpen). Returns
 *       `{ season: null }` when no signup window is live — including while a
 *       season is actively being played. The deadline is included so clients
 *       can render a closed state after it passes.
 *     tags: [Seasons]
 */
router.get('/signup', async (req, res) => {
  try {
    const season = await findCurrentSeason();
    if (!season || season.status !== 'upcoming') {
      return res.json({ season: null });
    }
    await season.populate('league');
    return res.json({ season: season.toPublicJSON() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
