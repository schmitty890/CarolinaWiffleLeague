import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import User from '../models/User.js';
import Team from '../models/Team.js';
import Season from '../models/Season.js';
import League from '../models/League.js';
import PlayerAvailability from '../models/PlayerAvailability.js';
import { normalizeDate } from '../lib/availability.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

const avatarDir = path.resolve('uploads/avatars');
if (!fs.existsSync(avatarDir)) fs.mkdirSync(avatarDir, { recursive: true });

const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, avatarDir),
  filename: (req, file, cb) => {
    const raw = path.extname(file.originalname).toLowerCase();
    const ext = ALLOWED_EXTS.includes(raw) ? raw : '.jpg';
    cb(null, `${req.user.id}-${Date.now()}${ext}`);
  },
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Only image files are allowed'));
      return;
    }
    cb(null, true);
  },
});

const THROWS = ['R', 'L'];
const BATS = ['R', 'L', 'S'];
const POSITIONS = ['P', 'IF', 'OF'];
const SHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Public directory of active registered users (limited fields)
 *     tags: [Users]
 */
router.get('/', async (req, res) => {
  try {
    const users = await User.find({ isActive: true })
      .populate('currentTeam')
      .sort({ lastName: 1, firstName: 1, email: 1 });
    res.json({ users: users.map((u) => u.toPublicSummaryJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Public single-player profile (safe subset of fields)
 *     tags: [Users]
 */
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findOne({ _id: req.params.id, isActive: true })
      .populate('currentTeam');
    if (!user) return res.status(404).json({ error: 'Player not found' });
    return res.json({ user: user.toPublicSummaryJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Player not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/me:
 *   patch:
 *     summary: Update the authenticated user's own profile
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/me', auth, async (req, res) => {
  try {
    const { user } = req;
    const {
      firstName, lastName, displayName, phone, avatarUrl,
      throws: throwsHand, bats, positions,
      jerseyNumber, shirtSize, dob,
      emergencyContactName, emergencyContactPhone,
      lookingForTeam, allowsLeagueEmails,
    } = req.body;
    // Ratings are intentionally NOT accepted on /me. Only admins can edit
    // player ratings (see /api/admin/players/:id).

    if (firstName !== undefined) user.firstName = String(firstName).trim();
    if (lastName !== undefined) user.lastName = String(lastName).trim();
    if (displayName !== undefined) user.displayName = String(displayName).trim();
    if (phone !== undefined) user.phone = String(phone).trim();
    if (avatarUrl !== undefined) user.avatarUrl = String(avatarUrl).trim();

    if (throwsHand !== undefined) {
      if (throwsHand === '' || throwsHand === null) {
        user.throws = undefined;
      } else if (THROWS.includes(throwsHand)) {
        user.throws = throwsHand;
      } else {
        return res.status(400).json({ error: 'Invalid "throws" value' });
      }
    }
    if (bats !== undefined) {
      if (bats === '' || bats === null) {
        user.bats = undefined;
      } else if (BATS.includes(bats)) {
        user.bats = bats;
      } else {
        return res.status(400).json({ error: 'Invalid "bats" value' });
      }
    }
    if (positions !== undefined) {
      if (!Array.isArray(positions) || !positions.every((p) => POSITIONS.includes(p))) {
        return res.status(400).json({ error: 'Invalid positions' });
      }
      user.positions = positions;
    }

    if (jerseyNumber !== undefined) {
      if (jerseyNumber === '' || jerseyNumber === null) {
        user.jerseyNumber = undefined;
      } else {
        const n = Number(jerseyNumber);
        if (Number.isNaN(n) || n < 0 || n > 999) {
          return res.status(400).json({ error: 'Jersey number must be 0\u2013999' });
        }
        user.jerseyNumber = n;
      }
    }
    if (shirtSize !== undefined) {
      if (shirtSize === '' || shirtSize === null) {
        user.shirtSize = undefined;
      } else if (SHIRT_SIZES.includes(shirtSize)) {
        user.shirtSize = shirtSize;
      } else {
        return res.status(400).json({ error: 'Invalid shirt size' });
      }
    }
    if (dob !== undefined) {
      user.dob = dob === '' || dob === null ? undefined : dob;
    }
    if (emergencyContactName !== undefined) {
      user.emergencyContactName = String(emergencyContactName).trim();
    }
    if (emergencyContactPhone !== undefined) {
      user.emergencyContactPhone = String(emergencyContactPhone).trim();
    }
    if (lookingForTeam !== undefined) {
      user.lookingForTeam = !!lookingForTeam;
    }
    if (allowsLeagueEmails !== undefined) {
      user.allowsLeagueEmails = !!allowsLeagueEmails;
    }

    await user.save();
    await user.populate('currentTeam');
    return res.json({ user: user.toPublicJSON() });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/me/avatar:
 *   post:
 *     summary: Upload an avatar image for the authenticated user (multipart "avatar" field)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.post('/me/avatar', auth, (req, res, next) => {
  avatarUpload.single('avatar')(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'File too large (max 2MB)'
        : err.message;
      return res.status(400).json({ error: message });
    }
    return next();
  });
}, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    const { user } = req;
    user.avatarUrl = `/uploads/avatars/${req.file.filename}`;
    await user.save();
    await user.populate('currentTeam');
    return res.json({ user: user.toPublicJSON() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/me/accept-terms:
 *   post:
 *     summary: Stamp acceptedTermsAt for the authenticated user
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.post('/me/accept-terms', auth, async (req, res) => {
  try {
    const { user } = req;
    user.acceptedTermsAt = new Date();
    await user.save();
    await user.populate('currentTeam');
    return res.json({ user: user.toPublicJSON() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/me/team:
 *   get:
 *     summary: Get the team captained by the authenticated user (or null)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.get('/me/team', auth, async (req, res) => {
  try {
    const team = await Team.findOne({ captain: req.user.id, isActive: true })
      .populate({ path: 'season', populate: { path: 'league' } })
      .populate('captain');
    if (!team) return res.json({ team: null });
    return res.json({ team: team.toPublicJSON() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/me/team:
 *   patch:
 *     summary: Update the team captained by the authenticated user.
 *       Only name, abbreviation, logoUrl, primaryColor, secondaryColor are editable.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/me/team', auth, async (req, res) => {
  try {
    const team = await Team.findOne({ captain: req.user.id, isActive: true });
    if (!team) return res.status(404).json({ error: 'You are not the captain of any team' });

    const {
      name, abbreviation, logoUrl, primaryColor, secondaryColor,
    } = req.body;

    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ error: 'Team name cannot be blank' });
      team.name = name.trim();
    }
    if (abbreviation !== undefined) {
      if (!abbreviation.trim()) return res.status(400).json({ error: 'Abbreviation cannot be blank' });
      team.abbreviation = abbreviation.trim();
    }
    if (logoUrl !== undefined) team.logoUrl = logoUrl.trim();
    if (primaryColor !== undefined) team.primaryColor = primaryColor;
    if (secondaryColor !== undefined) team.secondaryColor = secondaryColor;

    await team.save();
    await team.populate({ path: 'season', populate: { path: 'league' } });
    await team.populate('captain');
    return res.json({ team: team.toPublicJSON() });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/me/team/captain:
 *   patch:
 *     summary: Transfer captaincy of the current captain's team to another
 *       roster member. Body { newCaptainId }.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/me/team/captain', auth, async (req, res) => {
  try {
    const team = await Team.findOne({ captain: req.user.id, isActive: true });
    if (!team) return res.status(404).json({ error: 'You are not the captain of any team' });

    const { newCaptainId } = req.body || {};
    if (!newCaptainId) {
      return res.status(400).json({ error: 'newCaptainId is required' });
    }
    if (String(newCaptainId) === String(req.user.id)) {
      return res.status(400).json({ error: 'You are already the captain' });
    }

    const successor = await User.findById(newCaptainId);
    if (!successor || !successor.isActive) {
      return res.status(404).json({ error: 'Selected player not found' });
    }
    if (String(successor.currentTeam || '') !== String(team.id)) {
      return res.status(400).json({ error: 'Successor must be on your team roster' });
    }

    team.captain = successor.id;
    await team.save();
    await team.populate({ path: 'season', populate: { path: 'league' } });
    await team.populate('captain');
    return res.json({ team: team.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(400).json({ error: 'Invalid player id' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/me/team:
 *   delete:
 *     summary: Leave the team you're currently on (clears currentTeam,
 *       flips lookingForTeam back on). Captains can't leave their own team
 *       via this endpoint — they must transfer captaincy on /my-team first.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/me/team', auth, async (req, res) => {
  try {
    const { user } = req;
    if (!user.currentTeam) {
      return res.status(400).json({ error: "You're not on a team" });
    }
    const captainedTeam = await Team.findOne({
      _id: user.currentTeam,
      captain: user.id,
      isActive: true,
    });
    if (captainedTeam) {
      return res.status(400).json({
        error: 'You captain this team. Transfer captaincy on the My Team page before leaving.',
      });
    }
    user.currentTeam = null;
    user.lookingForTeam = true;
    await user.save();
    await user.populate('currentTeam');
    return res.json({ user: user.toPublicJSON() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// Resolve the season relevant to this user's availability — the season of
// their current team if rostered, otherwise the most recent active season in
// the primary league. Returns null if no candidate season exists.
async function resolveUserSeasonId(user) {
  if (user.currentTeam) {
    const team = await Team.findById(user.currentTeam);
    if (team?.season) return team.season;
  }
  const primaryLeague = (await League.findOne({ tier: 'Inaugural', isActive: true })
    .sort({ createdAt: 1 }))
    || (await League.findOne({ isActive: true }).sort({ createdAt: 1 }));
  if (!primaryLeague) return null;
  const season = await Season.findOne({
    league: primaryLeague.id,
    isActive: true,
  }).sort({ year: -1, createdAt: -1 });
  return season ? season.id : null;
}

/**
 * @swagger
 * /api/users/me/availability:
 *   get:
 *     summary: Candidate dates the current user can mark availability on,
 *       plus their explicit responses (if any).
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.get('/me/availability', auth, async (req, res) => {
  try {
    const seasonId = await resolveUserSeasonId(req.user);
    if (!seasonId) return res.json({ candidateDates: [], responses: [] });
    const season = await Season.findById(seasonId);
    const candidateDates = season?.candidateDates || [];
    const rows = await PlayerAvailability.find({
      player: req.user.id,
      date: { $in: candidateDates },
    });
    return res.json({
      candidateDates,
      responses: rows.map((r) => ({
        date: r.date,
        available: r.available,
        respondedAt: r.respondedAt,
      })),
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/me/availability:
 *   post:
 *     summary: Record (or update) the current user's yes/no for a single
 *       candidate date. Body { date, available }.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.post('/me/availability', auth, async (req, res) => {
  try {
    const date = normalizeDate(req.body?.date);
    if (!date) return res.status(400).json({ error: 'Valid date is required' });
    if (typeof req.body?.available !== 'boolean') {
      return res.status(400).json({ error: 'available must be a boolean' });
    }
    const existing = await PlayerAvailability.findOne({ player: req.user.id, date });
    if (existing) {
      existing.available = req.body.available;
      existing.respondedAt = new Date();
      await existing.save();
    } else {
      await PlayerAvailability.create({
        player: req.user.id,
        date,
        available: req.body.available,
      });
    }
    return res.json({ ok: true, date, available: req.body.available });
  } catch (error) {
    if (error.code === 11000) {
      return res.json({ ok: true, date: req.body?.date, available: req.body?.available });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/me/availability:
 *   delete:
 *     summary: Clear the current user's explicit response for a date,
 *       reverting them to that day's default. Body { date }.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/me/availability', auth, async (req, res) => {
  try {
    const date = normalizeDate(req.body?.date);
    if (!date) return res.status(400).json({ error: 'Valid date is required' });
    await PlayerAvailability.deleteOne({ player: req.user.id, date });
    return res.json({ ok: true, date });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/users/me:
 *   delete:
 *     summary: Soft-delete the authenticated user's own account (isActive=false).
 *       Commissioner can reactivate via /api/admin/players.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/me', auth, async (req, res) => {
  try {
    const { user } = req;
    if (user.role === 'admin') {
      return res.status(400).json({
        error: 'Admins cannot self-delete. Ask another admin to demote you first.',
      });
    }
    user.isActive = false;
    // Detach from any current team so rosters reflect reality immediately.
    user.currentTeam = null;
    await user.save();
    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
