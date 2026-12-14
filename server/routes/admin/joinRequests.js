import express from 'express';
import JoinRequest from '../../models/JoinRequest.js';
import { auth, requireAdmin } from '../../middleware/auth.js';

const router = express.Router();
router.use(auth, requireAdmin);

/**
 * @swagger
 * /api/admin/join-requests:
 *   get:
 *     summary: All pending join requests across all teams (admin)
 *     tags: [Admin/JoinRequests]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', async (req, res) => {
  try {
    const status = req.query.status || 'pending';
    const requests = await JoinRequest.find({ status })
      .populate('player')
      .populate({ path: 'team', populate: { path: 'season' } })
      .sort({ createdAt: 1 });
    res.json({ joinRequests: requests.map((r) => r.toPublicJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
