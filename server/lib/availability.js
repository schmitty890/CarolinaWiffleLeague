// Helpers shared across availability routes.
//
// The availability model: the commissioner publishes a list of candidate dates
// on each Season; each player marks their own yes/no per date in
// PlayerAvailability. The captain's tally and the public team-availability
// signal are both *derived* from those responses.
//
// Default rule: a Saturday with no explicit response is treated as "yes"
// (silence ≈ I'm in for Saturdays). Any other day with no response is
// treated as "no" (silence ≈ I'm out unless I opt in).

export function normalizeDate(input) {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

export function isSaturday(date) {
  return new Date(date).getDay() === 6;
}

export function uniqueSortedDates(dates) {
  const seen = new Set();
  const out = [];
  dates.forEach((d) => {
    if (!d) return;
    const ts = d.getTime();
    if (!seen.has(ts)) {
      seen.add(ts);
      out.push(d);
    }
  });
  return out.sort((a, b) => a.getTime() - b.getTime());
}

// Compute per-date tally for a roster.
//   rosterIds: array of User._id (string or ObjectId)
//   candidateDates: array of Date (already normalized)
//   responses: array of PlayerAvailability docs ({ player, date, available })
// Returns: [{ date, yes, no, silent, responses: [{ playerId, available }] }]
//   `available` is true | false | null (null = no row exists for that player+date)
export function computeTally(rosterIds, candidateDates, responses) {
  const responseByKey = new Map();
  responses.forEach((r) => {
    const day = normalizeDate(r.date);
    if (!day) return;
    responseByKey.set(`${String(r.player)}|${day.getTime()}`, r.available);
  });
  return candidateDates.map((rawDate) => {
    const date = normalizeDate(rawDate);
    const playerResponses = rosterIds.map((id) => {
      const key = `${String(id)}|${date.getTime()}`;
      const available = responseByKey.has(key) ? responseByKey.get(key) : null;
      return { playerId: String(id), available };
    });
    const yes = playerResponses.filter((r) => r.available === true).length;
    const no = playerResponses.filter((r) => r.available === false).length;
    const silent = playerResponses.filter((r) => r.available === null).length;
    return {
      date, yes, no, silent, responses: playerResponses,
    };
  });
}

// A team can play a date when at least 3 players are effectively available.
// Saturday: yes + silent (silence implies yes). Other days: yes only.
export function deriveTeamAvailableDates(rosterIds, candidateDates, responses) {
  const tally = computeTally(rosterIds, candidateDates, responses);
  return tally
    .filter((row) => {
      const effectiveYes = isSaturday(row.date) ? row.yes + row.silent : row.yes;
      return effectiveYes >= 3;
    })
    .map((row) => row.date);
}
