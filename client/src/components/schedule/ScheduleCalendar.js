import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function startOfDay(d) {
  const dt = new Date(d);
  dt.setHours(0, 0, 0, 0);
  return dt;
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function dateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Returns 42 Date objects for a 6×7 month grid starting on the Sunday on
// or before the 1st of the cursor month.
function buildMonthCells(cursor) {
  const first = startOfMonth(cursor);
  const startDow = first.getDay(); // 0 = Sun
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - startDow);
  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    cells.push(d);
  }
  return cells;
}

function GameChip({ game }) {
  const away = game.awayTeam?.abbreviation || 'TBD';
  const home = game.homeTeam?.abbreviation || 'TBD';
  const barColor = game.homeTeam?.primaryColor || '#002D62';

  let right;
  if (game.status === 'final') {
    right = (
      <span className="font-mono text-[10px] text-gray-700 tabular-nums">
        {`${game.awayScore}-${game.homeScore}`}
      </span>
    );
  } else if (game.status === 'in_progress') {
    right = <span className="text-[10px] font-bold text-cwl-red">LIVE</span>;
  } else if (game.status === 'postponed') {
    right = <span className="text-[10px] text-yellow-700">PPD</span>;
  } else if (game.status === 'cancelled') {
    right = <span className="text-[10px] text-gray-400">CNX</span>;
  } else {
    const time = new Date(game.date).toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
    right = <span className="text-[10px] text-gray-500">{time}</span>;
  }

  return (
    <Link
      to={`/games/${game.id}`}
      className="group flex items-center gap-1 bg-gray-50 hover:bg-cwl-cream/60 rounded text-[10px] leading-tight overflow-hidden"
      title={`${game.awayTeam?.name || 'Away'} @ ${game.homeTeam?.name || 'Home'}`}
    >
      <span className="inline-block w-1 shrink-0 self-stretch" style={{ backgroundColor: barColor }} />
      <span className="flex-1 truncate font-mono font-semibold text-cwl-navy">
        {`${away}@${home}`}
      </span>
      <span className="shrink-0 pr-1">{right}</span>
    </Link>
  );
}

GameChip.propTypes = {
  game: PropTypes.shape({
    id: PropTypes.string,
    date: PropTypes.string,
    status: PropTypes.string,
    awayScore: PropTypes.number,
    homeScore: PropTypes.number,
    awayTeam: PropTypes.shape({
      name: PropTypes.string,
      abbreviation: PropTypes.string,
    }),
    homeTeam: PropTypes.shape({
      name: PropTypes.string,
      abbreviation: PropTypes.string,
      primaryColor: PropTypes.string,
    }),
  }).isRequired,
};

function ScheduleCalendar({ games }) {
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));

  const cells = useMemo(() => buildMonthCells(cursor), [cursor]);

  const gamesByDate = useMemo(() => {
    const map = new Map();
    games.forEach((g) => {
      const key = dateKey(startOfDay(new Date(g.date)));
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(g);
    });
    // Sort games within a day by time.
    map.forEach((list) => list.sort((a, b) => new Date(a.date) - new Date(b.date)));
    return map;
  }, [games]);

  const today = startOfDay(new Date());
  const monthLabel = cursor.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const gotoPrev = () => {
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1));
  };
  const gotoNext = () => {
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1));
  };
  const gotoToday = () => setCursor(startOfMonth(new Date()));

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={gotoPrev}
            className="h-8 w-8 flex items-center justify-center rounded-full border border-gray-300 text-gray-600 hover:bg-gray-50"
            aria-label="Previous month"
          >
            &lsaquo;
          </button>
          <h2 className="text-lg font-extrabold text-cwl-navy tabular-nums">{monthLabel}</h2>
          <button
            type="button"
            onClick={gotoNext}
            className="h-8 w-8 flex items-center justify-center rounded-full border border-gray-300 text-gray-600 hover:bg-gray-50"
            aria-label="Next month"
          >
            &rsaquo;
          </button>
        </div>
        <button
          type="button"
          onClick={gotoToday}
          className="px-3 h-8 text-xs font-bold uppercase tracking-wider text-cwl-navy border border-gray-300 rounded hover:bg-gray-50"
        >
          Today
        </button>
      </div>

      {/* Weekday header */}
      <div className="grid grid-cols-7 text-[10px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200 pb-1 mb-1">
        {WEEKDAYS.map((d) => (
          <div key={d} className="px-1 text-center">{d}</div>
        ))}
      </div>

      {/* Month grid */}
      <div className="grid grid-cols-7 gap-px bg-gray-200 border border-gray-200 rounded-sm overflow-hidden">
        {cells.map((date) => {
          const inMonth = date.getMonth() === cursor.getMonth();
          const isToday = isSameDay(date, today);
          const key = dateKey(date);
          const dayGames = gamesByDate.get(key) || [];
          const visible = dayGames.slice(0, 3);
          const extra = dayGames.length - visible.length;
          return (
            <div
              key={key}
              className={`min-h-[88px] bg-white p-1 flex flex-col ${inMonth ? '' : 'bg-gray-50'}`}
            >
              <div className="flex items-center justify-between mb-0.5">
                <span
                  className={`inline-flex items-center justify-center text-[11px] font-bold w-5 h-5 rounded-full ${isToday ? 'bg-cwl-navy text-white' : ''} ${inMonth ? 'text-gray-800' : 'text-gray-400'}`}
                >
                  {date.getDate()}
                </span>
              </div>
              <div className="space-y-0.5 flex-1">
                {visible.map((g) => <GameChip key={g.id} game={g} />)}
                {extra > 0 && (
                  <div className="text-[10px] text-gray-500 pl-1">
                    {`+${extra} more`}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

ScheduleCalendar.propTypes = {
  games: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
    date: PropTypes.string,
  })).isRequired,
};

export default ScheduleCalendar;
