import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ComingSoon from '../components/ComingSoon';
import { formatPct } from '../components/players/playerStats';

import { API_BASE } from '../config';

function computeStandings(teams, games) {
  const rows = teams.map((t) => ({
    team: t,
    w: 0,
    l: 0,
    rs: 0,
    ra: 0,
    homeW: 0,
    homeL: 0,
    awayW: 0,
    awayL: 0,
    results: [], // chronological 'W' / 'L' string sequence for this team
    nextGame: null,
  }));
  const indexById = new Map();
  rows.forEach((row, i) => indexById.set(row.team.id, i));

  // Walk finals chronologically so `results` is in order (drives L10 + STRK).
  const finals = games
    .filter((g) => g.status === 'final')
    .slice()
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  finals.forEach((g) => {
    const awayIdx = indexById.get(g.awayTeam?.id);
    const homeIdx = indexById.get(g.homeTeam?.id);
    if (awayIdx === undefined || homeIdx === undefined) return;
    const away = rows[awayIdx];
    const home = rows[homeIdx];
    away.rs += g.awayScore;
    away.ra += g.homeScore;
    home.rs += g.homeScore;
    home.ra += g.awayScore;
    if (g.awayScore > g.homeScore) {
      away.w += 1; away.awayW += 1; away.results.push('W');
      home.l += 1; home.homeL += 1; home.results.push('L');
    } else if (g.homeScore > g.awayScore) {
      home.w += 1; home.homeW += 1; home.results.push('W');
      away.l += 1; away.awayL += 1; away.results.push('L');
    } // ties (shouldn't happen under our end-conditions) credit neither.
  });

  // Each team's earliest upcoming scheduled game.
  const now = new Date();
  const upcoming = games
    .filter((g) => g.status === 'scheduled' && new Date(g.date) >= now)
    .slice()
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  upcoming.forEach((g) => {
    const awayIdx = indexById.get(g.awayTeam?.id);
    const homeIdx = indexById.get(g.homeTeam?.id);
    if (awayIdx !== undefined && !rows[awayIdx].nextGame) {
      rows[awayIdx].nextGame = { game: g, side: 'away', opp: g.homeTeam };
    }
    if (homeIdx !== undefined && !rows[homeIdx].nextGame) {
      rows[homeIdx].nextGame = { game: g, side: 'home', opp: g.awayTeam };
    }
  });

  const enriched = rows.map((row) => {
    const gp = row.w + row.l;
    const last10 = row.results.slice(-10);
    const last10W = last10.filter((r) => r === 'W').length;
    const last10L = last10.length - last10W;
    let streak = '—';
    if (row.results.length > 0) {
      const lastResult = row.results[row.results.length - 1];
      let count = 1;
      for (let i = row.results.length - 2; i >= 0; i -= 1) {
        if (row.results[i] !== lastResult) break;
        count += 1;
      }
      streak = `${lastResult}${count}`;
    }
    return {
      ...row,
      pct: gp === 0 ? 0 : row.w / gp,
      diff: row.rs - row.ra,
      last10: row.results.length > 0 ? `${last10W}-${last10L}` : '—',
      streak,
      homeRec: (row.homeW + row.homeL) > 0 ? `${row.homeW}-${row.homeL}` : '—',
      awayRec: (row.awayW + row.awayL) > 0 ? `${row.awayW}-${row.awayL}` : '—',
    };
  });

  enriched.sort((a, b) => {
    if (b.w !== a.w) return b.w - a.w;
    if (b.pct !== a.pct) return b.pct - a.pct;
    return b.diff - a.diff;
  });

  // GB is relative to the sort-winner (top row).
  const leader = enriched[0];
  return enriched.map((r, i) => {
    if (!leader || i === 0) return { ...r, gb: '—' };
    const gbNum = ((leader.w - r.w) + (r.l - leader.l)) / 2;
    return { ...r, gb: gbNum === 0 ? '0.0' : gbNum.toFixed(1) };
  });
}

function nextGameText(ng) {
  if (!ng) return '—';
  const d = new Date(ng.game.date);
  const date = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const prefix = ng.side === 'home' ? 'vs' : '@';
  const opp = ng.opp?.abbreviation || ng.opp?.name || 'TBD';
  return `${date} ${prefix} ${opp}`;
}

function streakClasses(streak) {
  if (streak.startsWith('W')) return 'text-green-700';
  if (streak.startsWith('L')) return 'text-cwl-red';
  return 'text-gray-400';
}

function diffClasses(diff) {
  if (diff > 0) return 'text-green-700';
  if (diff < 0) return 'text-cwl-red';
  return 'text-gray-500';
}

function Standings() {
  const [teams, setTeams] = useState([]);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [teamsRes, gamesRes] = await Promise.all([
          fetch(`${API_BASE}/api/teams`),
          fetch(`${API_BASE}/api/games`),
        ]);
        if (!teamsRes.ok) throw new Error('Failed to load teams');
        if (!gamesRes.ok) throw new Error('Failed to load games');
        const teamsData = await teamsRes.json();
        const gamesData = await gamesRes.json();
        if (!cancelled) {
          setTeams(teamsData.teams || []);
          setGames(gamesData.games || []);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const standings = useMemo(() => computeStandings(teams, games), [teams, games]);
  const seasonLine = useMemo(() => {
    const s = teams[0]?.season;
    if (!s) return '';
    const leagueName = s.league?.name;
    return leagueName ? `${s.name} · ${leagueName}` : s.name;
  }, [teams]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-gray-500 text-center">
        Loading standings…
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16">
        <div className="rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
          {error}
        </div>
      </div>
    );
  }

  if (teams.length === 0) {
    return (
      <ComingSoon
        title="Standings"
        subtitle="Team records, winning percentage, and run differential."
        blurb="Standings populate once teams exist and games are marked Final."
      />
    );
  }

  const totalFinalGames = games.length;
  const gp = standings.reduce((acc, r) => acc + r.w + r.l, 0) / 2;

  return (
    <div className="bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-cwl-navy">Standings</h1>
        {seasonLine && <p className="mt-2 text-gray-600">{seasonLine}</p>}

        {totalFinalGames === 0 && (
          <p className="mt-4 text-sm text-gray-500">
            No games played yet — check the&nbsp;
            <Link to="/schedule" className="text-cwl-navy hover:underline font-semibold">
              Schedule
            </Link>
            &nbsp;for upcoming matchups.
          </p>
        )}

        <div className="mt-6 overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-gray-700">#</th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700">Team</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">W</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">L</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">PCT</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">GB</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">L10</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">STRK</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">RS</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">RA</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">DIFF</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">HOME</th>
                <th className="px-3 py-2 text-right font-semibold text-gray-700">AWAY</th>
                <th className="px-3 py-2 text-left font-semibold text-gray-700 whitespace-nowrap">NEXT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {standings.map((row, i) => (
                <tr key={row.team.id} className={i === 0 && totalFinalGames > 0 ? 'bg-amber-50' : ''}>
                  <td className="px-3 py-2 font-bold text-gray-700">{i + 1}</td>
                  <td className="px-3 py-2">
                    <Link
                      to={`/teams/${row.team.slug}`}
                      className="inline-flex items-center gap-2 font-medium text-cwl-navy hover:underline"
                    >
                      {row.team.logoUrl ? (
                        <img
                          src={row.team.logoUrl.startsWith('http') ? row.team.logoUrl : `${API_BASE}${row.team.logoUrl}`}
                          alt={`${row.team.name} logo`}
                          className="h-5 w-5 rounded-sm object-contain"
                        />
                      ) : (
                        <span
                          className="inline-block h-5 w-5 rounded-sm border border-gray-200"
                          style={{ backgroundColor: row.team.primaryColor || '#002D62' }}
                        />
                      )}
                      <span className="font-mono text-xs text-gray-500">{row.team.abbreviation}</span>
                      {row.team.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-right font-mono">{row.w}</td>
                  <td className="px-3 py-2 text-right font-mono">{row.l}</td>
                  <td className="px-3 py-2 text-right font-mono">{formatPct(row.pct)}</td>
                  <td className="px-3 py-2 text-right font-mono text-gray-600">{row.gb}</td>
                  <td className="px-3 py-2 text-right font-mono text-gray-700">{row.last10}</td>
                  <td className={`px-3 py-2 text-right font-mono font-bold ${streakClasses(row.streak)}`}>
                    {row.streak}
                  </td>
                  <td className="px-3 py-2 text-right font-mono">{row.rs}</td>
                  <td className="px-3 py-2 text-right font-mono">{row.ra}</td>
                  <td className={`px-3 py-2 text-right font-mono ${diffClasses(row.diff)}`}>
                    {row.diff > 0 ? `+${row.diff}` : row.diff}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-gray-700">{row.homeRec}</td>
                  <td className="px-3 py-2 text-right font-mono text-gray-700">{row.awayRec}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {row.nextGame ? (
                      <Link
                        to={`/games/${row.nextGame.game.id}`}
                        className="text-cwl-navy hover:underline text-xs"
                      >
                        {nextGameText(row.nextGame)}
                      </Link>
                    ) : (
                      <span className="text-gray-400 text-xs">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalFinalGames > 0 && (
          <p className="mt-4 text-xs text-gray-500">
            {gp}
            {' '}
            {gp === 1 ? 'game' : 'games'}
            {' '}
            played. Ties broken by winning percentage, then run differential.
          </p>
        )}

        <Legend />
      </div>
    </div>
  );
}

const LEGEND = [
  ['W', 'Wins'],
  ['L', 'Losses'],
  ['PCT', 'Winning percentage (W ÷ games played)'],
  ['GB', 'Games back of first place'],
  ['L10', 'Record over the last 10 games'],
  ['STRK', 'Current win (W) or loss (L) streak'],
  ['RS', 'Runs scored (offense)'],
  ['RA', 'Runs allowed (defense)'],
  ['DIFF', 'Run differential (RS − RA)'],
  ['HOME', 'Record in home games'],
  ['AWAY', 'Record in away games'],
  ['NEXT', 'Next scheduled game (vs = home, @ = away)'],
];

function Legend() {
  return (
    <section className="mt-10 pt-6 border-t border-gray-200">
      <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-3">Legend</h2>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 text-xs text-gray-700">
        {LEGEND.map(([abbr, meaning]) => (
          <div key={abbr} className="flex gap-2">
            <dt className="font-mono font-bold w-14">{abbr}</dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default Standings;
