import express from 'express';
import InterestResponse from '../models/InterestResponse.js';

const router = express.Router();

const INTERESTS = ['in', 'maybe', 'curious'];
const FORMATS = ['seasonal', 'full_year', 'summer', 'whatever'];
const BRINGING = ['crew', 'solo', 'few'];

/**
 * @swagger
 * /api/interest:
 *   post:
 *     summary: Submit a public "would you play?" interest-survey response.
 *       No auth. Results are never exposed here — admin-only via
 *       /api/admin/interest. The hidden `website` field is a honeypot;
 *       when filled, the request is accepted but nothing is stored.
 *     tags: [Interest]
 */
router.post('/', async (req, res) => {
  try {
    const {
      interest, format, bringing, comment, email, website,
    } = req.body || {};

    // Honeypot: real users never see or fill this field. Pretend success so
    // bots don't learn anything.
    if (website) return res.json({ ok: true });

    if (!INTERESTS.includes(interest)) {
      return res.status(400).json({ error: 'Pick an interest level' });
    }
    if (!FORMATS.includes(format)) {
      return res.status(400).json({ error: 'Pick a format preference' });
    }
    if (!BRINGING.includes(bringing)) {
      return res.status(400).json({ error: 'Tell us who you’d bring' });
    }

    await InterestResponse.create({
      interest,
      format,
      bringing,
      comment: typeof comment === 'string' ? comment.slice(0, 500) : '',
      email: typeof email === 'string' ? email.trim() : '',
    });
    return res.status(201).json({ ok: true });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

export default router;
