import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import Avatar from '../components/Avatar';
import { avg, ip, era } from '../components/players/playerStats';

import { API_BASE } from '../config';

const BATTING_COLUMNS = [
  { key: 'player', label: 'Player', sortable: true },
  { key: 'G', label: 'G', sortable: true },
  { key: 'PA', label: 'PA', sortable: true },
  { key: 'AB', label: 'AB', sortable: true },
  { key: 'R', label: 'R', sortable: true },
  { key: 'H', label: 'H', sortable: true },
  { key: 'HR', label: 'HR', sortable: true },
  { key: 'RBI', label: 'RBI', sortable: true },
  { key: 'BB', label: 'BB', sortable: true },
  { key: 'K', label: 'K', sortable: true },
  { key: 'AVG', label: 'AVG', sortable: true },
];

const PITCHING_COLUMNS = [
  { key: 'player', label: 'Pitcher', sortable: true },
  { key: 'G', label: 'G', sortable: true },
  { key: 'IP', label: 'IP', sortable: true },
  { key: 'H', label: 'H', sortable: true },
  { key: 'R', label: 'R', sortable: true },
  { key: 'HR', label: 'HR', sortable: true },
  { key: 'BB', label: 'BB', sortable: true },
  { key: 'K', label: 'K', sortable: true },
  { key: 'ERA', label: 'ERA', sortable: true },
];

function enrichBatting(rows) {
  return rows.map((r) => ({
    ...r,
    AVG: r.AB ? r.H / r.AB : 0,
    AVGText: avg(r.H, r.AB),
  }));
}

function enrichPitching(rows) {
  return rows.map((r) => ({
    ...r,
    IP: r.outs / 3,
    IPText: ip(r.outs),
    ERA: r.outs ? (r.R * 27) / r.outs : Infinity,
    ERAText: era(r.R, r.outs),
  }));
}

function compare(a, b, key, dir) {
  const mult = dir === 'asc' ? 1 : -1;
  if (key === 'player') {
    const an = (a.player?.name || '').toLowerCase();
    const bn = (b.player?.name || '').toLowerCase();
    if (an < bn) return -1 * mult;
    if (an > bn) return 1 * mult;
    return 0;
  }
  const av = a[key] ?? 0;
  const bv = b[key] ?? 0;
  if (av === bv) return 0;
  return (av < bv ? -1 : 1) * mult;
}

function PlayerCell({ player }) {
  if (!player) return <span className="text-gray-400">—</span>;
  const team = player.currentTeam;
  return (
    <div className="flex items-start gap-2 min-w-0 text-left">
      <Avatar user={player} size="sm" />
      <div className="min-w-0 text-left">
        <div className="truncate font-semibold text-cwl-navy leading-tight">
          {player.name || '—'}
        </div>
        {team?.name && (
          <div className="truncate text-[10px] text-gray-500 font-normal leading-tight">
            {team.name}
          </div>
        )}
      </div>
    </div>
  );
}

PlayerCell.propTypes = {
  player: PropTypes.shape({
    name: PropTypes.string,
    avatarUrl: PropTypes.string,
    firstName: PropTypes.string,
    lastName: PropTypes.string,
    displayName: PropTypes.string,
    email: PropTypes.string,
    currentTeam: PropTypes.shape({
      name: PropTypes.string,
      abbreviation: PropTypes.string,
      logoUrl: PropTypes.string,
      primaryColor: PropTypes.string,
    }),
  }),
};

PlayerCell.defaultProps = {
  player: null,
};

function StatsTable({
  title, columns, rows, defaultSort, defaultDir, rowKey, renderCell,
}) {
  const [sortKey, setSortKey] = useState(defaultSort);
  const [sortDir, setSortDir] = useState(defaultDir);
  const sorted = useMemo(
    () => rows.slice().sort((a, b) => compare(a, b, sortKey, sortDir)),
    [rows, sortKey, sortDir],
  );

  const handleSort = (key) => {
    if (!columns.find((c) => c.key === key)?.sortable) return;
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir(key === 'player' ? 'asc' : 'desc');
    }
  };

  if (rows.length === 0) {
    return (
      <section className="mt-8">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
          {title}
        </h2>
        <p className="text-sm text-gray-500 italic">No stats yet — play some games.</p>
      </section>
    );
  }

  return (
    <section className="mt-8">
      <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
        {title}
      </h2>
      <div className="overflow-x-auto">
        <table className="min-w-full text-xs">
          <thead className="bg-gray-50">
            <tr>
              {columns.map((c) => {
                const isSorted = sortKey === c.key;
                let arrow = '';
                if (isSorted) arrow = sortDir === 'asc' ? ' ↑' : ' ↓';
                return (
                  <th
                    key={c.key}
                    onClick={() => handleSort(c.key)}
                    className={`px-2 py-1 ${c.key === 'player' ? 'text-left' : 'text-right'} ${c.sortable ? 'cursor-pointer select-none hover:bg-gray-100' : ''}`}
                  >
                    {c.label}
                    {arrow}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {sorted.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`px-2 py-1 ${c.key === 'player' ? 'text-left align-top' : 'text-right font-mono tabular-nums'}`}
                  >
                    {renderCell(row, c.key)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

StatsTable.propTypes = {
  title: PropTypes.string.isRequired,
  columns: PropTypes.arrayOf(PropTypes.shape({
    key: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    sortable: PropTypes.bool,
  })).isRequired,
  rows: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  defaultSort: PropTypes.string.isRequired,
  defaultDir: PropTypes.oneOf(['asc', 'desc']).isRequired,
  rowKey: PropTypes.func.isRequired,
  renderCell: PropTypes.func.isRequired,
};

function Stats() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`${API_BASE}/api/stats/season`);
        if (!r.ok) throw new Error('Failed to load stats');
        const d = await r.json();
        if (!cancelled) setData(d);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const battingRows = useMemo(() => (data ? enrichBatting(data.batting || []) : []), [data]);
  const pitchingRows = useMemo(() => (data ? enrichPitching(data.pitching || []) : []), [data]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-center text-gray-500">Loading stats…</div>
    );
  }
  if (error) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">{error}</div>
      </div>
    );
  }

  return (
    <div className="bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-2xl font-extrabold text-cwl-navy">Season stats</h1>
        <p className="text-sm text-gray-500 mt-1">
          {data?.season
            ? `${data.season.name || 'Current season'}${data.season.league?.name ? ` · ${data.season.league.name}` : ''}`
            : 'No active season yet'}
        </p>

        <StatsTable
          title="Batting"
          columns={BATTING_COLUMNS}
          rows={battingRows}
          defaultSort="AVG"
          defaultDir="desc"
          rowKey={(r) => r.player?.id}
          renderCell={(r, key) => {
            if (key === 'player') return <PlayerCell player={r.player} />;
            if (key === 'AVG') return r.AVGText;
            return r[key];
          }}
        />

        <StatsTable
          title="Pitching"
          columns={PITCHING_COLUMNS}
          rows={pitchingRows}
          defaultSort="K"
          defaultDir="desc"
          rowKey={(r) => r.player?.id}
          renderCell={(r, key) => {
            if (key === 'player') return <PlayerCell player={r.player} />;
            if (key === 'IP') return r.IPText;
            if (key === 'ERA') return r.ERAText;
            return r[key];
          }}
        />

        <LegendSection />
      </div>
    </div>
  );
}

const BATTING_LEGEND = [
  ['G', 'Games played'],
  ['PA', 'Plate appearances'],
  ['AB', 'At-bats (excludes BB & sac flies)'],
  ['R', 'Runs scored'],
  ['H', 'Hits (1B, 2B, 3B, HR)'],
  ['HR', 'Home runs'],
  ['RBI', 'Runs batted in'],
  ['BB', 'Walks (base on balls)'],
  ['K', 'Strikeouts'],
  ['AVG', 'Batting average (H ÷ AB)'],
];

const PITCHING_LEGEND = [
  ['G', 'Games pitched'],
  ['IP', 'Innings pitched (outs recorded ÷ 3)'],
  ['H', 'Hits allowed'],
  ['R', 'Runs allowed'],
  ['HR', 'Home runs allowed'],
  ['BB', 'Walks issued'],
  ['K', 'Strikeouts thrown'],
  ['ERA', 'Earned run avg. per 9 innings (R × 27 ÷ outs)'],
];

function LegendRow({ abbr, meaning }) {
  return (
    <div className="flex gap-2">
      <dt className="font-mono font-bold w-12">{abbr}</dt>
      <dd>{meaning}</dd>
    </div>
  );
}

LegendRow.propTypes = {
  abbr: PropTypes.string.isRequired,
  meaning: PropTypes.string.isRequired,
};

function LegendSection() {
  return (
    <section className="mt-10 pt-6 border-t border-gray-200">
      <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-3">Legend</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-xs text-gray-700">
        <div>
          <div className="font-bold text-cwl-navy mb-1">Batting</div>
          <dl className="space-y-0.5">
            {BATTING_LEGEND.map(([abbr, meaning]) => (
              <LegendRow key={`bat-${abbr}`} abbr={abbr} meaning={meaning} />
            ))}
          </dl>
        </div>
        <div>
          <div className="font-bold text-cwl-navy mb-1">Pitching</div>
          <dl className="space-y-0.5">
            {PITCHING_LEGEND.map(([abbr, meaning]) => (
              <LegendRow key={`pit-${abbr}`} abbr={abbr} meaning={meaning} />
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

export default Stats;
