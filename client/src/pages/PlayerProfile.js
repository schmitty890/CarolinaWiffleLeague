import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PropTypes from 'prop-types';
import Avatar from '../components/Avatar';
import NewsAvatar from '../components/news/NewsAvatar';
import { avg, ip, era } from '../components/players/playerStats';

import { API_BASE } from '../config';

function Chip({ children }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-bold uppercase tracking-wider">
      {children}
    </span>
  );
}

Chip.propTypes = {
  children: PropTypes.node.isRequired,
};

function StatRow({ columns, row }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-xs">
        <thead className="bg-gray-50">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className="px-2 py-1 text-right font-semibold text-gray-700">{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {columns.map((c) => (
              <td key={c.key} className="px-2 py-1 text-right font-mono tabular-nums">
                {row[c.key]}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

StatRow.propTypes = {
  columns: PropTypes.arrayOf(PropTypes.shape({
    key: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
  })).isRequired,
  row: PropTypes.shape({}).isRequired,
};

const BATTING_COLUMNS = [
  { key: 'G', label: 'G' },
  { key: 'PA', label: 'PA' },
  { key: 'AB', label: 'AB' },
  { key: 'R', label: 'R' },
  { key: 'H', label: 'H' },
  { key: 'HR', label: 'HR' },
  { key: 'RBI', label: 'RBI' },
  { key: 'BB', label: 'BB' },
  { key: 'K', label: 'K' },
  { key: 'AVG', label: 'AVG' },
];

const PITCHING_COLUMNS = [
  { key: 'G', label: 'G' },
  { key: 'IP', label: 'IP' },
  { key: 'H', label: 'H' },
  { key: 'R', label: 'R' },
  { key: 'HR', label: 'HR' },
  { key: 'BB', label: 'BB' },
  { key: 'K', label: 'K' },
  { key: 'ERA', label: 'ERA' },
];

function PlayerProfile() {
  const { id } = useParams();
  const [player, setPlayer] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [pRes, sRes] = await Promise.all([
          fetch(`${API_BASE}/api/users/${id}`),
          fetch(`${API_BASE}/api/stats/season?playerId=${id}`),
        ]);
        if (!pRes.ok) throw new Error('Player not found');
        const pData = await pRes.json();
        const sData = sRes.ok ? await sRes.json() : { batting: [], pitching: [] };
        if (!cancelled) {
          setPlayer(pData.user);
          setStats(sData);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-gray-500">Loading player…</div>
    );
  }
  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">{error}</div>
      </div>
    );
  }
  if (!player) return null;

  const battingRaw = stats?.batting?.[0];
  const pitchingRaw = stats?.pitching?.[0];
  const battingRow = battingRaw ? {
    ...battingRaw,
    AVG: avg(battingRaw.H, battingRaw.AB),
  } : null;
  const pitchingRow = pitchingRaw ? {
    ...pitchingRaw,
    IP: ip(pitchingRaw.outs),
    ERA: era(pitchingRaw.R, pitchingRaw.outs),
  } : null;

  const team = player.currentTeam;

  return (
    <div className="bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link to="/players" className="text-sm text-cwl-red hover:underline">&larr; All players</Link>

        {/* Hero */}
        <div className="mt-4 flex items-start gap-4">
          <Avatar user={player} size="xl" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-cwl-navy">
                {player.name || '—'}
              </h1>
              {player.jerseyNumber != null && (
                <span className="font-mono text-xl font-bold text-gray-500">
                  {`#${player.jerseyNumber}`}
                </span>
              )}
            </div>
            {team ? (
              <Link
                to={`/teams/${team.slug}`}
                className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-cwl-navy hover:underline"
              >
                <NewsAvatar team={team} size="xs" />
                {team.name}
              </Link>
            ) : (
              <p className="mt-2 text-sm text-gray-500 italic">Free agent</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {player.throws && <Chip>{`Throws ${player.throws}`}</Chip>}
              {player.bats && <Chip>{`Bats ${player.bats}`}</Chip>}
              {(player.positions || []).map((pos) => (
                <Chip key={pos}>{pos}</Chip>
              ))}
            </div>
          </div>
        </div>

        {/* Season batting */}
        <section className="mt-8">
          <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
            Season batting
          </h2>
          {battingRow ? (
            <StatRow columns={BATTING_COLUMNS} row={battingRow} />
          ) : (
            <p className="text-sm text-gray-500 italic">No at-bats this season.</p>
          )}
        </section>

        {/* Season pitching */}
        <section className="mt-8">
          <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
            Season pitching
          </h2>
          {pitchingRow ? (
            <StatRow columns={PITCHING_COLUMNS} row={pitchingRow} />
          ) : (
            <p className="text-sm text-gray-500 italic">No innings pitched this season.</p>
          )}
        </section>
      </div>
    </div>
  );
}

export default PlayerProfile;
