import express from 'express';
import InterestResponse from '../../models/InterestResponse.js';
import { auth, requireAdmin } from '../../middleware/auth.js';

const router = express.Router();

router.use(auth, requireAdmin);

function tallyBy(responses, field, keys) {
  const counts = Object.fromEntries(keys.map((k) => [k, 0]));
  responses.forEach((r) => {
    if (counts[r[field]] !== undefined) counts[r[field]] += 1;
  });
  return counts;
}

/**
 * @swagger
 * /api/admin/interest:
 *   get:
 *     summary: Interest-survey results (admin only) — per-question tallies
 *       plus the full response list, newest first.
 *     tags: [Admin/Interest]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', async (req, res) => {
  try {
    const responses = await InterestResponse.find().sort({ createdAt: -1 });
    return res.json({
      total: responses.length,
      tallies: {
        interest: tallyBy(responses, 'interest', ['in', 'maybe', 'curious']),
        format: tallyBy(responses, 'format', ['seasonal', 'full_year', 'summer', 'whatever']),
        bringing: tallyBy(responses, 'bringing', ['crew', 'solo', 'few']),
      },
      emails: [...new Set(responses.map((r) => r.email).filter(Boolean))],
      responses: responses.map((r) => r.toAdminJSON()),
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
