import express from 'express';
import JoinRequest from '../models/JoinRequest.js';
import Team from '../models/Team.js';
import User from '../models/User.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * /api/me/join-requests:
 *   get:
 *     summary: Pending join requests created by the current user
 *     tags: [JoinRequests]
 *     security:
 *       - bearerAuth: []
 */
router.get('/me/join-requests', auth, async (req, res) => {
  try {
    const requests = await JoinRequest.find({ player: req.user.id, status: 'pending' })
      .populate('team')
      .sort({ createdAt: -1 });
    res.json({ joinRequests: requests.map((r) => r.toPublicJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/me/captaining:
 *   get:
 *     summary: Teams the current user captains
 *     tags: [Teams]
 *     security:
 *       - bearerAuth: []
 */
router.get('/me/captaining', auth, async (req, res) => {
  try {
    const teams = await Team.find({ captain: req.user.id, isActive: true })
      .populate({ path: 'season', populate: { path: 'league' } });
    res.json({ teams: teams.map((t) => t.toPublicJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/join-requests/{id}:
 *   patch:
 *     summary: Accept or decline a join request (captain or admin)
 *     tags: [JoinRequests]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/join-requests/:id', auth, async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!['accepted', 'declined'].includes(status)) {
      return res.status(400).json({ error: 'status must be "accepted" or "declined"' });
    }
    const jr = await JoinRequest.findById(req.params.id).populate('team');
    if (!jr) return res.status(404).json({ error: 'Join request not found' });
    if (jr.status !== 'pending') {
      return res.status(400).json({ error: `This request is already ${jr.status}` });
    }
    const isAdmin = req.user.role === 'admin';
    const isCaptain = jr.team?.captain && String(jr.team.captain) === String(req.user.id);
    const isInvitedPlayer = String(jr.player) === String(req.user.id);

    // Who may decide depends on who initiated the request:
    // - player asked to join  → captain or admin decides
    // - team invited a player → that player (or admin) decides; the captain
    //   may only DECLINE their own invite (i.e., cancel it)
    if (jr.initiatedBy === 'team') {
      const captainCancel = isCaptain && status === 'declined';
      if (!isAdmin && !isInvitedPlayer && !captainCancel) {
        return res.status(403).json({ error: 'Only the invited player (or an admin) can respond to this invite' });
      }
    } else if (!isAdmin && !isCaptain) {
      return res.status(403).json({ error: 'Only the team captain or an admin can do that' });
    }

    if (status === 'accepted') {
      const player = await User.findById(jr.player);
      if (!player || !player.isActive) {
        return res.status(400).json({ error: 'That player account is no longer active' });
      }
      if (player.currentTeam) {
        return res.status(400).json({ error: 'That player is already on a team' });
      }
    }

    jr.status = status;
    jr.decidedBy = req.user.id;
    jr.decidedAt = new Date();
    await jr.save();

    if (status === 'accepted') {
      await User.findByIdAndUpdate(jr.player, {
        currentTeam: jr.team.id,
        lookingForTeam: false,
      });
      // The player is placed — clear out their other dangling requests and
      // invites so captains don't act on stale ones.
      await JoinRequest.updateMany(
        { player: jr.player, status: 'pending', _id: { $ne: jr.id } },
        { $set: { status: 'declined', decidedBy: req.user.id, decidedAt: new Date() } },
      );
    }
    await jr.populate('player');
    return res.json({ joinRequest: jr.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Join request not found' });
    return res.status(500).json({ error: error.message });
  }
});

export default router;
