import PropTypes from 'prop-types';
import { outcomeShort } from './baseball';

function halfLabel(half, inning) {
  return `${half === 'top' ? 'TOP' : 'BOT'} ${inning}`;
}

function subText(sub) {
  const inName = sub.playerIn?.name || sub.playerIn?.email || 'A player';
  const outName = sub.playerOut?.name || sub.playerOut?.email || 'a player';
  if (sub.type === 'in') return `${inName} entered the game`;
  if (sub.type === 'out') return `${outName} left the game`;
  if (sub.type === 'swap') return `${inName} subbed in for ${outName}`;
  return '';
}

function RecentPlays({ pas, subs, limit }) {
  const hasAny = (pas && pas.length > 0) || (subs && subs.length > 0);
  if (!hasAny) {
    return (
      <div className="text-sm text-gray-500 italic">No plays yet.</div>
    );
  }

  // Merge plays + subs into a single chronological list (newest first).
  const events = [
    ...(pas || []).map((pa) => ({ ...pa, kind: 'pa', ts: new Date(pa.createdAt || 0).getTime() })),
    ...(subs || []).map((sub) => ({ ...sub, kind: 'sub', ts: new Date(sub.createdAt || 0).getTime() })),
  ].sort((a, b) => b.ts - a.ts).slice(0, limit);

  return (
    <div>
      <div className="flex items-baseline gap-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 border-b border-gray-100 pb-1 mb-2">
        <span className="w-14 shrink-0">Inning</span>
        <span className="w-10">Play</span>
        <span className="flex-1">
          Batter
          {' '}
          <span className="font-normal normal-case tracking-normal">(balls-strikes · RBI)</span>
        </span>
      </div>
      <ul className="space-y-2">
        {events.map((ev) => {
          if (ev.kind === 'sub') {
            return (
              <li
                key={`sub-${ev.id}`}
                className="flex items-baseline gap-3 text-sm italic text-gray-600"
              >
                <span className="font-mono text-xs font-bold text-gray-500 w-14 shrink-0">
                  {halfLabel(ev.half, ev.inning)}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-gray-200 text-gray-700">
                  SUB
                </span>
                <span className="flex-1">{subText(ev)}</span>
              </li>
            );
          }
          const pa = ev;
          const batterName = pa.batter?.name || pa.batter?.email || 'Batter';
          const countTag = pa.finalCount?.balls != null && pa.finalCount?.strikes != null
            ? ` (${pa.finalCount.balls}-${pa.finalCount.strikes})`
            : '';
          const rbiTag = pa.rbi > 0 ? ` · ${pa.rbi} RBI` : '';
          return (
            <li key={`pa-${pa.id}`} className="flex items-baseline gap-3 text-sm">
              <span className="font-mono text-xs font-bold text-gray-500 w-14 shrink-0">
                {halfLabel(pa.half, pa.inning)}
              </span>
              <span className="font-semibold text-cwl-navy">
                {outcomeShort(pa.outcome)}
              </span>
              <span className="text-gray-800 flex-1">
                {batterName}
                <span className="text-gray-500">
                  {countTag}
                  {rbiTag}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

RecentPlays.propTypes = {
  pas: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
  })),
  subs: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
  })),
  limit: PropTypes.number,
};

RecentPlays.defaultProps = {
  pas: [],
  subs: [],
  limit: 10,
};

export default RecentPlays;
