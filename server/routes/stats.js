import express from 'express';
import Game from '../models/Game.js';
import PlateAppearance from '../models/PlateAppearance.js';
import Season from '../models/Season.js';
import League from '../models/League.js';

const router = express.Router();

const HIT_OUTCOMES = new Set(['single', 'double', 'triple', 'home_run']);
const AB_OUTCOMES = new Set([
  'single', 'double', 'triple', 'home_run',
  'strikeout', 'out', 'fielders_choice',
]);

async function findPrimaryActiveSeasonId() {
  const primaryLeague = (await League.findOne({ tier: 'Inaugural', isActive: true }).sort({ createdAt: 1 }))
    || (await League.findOne({ isActive: true }).sort({ createdAt: 1 }));
  if (!primaryLeague) return null;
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

function playerKey(ref) {
  if (!ref) return '';
  if (typeof ref !== 'object') return String(ref);
  return String(ref.id || '');
}

function playerSummary(ref) {
  if (!ref || typeof ref !== 'object') return null;
  if (typeof ref.toPublicSummaryJSON === 'function') return ref.toPublicSummaryJSON();
  return { id: String(ref.id || ''), name: ref.name || '' };
}

function aggregate(pas) {
  const batting = new Map();
  const pitching = new Map();

  pas.forEach((pa) => {
    const batterId = playerKey(pa.batter);
    if (batterId) {
      if (!batting.has(batterId)) {
        batting.set(batterId, {
          player: playerSummary(pa.batter),
          games: new Set(),
          PA: 0,
          AB: 0,
          R: 0,
          H: 0,
          HR: 0,
          RBI: 0,
          BB: 0,
          K: 0,
        });
      }
      const row = batting.get(batterId);
      row.games.add(String(pa.game));
      row.PA += 1;
      if (AB_OUTCOMES.has(pa.outcome)) row.AB += 1;
      if (HIT_OUTCOMES.has(pa.outcome)) row.H += 1;
      if (pa.outcome === 'home_run') {
        row.HR += 1;
        row.R += 1; // Round 1 simplification: only HR self-scoring credits R.
      }
      if (pa.outcome === 'walk') row.BB += 1;
      if (pa.outcome === 'strikeout') row.K += 1;
      row.RBI += pa.rbi || 0;
    }

    const pitcherId = playerKey(pa.pitcher);
    if (pitcherId) {
      if (!pitching.has(pitcherId)) {
        pitching.set(pitcherId, {
          player: playerSummary(pa.pitcher),
          games: new Set(),
          outs: 0,
          H: 0,
          R: 0,
          HR: 0,
          BB: 0,
          K: 0,
        });
      }
      const row = pitching.get(pitcherId);
      row.games.add(String(pa.game));
      if (pa.outcome === 'strikeout') {
        row.K += 1;
        row.outs += 1;
      } else if (pa.outcome === 'out' || pa.outcome === 'sacrifice_fly' || pa.outcome === 'fielders_choice') {
        row.outs += 1;
      }
      if (HIT_OUTCOMES.has(pa.outcome)) row.H += 1;
      if (pa.outcome === 'home_run') row.HR += 1;
      if (pa.outcome === 'walk') row.BB += 1;
      row.R += pa.runsScored || 0;
    }
  });

  const battingRows = Array.from(batting.values()).map((r) => ({
    player: r.player,
    G: r.games.size,
    PA: r.PA,
    AB: r.AB,
    R: r.R,
    H: r.H,
    HR: r.HR,
    RBI: r.RBI,
    BB: r.BB,
    K: r.K,
  }));

  const pitchingRows = Array.from(pitching.values()).map((r) => ({
    player: r.player,
    G: r.games.size,
    outs: r.outs,
    H: r.H,
    R: r.R,
    HR: r.HR,
    BB: r.BB,
    K: r.K,
  }));

  return { batting: battingRows, pitching: pitchingRows };
}

/**
 * @swagger
 * /api/stats/season:
 *   get:
 *     summary: Season-wide batting + pitching aggregates across every active game
 *     tags: [Stats]
 *     parameters:
 *       - in: query
 *         name: seasonId
 *         required: false
 *         description: Season id to aggregate. Defaults to the primary active season.
 */
router.get('/season', async (req, res) => {
  try {
    const seasonId = req.query.seasonId || await findPrimaryActiveSeasonId();
    if (!seasonId) {
      return res.json({
        season: null, batting: [], pitching: [],
      });
    }
    const season = await Season.findById(seasonId).populate('league');
    if (!season) return res.status(404).json({ error: 'Season not found' });

    const games = await Game.find({ season: seasonId, isActive: true }).select('_id');
    if (games.length === 0) {
      return res.json({
        season: season.toPublicJSON ? season.toPublicJSON() : season,
        batting: [],
        pitching: [],
      });
    }

    const paFilter = {
      game: { $in: games.map((g) => g.id) },
      isActive: true,
    };
    if (req.query.playerId) {
      paFilter.$or = [
        { batter: req.query.playerId },
        { pitcher: req.query.playerId },
      ];
    }
    const pas = await PlateAppearance.find(paFilter)
      .populate({ path: 'batter', populate: { path: 'currentTeam' } })
      .populate({ path: 'pitcher', populate: { path: 'currentTeam' } });

    const { batting, pitching } = aggregate(pas);

    // When filtering by a single player, the PA query may include PAs where
    // they were the pitcher (for batting aggregates the opposing batter would
    // leak in) or vice versa. Strip everyone but the target.
    const filterByPlayer = (rows) => (
      req.query.playerId
        ? rows.filter((r) => r.player?.id && String(r.player.id) === String(req.query.playerId))
        : rows
    );

    return res.json({
      season: season.toPublicJSON ? season.toPublicJSON() : season,
      batting: filterByPlayer(batting),
      pitching: filterByPlayer(pitching),
    });
  } catch (error) {
    if (error.name === 'CastError') return res.status(400).json({ error: 'Invalid season id' });
    return res.status(500).json({ error: error.message });
  }
});

export default router;
