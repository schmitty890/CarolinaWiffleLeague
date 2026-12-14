import PropTypes from 'prop-types';

const HIT_OUTCOMES = new Set(['single', 'double', 'triple', 'home_run']);

function aggregateByInning(pas, half) {
  const runs = new Map();
  const hits = new Map();
  let totalRuns = 0;
  let totalHits = 0;
  pas.forEach((pa) => {
    if (pa.half !== half) return;
    const r = pa.runsScored || 0;
    runs.set(pa.inning, (runs.get(pa.inning) || 0) + r);
    totalRuns += r;
    if (HIT_OUTCOMES.has(pa.outcome)) {
      hits.set(pa.inning, (hits.get(pa.inning) || 0) + 1);
      totalHits += 1;
    }
  });
  return {
    runs,
    hits,
    totalRuns,
    totalHits,
  };
}

// Line score always shows at least the regulation number of columns so a
// fresh game still renders a full grid. CWL plays 3-inning regulation; grow
// if the game actually goes further (via liveState or existing PAs).
const REGULATION_INNINGS = 3;

function maxInningFrom(game, pas) {
  const fromState = game?.liveState?.inning || 0;
  const fromPAs = pas.reduce((m, pa) => Math.max(m, pa.inning || 0), 0);
  return Math.max(REGULATION_INNINGS, fromState, fromPAs);
}

function TeamRow({
  teamName, agg, innings, teamBattedInInning,
}) {
  return (
    <tr>
      <td className="px-2 py-1 font-semibold text-cwl-navy whitespace-nowrap">{teamName || '—'}</td>
      {innings.map((n) => (
        <td key={n} className="px-2 py-1 text-right font-mono tabular-nums">
          {teamBattedInInning(n) ? (agg.runs.get(n) || 0) : '–'}
        </td>
      ))}
      <td className="px-2 py-1 text-right font-mono font-bold tabular-nums border-l border-gray-200">{agg.totalRuns}</td>
      <td className="px-2 py-1 text-right font-mono tabular-nums">{agg.totalHits}</td>
    </tr>
  );
}

TeamRow.propTypes = {
  teamName: PropTypes.string,
  agg: PropTypes.shape({
    runs: PropTypes.instanceOf(Map).isRequired,
    totalRuns: PropTypes.number.isRequired,
    totalHits: PropTypes.number.isRequired,
  }).isRequired,
  innings: PropTypes.arrayOf(PropTypes.number).isRequired,
  teamBattedInInning: PropTypes.func.isRequired,
};

TeamRow.defaultProps = { teamName: '' };

function LineScore({ game, pas }) {
  const awayAgg = aggregateByInning(pas, 'top');
  const homeAgg = aggregateByInning(pas, 'bottom');
  const maxInning = maxInningFrom(game, pas);
  const innings = Array.from({ length: maxInning }, (_, i) => i + 1);

  // An inning gets a dash if the team never came to bat in that inning. For
  // away, that's the top of an inning that never happened (game ended in the
  // middle). For home, the bottom might be skipped if they led after the top.
  const lsInning = game?.liveState?.inning || 0;
  const lsHalf = game?.liveState?.half;
  const awayBatted = (n) => n < lsInning || (n === lsInning && (lsHalf === 'top' || lsHalf === 'bottom' || lsHalf === 'end'));
  const homeBatted = (n) => n < lsInning || (n === lsInning && (lsHalf === 'bottom' || lsHalf === 'end'));

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-xs border border-gray-200 rounded">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-2 py-1 text-left font-bold uppercase tracking-wider">Team</th>
            {innings.map((n) => (
              <th key={n} className="px-2 py-1 text-right font-bold w-7">{n}</th>
            ))}
            <th className="px-2 py-1 text-right font-bold border-l border-gray-200">R</th>
            <th className="px-2 py-1 text-right font-bold">H</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          <TeamRow
            teamName={game?.awayTeam?.name || 'Away'}
            agg={awayAgg}
            innings={innings}
            teamBattedInInning={awayBatted}
          />
          <TeamRow
            teamName={game?.homeTeam?.name || 'Home'}
            agg={homeAgg}
            innings={innings}
            teamBattedInInning={homeBatted}
          />
        </tbody>
      </table>
    </div>
  );
}

LineScore.propTypes = {
  game: PropTypes.shape({
    awayTeam: PropTypes.shape({ name: PropTypes.string }),
    homeTeam: PropTypes.shape({ name: PropTypes.string }),
    liveState: PropTypes.shape({
      inning: PropTypes.number,
      half: PropTypes.string,
    }),
  }).isRequired,
  pas: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
};

export default LineScore;
