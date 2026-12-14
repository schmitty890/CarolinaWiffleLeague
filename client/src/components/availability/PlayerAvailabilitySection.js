import {
  useCallback, useEffect, useMemo, useState,
} from 'react';
import PropTypes from 'prop-types';

import { API_BASE } from '../../config';

function toIso(d) {
  return new Date(d).toISOString();
}

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric',
  });
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

function relTime(iso) {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const sec = Math.round((t - Date.now()) / 1000);
  const abs = Math.abs(sec);
  if (abs < 60) return rtf.format(sec, 'second');
  if (abs < 3600) return rtf.format(Math.round(sec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), 'hour');
  if (abs < 604800) return rtf.format(Math.round(sec / 86400), 'day');
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric',
  });
}

function isSaturday(iso) {
  return new Date(iso).getDay() === 6;
}

function PlayerAvailabilitySection({ token }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [candidateDates, setCandidateDates] = useState([]);
  const [responses, setResponses] = useState([]);
  const [busy, setBusy] = useState({});

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/users/me/availability`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load availability');
      const data = await res.json();
      setCandidateDates((data.candidateDates || []).map(toIso));
      setResponses((data.responses || []).map((r) => ({
        date: toIso(r.date),
        available: r.available,
        respondedAt: r.respondedAt || null,
      })));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const responseByIso = useMemo(() => {
    const m = new Map();
    responses.forEach((r) => m.set(r.date, r));
    return m;
  }, [responses]);

  const isExplicit = (iso) => responseByIso.has(iso);
  const isAvailable = (iso) => {
    if (responseByIso.has(iso)) return responseByIso.get(iso).available;
    return isSaturday(iso); // default: Saturdays yes, others no
  };
  const respondedAtFor = (iso) => responseByIso.get(iso)?.respondedAt || null;

  const setBusyFor = (iso, value) => {
    setBusy((b) => {
      const next = { ...b };
      if (value) next[iso] = true; else delete next[iso];
      return next;
    });
  };

  const toggle = async (iso) => {
    const wantAvailable = !isAvailable(iso);
    setBusyFor(iso, true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/users/me/availability`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ date: iso, available: wantAvailable }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update');
      }
      setResponses((prev) => {
        const next = prev.filter((r) => r.date !== iso);
        next.push({
          date: iso,
          available: wantAvailable,
          respondedAt: new Date().toISOString(),
        });
        return next;
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyFor(iso, false);
    }
  };

  const reset = async (iso) => {
    setBusyFor(iso, true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/users/me/availability`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ date: iso }),
      });
      if (!res.ok) throw new Error('Failed to reset');
      setResponses((prev) => prev.filter((r) => r.date !== iso));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyFor(iso, false);
    }
  };

  return (
    <section className="mt-10 pt-6 border-t border-gray-200">
      <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-2">
        My availability
      </h2>
      <p className="text-sm text-gray-600 mb-4">
        Tick the dates you can play. Saturdays are checked by default —
        uncheck a Saturday if you can&rsquo;t make it. Other days require an
        active opt-in.
      </p>

      {loading && <p className="text-sm text-gray-500">Loading…</p>}

      {!loading && candidateDates.length === 0 && (
        <p className="text-sm text-gray-500 italic">
          No candidate dates published yet. Check back once the commissioner
          posts the schedule.
        </p>
      )}

      {error && <p className="text-xs text-cwl-red mb-2">{error}</p>}

      {!loading && candidateDates.length > 0 && (
        <ul className="space-y-2">
          {candidateDates.map((iso) => {
            const sat = isSaturday(iso);
            const checked = isAvailable(iso);
            const explicit = isExplicit(iso);
            return (
              <li key={iso} className="flex items-center gap-3 flex-wrap">
                <input
                  id={`avail-${iso}`}
                  type="checkbox"
                  checked={checked}
                  disabled={!!busy[iso]}
                  onChange={() => toggle(iso)}
                  className="peer sr-only"
                />
                <label
                  htmlFor={`avail-${iso}`}
                  className="inline-flex items-center gap-2 cursor-pointer
                    text-sm text-gray-900 select-none rounded-md
                    peer-focus-visible:ring-2 peer-focus-visible:ring-cwl-navy
                    peer-focus-visible:ring-offset-2"
                >
                  <span
                    className={`h-5 w-5 flex items-center justify-center
                      rounded-md border-2 transition-colors ${
                      checked
                        ? 'bg-cwl-navy border-cwl-navy'
                        : 'bg-white border-cwl-navy/40 hover:border-cwl-navy/70'
                    } ${busy[iso] ? 'opacity-50' : ''}`}
                  >
                    {checked && (
                      <svg
                        viewBox="0 0 16 16"
                        className="h-3.5 w-3.5 text-white"
                        aria-hidden="true"
                      >
                        <path
                          d="M3 8l3 3 7-7"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </span>
                  {fmtDate(iso)}
                </label>
                {sat && !explicit && (
                  <span className="text-xs text-gray-400 italic">
                    default for Saturdays
                  </span>
                )}
                {explicit && respondedAtFor(iso) && (
                  <span className="text-xs text-gray-400 italic">
                    {`updated ${relTime(respondedAtFor(iso))}`}
                  </span>
                )}
                {explicit && (
                  <button
                    type="button"
                    onClick={() => reset(iso)}
                    disabled={!!busy[iso]}
                    className="text-xs text-gray-500 hover:text-cwl-navy underline"
                  >
                    reset
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

PlayerAvailabilitySection.propTypes = {
  token: PropTypes.string.isRequired,
};

export default PlayerAvailabilitySection;
