import express from 'express';
import Poll from '../../models/Poll.js';
import PollVote from '../../models/PollVote.js';
import { auth, requireAdmin } from '../../middleware/auth.js';

const router = express.Router();

router.use(auth, requireAdmin);

/**
 * @swagger
 * /api/admin/polls:
 *   get:
 *     summary: List all polls (admin)
 *     tags: [Admin/Polls]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', async (req, res) => {
  try {
    const polls = await Poll.find().sort({ createdAt: -1 });
    res.json({ polls: polls.map((p) => p.toPublicJSON({ revealResults: true })) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/polls:
 *   post:
 *     summary: Create a new poll
 *     tags: [Admin/Polls]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', async (req, res) => {
  try {
    const { question, options, closesAt } = req.body || {};
    if (!question || !question.trim()) {
      return res.status(400).json({ error: 'Question is required' });
    }
    if (!Array.isArray(options) || options.length < 2 || options.length > 6) {
      return res.status(400).json({ error: 'Polls need between 2 and 6 options' });
    }
    const cleaned = options
      .map((o) => (typeof o === 'string' ? o : o?.label))
      .filter((s) => typeof s === 'string' && s.trim().length > 0)
      .map((s) => ({ label: s.trim() }));
    if (cleaned.length < 2) {
      return res.status(400).json({ error: 'Polls need at least 2 non-empty options' });
    }

    const poll = new Poll({
      question: question.trim(),
      options: cleaned,
      closesAt: closesAt ? new Date(closesAt) : null,
      createdBy: req.user.id,
    });
    await poll.save();
    return res.status(201).json({ poll: poll.toPublicJSON({ revealResults: true }) });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/polls/{id}:
 *   patch:
 *     summary: Update a poll (close/open, change question/closesAt)
 *     tags: [Admin/Polls]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/:id', async (req, res) => {
  try {
    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ error: 'Poll not found' });

    const {
      question, isOpen, closesAt,
    } = req.body || {};

    if (question !== undefined) poll.question = String(question).trim();
    if (isOpen !== undefined) poll.isOpen = !!isOpen;
    if (closesAt !== undefined) {
      poll.closesAt = closesAt ? new Date(closesAt) : null;
    }

    await poll.save();
    return res.json({ poll: poll.toPublicJSON({ revealResults: true }) });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Poll not found' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/polls/{id}:
 *   delete:
 *     summary: Hard-delete a poll and all its votes
 *     tags: [Admin/Polls]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', async (req, res) => {
  try {
    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ error: 'Poll not found' });
    await PollVote.deleteMany({ poll: poll.id });
    await poll.deleteOne();
    return res.json({ deleted: true, id: poll.id });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Poll not found' });
    return res.status(500).json({ error: error.message });
  }
});

export default router;
