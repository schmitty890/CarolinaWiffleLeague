import express from 'express';
import Poll from '../models/Poll.js';
import PollVote from '../models/PollVote.js';
import { auth, optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// Try to attach req.user if a token is present, but don't require one.
// Falls back to a no-op if optionalAuth doesn't exist on this codebase.
const tryAuth = optionalAuth || ((req, res, next) => next());

// Decide whether to reveal results to a particular viewer for a given poll.
// Rules:
// - Non-authenticated viewers: hide while open, reveal once closed.
// - Authenticated, on a team, hasn't voted yet, poll open: hide.
// - Authenticated free agent (no currentTeam): always show — they can't vote.
// - Anyone, poll closed: show.
function shouldRevealResults({ poll, viewer, hasVoted }) {
  if (!poll.isEffectivelyOpen) return true;
  if (!viewer) return false;
  if (!viewer.currentTeam) return true; // free agents can see live counts
  return !!hasVoted;
}

/**
 * @swagger
 * /api/polls:
 *   get:
 *     summary: List polls. Open polls first, then most recently closed.
 *     tags: [Polls]
 */
router.get('/', tryAuth, async (req, res) => {
  try {
    const polls = await Poll.find().sort({ createdAt: -1 });
    let myVotes = new Map();
    if (req.user) {
      const votes = await PollVote.find({
        voter: req.user.id,
        poll: { $in: polls.map((p) => p.id) },
      });
      myVotes = new Map(votes.map((v) => [String(v.poll), String(v.optionId)]));
    }
    const out = polls.map((p) => {
      const myOptionId = myVotes.get(p.id) || null;
      const reveal = shouldRevealResults({
        poll: p,
        viewer: req.user || null,
        hasVoted: !!myOptionId,
      });
      return { ...p.toPublicJSON({ revealResults: reveal }), myOptionId };
    });
    res.json({ polls: out });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/polls/{id}:
 *   get:
 *     summary: Single poll
 *     tags: [Polls]
 */
router.get('/:id', tryAuth, async (req, res) => {
  try {
    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ error: 'Poll not found' });
    let myOptionId = null;
    if (req.user) {
      const v = await PollVote.findOne({ poll: poll.id, voter: req.user.id });
      if (v) myOptionId = String(v.optionId);
    }
    const reveal = shouldRevealResults({
      poll,
      viewer: req.user || null,
      hasVoted: !!myOptionId,
    });
    return res.json({ poll: { ...poll.toPublicJSON({ revealResults: reveal }), myOptionId } });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Poll not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/polls/{id}/votes:
 *   post:
 *     summary: Cast a vote on a poll. Auth-required, team-member only.
 *     tags: [Polls]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/votes', auth, async (req, res) => {
  try {
    if (!req.user.currentTeam) {
      return res.status(403).json({ error: 'Only players on a team can vote' });
    }
    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ error: 'Poll not found' });
    if (!poll.isEffectivelyOpen) {
      return res.status(400).json({ error: 'This poll is closed' });
    }
    const { optionId } = req.body || {};
    if (!optionId) return res.status(400).json({ error: 'optionId is required' });
    const option = poll.options.id(optionId);
    if (!option) return res.status(400).json({ error: 'Invalid option' });

    // Insert the durable vote first — the unique compound index on
    // (poll, voter) prevents double-voting even under race conditions.
    try {
      await PollVote.create({
        poll: poll.id,
        voter: req.user.id,
        optionId,
      });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(400).json({ error: 'You have already voted on this poll' });
      }
      throw err;
    }

    // Bump the cached counters now that the vote is durably recorded.
    option.votes += 1;
    poll.totalVotes += 1;
    await poll.save();

    return res.json({
      poll: { ...poll.toPublicJSON({ revealResults: true }), myOptionId: optionId },
    });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Poll not found' });
    return res.status(500).json({ error: error.message });
  }
});

export default router;
