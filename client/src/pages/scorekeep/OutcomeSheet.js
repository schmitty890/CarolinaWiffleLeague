import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { RUNNER_MOVE_OUTCOMES, defaultRunnerMoves } from '../../components/games/baseball';

const OUTCOME_BUTTONS = [
  {
    value: 'single', label: '1B', sub: 'Single', color: 'bg-blue-600 hover:bg-blue-700',
  },
  {
    value: 'double', label: '2B', sub: 'Double', color: 'bg-blue-700 hover:bg-blue-800',
  },
  {
    value: 'triple', label: '3B', sub: 'Triple', color: 'bg-purple-600 hover:bg-purple-700',
  },
  {
    value: 'home_run', label: 'HR', sub: 'Home Run', color: 'bg-cwl-red hover:bg-red-700',
  },
  {
    value: 'out', label: 'OUT', sub: 'In-play out', color: 'bg-gray-500 hover:bg-gray-600',
  },
  {
    value: 'sacrifice_fly', label: 'SF', sub: 'Sacrifice fly', color: 'bg-gray-500 hover:bg-gray-600',
  },
  {
    value: 'fielders_choice', label: 'FC', sub: "Fielder's choice", color: 'bg-gray-500 hover:bg-gray-600',
  },
];

const BASE_LABEL = { first: '1st', second: '2nd', third: '3rd' };
const DEST_BUTTONS = [
  { value: 'hold', label: 'Hold' },
  { value: 'second', label: '2nd' },
  { value: 'third', label: '3rd' },
  { value: 'home', label: 'Home' },
  { value: 'out', label: 'Out' },
];

// Limit the destination set per starting base — a runner on 3rd can only
// hold / score / be out; a runner on 1st doesn't need a "1st" option, etc.
function destsFor(fromBase) {
  if (fromBase === 'first') {
    return DEST_BUTTONS.filter((d) => ['hold', 'second', 'third', 'home', 'out'].includes(d.value));
  }
  if (fromBase === 'second') {
    return DEST_BUTTONS.filter((d) => ['hold', 'third', 'home', 'out'].includes(d.value));
  }
  // third
  return DEST_BUTTONS.filter((d) => ['hold', 'home', 'out'].includes(d.value));
}

function movesObjectFrom(defaults) {
  const m = {};
  defaults.forEach((d) => { m[d.from] = d.to; });
  return m;
}

function OutcomeSheet({ onPick, onCancel, bases }) {
  const [pendingOutcome, setPendingOutcome] = useState(null);
  const [moves, setMoves] = useState({});

  const occupiedBases = ['first', 'second', 'third'].filter((b) => bases?.[b]);
  const hasRunners = occupiedBases.length > 0;

  // Live preview of runs this PA will score — driven by the pending outcome
  // and current move selections. The server re-derives this; we show it to
  // the scorekeeper for confidence.
  const previewRuns = useMemo(() => {
    if (!pendingOutcome) return 0;
    const runnerRuns = Object.values(moves).filter((v) => v === 'home').length;
    return runnerRuns + (pendingOutcome === 'home_run' ? 1 : 0);
  }, [pendingOutcome, moves]);

  const handleOutcomeClick = (outcome) => {
    if (!hasRunners || !RUNNER_MOVE_OUTCOMES.has(outcome)) {
      // No advancement to pick — confirm immediately.
      onPick({ outcome, runnerMoves: [] });
      return;
    }
    const defaults = defaultRunnerMoves(outcome, bases);
    setMoves(movesObjectFrom(defaults));
    setPendingOutcome(outcome);
  };

  const setMove = (from, to) => {
    setMoves((prev) => ({ ...prev, [from]: to }));
  };

  const handleConfirm = () => {
    const runnerMoves = Object.entries(moves)
      .filter(([, to]) => to && to !== 'hold')
      .map(([from, to]) => ({ from, to }));
    onPick({ outcome: pendingOutcome, runnerMoves });
  };

  const handleBack = () => {
    setPendingOutcome(null);
    setMoves({});
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
      <button
        type="button"
        onClick={onCancel}
        aria-label="Close outcome picker"
        className="absolute inset-0 bg-black/50"
      />
      <div className="relative w-full sm:max-w-md sm:rounded-lg bg-white rounded-t-2xl shadow-2xl p-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-extrabold text-cwl-navy">
            {pendingOutcome ? 'Runner advancement' : 'In play — what happened?'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1 text-sm text-gray-600 hover:bg-gray-100 rounded-md"
          >
            Cancel
          </button>
        </div>

        {!pendingOutcome && (
          <div className="grid grid-cols-3 gap-2 mb-4">
            {OUTCOME_BUTTONS.map((b) => (
              <button
                key={b.value}
                type="button"
                onClick={() => handleOutcomeClick(b.value)}
                className={`h-20 rounded-md text-white font-bold flex flex-col items-center justify-center ${b.color} shadow-sm`}
              >
                <span className="text-xl">{b.label}</span>
                <span className="text-[10px] font-normal opacity-90 mt-0.5">{b.sub}</span>
              </button>
            ))}
          </div>
        )}

        {pendingOutcome && (
          <div className="space-y-3 mb-4">
            <p className="text-xs text-gray-600">
              {`Outcome: ${OUTCOME_BUTTONS.find((b) => b.value === pendingOutcome)?.sub || pendingOutcome}. Adjust where each runner ended up.`}
            </p>
            {occupiedBases.map((b) => (
              <div key={b} className="bg-gray-50 rounded-md p-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">
                  {`Runner on ${BASE_LABEL[b]}`}
                </div>
                <div className="flex flex-wrap gap-1">
                  {destsFor(b).map((d) => {
                    const selected = moves[b] === d.value || (!moves[b] && d.value === 'hold');
                    return (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setMove(b, d.value)}
                        className={`h-9 px-3 text-xs font-bold rounded border ${selected
                          ? 'bg-cwl-navy text-white border-cwl-navy'
                          : 'bg-white text-cwl-navy border-gray-300 hover:bg-gray-100'}`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {pendingOutcome && (
          <div className="flex items-center justify-between bg-gray-50 rounded-md p-3 mb-3">
            <span className="text-sm font-bold text-gray-700">Runs on this PA</span>
            <span className="font-mono font-extrabold text-xl tabular-nums w-6 text-center">
              {previewRuns}
            </span>
          </div>
        )}

        {pendingOutcome && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleBack}
              className="flex-1 h-11 rounded-md border border-gray-300 text-cwl-navy font-bold text-sm hover:bg-gray-50"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="flex-1 h-11 rounded-md bg-cwl-navy hover:bg-blue-900 text-white font-bold text-sm"
            >
              Confirm
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

OutcomeSheet.propTypes = {
  onPick: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  bases: PropTypes.shape({
    first: PropTypes.bool,
    second: PropTypes.bool,
    third: PropTypes.bool,
  }),
};

OutcomeSheet.defaultProps = {
  bases: { first: false, second: false, third: false },
};

export default OutcomeSheet;
