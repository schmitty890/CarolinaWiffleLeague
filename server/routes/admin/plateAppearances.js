import express from 'express';
import PlateAppearance, { OUTCOMES } from '../../models/PlateAppearance.js';
import Game from '../../models/Game.js';
import { auth, requireAdmin } from '../../middleware/auth.js';
import { applyAutoAdvance, rebuildGameStateFromPAs } from '../../lib/scoring.js';
import { getIo } from '../../lib/socket.js';

const router = express.Router();
router.use(auth, requireAdmin);

const gamePopulates = [
  { path: 'season', populate: { path: 'league' } },
  { path: 'awayTeam' },
  { path: 'homeTeam' },
];

function emitGameUpdate(game, pa) {
  const io = getIo();
  if (!io) return;
  const payload = game.toPublicJSON();
  io.to(`game:${game.id}`).to('live-games').emit('game:updated', { game: payload });
  if (pa) {
    io.to(`game:${game.id}`).emit('game:pa-added', { pa: pa.toPublicJSON(), game: payload });
  }
}

// GET all PAs for a game (active only by default)
router.get('/games/:gameId/plate-appearances', async (req, res) => {
  try {
    const filter = { game: req.params.gameId };
    if (req.query.includeInactive !== 'true') filter.isActive = true;
    const pas = await PlateAppearance.find(filter)
      .populate('batter')
      .populate('pitcher')
      .sort({ sequence: 1 });
    res.json({ plateAppearances: pas.map((p) => p.toPublicJSON()) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST create new PA + auto-advance Game.liveState
router.post('/games/:gameId/plate-appearances', async (req, res) => {
  try {
    const game = await Game.findById(req.params.gameId);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    const {
      inning, half, batter, pitcher, outcome,
      basesReached, finalCount, notes, runnerMoves,
      skipAutoAdvance,
    } = req.body;

    if (!OUTCOMES.includes(outcome)) {
      return res.status(400).json({ error: 'Invalid outcome' });
    }
    if (!batter) return res.status(400).json({ error: 'Batter is required' });
    if (!pitcher) return res.status(400).json({ error: 'Pitcher is required' });

    // Validate runnerMoves shape + reject duplicate from/to collisions. Empty
    // or missing = use the state machine's defaults.
    const safeMoves = Array.isArray(runnerMoves) ? runnerMoves : [];
    const VALID_FROM = ['first', 'second', 'third'];
    const VALID_TO = ['first', 'second', 'third', 'home', 'out'];
    const fromSeen = new Set();
    const toBaseSeen = new Set();
    for (let i = 0; i < safeMoves.length; i += 1) {
      const m = safeMoves[i];
      if (!m || !VALID_FROM.includes(m.from) || !VALID_TO.includes(m.to)) {
        return res.status(400).json({ error: 'Invalid runnerMoves entry' });
      }
      if (fromSeen.has(m.from)) {
        return res.status(400).json({ error: 'runnerMoves has duplicate from' });
      }
      fromSeen.add(m.from);
      if (['first', 'second', 'third'].includes(m.to)) {
        if (toBaseSeen.has(m.to)) {
          return res.status(400).json({ error: 'Two runners cannot share a destination base' });
        }
        toBaseSeen.add(m.to);
      }
    }

    // Determine sequence: max existing + 1
    const last = await PlateAppearance.findOne({ game: game.id })
      .sort({ sequence: -1 });
    const sequence = last ? last.sequence + 1 : 1;

    // Resolve inning/half: prefer body, fall back to current liveState.
    const ls = game.liveState || {};
    const useInning = inning ?? ls.inning ?? 1;
    const useHalf = half ?? (ls.half === 'bottom' ? 'bottom' : 'top');

    // Compute the state machine's view of this PA *before* persisting it so
    // the PA record can carry the runs it actually scored (the client never
    // sends runsScored — the scoring helper is the source of truth). Also
    // lets us skip the post-save state assignment unless auto-advance is on.
    const preState = {
      inning: ls.inning || 1,
      half: ls.half === 'bottom' ? 'bottom' : 'top',
      outs: ls.outs || 0,
      bases: {
        first: !!ls.bases?.first,
        second: !!ls.bases?.second,
        third: !!ls.bases?.third,
      },
      awayScore: game.awayScore || 0,
      homeScore: game.homeScore || 0,
      halfRuns: ls.halfRuns || 0,
    };
    const result = skipAutoAdvance
      ? null
      : applyAutoAdvance(preState, { half: useHalf, outcome, runnerMoves: safeMoves });
    const computedRuns = result ? result.runsScored : 0;

    const pa = new PlateAppearance({
      game: game.id,
      inning: useInning,
      half: useHalf,
      sequence,
      batter,
      pitcher,
      outcome,
      basesReached: basesReached ?? 0,
      // rbi and runsScored are both server-computed from the state machine.
      // We don't track errors / wild pitches in this model, so every run
      // scored on a PA is an RBI for that PA's batter. The client no longer
      // supplies either field; `rbi` destructured above is intentionally
      // unused (kept in the destructure so the API shape stays stable).
      rbi: computedRuns,
      runsScored: computedRuns,
      runnerMoves: safeMoves,
      finalCount: {
        balls: finalCount?.balls ?? 0,
        strikes: finalCount?.strikes ?? 0,
      },
      notes: notes ? notes.trim() : '',
    });
    await pa.save();
    await pa.populate('batter');
    await pa.populate('pitcher');

    // Apply the computed state to the Game record unless explicitly opted out.
    if (result) {
      const next = result.state;
      game.liveState = {
        inning: next.inning,
        half: next.half === 'top' || next.half === 'bottom' ? next.half : 'top',
        outs: next.outs,
        bases: next.bases,
        halfRuns: next.halfRuns || 0,
      };
      game.awayScore = next.awayScore;
      game.homeScore = next.homeScore;
      if (result.gameEnded && game.status === 'in_progress') {
        game.status = 'final';
      }
      await game.save();
    }

    // Populate refs so the emitted payload has team info for viewers.
    await game.populate(gamePopulates);
    emitGameUpdate(game, pa);

    return res.status(201).json({
      plateAppearance: pa.toPublicJSON(),
      mercyTriggered: !!result?.mercyTriggered,
      halfChanged: !!result?.halfChanged,
      gameEnded: !!result?.gameEnded,
    });
  } catch (err) {
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
    if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid id' });
    return res.status(500).json({ error: err.message });
  }
});

// POST recompute runsScored (and rbi when zero) for every active PA in a
// game by replaying the state machine from scratch. Repair tool for games
// scored before the PA-creation path started stamping runsScored server-side.
router.post('/games/:gameId/recompute-pa-runs', async (req, res) => {
  try {
    const game = await Game.findById(req.params.gameId);
    if (!game) return res.status(404).json({ error: 'Game not found' });

    const pas = await PlateAppearance.find({ game: game.id, isActive: true })
      .sort({ sequence: 1 });

    let state = {
      inning: 1,
      half: 'top',
      outs: 0,
      bases: { first: false, second: false, third: false },
      awayScore: 0,
      homeScore: 0,
    };
    let updatedCount = 0;

    for (let i = 0; i < pas.length; i += 1) {
      const pa = pas[i];
      const result = applyAutoAdvance(state, {
        half: pa.half,
        outcome: pa.outcome,
        runnerMoves: (pa.runnerMoves || []).map((m) => ({ from: m.from, to: m.to })),
      });
      let changed = false;
      if (pa.runsScored !== result.runsScored) {
        pa.runsScored = result.runsScored;
        changed = true;
      }
      if (pa.rbi !== result.runsScored) {
        pa.rbi = result.runsScored;
        changed = true;
      }
      if (changed) {
        // eslint-disable-next-line no-await-in-loop
        await pa.save();
        updatedCount += 1;
      }
      state = result.state;
    }

    // Normalize game totals + liveState from the now-consistent PA data.
    const rebuilt = rebuildGameStateFromPAs(pas);
    game.liveState = rebuilt.liveState;
    game.awayScore = rebuilt.awayScore;
    game.homeScore = rebuilt.homeScore;
    if (rebuilt.gameEnded && game.status === 'in_progress') {
      game.status = 'final';
    } else if (!rebuilt.gameEnded && game.status === 'final') {
      game.status = 'in_progress';
    }
    await game.save();
    await game.populate(gamePopulates);
    emitGameUpdate(game, null);

    return res.json({
      game: game.toPublicJSON(),
      updatedCount,
      totalCount: pas.length,
    });
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).json({ error: 'Game not found' });
    return res.status(500).json({ error: err.message });
  }
});

// PATCH update existing PA — does NOT replay auto-advance (admin manually
// adjusts liveState if needed). A "replay all PAs" button is a Round 3 polish.
router.patch('/plate-appearances/:id', async (req, res) => {
  try {
    const pa = await PlateAppearance.findById(req.params.id);
    if (!pa) return res.status(404).json({ error: 'Plate appearance not found' });

    const {
      inning, half, batter, pitcher, outcome,
      basesReached, rbi, runsScored, finalCount, notes, isActive,
    } = req.body;

    if (outcome !== undefined) {
      if (!OUTCOMES.includes(outcome)) return res.status(400).json({ error: 'Invalid outcome' });
      pa.outcome = outcome;
    }
    if (inning !== undefined) pa.inning = inning;
    if (half !== undefined) pa.half = half;
    if (batter !== undefined) pa.batter = batter;
    if (pitcher !== undefined) pa.pitcher = pitcher;
    if (basesReached !== undefined) pa.basesReached = basesReached;
    if (rbi !== undefined) pa.rbi = rbi;
    if (runsScored !== undefined) pa.runsScored = runsScored;
    if (finalCount !== undefined) {
      pa.finalCount = {
        balls: finalCount?.balls ?? 0,
        strikes: finalCount?.strikes ?? 0,
      };
    }
    if (notes !== undefined) pa.notes = notes.trim();
    if (isActive !== undefined) pa.isActive = !!isActive;

    await pa.save();
    await pa.populate('batter');
    await pa.populate('pitcher');

    // Notify viewers that something about this game changed.
    const game = await Game.findById(pa.game).populate(gamePopulates);
    if (game) emitGameUpdate(game, null);

    return res.json({ plateAppearance: pa.toPublicJSON() });
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).json({ error: 'Plate appearance not found' });
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
    return res.status(500).json({ error: err.message });
  }
});

// DELETE soft-delete (sets isActive=false)
router.delete('/plate-appearances/:id', async (req, res) => {
  try {
    const pa = await PlateAppearance.findById(req.params.id);
    if (!pa) return res.status(404).json({ error: 'Plate appearance not found' });
    pa.isActive = false;
    await pa.save();

    const game = await Game.findById(pa.game).populate(gamePopulates);
    if (game) emitGameUpdate(game, null);

    return res.json({ plateAppearance: pa.toPublicJSON() });
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).json({ error: 'Plate appearance not found' });
    return res.status(500).json({ error: err.message });
  }
});

export default router;
