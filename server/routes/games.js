import express from 'express';
import Game from '../models/Game.js';
import PlateAppearance from '../models/PlateAppearance.js';
import Substitution from '../models/Substitution.js';
import Season from '../models/Season.js';
import League from '../models/League.js';
import Team from '../models/Team.js';
import User from '../models/User.js';
import { auth } from '../middleware/auth.js';
import { getIo } from '../lib/socket.js';
import { rebuildGameStateFromPAs } from '../lib/scoring.js';

const router = express.Router();

const lineupPopulates = [
  { path: 'lineups.home.player' },
  { path: 'lineups.away.player' },
  { path: 'lineups.homeStartingPitcher' },
  { path: 'lineups.awayStartingPitcher' },
  { path: 'fielding.home.player' },
  { path: 'fielding.away.player' },
];

async function populateGame(game) {
  await game.populate({ path: 'season', populate: { path: 'league' } });
  await game.populate('awayTeam');
  await game.populate('homeTeam');
  await game.populate(lineupPopulates);
}

async function findPrimaryActiveSeasonId() {
  const primaryLeague = (await League.findOne({ tier: 'Inaugural', isActive: true }).sort({ createdAt: 1 }))
    || (await League.findOne({ isActive: true }).sort({ createdAt: 1 }));
  if (!primaryLeague) return null;
  // Prefer an 'active' season, but fall back to the most recent 'upcoming'
  // season so admins don't hit an empty page just because they haven't flipped
  // the season status yet. `isActive` is the real visibility kill-switch.
  const season = await Season.findOne({
    league: primaryLeague.id,
    isActive: true,
    status: 'active',
  }).sort({ createdAt: -1 })
    || await Season.findOne({
      league: primaryLeague.id,
      isActive: true,
      status: 'upcoming',
    }).sort({ createdAt: -1 });
  return season ? season.id : null;
}

/**
 * @swagger
 * /api/games:
 *   get:
 *     summary: Public list of games. Defaults to the primary league's active season.
 *     tags: [Games]
 */
router.get('/', async (req, res) => {
  try {
    const filter = { isActive: true };
    if (req.query.seasonId) {
      filter.season = req.query.seasonId;
    } else {
      const seasonId = await findPrimaryActiveSeasonId();
      if (!seasonId) return res.json({ games: [] });
      filter.season = seasonId;
    }
    if (req.query.status) filter.status = req.query.status;
    const games = await Game.find(filter)
      .populate({ path: 'season', populate: { path: 'league' } })
      .populate('awayTeam')
      .populate('homeTeam')
      .sort({ date: 1 });
    return res.json({ games: games.map((g) => g.toPublicJSON()) });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/games/{id}:
 *   get:
 *     summary: Public single game by id
 *     tags: [Games]
 */
router.get('/:id', async (req, res) => {
  try {
    const game = await Game.findOne({ _id: req.params.id, isActive: true })
      .populate({ path: 'season', populate: { path: 'league' } })
      .populate('awayTeam')
      .populate('homeTeam')
      .populate(lineupPopulates);
    if (!game) return res.status(404).json({ error: 'Game not found' });
    return res.json({ game: game.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/games/{id}/lineup/{side}:
 *   patch:
 *     summary: Update a team's lineup for a game (captain of that team OR admin)
 *     tags: [Games]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/:id/lineup/:side', auth, async (req, res) => {
  try {
    const { side } = req.params;
    if (!['home', 'away'].includes(side)) {
      return res.status(400).json({ error: 'side must be "home" or "away"' });
    }
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    const teamId = side === 'home' ? game.homeTeam : game.awayTeam;
    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ error: 'Team not found' });

    const isAdmin = req.user.role === 'admin';
    const isCaptain = team.captain && String(team.captain) === String(req.user.id);
    if (!isAdmin && !isCaptain) {
      return res.status(403).json({ error: 'Only the team captain or an admin can edit this lineup' });
    }

    const { players, startingPitcher } = req.body || {};
    if (!Array.isArray(players)) {
      return res.status(400).json({ error: 'players must be an array of { player, order }' });
    }

    // All listed players + the pitcher must be on this team's roster.
    const playerIds = players.map((p) => p.player).filter(Boolean);
    const idsToCheck = startingPitcher ? [...playerIds, startingPitcher] : playerIds;
    if (idsToCheck.length > 0) {
      const onRoster = await User.find({
        _id: { $in: idsToCheck },
        currentTeam: team.id,
        isActive: true,
      }).select('_id');
      const rosterSet = new Set(onRoster.map((u) => String(u.id)));
      const offRoster = idsToCheck.filter((id) => !rosterSet.has(String(id)));
      if (offRoster.length > 0) {
        return res.status(400).json({
          error: 'All players (and the pitcher) must be on this team’s roster',
        });
      }
    }

    const sanitizedPlayers = players
      .filter((p) => p && p.player)
      .map((p, i) => {
        const raw = Number(p.order);
        const order = Number.isFinite(raw) ? Math.max(1, Math.trunc(raw)) : i + 1;
        return { player: p.player, order };
      });

    if (!game.lineups) game.lineups = {};
    game.lineups[side] = sanitizedPlayers;
    game.lineups[`${side}StartingPitcher`] = startingPitcher || null;

    await game.save();
    await populateGame(game);

    // Push the update to anyone watching this game.
    const io = getIo();
    if (io) {
      io.to(`game:${game.id}`).to('live-games').emit('game:updated', { game: game.toPublicJSON() });
    }

    return res.json({ game: game.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

// Record a substitution event and broadcast it. Skipped silently when the
// game isn't in_progress (pre-game lineup edits are not events).
async function recordSubstitution(game, fields) {
  if (game.status !== 'in_progress') return null;
  const ls = game.liveState || {};
  const sub = await Substitution.create({
    game: game.id,
    inning: ls.inning || 1,
    half: ls.half || 'top',
    ...fields,
  });
  await sub.populate('playerIn');
  await sub.populate('playerOut');
  const io = getIo();
  if (io) {
    io.to(`game:${game.id}`).emit('game:sub-added', {
      sub: sub.toPublicJSON(),
      game: game.toPublicJSON(),
    });
  }
  return sub;
}

async function loadGameForLineupAction(req, res) {
  const { side } = req.params;
  if (!['home', 'away'].includes(side)) {
    res.status(400).json({ error: 'side must be "home" or "away"' });
    return null;
  }
  const game = await Game.findById(req.params.id);
  if (!game) {
    res.status(404).json({ error: 'Game not found' });
    return null;
  }
  const teamId = side === 'home' ? game.homeTeam : game.awayTeam;
  const team = await Team.findById(teamId);
  if (!team) {
    res.status(404).json({ error: 'Team not found' });
    return null;
  }
  const isAdmin = req.user.role === 'admin';
  const isCaptain = team.captain && String(team.captain) === String(req.user.id);
  if (!isAdmin && !isCaptain) {
    res.status(403).json({ error: 'Only the team captain or an admin can edit this lineup' });
    return null;
  }
  return { game, team, side };
}

/**
 * @swagger
 * /api/games/{id}/lineup/{side}/players:
 *   post:
 *     summary: Add a late-arriving player to a team's lineup mid-game (appends to bottom of order)
 *     tags: [Games]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/lineup/:side/players', auth, async (req, res) => {
  try {
    const ctx = await loadGameForLineupAction(req, res);
    if (!ctx) return undefined;
    const { game, team, side } = ctx;

    const playerId = req.body?.playerId;
    if (!playerId) {
      return res.status(400).json({ error: 'playerId is required' });
    }

    const onRoster = await User.findOne({
      _id: playerId,
      currentTeam: team.id,
      isActive: true,
    }).select('_id');
    if (!onRoster) {
      return res.status(400).json({ error: 'Player must be on this team’s roster' });
    }

    if (!game.lineups) game.lineups = {};
    if (!Array.isArray(game.lineups[side])) game.lineups[side] = [];

    const alreadyIn = game.lineups[side].some((s) => String(s.player) === String(playerId));
    if (alreadyIn) {
      return res.status(400).json({ error: 'Player is already in the lineup' });
    }

    const maxOrder = game.lineups[side].reduce((m, s) => Math.max(m, s.order || 0), 0);
    game.lineups[side].push({
      player: playerId,
      order: maxOrder + 1,
      status: 'active',
    });

    await game.save();
    await populateGame(game);
    await recordSubstitution(game, { type: 'in', playerIn: playerId, side });

    const io = getIo();
    if (io) {
      io.to(`game:${game.id}`).to('live-games').emit('game:updated', { game: game.toPublicJSON() });
    }

    return res.json({ game: game.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/games/{id}/lineup/{side}/players/{userId}/leave:
 *   patch:
 *     summary: Mark a player as having left the game (skipped in batting order from now on)
 *     tags: [Games]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/:id/lineup/:side/players/:userId/leave', auth, async (req, res) => {
  try {
    const ctx = await loadGameForLineupAction(req, res);
    if (!ctx) return undefined;
    const { game, side } = ctx;

    const slots = (game.lineups && game.lineups[side]) || [];
    const slot = slots.find((s) => String(s.player) === String(req.params.userId));
    if (!slot) {
      return res.status(404).json({ error: 'Player is not in this lineup' });
    }
    slot.status = 'left';

    await game.save();
    await populateGame(game);
    await recordSubstitution(game, { type: 'out', playerOut: req.params.userId, side });

    const io = getIo();
    if (io) {
      io.to(`game:${game.id}`).to('live-games').emit('game:updated', { game: game.toPublicJSON() });
    }

    return res.json({ game: game.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/games/{id}/lineup/{side}/players/{userId}/swap:
 *   put:
 *     summary: Replace a player in the lineup with another roster member,
 *       preserving the slot's order. Used for mid-AB substitutions.
 *     tags: [Games]
 *     security:
 *       - bearerAuth: []
 */
router.put('/:id/lineup/:side/players/:userId/swap', auth, async (req, res) => {
  try {
    const ctx = await loadGameForLineupAction(req, res);
    if (!ctx) return undefined;
    const { game, team, side } = ctx;

    const newPlayerId = req.body?.newPlayerId;
    if (!newPlayerId) {
      return res.status(400).json({ error: 'newPlayerId is required' });
    }
    if (String(newPlayerId) === String(req.params.userId)) {
      return res.status(400).json({ error: 'New player is the same as the current player' });
    }

    const slots = (game.lineups && game.lineups[side]) || [];
    const slot = slots.find((s) => String(s.player) === String(req.params.userId));
    if (!slot) {
      return res.status(404).json({ error: 'Player is not in this lineup' });
    }

    const alreadyIn = slots.some((s) => String(s.player) === String(newPlayerId));
    if (alreadyIn) {
      return res.status(400).json({ error: 'New player is already in the lineup' });
    }

    const onRoster = await User.findOne({
      _id: newPlayerId,
      currentTeam: team.id,
      isActive: true,
    }).select('_id');
    if (!onRoster) {
      return res.status(400).json({ error: 'New player must be on this team’s roster' });
    }

    slot.player = newPlayerId;
    slot.status = 'active';

    await game.save();
    await populateGame(game);
    await recordSubstitution(game, {
      type: 'swap',
      playerOut: req.params.userId,
      playerIn: newPlayerId,
      side,
    });

    const io = getIo();
    if (io) {
      io.to(`game:${game.id}`).to('live-games').emit('game:updated', { game: game.toPublicJSON() });
    }

    return res.json({ game: game.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/games/{id}/fielding/{side}:
 *   put:
 *     summary: Replace the side's fielding alignment (non-pitcher fielders).
 *       Pitcher stays on lineups.${side}StartingPitcher and is unaffected.
 *     tags: [Games]
 *     security:
 *       - bearerAuth: []
 */
router.put('/:id/fielding/:side', auth, async (req, res) => {
  try {
    const ctx = await loadGameForLineupAction(req, res);
    if (!ctx) return undefined;
    const { game, team, side } = ctx;

    const { slots } = req.body || {};
    if (!Array.isArray(slots)) {
      return res.status(400).json({ error: 'slots must be an array of { playerId, position }' });
    }
    if (slots.length > 2) {
      return res.status(400).json({ error: 'Max 2 non-pitcher fielders (3 total with pitcher)' });
    }

    const FIELDING_POSITIONS = ['LF', 'RF'];
    const sanitized = slots.map((s) => ({
      playerId: s?.playerId,
      position: typeof s?.position === 'string' ? s.position.trim().toUpperCase() : '',
    })).filter((s) => s.playerId);

    for (const s of sanitized) {
      if (!FIELDING_POSITIONS.includes(s.position)) {
        return res.status(400).json({
          error: `Invalid position "${s.position}". Must be one of: ${FIELDING_POSITIONS.join(', ')}`,
        });
      }
    }

    const playerIds = sanitized.map((s) => s.playerId);
    const dupes = new Set();
    for (const id of playerIds) {
      if (dupes.has(String(id))) {
        return res.status(400).json({ error: 'Duplicate player in fielding alignment' });
      }
      dupes.add(String(id));
    }

    if (playerIds.length > 0) {
      const onRoster = await User.find({
        _id: { $in: playerIds },
        currentTeam: team.id,
        isActive: true,
      }).select('_id');
      const rosterSet = new Set(onRoster.map((u) => String(u.id)));
      const offRoster = playerIds.filter((id) => !rosterSet.has(String(id)));
      if (offRoster.length > 0) {
        return res.status(400).json({
          error: 'All fielders must be on this team’s roster',
        });
      }
    }

    if (!game.fielding) game.fielding = { home: [], away: [] };
    game.fielding[side] = sanitized.map((s) => ({
      player: s.playerId,
      position: s.position,
    }));

    await game.save();
    await populateGame(game);

    const io = getIo();
    if (io) {
      io.to(`game:${game.id}`).to('live-games').emit('game:updated', { game: game.toPublicJSON() });
    }

    return res.json({ game: game.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/games/{id}/lineup/{side}/order:
 *   put:
 *     summary: Re-order the batting lineup mid-game. Body must list every
 *       player currently in the lineup, in the new order.
 *     tags: [Games]
 *     security:
 *       - bearerAuth: []
 */
router.put('/:id/lineup/:side/order', auth, async (req, res) => {
  try {
    const ctx = await loadGameForLineupAction(req, res);
    if (!ctx) return undefined;
    const { game, side } = ctx;

    const { orderedPlayerIds } = req.body || {};
    if (!Array.isArray(orderedPlayerIds) || orderedPlayerIds.length === 0) {
      return res.status(400).json({ error: 'orderedPlayerIds must be a non-empty array' });
    }
    const incoming = orderedPlayerIds.map(String);
    const incomingSet = new Set(incoming);
    if (incomingSet.size !== incoming.length) {
      return res.status(400).json({ error: 'orderedPlayerIds contains duplicates' });
    }

    const slots = (game.lineups && game.lineups[side]) || [];
    if (slots.length !== incoming.length) {
      return res.status(400).json({
        error: 'orderedPlayerIds must list every player currently in the lineup',
      });
    }
    const currentSet = new Set(slots.map((s) => String(s.player)));
    for (const id of currentSet) {
      if (!incomingSet.has(id)) {
        return res.status(400).json({
          error: 'orderedPlayerIds must contain the same players as the current lineup',
        });
      }
    }

    incoming.forEach((id, i) => {
      const slot = slots.find((s) => String(s.player) === id);
      if (slot) slot.order = i + 1;
    });

    await game.save();
    await populateGame(game);

    const io = getIo();
    if (io) {
      io.to(`game:${game.id}`).to('live-games').emit('game:updated', { game: game.toPublicJSON() });
    }

    return res.json({ game: game.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/games/{id}/plate-appearances/undo-last:
 *   post:
 *     summary: Soft-delete the most recent plate appearance and rewind liveState
 *     description: Admin OR captain of either team in the game can undo.
 *     tags: [Games]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/plate-appearances/undo-last', auth, async (req, res) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    const isAdmin = req.user.role === 'admin';
    const [homeTeam, awayTeam] = await Promise.all([
      Team.findById(game.homeTeam),
      Team.findById(game.awayTeam),
    ]);
    const isCaptain = [homeTeam?.captain, awayTeam?.captain]
      .some((c) => c && String(c) === String(req.user.id));
    if (!isAdmin && !isCaptain) {
      return res.status(403).json({ error: 'Only a team captain or an admin can undo plays' });
    }

    const lastPA = await PlateAppearance.findOne({ game: game.id, isActive: true })
      .sort({ sequence: -1 });
    if (!lastPA) return res.status(400).json({ error: 'No plays to undo' });

    lastPA.isActive = false;
    await lastPA.save();

    const remaining = await PlateAppearance.find({ game: game.id, isActive: true })
      .sort({ sequence: 1 });
    const rebuilt = rebuildGameStateFromPAs(remaining);
    game.liveState = rebuilt.liveState;
    game.awayScore = rebuilt.awayScore;
    game.homeScore = rebuilt.homeScore;
    if (rebuilt.gameEnded && game.status === 'in_progress') {
      game.status = 'final';
    } else if (!rebuilt.gameEnded && game.status === 'final') {
      game.status = 'in_progress';
    }
    await game.save();

    await populateGame(game);
    await lastPA.populate('batter');
    await lastPA.populate('pitcher');

    const io = getIo();
    if (io) {
      io.to(`game:${game.id}`).to('live-games').emit('game:updated', { game: game.toPublicJSON() });
    }

    return res.json({
      game: game.toPublicJSON(),
      undonePA: lastPA.toPublicJSON(),
    });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/games/{id}/plate-appearances/undo-half-inning:
 *   post:
 *     summary: Soft-delete every plate appearance in the current half-inning and rewind liveState
 *     description: Admin OR captain of either team in the game can undo.
 *     tags: [Games]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/plate-appearances/undo-half-inning', auth, async (req, res) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    const isAdmin = req.user.role === 'admin';
    const [homeTeam, awayTeam] = await Promise.all([
      Team.findById(game.homeTeam),
      Team.findById(game.awayTeam),
    ]);
    const isCaptain = [homeTeam?.captain, awayTeam?.captain]
      .some((c) => c && String(c) === String(req.user.id));
    if (!isAdmin && !isCaptain) {
      return res.status(403).json({ error: 'Only a team captain or an admin can undo plays' });
    }

    // Anchor the half to wipe on the most recent active PA — this handles the
    // "we just crossed into a 0-PA half" case by rewinding the previous half
    // instead of no-opping.
    const lastPA = await PlateAppearance.findOne({ game: game.id, isActive: true })
      .sort({ sequence: -1 });
    if (!lastPA) return res.status(400).json({ error: 'No plays to undo' });

    const { inning, half } = lastPA;
    const result = await PlateAppearance.updateMany(
      {
        game: game.id, isActive: true, inning, half,
      },
      { $set: { isActive: false } },
    );

    const remaining = await PlateAppearance.find({ game: game.id, isActive: true })
      .sort({ sequence: 1 });
    const rebuilt = rebuildGameStateFromPAs(remaining);
    game.liveState = rebuilt.liveState;
    game.awayScore = rebuilt.awayScore;
    game.homeScore = rebuilt.homeScore;
    if (rebuilt.gameEnded && game.status === 'in_progress') {
      game.status = 'final';
    } else if (!rebuilt.gameEnded && game.status === 'final') {
      game.status = 'in_progress';
    }
    await game.save();

    await populateGame(game);

    const io = getIo();
    if (io) {
      io.to(`game:${game.id}`).to('live-games').emit('game:updated', { game: game.toPublicJSON() });
    }

    return res.json({
      game: game.toPublicJSON(),
      undoneCount: result.modifiedCount || 0,
      undoneHalf: half,
      undoneInning: inning,
    });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/games/{id}/plate-appearances:
 *   get:
 *     summary: Public list of plate appearances for a game (active only, ordered)
 *     tags: [Games]
 */
router.get('/:id/plate-appearances', async (req, res) => {
  try {
    const pas = await PlateAppearance.find({ game: req.params.id, isActive: true })
      .populate('batter')
      .populate('pitcher')
      .sort({ sequence: 1 });
    return res.json({ plateAppearances: pas.map((p) => p.toPublicJSON()) });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/games/{id}/substitutions:
 *   get:
 *     summary: Public list of in-game substitution events (chronological)
 *     tags: [Games]
 */
router.get('/:id/substitutions', async (req, res) => {
  try {
    const subs = await Substitution.find({ game: req.params.id })
      .populate('playerIn')
      .populate('playerOut')
      .sort({ createdAt: 1 });
    return res.json({ substitutions: subs.map((s) => s.toPublicJSON()) });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    return res.status(500).json({ error: error.message });
  }
});

export default router;
