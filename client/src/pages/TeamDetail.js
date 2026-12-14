import {
  useContext, useEffect, useMemo, useState,
} from 'react';
import { Link, useParams } from 'react-router-dom';
import PropTypes from 'prop-types';
import Avatar from '../components/Avatar';
import { AuthContext } from '../context/AuthContext';
import { BattingLine, PitchingLine } from '../components/players/StatLines';
import { formatPct } from '../components/players/playerStats';

import { API_BASE } from '../config';

const THROWS_LABEL = { R: 'Right', L: 'Left' };
const BATS_LABEL = { R: 'Right', L: 'Left', S: 'Switch' };
const POSITIONS_LABEL = { P: 'Pitcher', IF: 'Infield', OF: 'Outfield' };

function positionsText(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return '—';
  return arr.map((v) => POSITIONS_LABEL[v] || v).join(', ');
}

function RosterCard({
  player, battingRow, pitchingRow, isCaptain,
}) {
  return (
    <Link
      to={`/players/${player.id}`}
      className="block rounded-lg border border-gray-200 bg-white p-4 hover:border-cwl-navy hover:bg-cwl-cream/30 transition-colors"
    >
      <div className="flex items-start gap-3">
        <Avatar user={player} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-cwl-navy truncate">
              {player.name}
              {isCaptain && (
                <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded bg-cwl-navy text-white text-[10px] font-bold uppercase tracking-wider align-middle">
                  Captain
                </span>
              )}
            </h3>
            {player.jerseyNumber !== null && player.jerseyNumber !== undefined && (
              <span className="font-mono text-sm font-bold text-gray-400 shrink-0">
                #
                {player.jerseyNumber}
              </span>
            )}
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            <div>
              <dt className="text-gray-500">Throws</dt>
              <dd className="text-gray-800">{THROWS_LABEL[player.throws] || '—'}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Bats</dt>
              <dd className="text-gray-800">{BATS_LABEL[player.bats] || '—'}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-gray-500">Positions</dt>
              <dd className="text-gray-800">{positionsText(player.positions)}</dd>
            </div>
          </dl>
          <BattingLine row={battingRow} />
          <PitchingLine row={pitchingRow} />
        </div>
      </div>
    </Link>
  );
}

RosterCard.propTypes = {
  player: PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string,
    firstName: PropTypes.string,
    lastName: PropTypes.string,
    avatarUrl: PropTypes.string,
    throws: PropTypes.string,
    bats: PropTypes.string,
    positions: PropTypes.arrayOf(PropTypes.string),
    jerseyNumber: PropTypes.number,
  }).isRequired,
  battingRow: PropTypes.shape({}),
  pitchingRow: PropTypes.shape({}),
  isCaptain: PropTypes.bool,
};

RosterCard.defaultProps = {
  battingRow: null,
  pitchingRow: null,
  isCaptain: false,
};

function TeamDetail() {
  const { slug } = useParams();
  const { user, token } = useContext(AuthContext);
  const [team, setTeam] = useState(null);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ batting: [], pitching: [] });
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingRequest, setPendingRequest] = useState(null);
  const [requesting, setRequesting] = useState(false);
  const [requestError, setRequestError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const [teamRes, usersRes, statsRes, gamesRes] = await Promise.all([
          fetch(`${API_BASE}/api/teams/${slug}`),
          fetch(`${API_BASE}/api/users`),
          fetch(`${API_BASE}/api/stats/season`),
          fetch(`${API_BASE}/api/games`),
        ]);
        if (teamRes.status === 404) {
          throw new Error('Team not found');
        }
        if (!teamRes.ok) throw new Error('Failed to load team');
        if (!usersRes.ok) throw new Error('Failed to load roster');
        const teamData = await teamRes.json();
        const usersData = await usersRes.json();
        const statsData = statsRes.ok ? await statsRes.json() : { batting: [], pitching: [] };
        const gamesData = gamesRes.ok ? await gamesRes.json() : { games: [] };
        if (!cancelled) {
          setTeam(teamData.team);
          setUsers(usersData.users || []);
          setStats(statsData);
          setGames(gamesData.games || []);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [slug]);

  const roster = useMemo(() => {
    if (!team) return [];
    return users.filter((u) => u.currentTeam?.id === team.id);
  }, [users, team]);

  const statsByPlayer = useMemo(() => {
    const map = new Map();
    (stats.batting || []).forEach((row) => {
      if (row.player?.id) {
        map.set(row.player.id, { ...map.get(row.player.id), batting: row });
      }
    });
    (stats.pitching || []).forEach((row) => {
      if (row.player?.id) {
        map.set(row.player.id, { ...map.get(row.player.id), pitching: row });
      }
    });
    return map;
  }, [stats]);

  const teamGames = useMemo(() => {
    if (!team) return [];
    return games.filter((g) => g.homeTeam?.id === team.id || g.awayTeam?.id === team.id);
  }, [games, team]);

  const teamRecord = useMemo(() => {
    if (!team) return null;
    const finals = teamGames
      .filter((g) => g.status === 'final')
      .slice()
      .sort((a, b) => new Date(a.date) - new Date(b.date));
    let w = 0;
    let l = 0;
    let rs = 0;
    let ra = 0;
    const results = [];
    finals.forEach((g) => {
      const isHome = g.homeTeam.id === team.id;
      const ours = isHome ? g.homeScore : g.awayScore;
      const theirs = isHome ? g.awayScore : g.homeScore;
      rs += ours;
      ra += theirs;
      if (ours > theirs) {
        w += 1;
        results.push('W');
      } else if (theirs > ours) {
        l += 1;
        results.push('L');
      }
    });
    let streak = '—';
    if (results.length > 0) {
      const last = results[results.length - 1];
      let count = 1;
      for (let i = results.length - 2; i >= 0; i -= 1) {
        if (results[i] !== last) break;
        count += 1;
      }
      streak = `${last}${count}`;
    }
    const gp = w + l;
    return {
      w,
      l,
      rs,
      ra,
      diff: rs - ra,
      pct: gp === 0 ? 0 : w / gp,
      streak,
      gp,
    };
  }, [teamGames, team]);

  const upcomingGames = useMemo(() => {
    const now = new Date();
    return teamGames
      .filter((g) => g.status === 'scheduled' && new Date(g.date) >= now)
      .slice()
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .slice(0, 5);
  }, [teamGames]);

  const recentGames = useMemo(() => (
    teamGames
      .filter((g) => g.status === 'final')
      .slice()
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5)
  ), [teamGames]);

  // Look up whether the current user has a pending join request for THIS team.
  useEffect(() => {
    if (!token || !team) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/me/join-requests`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        const match = (data.joinRequests || []).find((r) => r.team?.id === team.id);
        if (!cancelled) setPendingRequest(match || null);
      } catch (err) {
        /* non-critical */
      }
    })();
    return () => { cancelled = true; };
  }, [token, team]);

  const handleRequestJoin = async () => {
    setRequesting(true);
    setRequestError('');
    try {
      const res = await fetch(`${API_BASE}/api/teams/${slug}/join-requests`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      setPendingRequest(data.joinRequest || { id: 'pending' });
    } catch (err) {
      setRequestError(err.message);
    } finally {
      setRequesting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-gray-500 text-center">
        Loading team…
      </div>
    );
  }

  if (error || !team) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-cwl-navy">Team not found</h1>
        <p className="mt-2 text-gray-600">
          {error || "That team doesn't exist in the current season."}
        </p>
        <Link
          to="/teams"
          className="mt-6 inline-block bg-cwl-navy hover:bg-[#001f45] text-white font-semibold px-5 py-2.5 rounded-md"
        >
          Back to Teams
        </Link>
      </div>
    );
  }

  const primaryColor = team.primaryColor || '#002D62';

  return (
    <div className="bg-white">
      {/* Hero */}
      <section
        className="text-white"
        style={{ backgroundColor: primaryColor }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <Link
            to="/teams"
            className="inline-block text-xs font-semibold uppercase tracking-wider text-white/80 hover:text-white mb-6"
          >
            &larr; All teams
          </Link>
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <div className="flex-shrink-0 h-32 w-32 rounded-lg bg-white/10 flex items-center justify-center overflow-hidden">
              {team.logoUrl ? (
                <img
                  src={team.logoUrl}
                  alt={`${team.name} logo`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-5xl font-extrabold tracking-widest text-white">
                  {team.abbreviation}
                </span>
              )}
            </div>
            <div className="text-center sm:text-left min-w-0">
              <p className="text-sm font-semibold uppercase tracking-widest text-white/70 font-mono">
                {team.abbreviation}
              </p>
              <h1 className="mt-1 text-4xl sm:text-5xl font-extrabold tracking-tight">
                {team.name}
              </h1>
              {team.captain && (
                <p className="mt-3 text-sm text-white/90">
                  {'Captain: '}
                  <Link
                    to={`/players/${team.captain.id}`}
                    className="font-semibold underline-offset-2 hover:underline"
                  >
                    {team.captain.name || team.captain.email || '—'}
                  </Link>
                </p>
              )}
              {team.season && (
                <p className="mt-1 text-xs text-white/70">
                  {team.season.name}
                  {team.season.league?.name ? ` · ${team.season.league.name}` : ''}
                </p>
              )}
              {team.createdAt && (
                <p className="mt-1 text-xs text-white/70">
                  {`Joined ${new Date(team.createdAt).getFullYear()}`}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Join action area */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {!user && (
          <div className="rounded-md bg-cwl-cream border border-cwl-navy/20 p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-cwl-navy">
              Want to play for
              {' '}
              {team.name}
              ?
            </span>
            <Link
              to={`/register?team=${slug}`}
              className="bg-cwl-red hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-md text-sm"
            >
              Sign up to join
            </Link>
          </div>
        )}
        {user && user.currentTeam?.id === team.id && (
          <div className="rounded-md bg-green-50 border border-green-200 p-3 text-sm text-green-800 inline-block">
            You&rsquo;re on this team ✓
          </div>
        )}
        {user && !user.currentTeam && pendingRequest && (
          <div className="rounded-md bg-yellow-50 border border-yellow-200 p-3 text-sm text-yellow-900 inline-block">
            Request pending — the captain has been notified.
          </div>
        )}
        {user && !user.currentTeam && !pendingRequest && (
          <div className="rounded-md bg-cwl-cream border border-cwl-navy/20 p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-cwl-navy">
              Want to play for
              {' '}
              {team.name}
              ? Send a request and the captain will review.
            </span>
            <button
              type="button"
              onClick={handleRequestJoin}
              disabled={requesting}
              className="bg-cwl-red hover:bg-red-700 disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-md text-sm"
            >
              {requesting ? 'Sending…' : 'Request to join'}
            </button>
          </div>
        )}
        {requestError && (
          <p className="mt-2 text-xs text-cwl-red">{requestError}</p>
        )}
      </section>

      {/* Roster */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-2xl font-extrabold text-cwl-navy">Roster</h2>
          <span className="text-sm text-gray-500">
            {roster.length}
            {' '}
            {roster.length === 1 ? 'player' : 'players'}
          </span>
        </div>

        {roster.length === 0 ? (
          <p className="mt-6 text-gray-600">
            No players rostered yet. The commissioner assigns players to teams from the admin panel.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {roster.map((p) => {
              const s = statsByPlayer.get(p.id) || {};
              return (
                <RosterCard
                  key={p.id}
                  player={p}
                  battingRow={s.batting}
                  pitchingRow={s.pitching}
                  isCaptain={!!team.captain && team.captain.id === p.id}
                />
              );
            })}
          </div>
        )}
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <h2 className="text-2xl font-extrabold text-cwl-navy">Record &amp; schedule</h2>

        {teamRecord && teamRecord.gp > 0 ? (
          <div className="mt-4 grid grid-cols-3 sm:grid-cols-6 gap-3 text-center">
            <StatBox label="W-L" value={`${teamRecord.w}-${teamRecord.l}`} />
            <StatBox label="PCT" value={formatPct(teamRecord.pct)} />
            <StatBox label="RS" value={teamRecord.rs} />
            <StatBox label="RA" value={teamRecord.ra} />
            <StatBox
              label="DIFF"
              value={teamRecord.diff > 0 ? `+${teamRecord.diff}` : teamRecord.diff}
              valueClass={
                // eslint-disable-next-line no-nested-ternary
                teamRecord.diff > 0 ? 'text-green-700' : teamRecord.diff < 0 ? 'text-cwl-red' : 'text-cwl-navy'
              }
            />
            <StatBox
              label="STRK"
              value={teamRecord.streak}
              valueClass={teamRecord.streak.startsWith('W') ? 'text-green-700' : 'text-cwl-red'}
            />
          </div>
        ) : (
          <p className="mt-2 text-sm text-gray-500">
            No finished games yet this season.
          </p>
        )}

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-3">Upcoming</h3>
            {upcomingGames.length > 0 ? (
              <ul className="divide-y divide-gray-200 border border-gray-200 rounded-md overflow-hidden">
                {upcomingGames.map((g) => (
                  <GameRow key={g.id} game={g} team={team} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">No upcoming games scheduled.</p>
            )}
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-3">Recent</h3>
            {recentGames.length > 0 ? (
              <ul className="divide-y divide-gray-200 border border-gray-200 rounded-md overflow-hidden">
                {recentGames.map((g) => (
                  <GameRow key={g.id} game={g} team={team} showResult />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">No games played yet.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function StatBox({ label, value, valueClass }) {
  return (
    <div className="rounded-md bg-gray-50 border border-gray-200 py-3">
      <div className="text-xs font-bold uppercase tracking-wider text-gray-500">
        {label}
      </div>
      <div className={`mt-1 font-mono text-lg font-bold ${valueClass}`}>
        {value}
      </div>
    </div>
  );
}

StatBox.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  valueClass: PropTypes.string,
};

StatBox.defaultProps = {
  valueClass: 'text-cwl-navy',
};

function GameRow({ game, team, showResult }) {
  const isHome = game.homeTeam?.id === team.id;
  const opp = isHome ? game.awayTeam : game.homeTeam;
  const prefix = isHome ? 'vs' : '@';
  const d = new Date(game.date);
  const dateLabel = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  let resultBadge = null;
  if (showResult && game.homeScore !== undefined && game.awayScore !== undefined) {
    const ours = isHome ? game.homeScore : game.awayScore;
    const theirs = isHome ? game.awayScore : game.homeScore;
    const won = ours > theirs;
    resultBadge = (
      <span className={`font-mono text-sm font-bold ${won ? 'text-green-700' : 'text-cwl-red'}`}>
        {`${won ? 'W' : 'L'} ${ours}-${theirs}`}
      </span>
    );
  }

  return (
    <li>
      <Link
        to={`/games/${game.id}`}
        className="flex items-center justify-between px-4 py-3 hover:bg-gray-50"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-sm font-semibold text-gray-700 shrink-0">{dateLabel}</span>
          <span className="text-sm text-gray-600 truncate">
            {`${prefix} ${opp?.name || opp?.abbreviation || 'TBD'}`}
          </span>
        </div>
        {resultBadge}
      </Link>
    </li>
  );
}

GameRow.propTypes = {
  game: PropTypes.shape({
    id: PropTypes.string,
    date: PropTypes.string,
    status: PropTypes.string,
    homeTeam: PropTypes.shape({
      id: PropTypes.string,
      abbreviation: PropTypes.string,
      name: PropTypes.string,
    }),
    awayTeam: PropTypes.shape({
      id: PropTypes.string,
      abbreviation: PropTypes.string,
      name: PropTypes.string,
    }),
    homeScore: PropTypes.number,
    awayScore: PropTypes.number,
  }).isRequired,
  team: PropTypes.shape({ id: PropTypes.string }).isRequired,
  showResult: PropTypes.bool,
};

GameRow.defaultProps = {
  showResult: false,
};

export default TeamDetail;
