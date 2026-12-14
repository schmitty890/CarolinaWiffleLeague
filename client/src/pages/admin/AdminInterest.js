import { useContext, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { AuthContext } from '../../context/AuthContext';

import { API_BASE } from '../../config';

const LABELS = {
  interest: {
    title: 'Would you play?',
    in: "I'm in",
    maybe: 'Maybe',
    curious: 'Just curious',
  },
  format: {
    title: 'Preferred format',
    seasonal: 'Spring + fall seasons',
    full_year: 'One long season',
    summer: 'Summer only',
    whatever: 'Whatever works',
  },
  bringing: {
    title: 'Who they’d bring',
    crew: 'Has a crew (3+)',
    few: 'A friend or two',
    solo: 'Solo',
  },
};

function TallyBlock({ field, counts, total }) {
  const labels = LABELS[field];
  const entries = Object.entries(counts);
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-5">
      <h3 className="text-sm font-bold text-cwl-navy">{labels.title}</h3>
      <div className="mt-3 space-y-2">
        {entries.map(([key, count]) => {
          const pct = total === 0 ? 0 : Math.round((count / total) * 100);
          return (
            <div key={key}>
              <div className="flex justify-between text-xs text-gray-700">
                <span>{labels[key] || key}</span>
                <span className="font-mono">{`${count} · ${pct}%`}</span>
              </div>
              <div className="mt-1 h-2 bg-gray-100 rounded">
                <div
                  className="h-2 rounded bg-cwl-navy/80"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

TallyBlock.propTypes = {
  field: PropTypes.string.isRequired,
  counts: PropTypes.objectOf(PropTypes.number).isRequired,
  total: PropTypes.number.isRequired,
};

function AdminInterest() {
  const { token } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/admin/interest`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Failed to load interest results');
        const d = await res.json();
        if (!cancelled) setData(d);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  const copyEmails = async () => {
    try {
      await navigator.clipboard.writeText((data?.emails || []).join(', '));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (_) { /* clipboard unavailable */ }
  };

  const fmt = (iso) => new Date(iso).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric',
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-cwl-navy">Interest survey</h1>
        <a
          href="/interest"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-cwl-red hover:underline font-semibold"
        >
          View the public page →
        </a>
      </div>
      <p className="mt-2 text-gray-600">
        Responses from the public &ldquo;would you play?&rdquo; page. Share the
        /interest link anywhere — no account needed to answer.
      </p>

      {error && <div className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      {loading && <p className="mt-6 text-sm text-gray-500">Loading…</p>}

      {!loading && data && (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <div className="p-4 rounded-lg border-2 border-cwl-navy bg-white">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Responses</p>
              <p className="mt-1 text-3xl font-extrabold text-cwl-navy">{data.total}</p>
            </div>
            <div className="p-4 rounded-lg border border-gray-200 bg-white">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Emails left</p>
              <p className="mt-1 text-3xl font-extrabold text-cwl-navy">{(data.emails || []).length}</p>
            </div>
            <button
              type="button"
              onClick={copyEmails}
              disabled={(data.emails || []).length === 0}
              className="bg-cwl-navy hover:bg-[#001f45] text-white px-4 py-2 rounded-md text-sm font-semibold disabled:opacity-50"
            >
              {copied ? 'Copied ✓' : 'Copy all emails (BCC-ready)'}
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {['interest', 'format', 'bringing'].map((field) => (
              <TallyBlock
                key={field}
                field={field}
                counts={data.tallies[field]}
                total={data.total}
              />
            ))}
          </div>

          <h2 className="mt-8 text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2">
            All responses
          </h2>
          {data.responses.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500 italic">
              Nothing yet — share the /interest link and watch this fill up.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-gray-100 bg-white border border-gray-200 rounded-lg">
              {data.responses.map((r) => (
                <li key={r.id} className="p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-cwl-navy">{LABELS.interest[r.interest]}</span>
                    <span className="text-gray-400">·</span>
                    <span className="text-gray-700">{LABELS.format[r.format]}</span>
                    <span className="text-gray-400">·</span>
                    <span className="text-gray-700">{LABELS.bringing[r.bringing]}</span>
                    <span className="ml-auto text-xs text-gray-500">{fmt(r.createdAt)}</span>
                  </div>
                  {(r.email || r.comment) && (
                    <div className="mt-1 text-xs text-gray-600">
                      {r.email && <span className="font-mono">{r.email}</span>}
                      {r.email && r.comment && <span className="mx-1">—</span>}
                      {r.comment && <span className="italic">{`“${r.comment}”`}</span>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export default AdminInterest;
