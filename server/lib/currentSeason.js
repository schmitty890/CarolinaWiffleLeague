import League from '../models/League.js';
import Season from '../models/Season.js';

// Primary-league rule, mirrored from leagues.js: the oldest active
// 'Inaugural'-tier league, falling back to the oldest active league.
async function findPrimaryLeague() {
  const inaugural = await League.findOne({ tier: 'Inaugural', isActive: true }).sort({ createdAt: 1 });
  if (inaugural) return inaugural;
  return League.findOne({ isActive: true }).sort({ createdAt: 1 });
}

// The "current" season of the primary league: its active season when one is
// running, otherwise an upcoming season whose registration window is open
// (preseason signups — teams can form before play starts). Returns the
// Season document, or null when neither exists.
export async function findCurrentSeason() {
  const primaryLeague = await findPrimaryLeague();
  if (!primaryLeague) return null;
  const active = await Season.findOne({
    league: primaryLeague.id,
    isActive: true,
    status: 'active',
  }).sort({ createdAt: -1 });
  if (active) return active;
  return Season.findOne({
    league: primaryLeague.id,
    isActive: true,
    status: 'upcoming',
    registrationOpen: true,
  }).sort({ createdAt: -1 });
}

// Why registration is closed for `season` (a human-readable message), or
// null when signups are allowed. Gates team creation and new join requests;
// deliberately does NOT gate reads, so closed-season teams stay viewable.
export function registrationClosedReason(season) {
  if (!season) return 'No season is open for team registration right now';
  if (season.registrationDeadline && new Date() > new Date(season.registrationDeadline)) {
    const when = new Date(season.registrationDeadline).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    });
    return `Registration for ${season.name} closed on ${when}`;
  }
  return null;
}
