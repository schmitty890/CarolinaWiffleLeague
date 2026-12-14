import express from 'express';
import Season from '../../models/Season.js';
import League from '../../models/League.js';
import { auth, requireAdmin } from '../../middleware/auth.js';
import { normalizeDate, uniqueSortedDates } from '../../lib/availability.js';

const router = express.Router();

router.use(auth, requireAdmin);

const STATUSES = ['upcoming', 'active', 'completed'];

/**
 * @swagger
 * /api/admin/seasons:
 *   get:
 *     summary: List all seasons (admin only)
 *     tags: [Admin/Seasons]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.includeInactive !== 'true') {
      filter.isActive = true;
    }
    if (req.query.leagueId) {
      filter.league = req.query.leagueId;
    }
    const seasons = await Season.find(filter)
      .populate('league')
      .sort({ year: -1, createdAt: -1 });
    res.json({ seasons: seasons.map((s) => s.toPublicJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/seasons/{id}:
 *   get:
 *     summary: Get a single season
 *     tags: [Admin/Seasons]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id', async (req, res) => {
  try {
    const season = await Season.findById(req.params.id).populate('league');
    if (!season) {
      return res.status(404).json({ error: 'Season not found' });
    }
    return res.json({ season: season.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Season not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/seasons:
 *   post:
 *     summary: Create a new season
 *     tags: [Admin/Seasons]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', async (req, res) => {
  try {
    const {
      name, league, year, startDate, endDate, status,
      registrationOpen, registrationDeadline,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Season name is required' });
    }
    if (!league) {
      return res.status(400).json({ error: 'League is required' });
    }
    if (!year) {
      return res.status(400).json({ error: 'Year is required' });
    }

    const leagueExists = await League.exists({ _id: league });
    if (!leagueExists) {
      return res.status(400).json({ error: 'Selected league does not exist' });
    }

    const season = new Season({
      name: name.trim(),
      league,
      year: Number(year),
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      status: STATUSES.includes(status) ? status : 'upcoming',
      registrationOpen: !!registrationOpen,
      registrationDeadline: registrationDeadline || null,
    });
    await season.save();
    await season.populate('league');

    return res.status(201).json({ season: season.toPublicJSON() });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 11000) {
      return res.status(400).json({ error: 'A season with this name already exists for this league' });
    }
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid league id' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/seasons/{id}:
 *   patch:
 *     summary: Update a season
 *     tags: [Admin/Seasons]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/:id', async (req, res) => {
  try {
    const season = await Season.findById(req.params.id);
    if (!season) {
      return res.status(404).json({ error: 'Season not found' });
    }

    const {
      name, league, year, startDate, endDate, status, isActive,
      registrationOpen, registrationDeadline,
    } = req.body;

    if (name !== undefined) season.name = name.trim();
    if (league !== undefined) {
      const leagueExists = await League.exists({ _id: league });
      if (!leagueExists) {
        return res.status(400).json({ error: 'Selected league does not exist' });
      }
      season.league = league;
    }
    if (year !== undefined) season.year = Number(year);
    if (startDate !== undefined) season.startDate = startDate || undefined;
    if (endDate !== undefined) season.endDate = endDate || undefined;
    if (status !== undefined && STATUSES.includes(status)) {
      season.status = status;
    }
    if (isActive !== undefined) season.isActive = !!isActive;
    if (registrationOpen !== undefined) season.registrationOpen = !!registrationOpen;
    if (registrationDeadline !== undefined) {
      season.registrationDeadline = registrationDeadline || null;
    }

    await season.save();
    await season.populate('league');

    return res.json({ season: season.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Season not found' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 11000) {
      return res.status(400).json({ error: 'A season with this name already exists for this league' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/seasons/{id}:
 *   delete:
 *     summary: Soft-delete a season (sets isActive=false)
 *     tags: [Admin/Seasons]
 *     security:
 *       - bearerAuth: []
 */
/**
 * @swagger
 * /api/admin/seasons/{id}/candidate-dates:
 *   get:
 *     summary: List candidate game dates published for a season.
 *     tags: [Admin/Seasons]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id/candidate-dates', async (req, res) => {
  try {
    const season = await Season.findById(req.params.id);
    if (!season) return res.status(404).json({ error: 'Season not found' });
    return res.json({ dates: season.candidateDates || [] });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Season not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/seasons/{id}/candidate-dates:
 *   put:
 *     summary: Replace the season's candidate-date list.
 *     tags: [Admin/Seasons]
 *     security:
 *       - bearerAuth: []
 */
router.put('/:id/candidate-dates', async (req, res) => {
  try {
    const season = await Season.findById(req.params.id);
    if (!season) return res.status(404).json({ error: 'Season not found' });
    const incoming = Array.isArray(req.body?.dates) ? req.body.dates : [];
    const normalized = incoming.map(normalizeDate).filter(Boolean);
    season.candidateDates = uniqueSortedDates(normalized);
    await season.save();
    return res.json({ dates: season.candidateDates });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Season not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/seasons/{id}/candidate-dates/auto-saturdays:
 *   post:
 *     summary: Add every Saturday between the season's startDate and endDate
 *       to the candidate-date list (merged with any existing entries).
 *     tags: [Admin/Seasons]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/candidate-dates/auto-saturdays', async (req, res) => {
  try {
    const season = await Season.findById(req.params.id);
    if (!season) return res.status(404).json({ error: 'Season not found' });
    if (!season.startDate || !season.endDate) {
      return res.status(400).json({
        error: 'Season needs both a start date and an end date to auto-fill Saturdays.',
      });
    }
    const start = normalizeDate(season.startDate);
    const end = normalizeDate(season.endDate);
    const saturdays = [];
    const cursor = new Date(start);
    while (cursor <= end) {
      if (cursor.getDay() === 6) saturdays.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    const merged = [...(season.candidateDates || []), ...saturdays];
    season.candidateDates = uniqueSortedDates(merged);
    await season.save();
    return res.json({ dates: season.candidateDates });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Season not found' });
    return res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const season = await Season.findById(req.params.id);
    if (!season) {
      return res.status(404).json({ error: 'Season not found' });
    }
    season.isActive = false;
    await season.save();
    await season.populate('league');
    return res.json({ season: season.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Season not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

export default router;
