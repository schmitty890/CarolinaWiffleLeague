import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ComingSoon from '../components/ComingSoon';
import PreviewBanner from '../components/PreviewBanner';
import { AuthContext } from '../context/AuthContext';

import { API_BASE } from '../config';

function Teams() {
  const { user, token, updateUser } = useContext(AuthContext);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');

  const showFreeAgentBanner = !!user && !user.currentTeam;

  const toggleAvailability = async (next) => {
    setSavingAvailability(true);
    setAvailabilityError('');
    try {
      const res = await fetch(`${API_BASE}/api/users/me`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ lookingForTeam: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      updateUser(data.user);
    } catch (err) {
      setAvailabilityError(err.message);
    } finally {
      setSavingAvailability(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/teams`);
        if (!res.ok) throw new Error('Failed to load teams');
        const data = await res.json();
        if (!cancelled) setTeams(data.teams || []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const headerLine = teams[0]?.season?.name
    ? `${teams[0].season.name} · ${teams.length} ${teams.length === 1 ? 'team' : 'teams'}`
    : '';

  const empty = !loading && !error && teams.length === 0;

  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-cwl-navy">Teams</h1>
            {headerLine && (
              <p className="mt-2 text-gray-600">{headerLine}</p>
            )}
          </div>
        </div>

        {showFreeAgentBanner && (
          <div className="mt-6 p-5 rounded-lg bg-cwl-cream border border-cwl-navy/20">
            <h2 className="text-xl font-extrabold text-cwl-navy">Looking for a team?</h2>
            <p className="mt-1 text-sm text-gray-700">
              Get on a captain&rsquo;s radar or start your own.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {user.lookingForTeam ? (
                <>
                  <span className="inline-flex items-center gap-2 px-3 py-2 bg-green-50
                    border border-green-200 text-green-800 rounded-md text-sm font-semibold"
                  >
                    ✓ You&rsquo;re listed as available
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleAvailability(false)}
                    disabled={savingAvailability}
                    className="text-xs text-gray-600 hover:text-cwl-navy underline
                      disabled:opacity-50"
                  >
                    no longer available
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => toggleAvailability(true)}
                  disabled={savingAvailability}
                  className="inline-flex items-center h-10 px-4 rounded-md bg-cwl-navy
                    hover:bg-blue-900 text-white font-bold text-sm shadow-sm
                    disabled:opacity-50"
                >
                  {savingAvailability ? 'Saving…' : "I'm available — show captains"}
                </button>
              )}
              <Link
                to="/create-team"
                className="inline-flex items-center h-10 px-4 rounded-md bg-white
                  border-2 border-cwl-navy text-cwl-navy hover:bg-gray-50 font-bold text-sm"
              >
                Start a team
              </Link>
            </div>
            {availabilityError && (
              <p className="mt-2 text-xs text-cwl-red">{availabilityError}</p>
            )}
          </div>
        )}

        {loading && (
          <p className="mt-8 text-gray-500">Loading teams…</p>
        )}

        {error && (
          <div className="mt-8 rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
            {error}
          </div>
        )}

        {empty && (
          <p className="mt-8 text-gray-600">
            No teams yet. Check back once the commissioner adds them.
          </p>
        )}

        {!loading && !error && teams.length > 0 && (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {teams.map((t) => (
              <Link
                key={t.id}
                to={`/teams/${t.slug}`}
                className="rounded-lg border border-gray-200 hover:shadow-md transition overflow-hidden bg-white block"
              >
                <div
                  className="h-24 flex items-center justify-center"
                  style={{ backgroundColor: t.primaryColor || '#002D62' }}
                >
                  {t.logoUrl ? (
                    <img
                      src={t.logoUrl}
                      alt={`${t.name} logo`}
                      className="h-20 w-auto object-contain"
                    />
                  ) : (
                    <span className="text-white text-4xl font-extrabold tracking-widest">
                      {t.abbreviation}
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <h3 className="text-lg font-bold text-cwl-navy truncate">{t.name}</h3>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-cwl-red">
                    View team &rarr;
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {empty && (
        <>
          <PreviewBanner message="Teams appear once the commissioner creates them." />
          <ComingSoon
            title="Teams"
            subtitle="Rosters, records, and team pages."
            blurb="Every team in the league, their roster, and their season record. Click through to a team page to see its players and schedule."
          />
        </>
      )}
    </div>
  );
}

export default Teams;
