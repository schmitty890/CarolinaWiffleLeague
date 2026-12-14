// Pure helpers for rendering live game state and PA outcomes — no React.

const HALF_PREFIX = {
  top: 'TOP',
  middle: 'MID',
  bottom: 'BOT',
  end: 'END',
};

export function defaultLiveState() {
  return {
    inning: 1,
    half: 'top',
    outs: 0,
    bases: { first: false, second: false, third: false },
  };
}

export function halfInningLabel(liveState) {
  if (!liveState) return '';
  const prefix = HALF_PREFIX[liveState.half] || 'TOP';
  return `${prefix} ${liveState.inning}`;
}

export const OUTCOMES = [
  { value: 'single', label: 'Single (1B)' },
  { value: 'double', label: 'Double (2B)' },
  { value: 'triple', label: 'Triple (3B)' },
  { value: 'home_run', label: 'Home Run (HR)' },
  { value: 'walk', label: 'Walk (BB)' },
  { value: 'hit_by_pitch', label: 'Hit By Pitch (HBP)' },
  { value: 'strikeout', label: 'Strikeout (K)' },
  { value: 'out', label: 'Out (in play)' },
  { value: 'sacrifice_fly', label: 'Sacrifice Fly (SF)' },
  { value: 'fielders_choice', label: "Fielder's Choice (FC)" },
];

const OUTCOME_LABELS = OUTCOMES.reduce((acc, o) => {
  acc[o.value] = o.label;
  return acc;
}, {});

export function outcomeLabel(value) {
  return OUTCOME_LABELS[value] || value;
}

// Short tag for the table view (avoids the parenthetical).
export function outcomeShort(value) {
  switch (value) {
    case 'single': return '1B';
    case 'double': return '2B';
    case 'triple': return '3B';
    case 'home_run': return 'HR';
    case 'walk': return 'BB';
    case 'hit_by_pitch': return 'HBP';
    case 'strikeout': return 'K';
    case 'out': return 'OUT';
    case 'sacrifice_fly': return 'SF';
    case 'fielders_choice': return 'FC';
    default: return value;
  }
}

// Outcomes whose defaults affect existing runners — OutcomeSheet shows the
// runner-advancement picker for these. Strikeout / walk / hit-by-pitch aren't
// here: strikeout doesn't move anyone, walk/HBP are force-only (deterministic).
export const RUNNER_MOVE_OUTCOMES = new Set([
  'single', 'double', 'triple', 'home_run',
  'out', 'sacrifice_fly', 'fielders_choice',
]);

// Default per-runner destination for a given outcome, starting from current
// bases. Returns an array of { from, to } entries ready to use as runnerMoves
// (omits Holds since the server treats missing runners as "stay put").
export function defaultRunnerMoves(outcome, bases) {
  if (!RUNNER_MOVE_OUTCOMES.has(outcome)) return [];
  const moves = [];
  const has = {
    first: !!bases?.first, second: !!bases?.second, third: !!bases?.third,
  };
  switch (outcome) {
    case 'home_run':
      if (has.third) moves.push({ from: 'third', to: 'home' });
      if (has.second) moves.push({ from: 'second', to: 'home' });
      if (has.first) moves.push({ from: 'first', to: 'home' });
      break;
    case 'triple':
    case 'double':
      if (has.third) moves.push({ from: 'third', to: 'home' });
      if (has.second) moves.push({ from: 'second', to: 'home' });
      if (has.first) moves.push({ from: 'first', to: 'home' });
      break;
    case 'single':
      if (has.third) moves.push({ from: 'third', to: 'home' });
      if (has.second) moves.push({ from: 'second', to: 'third' });
      if (has.first) moves.push({ from: 'first', to: 'second' });
      break;
    case 'sacrifice_fly':
      if (has.third) moves.push({ from: 'third', to: 'home' });
      break;
    case 'fielders_choice':
      if (has.third) moves.push({ from: 'third', to: 'out' });
      else if (has.second) moves.push({ from: 'second', to: 'out' });
      else if (has.first) moves.push({ from: 'first', to: 'out' });
      break;
    case 'out':
    default:
      break;
  }
  return moves;
}

export function defaultBasesReached(outcome) {
  switch (outcome) {
    case 'home_run': return 4;
    case 'triple': return 3;
    case 'double': return 2;
    case 'single':
    case 'walk':
    case 'hit_by_pitch':
    case 'fielders_choice':
      return 1;
    default: return 0;
  }
}
