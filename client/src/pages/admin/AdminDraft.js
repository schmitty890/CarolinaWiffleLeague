import {
  useCallback, useContext, useEffect, useMemo, useState,
} from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import { AuthContext } from '../../context/AuthContext';
import Avatar from '../../components/Avatar';

import { API_BASE } from '../../config';

function playerLine(p) {
  const bits = [];
  if (p.throws) bits.push(`Throws ${p.throws}`);
  if (p.bats) bits.push(`Bats ${p.bats}`);
  if (Array.isArray(p.positions) && p.positions.length) bits.push(p.positions.join(', '));
  return bits.join(' · ');
}

function AssignRow({ player, teams, onAssign }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white border border-gray-200 rounded-md">
      <Link to={`/players/${player.id}`} className="flex items-center gap-3 min-w-0 -m-1 p-1 rounded hover:bg-gray-50">
        <Avatar user={player} size="sm" />
        <div className="min-w-0">
          <div className="font-semibold text-cwl-navy text-sm hover:underline">
            {player.name || player.email}
          </div>
          <div className="text-xs text-gray-500">{playerLine(player) || 'No scouting report yet'}</div>
        </div>
      </Link>
      <select
        aria-label={`Assign ${player.name || player.email} to a team`}
        className="px-2 py-1.5 bg-white border border-gray-300 rounded-md text-xs font-semibold text-gray-700"
        value=""
        onChange={(e) => e.target.value && onAssign(player, e.target.value)}
      >
        <option value="">Assign to…</option>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>{t.name}</option>
        ))}
      </select>
    </li>
  );
}

AssignRow.propTypes = {
  player: PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string,
    email: PropTypes.string,
    throws: PropTypes.string,
    bats: PropTypes.string,
    positions: PropTypes.arrayOf(PropTypes.string),
  }).isRequired,
  teams: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string,
  })).isRequired,
  onAssign: PropTypes.func.isRequired,
};

function AdminDraft() {
  const { token } = useContext(AuthContext);
  const [players, setPlayers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showUnflagged, setShowUnflagged] = useState(false);
  const [expandedTeam, setExpandedTeam] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [pRes, tRes] = await Promise.all([
        fetch(`${API_BASE}/api/admin/players`, { headers }),
        fetch(`${API_BASE}/api/admin/teams`, { headers }),
      ]);
      if (!pRes.ok || !tRes.ok) throw new Error('Failed to load draft board');
      const pData = await pRes.json();
      const tData = await tRes.json();
      setPlayers(pData.players || []);
      setTeams(tData.teams || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const q = search.trim().toLowerCase();
  const matches = (p) => !q || (p.name || p.email || '').toLowerCase().includes(q);
  const teamless = players.filter((p) => !p.currentTeam);
  const freeAgents = teamless.filter((p) => p.lookingForTeam && matches(p));
  const unflagged = teamless.filter((p) => !p.lookingForTeam && matches(p));
  const rosterByTeam = useMemo(() => {
    const map = {};
    players.forEach((p) => {
      const teamId = p.currentTeam?.id;
      if (!teamId) return;
      if (!map[teamId]) map[teamId] = [];
      map[teamId].push(p);
    });
    return map;
  }, [players]);

  const setTeamFor = async (player, teamId, confirmText) => {
    // eslint-disable-next-line no-alert
    if (confirmText && !window.confirm(confirmText)) return;
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/players/${player.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ currentTeam: teamId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Assignment failed');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const assign = (player, teamId) => {
    const team = teams.find((t) => t.id === teamId);
    setTeamFor(
      player,
      teamId,
      `Put ${player.name || player.email} on ${team?.name || 'that team'}? They'll be emailed — no acceptance step.`,
    );
  };

  return (
    <div>
      <h1 className="text-3xl font-bold text-cwl-navy">Draft board</h1>
      <p className="mt-2 text-gray-600">
        Place free agents on teams. Assignments are final (the player is
        emailed), and any pending invites they had are cleared automatically.
      </p>

      {error && (
        <div className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</div>
      )}
      {loading && <p className="mt-6 text-sm text-gray-500">Loading…</p>}

      {!loading && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Free agents */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
              {`Free agents (${freeAgents.length})`}
            </h2>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name…"
              className="w-full mb-3 px-3 py-2 bg-white border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-cwl-navy"
            />
            {freeAgents.length === 0 ? (
              <p className="text-sm text-gray-500 italic">
                No free agents right now. Players appear here when they check
                &ldquo;I&rsquo;m looking for a team&rdquo; on their profile.
              </p>
            ) : (
              <ul className="space-y-2">
                {freeAgents.map((p) => (
                  <AssignRow key={p.id} player={p} teams={teams} onAssign={assign} />
                ))}
              </ul>
            )}

            <button
              type="button"
              onClick={() => setShowUnflagged((v) => !v)}
              className="mt-5 text-xs font-bold uppercase tracking-wider text-cwl-navy hover:underline"
            >
              {`${showUnflagged ? '▴' : '▾'} Registered but not flagged (${unflagged.length})`}
            </button>
            {showUnflagged && (
              unflagged.length === 0 ? (
                <p className="mt-2 text-sm text-gray-500 italic">Everyone teamless has flagged themselves.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {unflagged.map((p) => (
                    <AssignRow key={p.id} player={p} teams={teams} onAssign={assign} />
                  ))}
                </ul>
              )
            )}
          </div>

          {/* Teams */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
              {`Teams (${teams.length})`}
            </h2>
            {teams.length === 0 ? (
              <p className="text-sm text-gray-500 italic">No teams yet.</p>
            ) : (
              <ul className="space-y-2">
                {teams.map((t) => {
                  const roster = rosterByTeam[t.id] || [];
                  const expanded = expandedTeam === t.id;
                  return (
                    <li key={t.id} className="bg-white border border-gray-200 rounded-md">
                      <button
                        type="button"
                        onClick={() => setExpandedTeam(expanded ? '' : t.id)}
                        className="w-full flex items-center justify-between gap-3 p-3 text-left"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span
                            className="h-8 w-8 rounded-md flex items-center justify-center text-white font-bold text-[10px] flex-shrink-0"
                            style={{ backgroundColor: t.primaryColor || '#002D62' }}
                          >
                            {t.abbreviation}
                          </span>
                          <span className="font-semibold text-cwl-navy text-sm truncate">{t.name}</span>
                        </span>
                        <span className="text-xs font-mono text-gray-600 whitespace-nowrap">
                          {`${roster.length} player${roster.length === 1 ? '' : 's'} ${expanded ? '▴' : '▾'}`}
                        </span>
                      </button>
                      {expanded && (
                        <ul className="border-t border-gray-100 p-3 space-y-1">
                          {roster.length === 0 && (
                            <li className="text-xs text-gray-500 italic">Empty roster.</li>
                          )}
                          {roster.map((p) => (
                            <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                              <span className="text-gray-800">{p.name || p.email}</span>
                              <button
                                type="button"
                                onClick={() => setTeamFor(p, '', `Remove ${p.name || p.email} from ${t.name}? They'll go back to the pool.`)}
                                className="text-cwl-red hover:underline text-xs font-semibold"
                              >
                                Remove
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDraft;
