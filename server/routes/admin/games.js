import express from 'express';
import Game from '../../models/Game.js';
import News from '../../models/News.js';
import Season from '../../models/Season.js';
import Team from '../../models/Team.js';
import League from '../../models/League.js';
import { auth, requireAdmin } from '../../middleware/auth.js';
import { getIo } from '../../lib/socket.js';
import { postNewsToDiscord } from '../../lib/discordWebhook.js';

function emitGameUpdated(game) {
  const io = getIo();
  if (!io) return;
  const payload = game.toPublicJSON();
  io.to(`game:${game.id}`).to('live-games').emit('game:updated', { game: payload });
}

const router = express.Router();

router.use(auth, requireAdmin);

const STATUSES = ['scheduled', 'in_progress', 'final', 'postponed', 'cancelled'];
const HALVES = ['top', 'middle', 'bottom', 'end'];

function sanitizeLineupSide(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((slot) => slot && slot.player)
    .map((slot, i) => {
      const raw = Number(slot.order);
      const order = Number.isFinite(raw) ? Math.max(1, Math.trunc(raw)) : i + 1;
      return { player: slot.player, order };
    });
}

function sanitizeLineups(input) {
  if (!input || typeof input !== 'object') return undefined;
  return {
    home: sanitizeLineupSide(input.home),
    away: sanitizeLineupSide(input.away),
    homeStartingPitcher: input.homeStartingPitcher || null,
    awayStartingPitcher: input.awayStartingPitcher || null,
  };
}

function sanitizeLiveState(input) {
  if (!input || typeof input !== 'object') return undefined;
  const inningRaw = Number(input.inning);
  const outsRaw = Number(input.outs);
  return {
    inning: Number.isFinite(inningRaw) ? Math.max(1, Math.trunc(inningRaw)) : 1,
    half: HALVES.includes(input.half) ? input.half : 'top',
    outs: Number.isFinite(outsRaw) ? Math.min(2, Math.max(0, Math.trunc(outsRaw))) : 0,
    bases: {
      first: !!input.bases?.first,
      second: !!input.bases?.second,
      third: !!input.bases?.third,
    },
  };
}

const populateRefs = {
  path: 'season',
  populate: { path: 'league' },
};

const lineupPopulates = [
  { path: 'lineups.home.player' },
  { path: 'lineups.away.player' },
  { path: 'lineups.homeStartingPitcher' },
  { path: 'lineups.awayStartingPitcher' },
];

async function populateAll(game) {
  await game.populate(populateRefs);
  await game.populate('awayTeam');
  await game.populate('homeTeam');
  await game.populate(lineupPopulates);
}

function sanitizeScore(v) {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(v);
  return Number.isNaN(n) || n < 0 ? 0 : n;
}

async function validateRefs({ season, awayTeam, homeTeam }, res) {
  if (awayTeam && homeTeam && String(awayTeam) === String(homeTeam)) {
    res.status(400).json({ error: 'Away and home teams must be different' });
    return false;
  }
  if (season) {
    const exists = await Season.exists({ _id: season });
    if (!exists) {
      res.status(400).json({ error: 'Selected season does not exist' });
      return false;
    }
  }
  if (awayTeam) {
    const exists = await Team.exists({ _id: awayTeam });
    if (!exists) {
      res.status(400).json({ error: 'Selected away team does not exist' });
      return false;
    }
  }
  if (homeTeam) {
    const exists = await Team.exists({ _id: homeTeam });
    if (!exists) {
      res.status(400).json({ error: 'Selected home team does not exist' });
      return false;
    }
  }
  return true;
}

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.includeInactive !== 'true') filter.isActive = true;
    if (req.query.seasonId) filter.season = req.query.seasonId;
    if (req.query.status && STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const games = await Game.find(filter)
      .populate(populateRefs)
      .populate('awayTeam')
      .populate('homeTeam')
      .populate(lineupPopulates)
      .sort({ date: 1 });
    res.json({ games: games.map((g) => g.toPublicJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const game = await Game.findById(req.params.id)
      .populate(populateRefs)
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

router.post('/', async (req, res) => {
  try {
    const {
      season, awayTeam, homeTeam, date, location, status,
      awayScore, homeScore, notes, liveState,
    } = req.body;

    if (!season) return res.status(400).json({ error: 'Season is required' });
    if (!awayTeam) return res.status(400).json({ error: 'Away team is required' });
    if (!homeTeam) return res.status(400).json({ error: 'Home team is required' });
    if (!date) return res.status(400).json({ error: 'Date is required' });

    const ok = await validateRefs({ season, awayTeam, homeTeam }, res);
    if (!ok) return undefined;

    const game = new Game({
      season,
      awayTeam,
      homeTeam,
      date,
      location: location ? location.trim() : '',
      status: STATUSES.includes(status) ? status : 'scheduled',
      awayScore: sanitizeScore(awayScore),
      homeScore: sanitizeScore(homeScore),
      notes: notes ? notes.trim() : '',
      liveState: sanitizeLiveState(liveState),
    });
    await game.save();
    await populateAll(game);
    emitGameUpdated(game);
    return res.status(201).json({ game: game.toPublicJSON() });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    if (error.name === 'CastError') return res.status(400).json({ error: 'Invalid reference id' });
    return res.status(500).json({ error: error.message });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    const {
      season, awayTeam, homeTeam, date, location, status,
      awayScore, homeScore, notes, postponedReason, isActive, liveState, lineups,
    } = req.body;

    const proposed = {
      season: season ?? game.season,
      awayTeam: awayTeam ?? game.awayTeam,
      homeTeam: homeTeam ?? game.homeTeam,
    };
    const ok = await validateRefs(proposed, res);
    if (!ok) return undefined;

    if (season !== undefined) game.season = season;
    if (awayTeam !== undefined) game.awayTeam = awayTeam;
    if (homeTeam !== undefined) game.homeTeam = homeTeam;
    if (date !== undefined) game.date = date;
    if (location !== undefined) game.location = location.trim();
    if (status !== undefined && STATUSES.includes(status)) game.status = status;
    if (awayScore !== undefined) game.awayScore = sanitizeScore(awayScore);
    if (homeScore !== undefined) game.homeScore = sanitizeScore(homeScore);
    if (notes !== undefined) game.notes = notes.trim();
    if (postponedReason !== undefined) game.postponedReason = (postponedReason || '').trim();
    if (isActive !== undefined) game.isActive = !!isActive;
    if (liveState !== undefined) {
      game.liveState = liveState === null ? undefined : sanitizeLiveState(liveState);
    }
    if (lineups !== undefined) {
      game.lineups = lineups === null ? undefined : sanitizeLineups(lineups);
    }

    await game.save();
    await populateAll(game);
    emitGameUpdated(game);
    return res.json({ game: game.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).json({ error: 'Game not found' });
    game.isActive = false;
    await game.save();
    await populateAll(game);
    emitGameUpdated(game);
    return res.json({ game: game.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/games/postpone-day:
 *   post:
 *     summary: Bulk-postpone (or cancel) every scheduled game on a given calendar date.
 *     tags: [Admin/Games]
 *     security:
 *       - bearerAuth: []
 */
router.post('/postpone-day', async (req, res) => {
  try {
    const { date, status: nextStatus, reason } = req.body || {};

    if (!date) return res.status(400).json({ error: 'date is required (YYYY-MM-DD)' });
    if (!['postponed', 'cancelled'].includes(nextStatus)) {
      return res.status(400).json({ error: 'status must be "postponed" or "cancelled"' });
    }

    // Compute the [start, end) range for the calendar day in the server's
    // local timezone. `date` is parsed as YYYY-MM-DD; appending a fixed time
    // anchors to local-day midnight without UTC drift surprises.
    const [y, m, d] = String(date).split('-').map((s) => Number(s));
    if (!y || !m || !d) {
      return res.status(400).json({ error: 'date must be in YYYY-MM-DD form' });
    }
    const start = new Date(y, m - 1, d, 0, 0, 0, 0);
    const end = new Date(y, m - 1, d + 1, 0, 0, 0, 0);
    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({ error: 'Invalid date' });
    }

    const games = await Game.find({
      date: { $gte: start, $lt: end },
      status: 'scheduled',
      isActive: true,
    })
      .populate('awayTeam')
      .populate('homeTeam');

    if (games.length === 0) {
      return res.json({ updated: 0, news: null });
    }

    const cleanReason = (reason || '').trim();
    await Promise.all(games.map((g) => {
      // Mongoose doc instances — mutating-then-saving is the idiomatic
      // pattern; eslint's param-reassign rule is overzealous here.
      // eslint-disable-next-line no-param-reassign
      g.status = nextStatus;
      // eslint-disable-next-line no-param-reassign
      g.postponedReason = cleanReason;
      return g.save();
    }));
    games.forEach((g) => emitGameUpdated(g));

    // Auto-create a News post listing the affected games. Existing News-creation
    // patterns trigger Discord webhooks via postNewsToDiscord; we replicate
    // that fan-out here since we're not going through the admin/news route.
    const dateLabel = start.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const verb = nextStatus === 'postponed' ? 'postponed' : 'cancelled';
    const lines = games.map((g) => {
      const away = g.awayTeam?.name || g.awayTeam?.abbreviation || 'Away';
      const home = g.homeTeam?.name || g.homeTeam?.abbreviation || 'Home';
      const time = g.date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      return `• ${away} vs ${home} — ${time}`;
    });
    const reasonLine = cleanReason ? `\nReason: ${cleanReason}` : '';
    const tailLine = nextStatus === 'postponed'
      ? '\nMakeup TBD; we’ll post the new date soon.'
      : '';
    const post = new News({
      title: `Games ${verb} — ${dateLabel}`,
      body: `The following games on ${dateLabel} have been ${verb}:\n\n${lines.join('\n')}${reasonLine}${tailLine}`,
      category: 'alert',
      author: req.user.id,
      postAsSelf: false,
      publishedAt: new Date(),
    });
    await post.save();

    const league = await League.findOne({ isActive: true }).sort({ createdAt: 1 });
    if (league?.discordWebhookUrl) {
      postNewsToDiscord(post, league).catch(() => {});
    }

    return res.json({
      updated: games.length,
      news: post.toPublicJSON(),
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
