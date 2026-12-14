import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import Avatar from '../components/Avatar';
import { BattingLine, PitchingLine } from '../components/players/StatLines';

import { API_BASE } from '../config';

const THROWS_LABEL = { R: 'Right', L: 'Left' };
const BATS_LABEL = { R: 'Right', L: 'Left', S: 'Switch' };
const POSITIONS_LABEL = { P: 'Pitcher', IF: 'Infield', OF: 'Outfield' };

function positionsText(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return '—';
  return arr.map((v) => POSITIONS_LABEL[v] || v).join(', ');
}

function Players() {
  const [players, setPlayers] = useState([]);
  const [stats, setStats] = useState({ batting: [], pitching: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [playersRes, statsRes] = await Promise.all([
          fetch(`${API_BASE}/api/users`),
          fetch(`${API_BASE}/api/stats/season`),
        ]);
        if (!playersRes.ok) throw new Error('Failed to load players');
        const data = await playersRes.json();
        const statsData = statsRes.ok ? await statsRes.json() : { batting: [], pitching: [] };
        if (!cancelled) {
          setPlayers(data.users || []);
          setStats(statsData);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const statsByPlayer = useMemo(() => {
    const map = new Map();
    (stats.batting || []).forEach((row) => {
      if (row.player?.id) map.set(row.player.id, { ...map.get(row.player.id), batting: row });
    });
    (stats.pitching || []).forEach((row) => {
      if (row.player?.id) map.set(row.player.id, { ...map.get(row.player.id), pitching: row });
    });
    return map;
  }, [stats]);

  const { rostered, freeAgents } = useMemo(() => {
    const r = [];
    const f = [];
    players.forEach((p) => {
      if (p.currentTeam) r.push(p);
      else f.push(p);
    });
    // Sort alphabetically by name (overall rating no longer public).
    const byName = (a, b) => (a.name || '').localeCompare(b.name || '');
    r.sort(byName);
    f.sort(byName);
    return { rostered: r, freeAgents: f };
  }, [players]);

  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-cwl-navy">Players</h1>
        <p className="mt-2 text-gray-600">
          {loading
            ? 'Loading…'
            : `${players.length} registered · ${rostered.length} rostered · ${freeAgents.length} free agents`}
        </p>

        {error && (
          <div className="mt-8 rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
            {error}
          </div>
        )}

        {!loading && !error && players.length === 0 && (
          <p className="mt-8 text-gray-600">
            No registered players yet.
          </p>
        )}

        {!loading && !error && rostered.length > 0 && (
          <section className="mt-8">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
              Rostered
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rostered.map((p) => {
                const s = statsByPlayer.get(p.id) || {};
                return (
                  <PlayerCard
                    key={p.id}
                    player={p}
                    battingRow={s.batting}
                    pitchingRow={s.pitching}
                  />
                );
              })}
            </div>
          </section>
        )}

        {!loading && !error && freeAgents.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
              Free agents
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {freeAgents.map((p) => {
                const s = statsByPlayer.get(p.id) || {};
                return (
                  <PlayerCard
                    key={p.id}
                    player={p}
                    battingRow={s.batting}
                    pitchingRow={s.pitching}
                  />
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function PlayerCard({ player, battingRow, pitchingRow }) {
  const team = player.currentTeam;
  return (
    <Link
      to={`/players/${player.id}`}
      className="block rounded-lg border border-gray-200 overflow-hidden bg-white hover:border-cwl-navy hover:shadow-sm transition-all"
    >
      <div
        className="h-2"
        style={{ backgroundColor: team?.primaryColor || '#E5E7EB' }}
      />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <Avatar user={player} size="md" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-cwl-navy truncate">{player.name}</h3>
              <p className="mt-1 text-xs text-gray-500 flex items-center gap-1.5">
                {team ? (
                  <>
                    <span className="font-mono font-semibold">{team.abbreviation}</span>
                    <span>·</span>
                    <span className="truncate">{team.name}</span>
                  </>
                ) : (
                  <span className="italic">Free agent</span>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {player.jerseyNumber !== null && player.jerseyNumber !== undefined && (
              <span className="font-mono text-lg font-bold text-gray-400">
                #
                {player.jerseyNumber}
              </span>
            )}
            {team?.logoUrl && (
              <img
                src={team.logoUrl.startsWith('http') ? team.logoUrl : `${API_BASE}${team.logoUrl}`}
                alt={`${team.name} logo`}
                className="h-12 w-12 object-contain"
              />
            )}
          </div>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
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
    </Link>
  );
}

PlayerCard.propTypes = {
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
    currentTeam: PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string,
      abbreviation: PropTypes.string,
      primaryColor: PropTypes.string,
      logoUrl: PropTypes.string,
    }),
  }).isRequired,
  battingRow: PropTypes.shape({}),
  pitchingRow: PropTypes.shape({}),
};

PlayerCard.defaultProps = {
  battingRow: null,
  pitchingRow: null,
};

export default Players;
