import PropTypes from 'prop-types';
import { outcomeShort } from './baseball';

function halfHeading(half, inning, homeName, awayName) {
  const batting = half === 'top' ? (awayName || 'Away') : (homeName || 'Home');
  const prefix = half === 'top' ? 'Top' : 'Bottom';
  return `${prefix} ${inning} — ${batting} batting`;
}

function groupByHalf(pas) {
  // Returns an array of { key, half, inning, pas } in sequence order.
  const groups = [];
  let current = null;
  pas.forEach((pa) => {
    const key = `${pa.inning}-${pa.half}`;
    if (!current || current.key !== key) {
      current = {
        key, half: pa.half, inning: pa.inning, pas: [],
      };
      groups.push(current);
    }
    current.pas.push(pa);
  });
  return groups;
}

function PlayLog({ pas, game }) {
  if (!pas || pas.length === 0) {
    return <p className="text-sm text-gray-500 italic">No plays recorded yet.</p>;
  }
  const ordered = pas.slice().sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
  const groups = groupByHalf(ordered);
  const homeName = game?.homeTeam?.name;
  const awayName = game?.awayTeam?.name;

  return (
    <div className="space-y-5">
      <div className="flex items-baseline gap-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 border-b border-gray-100 pb-1">
        <span className="w-6 shrink-0 text-right">#</span>
        <span className="min-w-[2.5rem] text-center">Play</span>
        <span className="flex-1">Batter vs. Pitcher</span>
        <span className="whitespace-nowrap font-normal normal-case tracking-normal">
          balls-strikes · RBI · R
        </span>
      </div>
      {groups.map((g) => (
        <div key={g.key}>
          <h3 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-1 mb-2">
            {halfHeading(g.half, g.inning, homeName, awayName)}
          </h3>
          <ul className="space-y-1">
            {g.pas.map((pa) => {
              const batter = pa.batter?.name || pa.batter?.email || 'Batter';
              const pitcher = pa.pitcher?.name || pa.pitcher?.email;
              const countTag = pa.finalCount?.balls != null && pa.finalCount?.strikes != null
                ? `${pa.finalCount.balls}-${pa.finalCount.strikes}`
                : null;
              const rbiTag = pa.rbi > 0 ? `${pa.rbi} RBI` : null;
              const runsTag = pa.runsScored > 0 ? `${pa.runsScored} R` : null;
              return (
                <li key={pa.id} className="flex items-baseline gap-3 text-sm">
                  <span className="font-mono text-[10px] font-bold text-gray-400 w-6 shrink-0 text-right">
                    {pa.sequence}
                  </span>
                  <span className="inline-block min-w-[2.5rem] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-cwl-cream text-cwl-navy text-center">
                    {outcomeShort(pa.outcome)}
                  </span>
                  <span className="flex-1 text-gray-800">
                    <span className="font-semibold">{batter}</span>
                    {pitcher && (
                      <span className="text-gray-500">
                        {' vs '}
                        {pitcher}
                      </span>
                    )}
                    {pa.notes && (
                      <span className="text-gray-500 italic">
                        {' — '}
                        {pa.notes}
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-gray-500 font-mono whitespace-nowrap">
                    {[countTag, rbiTag, runsTag].filter(Boolean).join(' · ')}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

PlayLog.propTypes = {
  pas: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
    sequence: PropTypes.number,
    half: PropTypes.string,
    inning: PropTypes.number,
  })),
  game: PropTypes.shape({
    homeTeam: PropTypes.shape({ name: PropTypes.string }),
    awayTeam: PropTypes.shape({ name: PropTypes.string }),
  }),
};

PlayLog.defaultProps = {
  pas: [],
  game: null,
};

export default PlayLog;
