import express from 'express';
import League from '../models/League.js';

const router = express.Router();

/**
 * @swagger
 * /api/leagues/primary:
 *   get:
 *     summary: Get the primary (Major) league's public-facing summary
 *     tags: [Leagues]
 *     responses:
 *       200:
 *         description: Primary league summary (or null if none exists)
 */
router.get('/primary', async (req, res) => {
  try {
    const league = await League.findOne({ tier: 'Inaugural', isActive: true })
      .sort({ createdAt: 1 })
      || await League.findOne({ isActive: true }).sort({ createdAt: 1 });

    if (!league) {
      return res.json({ league: null });
    }

    return res.json({ league: league.toPublicSummaryJSON() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
