import express from 'express';
import Team from '../../models/Team.js';
import Season from '../../models/Season.js';
import User from '../../models/User.js';
import Game from '../../models/Game.js';
import JoinRequest from '../../models/JoinRequest.js';
import { auth, requireAdmin } from '../../middleware/auth.js';

const router = express.Router();

router.use(auth, requireAdmin);

/**
 * @swagger
 * /api/admin/teams:
 *   get:
 *     summary: List all teams (admin only)
 *     tags: [Admin/Teams]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.includeInactive !== 'true') {
      filter.isActive = true;
    }
    if (req.query.seasonId) {
      filter.season = req.query.seasonId;
    }
    const teams = await Team.find(filter)
      .populate({ path: 'season', populate: { path: 'league' } })
      .populate('captain')
      .sort({ name: 1 });
    res.json({ teams: teams.map((t) => t.toPublicJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/teams/{id}:
 *   get:
 *     summary: Get a single team
 *     tags: [Admin/Teams]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id', async (req, res) => {
  try {
    const team = await Team.findById(req.params.id)
      .populate({ path: 'season', populate: { path: 'league' } })
      .populate('captain');
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    return res.json({ team: team.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Team not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/teams:
 *   post:
 *     summary: Create a new team
 *     tags: [Admin/Teams]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', async (req, res) => {
  try {
    const {
      name, slug, abbreviation, season,
      primaryColor, secondaryColor, logoUrl,
      captain, entryFeePaid, entryFeeAmount,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Team name is required' });
    }
    if (!abbreviation || !abbreviation.trim()) {
      return res.status(400).json({ error: 'Abbreviation is required' });
    }
    if (!season) {
      return res.status(400).json({ error: 'Season is required' });
    }

    const seasonExists = await Season.exists({ _id: season });
    if (!seasonExists) {
      return res.status(400).json({ error: 'Selected season does not exist' });
    }

    if (captain) {
      const captainExists = await User.exists({ _id: captain });
      if (!captainExists) {
        return res.status(400).json({ error: 'Selected captain does not exist' });
      }
    }

    const team = new Team({
      name: name.trim(),
      slug: slug ? slug.trim() : '',
      abbreviation: abbreviation.trim(),
      season,
      primaryColor: primaryColor || undefined,
      secondaryColor: secondaryColor || undefined,
      logoUrl: logoUrl || '',
      captain: captain || null,
      entryFeePaid: !!entryFeePaid,
      entryFeeAmount: entryFeeAmount !== undefined && entryFeeAmount !== ''
        ? Number(entryFeeAmount)
        : undefined,
    });
    await team.save();
    await team.populate({ path: 'season', populate: { path: 'league' } });
    await team.populate('captain');

    return res.status(201).json({ team: team.toPublicJSON() });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 11000) {
      return res.status(400).json({ error: 'A team with this slug already exists in this season' });
    }
    if (error.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid id in request' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/teams/{id}:
 *   patch:
 *     summary: Update a team
 *     tags: [Admin/Teams]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/:id', async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    const {
      name, slug, abbreviation, season,
      primaryColor, secondaryColor, logoUrl, isActive, isApproved,
      captain, entryFeePaid, entryFeeAmount,
    } = req.body;

    if (name !== undefined) team.name = name.trim();
    if (slug !== undefined) team.slug = slug.trim();
    if (abbreviation !== undefined) team.abbreviation = abbreviation.trim();
    if (season !== undefined) {
      const seasonExists = await Season.exists({ _id: season });
      if (!seasonExists) {
        return res.status(400).json({ error: 'Selected season does not exist' });
      }
      team.season = season;
    }
    if (primaryColor !== undefined) team.primaryColor = primaryColor;
    if (secondaryColor !== undefined) team.secondaryColor = secondaryColor;
    if (logoUrl !== undefined) team.logoUrl = logoUrl;
    if (isActive !== undefined) {
      const next = !!isActive;
      // Stamp deactivation / clear on reactivation so the UI can surface
      // when the team's status changed.
      if (team.isActive && !next) team.deactivatedAt = new Date();
      if (!team.isActive && next) team.deactivatedAt = null;
      team.isActive = next;
    }
    if (isApproved !== undefined) team.isApproved = isApproved;
    if (captain !== undefined) {
      if (captain === '' || captain === null) {
        team.captain = null;
      } else {
        const captainExists = await User.exists({ _id: captain });
        if (!captainExists) {
          return res.status(400).json({ error: 'Selected captain does not exist' });
        }
        team.captain = captain;
      }
    }
    if (entryFeePaid !== undefined) team.entryFeePaid = !!entryFeePaid;
    if (entryFeeAmount !== undefined && entryFeeAmount !== '') {
      const n = Number(entryFeeAmount);
      if (Number.isNaN(n) || n < 0) {
        return res.status(400).json({ error: 'Entry fee must be a non-negative number' });
      }
      team.entryFeeAmount = n;
    }

    await team.save();
    await team.populate({ path: 'season', populate: { path: 'league' } });
    await team.populate('captain');

    return res.json({ team: team.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Team not found' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 11000) {
      return res.status(400).json({ error: 'A team with this slug already exists in this season' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/teams/{id}:
 *   delete:
 *     summary: Soft-delete a team (sets isActive=false)
 *     tags: [Admin/Teams]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    team.isActive = false;
    team.deactivatedAt = new Date();
    await team.save();
    await team.populate({ path: 'season', populate: { path: 'league' } });
    await team.populate('captain');
    return res.json({ team: team.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Team not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/teams/{id}/permanent:
 *   delete:
 *     summary: Hard-delete a deactivated team + clean up related refs
 *     tags: [Admin/Teams]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id/permanent', async (req, res) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    if (team.isActive) {
      return res.status(400).json({ error: 'Deactivate the team before permanently deleting it' });
    }

    // Block if the team participated in any game — preserves historical
    // stats integrity. Deactivate is the right tool for historical teams.
    const gameCount = await Game.countDocuments({
      $or: [{ homeTeam: team.id }, { awayTeam: team.id }],
    });
    if (gameCount > 0) {
      return res.status(400).json({
        error: `Cannot permanently delete — ${gameCount} game${gameCount === 1 ? '' : 's'} reference this team. Delete those games first, or keep the team deactivated.`,
      });
    }

    // Cleanup dangling references on related docs.
    await User.updateMany(
      { currentTeam: team.id },
      { $set: { currentTeam: null } },
    );
    await JoinRequest.deleteMany({ team: team.id });

    await team.deleteOne();
    return res.json({ deleted: true, id: team.id });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Team not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

export default router;
