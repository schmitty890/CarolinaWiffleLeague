import {
  Fragment, useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import PropTypes from 'prop-types';
import GameCard from './GameCard';
import { useLiveGames } from '../../hooks/useGameSocket';

import { API_BASE } from '../../config';

const PAST_FINALS_DAYS = 7;
const UPCOMING_DAYS = 90;

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function filterRelevant(all) {
  const now = new Date();
  const past = new Date(now);
  past.setDate(past.getDate() - PAST_FINALS_DAYS);
  const future = new Date(now);
  future.setDate(future.getDate() + UPCOMING_DAYS);
  return (all || []).filter((g) => {
    if (g.status === 'in_progress') return true;
    const d = new Date(g.date);
    if (g.status === 'final') return d >= past;
    if (g.status === 'scheduled') return d <= future;
    return false; // postponed / cancelled — skip
  });
}

function statusRank(g) {
  if (g.status === 'in_progress') return 0;
  if (g.status === 'scheduled') return 1;
  if (g.status === 'final') return 2;
  return 3;
}

// Group filtered games by their calendar date and return an array of
// { date, games } buckets sorted ascending. Within each bucket, in-progress
// games come first, then scheduled, then finals.
function groupByDate(games) {
  const buckets = new Map();
  games.forEach((g) => {
    const d = new Date(g.date);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (!buckets.has(key)) {
      const dayStart = new Date(d);
      dayStart.setHours(0, 0, 0, 0);
      buckets.set(key, { date: dayStart, games: [] });
    }
    buckets.get(key).games.push(g);
  });
  buckets.forEach((bucket) => {
    bucket.games.sort((a, b) => {
      const ra = statusRank(a);
      const rb = statusRank(b);
      if (ra !== rb) return ra - rb;
      return new Date(a.date) - new Date(b.date);
    });
  });
  return Array.from(buckets.values()).sort((a, b) => a.date - b.date);
}

function DateLabel({ date, isToday }) {
  const monthLabel = date.toLocaleDateString(undefined, { month: 'short' }).toUpperCase();
  const dayNum = date.getDate();
  // Sticky on the horizontal scroll axis: as the user scrolls past the
  // games for this date, the label pins to left:0 of the scroll container
  // until the next date's label arrives and pushes it off. Opaque bg +
  // z-10 so the scrolling GameCards slide under, not through.
  return (
    <div className="sticky left-0 z-10 bg-gray-50 shrink-0 self-stretch flex flex-col justify-center items-center min-w-[56px] px-2 pr-3 border-r border-gray-200">
      <div className={`text-xs font-bold uppercase tracking-wider ${isToday ? 'text-cwl-red' : 'text-gray-500'}`}>
        {monthLabel}
      </div>
      <div className={`text-2xl font-extrabold leading-none ${isToday ? 'text-cwl-red' : 'text-gray-700'}`}>
        {dayNum}
      </div>
    </div>
  );
}

DateLabel.propTypes = {
  date: PropTypes.instanceOf(Date).isRequired,
  isToday: PropTypes.bool,
};

DateLabel.defaultProps = {
  isToday: false,
};

function SkeletonCard() {
  return (
    <div className="snap-start shrink-0 w-[260px] rounded-lg border border-gray-200 bg-white px-3 py-2.5 animate-pulse">
      <div className="h-3 w-16 bg-gray-100 rounded" />
      <div className="mt-3 space-y-2">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-full bg-gray-100" />
          <div className="h-3 flex-1 bg-gray-100 rounded" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-full bg-gray-100" />
          <div className="h-3 flex-1 bg-gray-100 rounded" />
        </div>
      </div>
    </div>
  );
}

function ScoreboardCarousel() {
  // Flat list of all known games. Bucketing for render is derived via useMemo
  // so a single socket update (replacing one game) doesn't require re-running
  // the whole filter/group pipeline manually.
  const [games, setGames] = useState(null);
  const [errored, setErrored] = useState(false);
  const scrollRef = useRef(null);

  // Initial page-load fetch — also acts as a fallback if socket can't connect.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/games`);
        if (!res.ok) throw new Error('Failed to load games');
        const data = await res.json();
        if (!cancelled) setGames(data.games || []);
      } catch (err) {
        if (!cancelled) setErrored(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Live updates: merge each updated game into the flat list (replace by id,
  // or append if new). The render-time filter naturally drops it from view if
  // it shouldn't be shown.
  const handleLiveUpdate = useCallback((updated) => {
    setGames((prev) => {
      const list = prev || [];
      const idx = list.findIndex((g) => g.id === updated.id);
      if (idx === -1) return [...list, updated];
      const next = list.slice();
      next[idx] = updated;
      return next;
    });
  }, []);
  useLiveGames(handleLiveUpdate);

  const buckets = useMemo(() => {
    if (!games) return null;
    return groupByDate(filterRelevant(games));
  }, [games]);

  if (errored) return null;
  if (buckets !== null && buckets.length === 0) return null;

  const today = new Date();

  const scrollByCard = (dir) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  return (
    <section className="bg-gray-50 border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => scrollByCard(-1)}
          className="hidden sm:inline-flex shrink-0 h-8 w-8 items-center justify-center rounded-full border border-gray-300 text-gray-600 hover:bg-white"
          aria-label="Scroll scoreboard left"
        >
          &lsaquo;
        </button>

        <div
          ref={scrollRef}
          className="flex-1 flex items-stretch overflow-x-auto snap-x snap-mandatory gap-3 scroll-pl-[68px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {buckets === null
            ? Array.from({ length: 3 }).map((_, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <SkeletonCard key={i} />
            ))
            : buckets.map((bucket) => (
              <Fragment key={bucket.date.toISOString()}>
                <DateLabel date={bucket.date} isToday={isSameDay(bucket.date, today)} />
                {bucket.games.map((g) => <GameCard key={g.id} game={g} />)}
              </Fragment>
            ))}
        </div>

        <button
          type="button"
          onClick={() => scrollByCard(1)}
          className="hidden sm:inline-flex shrink-0 h-8 w-8 items-center justify-center rounded-full border border-gray-300 text-gray-600 hover:bg-white"
          aria-label="Scroll scoreboard right"
        >
          &rsaquo;
        </button>
      </div>
    </section>
  );
}

export default ScoreboardCarousel;
