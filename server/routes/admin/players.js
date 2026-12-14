import express from 'express';
import User from '../../models/User.js';
import Team from '../../models/Team.js';
import JoinRequest from '../../models/JoinRequest.js';
import { auth, requireAdmin } from '../../middleware/auth.js';
import { sendDirectEmail } from '../../lib/email.js';

const router = express.Router();

router.use(auth, requireAdmin);

/**
 * @swagger
 * /api/admin/players:
 *   get:
 *     summary: List all players (admin only)
 *     tags: [Admin/Players]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: includeInactive
 *         schema:
 *           type: boolean
 *         description: Include soft-deleted players
 *     responses:
 *       200:
 *         description: Array of players
 */
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.includeInactive !== 'true') {
      filter.isActive = true;
    }
    if (req.query.lookingForTeam === 'true') {
      // "Free agents" in the admin UI means players not on a team, regardless
      // of the lookingForTeam opt-in flag. The cell label in AdminPlayers
      // uses currentTeam == null for the same purpose — the filter matches.
      filter.currentTeam = null;
    }
    const players = await User.find(filter)
      .populate('currentTeam')
      .sort({ createdAt: -1 });
    res.json({ players: players.map((p) => p.toPublicJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/players/{id}:
 *   get:
 *     summary: Get a single player
 *     tags: [Admin/Players]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id', async (req, res) => {
  try {
    const player = await User.findById(req.params.id).populate('currentTeam');
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }
    return res.json({ player: player.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Player not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/players:
 *   post:
 *     summary: Create a new player
 *     tags: [Admin/Players]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', async (req, res) => {
  try {
    const {
      email, password, name, role,
    } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ error: 'A player with this email already exists' });
    }

    const player = new User({
      email,
      password,
      name: name || '',
      role: role === 'admin' ? 'admin' : 'player',
    });
    await player.save();

    return res.status(201).json({ player: player.toPublicJSON() });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/players/{id}:
 *   patch:
 *     summary: Update a player (name, email, role, isActive, password)
 *     tags: [Admin/Players]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/:id', async (req, res) => {
  try {
    const player = await User.findById(req.params.id);
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }

    const {
      name, email, role, isActive, password, currentTeam,
    } = req.body;

    if (name !== undefined) player.name = name;
    if (email !== undefined) player.email = email;
    if (role !== undefined && ['player', 'admin'].includes(role)) {
      player.role = role;
    }
    if (isActive !== undefined) player.isActive = !!isActive;
    if (password) player.password = password;
    const previousTeam = player.currentTeam ? String(player.currentTeam) : null;
    if (currentTeam !== undefined) {
      const next = currentTeam === '' || currentTeam === null ? null : currentTeam;
      player.currentTeam = next;
      // Once placed on a team, the player is no longer "looking."
      if (next) player.lookingForTeam = false;
    }

    await player.save();

    // Commissioner placement is final (no acceptance step) — let the player
    // know by email when they've just been put on a team. Fire-and-forget.
    const newTeam = player.currentTeam ? String(player.currentTeam) : null;
    if (newTeam && newTeam !== previousTeam) {
      // Placement settles the player's pending requests/invites everywhere.
      await JoinRequest.updateMany(
        { player: player.id, status: 'pending' },
        { $set: { status: 'declined', decidedBy: req.user.id, decidedAt: new Date() } },
      );
      Team.findById(newTeam).populate('season')
        .then((team) => team && sendDirectEmail(player, {
          subject: `You've been placed on ${team.name}`,
          bodyText: `The commissioner added you to ${team.name}`
            + `${team.season?.name ? ` for the ${team.season.name}` : ''} in the `
            + 'Carolina Wiffle League. Check your team page for your roster and schedule.',
          link: `${process.env.CLIENT_URL || 'http://localhost:3000'}/my-team`,
        }))
        .catch(() => {});
    }
    await player.populate('currentTeam');
    return res.json({ player: player.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Player not found' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 11000) {
      return res.status(400).json({ error: 'Email already in use' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/players/{id}:
 *   delete:
 *     summary: Soft-delete a player (sets isActive=false)
 *     tags: [Admin/Players]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', async (req, res) => {
  try {
    if (req.user.id === req.params.id) {
      return res.status(400).json({ error: 'Cannot deactivate yourself' });
    }
    const player = await User.findById(req.params.id);
    if (!player) {
      return res.status(404).json({ error: 'Player not found' });
    }
    player.isActive = false;
    await player.save();
    return res.json({ player: player.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Player not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

export default router;
