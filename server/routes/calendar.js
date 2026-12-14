import express from 'express';
import Game from '../models/Game.js';
import Team from '../models/Team.js';

const router = express.Router();

// CRLF line endings per RFC 5545.
const CRLF = '\r\n';

function pad2(n) {
  return String(n).padStart(2, '0');
}

// Format a Date as a UTC ICS timestamp: 20260425T163000Z.
function icsDate(d) {
  const dt = new Date(d);
  return `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}`
    + `T${pad2(dt.getUTCHours())}${pad2(dt.getUTCMinutes())}${pad2(dt.getUTCSeconds())}Z`;
}

function escapeIcsText(s) {
  if (!s) return '';
  return String(s)
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

// Default game length: 90 minutes. Could be promoted to a Season setting later.
const DEFAULT_DURATION_MIN = 90;

function gameToVEvent(game) {
  const away = game.awayTeam?.name || game.awayTeam?.abbreviation || 'Away';
  const home = game.homeTeam?.name || game.homeTeam?.abbreviation || 'Home';
  const start = new Date(game.date);
  const end = new Date(start.getTime() + DEFAULT_DURATION_MIN * 60 * 1000);
  let summaryPrefix = '';
  if (game.status === 'postponed') summaryPrefix = '[POSTPONED] ';
  else if (game.status === 'cancelled') summaryPrefix = '[CANCELLED] ';
  const summary = `${summaryPrefix}${away} @ ${home}`;
  const location = game.location || '';
  const descParts = [`Carolina Wiffle League — ${away} at ${home}`];
  if (game.status === 'postponed' && game.postponedReason) {
    descParts.push(`Postponed: ${game.postponedReason}`);
  } else if (game.status === 'cancelled' && game.postponedReason) {
    descParts.push(`Cancelled: ${game.postponedReason}`);
  }
  const description = descParts.join('\n');

  return [
    'BEGIN:VEVENT',
    `UID:cwl-game-${game.id}@carolinawiffle`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    location ? `LOCATION:${escapeIcsText(location)}` : null,
    `STATUS:${game.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`,
    'END:VEVENT',
  ].filter(Boolean).join(CRLF);
}

/**
 * @swagger
 * /api/schedule.ics:
 *   get:
 *     summary: League schedule as an iCalendar feed (subscribe in Google/Apple/Outlook).
 *     tags: [Calendar]
 *     parameters:
 *       - in: query
 *         name: team
 *         schema: { type: string }
 *         description: Optional team slug to scope the feed to one team's games.
 */
router.get('/schedule.ics', async (req, res) => {
  try {
    const filter = { isActive: true };
    let scopedTeamName = null;
    if (req.query.team) {
      const team = await Team.findOne({ slug: req.query.team, isActive: true });
      if (team) {
        filter.$or = [{ awayTeam: team.id }, { homeTeam: team.id }];
        scopedTeamName = team.name;
      }
    }
    const games = await Game.find(filter)
      .populate('awayTeam')
      .populate('homeTeam')
      .sort({ date: 1 });

    const calLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Carolina Wiffle League//Schedule//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:${scopedTeamName ? `CWL — ${scopedTeamName}` : 'Carolina Wiffle League'}`,
      'X-WR-TIMEZONE:America/New_York',
      ...games.map(gameToVEvent),
      'END:VCALENDAR',
    ];

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline; filename="cwl-schedule.ics"');
    // Encourage clients to refetch periodically (calendar apps respect this).
    res.setHeader('Cache-Control', 'public, max-age=900');
    res.send(calLines.join(CRLF));
  } catch (error) {
    res.status(500).type('text/plain').send(`Calendar generation failed: ${error.message}`);
  }
});

export default router;
