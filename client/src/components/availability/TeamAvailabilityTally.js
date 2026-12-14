import { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';

import { API_BASE } from '../../config';

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric',
  });
}

function isSaturday(iso) {
  return new Date(iso).getDay() === 6;
}

function effectiveYesLabel(row) {
  // Saturdays: silence implies in. Other days: explicit yes only.
  const sat = isSaturday(row.date);
  const effectiveYes = sat ? row.yes + row.silent : row.yes;
  const min = 3;
  if (effectiveYes >= min) {
    return { tone: 'go', text: `${effectiveYes} ready to play` };
  }
  return { tone: 'short', text: `${effectiveYes} of ${min} needed` };
}

function TeamAvailabilityTally({ token }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tally, setTally] = useState([]);
  const [rosterSize, setRosterSize] = useState(0);
  const [expanded, setExpanded] = useState(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/teams/me/availability-tally`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load tally');
      const data = await res.json();
      setTally((data.tally || []).map((row) => ({
        ...row,
        date: new Date(row.date).toISOString(),
      })));
      setRosterSize(data.rosterSize || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="mt-8 pt-4 border-t border-gray-200">
      <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy pb-2 mb-2">
        Availability
      </h2>
      <p className="text-xs text-gray-500 mb-3">
        Each player marks their own yes/no on
        {' '}
        <a href="/profile" className="text-cwl-navy font-semibold hover:underline">
          their profile
        </a>
        . You see the rollup here. Saturdays count silence as &ldquo;in&rdquo;;
        other days require an explicit yes.
      </p>

      {loading && <p className="text-xs text-gray-500">Loading…</p>}
      {error && <p className="text-xs text-cwl-red">{error}</p>}

      {!loading && tally.length === 0 && (
        <div className="rounded-md border border-yellow-300 bg-yellow-50 p-3">
          <p className="text-sm text-yellow-900">
            <span className="font-bold">No dates published yet.</span>
            {' '}
            The commissioner hasn&rsquo;t posted candidate dates for this
            season — once they do, you&rsquo;ll see your roster&rsquo;s
            tally here.
          </p>
        </div>
      )}

      {!loading && tally.length > 0 && (
        <ul className="space-y-2">
          {tally.map((row) => {
            const isOpen = expanded === row.date;
            const status = effectiveYesLabel(row);
            const sat = isSaturday(row.date);
            return (
              <li
                key={row.date}
                className="bg-cwl-cream border border-cwl-navy/20 rounded-md"
              >
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : row.date)}
                  className="w-full flex items-center justify-between gap-3 p-3 text-left"
                >
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-semibold text-cwl-navy text-sm">
                      {fmtDate(row.date)}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded ${
                        status.tone === 'go'
                          ? 'bg-green-600 text-white'
                          : 'bg-yellow-100 text-yellow-900'
                      }`}
                    >
                      {status.text}
                    </span>
                    <span className="text-xs text-gray-600">
                      {`✓ ${row.yes} · ✗ ${row.no} · ? ${row.silent}`}
                    </span>
                    {sat && (
                      <span className="text-[11px] italic text-gray-500">
                        Saturday — silence counts as in
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-cwl-navy">
                    {isOpen ? 'Hide' : 'Show players'}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-3 pb-3 pt-0 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <Bucket
                      label="In"
                      tone="green"
                      players={row.responses.filter((r) => r.available === true)}
                    />
                    <Bucket
                      label="Out"
                      tone="red"
                      players={row.responses.filter((r) => r.available === false)}
                    />
                    <Bucket
                      label="No response"
                      tone="gray"
                      players={row.responses.filter((r) => r.available === null)}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!loading && rosterSize === 0 && tally.length > 0 && (
        <p className="mt-3 text-xs text-gray-500 italic">
          Your roster is empty — counts will fill in as players join.
        </p>
      )}
    </div>
  );
}

TeamAvailabilityTally.propTypes = {
  token: PropTypes.string.isRequired,
};

function Bucket({ label, tone, players }) {
  const toneClass = {
    green: 'text-green-800 border-green-200 bg-green-50',
    red: 'text-red-800 border-red-200 bg-red-50',
    gray: 'text-gray-700 border-gray-200 bg-white',
  }[tone];
  return (
    <div className={`rounded-md border p-2 ${toneClass}`}>
      <div className="font-semibold mb-1">{`${label} (${players.length})`}</div>
      {players.length === 0 ? (
        <div className="italic text-gray-400">—</div>
      ) : (
        <ul className="space-y-0.5">
          {players.map((p) => <li key={p.playerId}>{p.name}</li>)}
        </ul>
      )}
    </div>
  );
}

Bucket.propTypes = {
  label: PropTypes.string.isRequired,
  tone: PropTypes.oneOf(['green', 'red', 'gray']).isRequired,
  players: PropTypes.arrayOf(PropTypes.shape({
    playerId: PropTypes.string.isRequired,
    name: PropTypes.string,
  })).isRequired,
};

export default TeamAvailabilityTally;
