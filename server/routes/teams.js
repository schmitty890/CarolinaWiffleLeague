import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import Team from '../models/Team.js';
import User from '../models/User.js';
import JoinRequest from '../models/JoinRequest.js';
import PlayerAvailability from '../models/PlayerAvailability.js';
import { computeTally, deriveTeamAvailableDates } from '../lib/availability.js';
import { findCurrentSeason, registrationClosedReason } from '../lib/currentSeason.js';
import { sendDirectEmail } from '../lib/email.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

const logoDir = path.resolve('uploads/team-logos');
if (!fs.existsSync(logoDir)) fs.mkdirSync(logoDir, { recursive: true });

const ALLOWED_LOGO_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

const logoStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, logoDir),
  filename: (req, file, cb) => {
    const raw = path.extname(file.originalname).toLowerCase();
    const ext = ALLOWED_LOGO_EXTS.includes(raw) ? raw : '.jpg';
    cb(null, `${req.user.id}-${Date.now()}${ext}`);
  },
});

const logoUpload = multer({
  storage: logoStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Only image files are allowed'));
      return;
    }
    cb(null, true);
  },
});

// Resolve the "current" season for slug-based lookups: the primary league's
// active season, or its registration-open upcoming season during preseason
// signups. See lib/currentSeason.js.
async function findCurrentSeasonId() {
  const season = await findCurrentSeason();
  return season ? season.id : null;
}

/**
 * @swagger
 * /api/teams:
 *   get:
 *     summary: List active teams (public). Defaults to the primary league's active season.
 *     tags: [Teams]
 */
router.get('/', async (req, res) => {
  try {
    const filter = { isActive: true, entryFeePaid: true, isApproved: true };
    if (req.query.seasonId) {
      filter.season = req.query.seasonId;
    } else {
      const seasonId = await findCurrentSeasonId();
      if (!seasonId) {
        return res.json({ teams: [] });
      }
      filter.season = seasonId;
    }
    const teams = await Team.find(filter)
      .populate({ path: 'season', populate: { path: 'league' } })
      .populate('captain')
      .sort({ name: 1 });
    return res.json({ teams: teams.map((t) => t.toPublicJSON()) });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/teams:
 *   post:
 *     summary: Self-serve team creation; the submitter becomes captain immediately
 *     description: Replaces the old propose-and-approve flow. Multipart form-data
 *       with optional `logo` file. Creates the Team in the active season,
 *       sets the requester as captain, and clears their lookingForTeam flag.
 *     tags: [Teams]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', auth, logoUpload.single('logo'), async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.currentTeam) {
      return res.status(400).json({ error: 'Leave your team before creating a new one' });
    }

    const season = await findCurrentSeason();
    const closedReason = registrationClosedReason(season);
    if (closedReason) return res.status(400).json({ error: closedReason });
    const seasonId = season.id;

    const {
      teamName, abbreviation, primaryColor,
    } = req.body;
    let { invitedMembers } = req.body;
    if (typeof invitedMembers === 'string') {
      try { invitedMembers = JSON.parse(invitedMembers); } catch (e) { invitedMembers = []; }
    }
    invitedMembers = Array.isArray(invitedMembers) ? invitedMembers.filter(Boolean) : [];

    if (!teamName || teamName.trim().length < 2) {
      return res.status(400).json({ error: 'Team name is required (2+ chars)' });
    }
    if (!abbreviation || !abbreviation.trim()) {
      return res.status(400).json({ error: 'Abbreviation is required' });
    }

    if (invitedMembers.length > 0) {
      const freeAgents = await User.find({
        _id: { $in: invitedMembers },
        currentTeam: null,
        isActive: true,
      }).select('_id');
      const okIds = new Set(freeAgents.map((u) => String(u.id)));
      const rejected = invitedMembers.filter((id) => !okIds.has(String(id)));
      if (rejected.length > 0) {
        return res.status(400).json({ error: 'All invited members must be active free agents' });
      }
      if (invitedMembers.some((id) => String(id) === String(user.id))) {
        return res.status(400).json({ error: 'You are already the captain — don’t invite yourself' });
      }
    }

    const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nameRegex = new RegExp(`^${escape(teamName.trim())}$`, 'i');
    const abbrevRegex = new RegExp(`^${escape(abbreviation.trim())}$`, 'i');
    const conflict = await Team.findOne({
      season: seasonId,
      $or: [{ name: nameRegex }, { abbreviation: abbrevRegex }],
    });
    if (conflict) {
      return res.status(409).json({
        error: 'A team with that name or abbreviation already exists this season',
      });
    }

    const logoUrl = req.file ? `/uploads/team-logos/${req.file.filename}` : '';

    const team = new Team({
      name: teamName.trim(),
      abbreviation: abbreviation.trim(),
      primaryColor: primaryColor || '#002D62',
      logoUrl,
      season: seasonId,
      captain: user.id,
      isApproved: true,
    });
    await team.save();

    user.currentTeam = team.id;
    user.lookingForTeam = false;
    await user.save();

    // Fan out team-initiated invites to the selected free agents
    // (best-effort). The player accepts or declines from their profile.
    let invitesCreated = 0;
    if (invitedMembers.length > 0) {
      const stillFree = await User.find({
        _id: { $in: invitedMembers },
        currentTeam: null,
        isActive: true,
      }).select('_id email allowsLeagueEmails');
      await Promise.all(stillFree.map(async (u) => {
        try {
          await JoinRequest.create({ player: u.id, team: team.id, initiatedBy: 'team' });
          invitesCreated += 1;
          sendDirectEmail(u, {
            subject: `You're invited to join ${team.name}`,
            bodyText: `${team.name} wants you on their roster in the Carolina Wiffle League. `
              + 'Sign in and accept (or decline) the invite from your profile.',
            link: `${process.env.CLIENT_URL || 'http://localhost:3000'}/profile`,
          }).catch(() => {});
        } catch (_e) { /* duplicate request — skip */ }
      }));
    }

    await team.populate({ path: 'season', populate: { path: 'league' } });
    await team.populate('captain');
    return res.status(201).json({
      team: team.toPublicJSON(),
      invitesCreated,
    });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    if (error.code === 11000) {
      return res.status(409).json({ error: 'A team with that name or slug already exists' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/teams/{slug}:
 *   get:
 *     summary: Get a team by slug (within the primary league's active season)
 *     tags: [Teams]
 */
router.get('/:slug', async (req, res) => {
  try {
    const seasonId = await findCurrentSeasonId();
    if (!seasonId) {
      return res.status(404).json({ error: 'Team not found' });
    }
    // Note: dropped `entryFeePaid: true` here so newly-created teams that
    // haven't paid yet still resolve via slug. Lets captains share their
    // /join/<slug> recruitment link before their entry fee is settled.
    const team = await Team.findOne({
      slug: req.params.slug.toLowerCase(),
      season: seasonId,
      isActive: true,
    })
      .populate({ path: 'season', populate: { path: 'league' } })
      .populate('captain');
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    return res.json({ team: team.toPublicJSON() });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// Helper: load a team by slug + verify the requesting user is its captain or
// an admin. Returns the team, or sends a 403/404 and returns null.
async function getTeamForCaptainOrAdmin(req, res) {
  const seasonId = await findCurrentSeasonId();
  if (!seasonId) {
    res.status(404).json({ error: 'Team not found' });
    return null;
  }
  const team = await Team.findOne({
    slug: req.params.slug.toLowerCase(),
    season: seasonId,
    isActive: true,
  });
  if (!team) {
    res.status(404).json({ error: 'Team not found' });
    return null;
  }
  const isAdmin = req.user.role === 'admin';
  const isCaptain = team.captain && String(team.captain) === String(req.user.id);
  if (!isAdmin && !isCaptain) {
    res.status(403).json({ error: 'Only the team captain or an admin can do that' });
    return null;
  }
  return team;
}

/**
 * @swagger
 * /api/teams/{slug}/join-requests:
 *   post:
 *     summary: Create a pending join request for the current user
 *     tags: [Teams]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:slug/join-requests', auth, async (req, res) => {
  try {
    const season = await findCurrentSeason();
    if (!season) return res.status(404).json({ error: 'Team not found' });
    const team = await Team.findOne({
      slug: req.params.slug.toLowerCase(),
      season: season.id,
      isActive: true,
    });
    if (!team) return res.status(404).json({ error: 'Team not found' });

    const closedReason = registrationClosedReason(season);
    if (closedReason) return res.status(400).json({ error: closedReason });

    if (req.user.currentTeam && String(req.user.currentTeam) === String(team.id)) {
      return res.status(400).json({ error: "You're already on this team" });
    }
    if (req.user.currentTeam) {
      return res.status(400).json({ error: "You're already on another team — leave that team first (admin can transfer you)" });
    }
    const existing = await JoinRequest.findOne({
      player: req.user.id,
      team: team.id,
      status: 'pending',
    });
    if (existing) {
      return res.status(200).json({ joinRequest: existing.toPublicJSON(), already: true });
    }
    const jr = new JoinRequest({
      player: req.user.id,
      team: team.id,
      message: typeof req.body?.message === 'string' ? req.body.message.trim() : '',
    });
    await jr.save();
    await jr.populate('player');
    await jr.populate('team');
    return res.status(201).json({ joinRequest: jr.toPublicJSON() });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(200).json({ already: true });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/join-requests:
 *   get:
 *     summary: List pending join requests for a team (captain or admin)
 *     tags: [Teams]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:slug/join-requests', auth, async (req, res) => {
  try {
    const team = await getTeamForCaptainOrAdmin(req, res);
    if (!team) return undefined;
    const requests = await JoinRequest.find({ team: team.id, status: 'pending' })
      .populate('player')
      .populate('team')
      .sort({ createdAt: 1 });
    return res.json({ joinRequests: requests.map((r) => r.toPublicJSON()) });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/invites:
 *   post:
 *     summary: Invite a free agent to the team (captain or admin). Creates a
 *       team-initiated join request that the invited player accepts or
 *       declines from their profile. Body { playerId }.
 *     tags: [Teams]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:slug/invites', auth, async (req, res) => {
  try {
    const season = await findCurrentSeason();
    const closedReason = registrationClosedReason(season);
    if (closedReason) return res.status(400).json({ error: closedReason });

    const team = await getTeamForCaptainOrAdmin(req, res);
    if (!team) return undefined;

    const { playerId } = req.body || {};
    if (!playerId) return res.status(400).json({ error: 'playerId is required' });
    const player = await User.findById(playerId);
    if (!player || !player.isActive) return res.status(404).json({ error: 'Player not found' });
    if (player.currentTeam) {
      return res.status(400).json({ error: 'That player is already on a team' });
    }

    const existing = await JoinRequest.findOne({
      player: player.id,
      team: team.id,
      status: 'pending',
    });
    if (existing) {
      return res.status(200).json({ joinRequest: existing.toPublicJSON(), already: true });
    }

    const jr = new JoinRequest({ player: player.id, team: team.id, initiatedBy: 'team' });
    await jr.save();

    sendDirectEmail(player, {
      subject: `You're invited to join ${team.name}`,
      bodyText: `${team.name} wants you on their roster in the Carolina Wiffle League. `
        + 'Sign in and accept (or decline) the invite from your profile.',
      link: `${process.env.CLIENT_URL || 'http://localhost:3000'}/profile`,
    }).catch(() => {});

    await jr.populate('player');
    await jr.populate('team');
    return res.status(201).json({ joinRequest: jr.toPublicJSON() });
  } catch (error) {
    if (error.code === 11000) return res.status(200).json({ already: true });
    if (error.name === 'CastError') return res.status(404).json({ error: 'Player not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/roster/{playerId}:
 *   delete:
 *     summary: Remove a player from the team roster (captain or admin)
 *     tags: [Teams]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:slug/roster/:playerId', auth, async (req, res) => {
  try {
    const team = await getTeamForCaptainOrAdmin(req, res);
    if (!team) return undefined;
    const player = await User.findById(req.params.playerId);
    if (!player) return res.status(404).json({ error: 'Player not found' });
    if (!player.currentTeam || String(player.currentTeam) !== String(team.id)) {
      return res.status(400).json({ error: "That player isn't on this team" });
    }
    if (team.captain && String(team.captain) === String(player.id)) {
      return res.status(400).json({
        error: 'Captains can’t be removed by themselves — transfer captaincy first via the commissioner.',
      });
    }
    player.currentTeam = null;
    player.lookingForTeam = true;
    await player.save();
    return res.json({ ok: true });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Player not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/free-agents:
 *   get:
 *     summary: List active players looking for a team (captain or admin)
 *     tags: [Teams]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:slug/free-agents', auth, async (req, res) => {
  try {
    const team = await getTeamForCaptainOrAdmin(req, res);
    if (!team) return undefined;
    const players = await User.find({
      isActive: true,
      lookingForTeam: true,
      currentTeam: null,
    }).sort({ createdAt: -1 });
    return res.json({ players: players.map((p) => p.toPublicSummaryJSON()) });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

// Helper: load the team that the requesting user captains, or 404.
async function loadCaptainedTeam(req, res) {
  const team = await Team.findOne({ captain: req.user.id, isActive: true });
  if (!team) {
    res.status(404).json({ error: 'You don’t captain a team yet' });
    return null;
  }
  return team;
}

// Note: /me/* routes must be registered BEFORE the /:slug/* routes below,
// otherwise Express's slug-param matcher swallows "me" as a slug.

/**
 * @swagger
 * /api/teams/me/availability-tally:
 *   get:
 *     summary: Per-date yes/no/silent counts (and per-player breakdown) for
 *       the captain's team across the season's candidate dates.
 *     tags: [Teams]
 *     security:
 *       - bearerAuth: []
 */
router.get('/me/availability-tally', auth, async (req, res) => {
  try {
    const team = await loadCaptainedTeam(req, res);
    if (!team) return undefined;
    await team.populate('season');
    const candidateDates = team.season?.candidateDates || [];
    const roster = await User.find({ currentTeam: team.id, isActive: true });
    const rosterIds = roster.map((p) => p.id);
    const responses = candidateDates.length > 0 && rosterIds.length > 0
      ? await PlayerAvailability.find({
        player: { $in: rosterIds },
        date: { $in: candidateDates },
      })
      : [];
    const tally = computeTally(rosterIds, candidateDates, responses);
    const namesById = {};
    roster.forEach((p) => {
      const summary = p.toPublicSummaryJSON();
      namesById[p.id] = summary.name;
    });
    const enriched = tally.map((row) => ({
      date: row.date,
      yes: row.yes,
      no: row.no,
      silent: row.silent,
      responses: row.responses.map((r) => ({
        playerId: r.playerId,
        name: namesById[r.playerId] || '?',
        available: r.available,
      })),
    }));
    return res.json({
      candidateDates,
      tally: enriched,
      rosterSize: rosterIds.length,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/availability:
 *   get:
 *     summary: Dates the team can field, derived from per-player availability.
 *       A date counts when ≥3 players are effectively in (Saturdays count
 *       silence as in; other days require an explicit yes).
 *     tags: [Teams]
 */
router.get('/:slug/availability', async (req, res) => {
  try {
    const team = await Team.findOne({ slug: req.params.slug, isActive: true })
      .populate('season');
    if (!team) return res.status(404).json({ error: 'Team not found' });
    const candidateDates = team.season?.candidateDates || [];
    if (candidateDates.length === 0) {
      return res.json({ dates: [], lastUpdatedAt: null });
    }
    const roster = await User.find({ currentTeam: team.id, isActive: true }).select('_id');
    const rosterIds = roster.map((p) => p.id);
    const responses = rosterIds.length > 0
      ? await PlayerAvailability.find({
        player: { $in: rosterIds },
        date: { $in: candidateDates },
      })
      : [];
    const dates = deriveTeamAvailableDates(rosterIds, candidateDates, responses);
    const lastUpdatedAt = responses.length > 0
      ? responses.reduce(
        (max, r) => (r.respondedAt > max ? r.respondedAt : max),
        responses[0].respondedAt,
      )
      : null;
    return res.json({ dates, lastUpdatedAt });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
