import express from 'express';
import User from '../../models/User.js';
import Team from '../../models/Team.js';
import { auth, requireAdmin } from '../../middleware/auth.js';

const router = express.Router();

router.use(auth, requireAdmin);

const DAY_MS = 24 * 60 * 60 * 1000;

function isoDay(d) {
  return new Date(d).toISOString().slice(0, 10);
}

/**
 * @swagger
 * /api/admin/stats:
 *   get:
 *     summary: Aggregate dashboard stats (admin only)
 *     tags: [Admin/Stats]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', async (req, res) => {
  try {
    const now = Date.now();
    const weekAgo = new Date(now - 7 * DAY_MS);
    const monthAgo = new Date(now - 30 * DAY_MS);

    const [
      totalActive, totalInactive, adminCount,
      newThisWeek, newThisMonth,
      rostered, freeAgents,
      signupsRaw, recentRaw, teams,
    ] = await Promise.all([
      User.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ isActive: true, role: 'admin' }),
      User.countDocuments({ isActive: true, createdAt: { $gte: weekAgo } }),
      User.countDocuments({ isActive: true, createdAt: { $gte: monthAgo } }),
      User.countDocuments({ isActive: true, currentTeam: { $ne: null } }),
      User.countDocuments({ isActive: true, currentTeam: null }),
      User.find({ createdAt: { $gte: monthAgo } })
        .select('createdAt')
        .lean(),
      User.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('currentTeam'),
      Team.find({ isActive: true }),
    ]);

    // Build a 30-day signup series, zero-filled
    const signupsByDay = {};
    for (let i = 0; i < 30; i += 1) {
      const d = new Date(monthAgo.getTime() + i * DAY_MS);
      signupsByDay[isoDay(d)] = 0;
    }
    signupsRaw.forEach((u) => {
      const key = isoDay(u.createdAt);
      if (key in signupsByDay) signupsByDay[key] += 1;
    });
    const signupsLast30Days = Object.keys(signupsByDay)
      .sort()
      .map((date) => ({ date, count: signupsByDay[date] }));

    // Per-team active-player count
    const byTeam = await Promise.all(teams.map(async (t) => {
      const count = await User.countDocuments({ isActive: true, currentTeam: t.id });
      return {
        teamId: t.id,
        name: t.name,
        abbreviation: t.abbreviation,
        primaryColor: t.primaryColor,
        count,
      };
    }));
    byTeam.sort((a, b) => b.count - a.count);

    const recentSignups = recentRaw.map((u) => u.toPublicJSON());

    return res.json({
      players: {
        total: totalActive,
        inactive: totalInactive,
        admins: adminCount,
        newThisWeek,
        newThisMonth,
      },
      signupsLast30Days,
      recentSignups,
      teams: {
        rostered,
        freeAgents,
        byTeam,
      },
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
