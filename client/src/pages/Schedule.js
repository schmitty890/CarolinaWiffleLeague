import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import ComingSoon from '../components/ComingSoon';
import PreviewBanner from '../components/PreviewBanner';
import ScheduleCalendar from '../components/schedule/ScheduleCalendar';

import { API_BASE } from '../config';

function startOfDay(d) {
  const dt = new Date(d);
  dt.setHours(0, 0, 0, 0);
  return dt;
}

function dayLabel(start) {
  return start.toLocaleDateString(undefined, {
    weekday: 'long', month: 'short', day: 'numeric',
  });
}

function gameDayLabel(d) {
  return new Date(d).toLocaleDateString(undefined, {
    weekday: 'short', month: 'numeric', day: 'numeric',
  });
}

function gameTimeLabel(d) {
  return new Date(d).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function subTextFor(g) {
  if (g.status === 'final') return 'Final';
  if (g.status === 'in_progress') return 'LIVE';
  return gameTimeLabel(g.date);
}

function RightStatus({ game }) {
  if (game.status === 'final' || game.status === 'in_progress') {
    return (
      <span className="font-mono text-base text-gray-900">
        {game.awayScore}
        {' – '}
        {game.homeScore}
      </span>
    );
  }
  if (game.status === 'postponed') {
    return (
      <span className="text-xs font-semibold uppercase tracking-wider text-yellow-600">
        Postponed
      </span>
    );
  }
  if (game.status === 'cancelled') {
    return (
      <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
        Cancelled
      </span>
    );
  }
  return (
    <span className="text-xs font-semibold uppercase tracking-wider text-cwl-red">
      Upcoming
    </span>
  );
}

RightStatus.propTypes = {
  game: PropTypes.shape({
    status: PropTypes.string,
    awayScore: PropTypes.number,
    homeScore: PropTypes.number,
  }).isRequired,
};

function ScheduleList({ games }) {
  const days = useMemo(() => {
    const buckets = new Map();
    games.forEach((g) => {
      const start = startOfDay(g.date);
      const key = start.toISOString().slice(0, 10);
      if (!buckets.has(key)) buckets.set(key, { start, games: [] });
      buckets.get(key).games.push(g);
    });
    return Array.from(buckets.values()).sort((a, b) => a.start - b.start);
  }, [games]);

  if (days.length === 0) {
    return <p className="text-sm text-gray-500 italic">No games match the current filter.</p>;
  }

  return (
    <div className="space-y-8">
      {days.map((day) => (
        <section key={day.start.toISOString()}>
          <div className="relative flex items-center" aria-label={dayLabel(day.start)}>
            <div className="flex-1 border-t border-gray-200" />
            <span className="px-3 text-xs font-bold uppercase tracking-widest text-gray-500 bg-white">
              {dayLabel(day.start)}
            </span>
            <div className="flex-1 border-t border-gray-200" />
          </div>
          <ul className="mt-3 divide-y divide-gray-100">
            {day.games.map((g) => {
              const winner = g.status === 'final'
                && (g.awayScore > g.homeScore ? 'away' : 'home');
              return (
                <li
                  key={g.id}
                  className="py-3 grid grid-cols-1 sm:grid-cols-[120px_1fr_auto] gap-2 items-center"
                >
                  <div className="text-sm text-gray-600">
                    <div className="font-semibold text-gray-800">{gameDayLabel(g.date)}</div>
                    <div>{subTextFor(g)}</div>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className={winner === 'away' ? 'font-bold text-cwl-navy' : 'text-gray-800'}>
                      {g.awayTeam?.name || 'TBD'}
                    </span>
                    <span className="text-gray-400">@</span>
                    <span className={winner === 'home' ? 'font-bold text-cwl-navy' : 'text-gray-800'}>
                      {g.homeTeam?.name || 'TBD'}
                    </span>
                    {g.location && (
                      <span className="text-xs text-gray-500 hidden sm:inline">
                        {`· ${g.location}`}
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <RightStatus game={g} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

ScheduleList.propTypes = {
  games: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
};

function Schedule() {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState('calendar');
  const [teamId, setTeamId] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/games`);
        if (!res.ok) throw new Error('Failed to load games');
        const data = await res.json();
        if (!cancelled) setGames(data.games || []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Unique teams from the games array, for the filter dropdown.
  const teamOptions = useMemo(() => {
    const seen = new Map();
    games.forEach((g) => {
      [g.homeTeam, g.awayTeam].forEach((t) => {
        if (t?.id && !seen.has(t.id)) seen.set(t.id, t);
      });
    });
    return Array.from(seen.values())
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [games]);

  const filteredGames = useMemo(() => {
    if (!teamId) return games;
    return games.filter((g) => g.homeTeam?.id === teamId || g.awayTeam?.id === teamId);
  }, [games, teamId]);

  const seasonLine = useMemo(() => {
    const s = games[0]?.season;
    if (!s) return '';
    const leagueName = s.league?.name;
    return leagueName ? `${s.name} · ${leagueName}` : s.name;
  }, [games]);

  const empty = !loading && !error && games.length === 0;

  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-cwl-navy">Schedule</h1>
            {seasonLine && <p className="mt-2 text-gray-600">{seasonLine}</p>}
          </div>
          <SubscribeCalendarButton />
        </div>

        {loading && <p className="mt-8 text-gray-500">Loading schedule…</p>}

        {error && (
          <div className="mt-8 rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
            {error}
          </div>
        )}

        {!loading && !error && games.length > 0 && (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {/* View toggle */}
              <div className="inline-flex rounded-md border border-gray-300 overflow-hidden text-xs font-bold uppercase tracking-wider">
                <button
                  type="button"
                  onClick={() => setView('calendar')}
                  className={`px-3 h-8 ${view === 'calendar' ? 'bg-cwl-navy text-white' : 'bg-white text-cwl-navy hover:bg-gray-50'}`}
                >
                  Calendar
                </button>
                <button
                  type="button"
                  onClick={() => setView('list')}
                  className={`px-3 h-8 border-l border-gray-300 ${view === 'list' ? 'bg-cwl-navy text-white' : 'bg-white text-cwl-navy hover:bg-gray-50'}`}
                >
                  List
                </button>
              </div>

              {/* Team filter */}
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="h-8 px-2 text-sm border border-gray-300 rounded-md bg-white text-cwl-navy"
                aria-label="Filter by team"
              >
                <option value="">— All teams —</option>
                {teamOptions.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>

            <div className="mt-6">
              {view === 'calendar'
                ? <ScheduleCalendar games={filteredGames} />
                : <ScheduleList games={filteredGames} />}
            </div>
          </>
        )}
      </div>

      {empty && (
        <>
          <PreviewBanner message="Schedule populates once the commissioner adds games." />
          <ComingSoon
            title="Schedule"
            subtitle="Upcoming games and final scores."
            blurb="Once the season kicks off, you'll see every game grouped by week — date, matchup, location, and final score for anything already played."
          />
        </>
      )}
    </div>
  );
}

function SubscribeCalendarButton() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const httpsUrl = `${API_BASE}/api/schedule.ics`;
  // webcal:// is the magic protocol that prompts iOS/macOS Calendar to
  // subscribe (vs just downloading the .ics file as a one-time import).
  const webcalUrl = httpsUrl.replace(/^https?:\/\//, 'webcal://');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(httpsUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (_err) {
      /* clipboard API may be blocked; user can still grab the URL by hand */
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-sm font-semibold text-cwl-navy border border-cwl-navy rounded-md px-3 py-1.5 hover:bg-cwl-cream"
      >
        Subscribe to calendar
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-lg border border-gray-200 bg-white shadow-lg p-4 z-20 text-sm">
          <p className="text-cwl-navy font-semibold mb-2">Add to your calendar</p>
          <p className="text-xs text-gray-600 mb-3">
            Subscribe once and any league updates appear in your calendar
            automatically. Works in Google, Apple, and Outlook.
          </p>
          <div className="space-y-2">
            <a
              href={webcalUrl}
              className="block text-center bg-cwl-navy hover:bg-[#001f45] text-white font-semibold py-2 rounded-md"
            >
              Open in Calendar (iOS/macOS)
            </a>
            <button
              type="button"
              onClick={copy}
              className="block w-full text-center bg-white border border-gray-300 hover:bg-gray-50 text-cwl-navy font-semibold py-2 rounded-md"
            >
              {copied ? 'URL copied!' : 'Copy subscribe URL'}
            </button>
            <p className="text-[11px] text-gray-500 break-all">{httpsUrl}</p>
            <p className="text-[11px] text-gray-500">
              For Google Calendar: paste the URL into &quot;Add calendar &rarr; From URL&quot;.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-3 text-xs text-gray-500 hover:text-cwl-navy"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}

export default Schedule;
