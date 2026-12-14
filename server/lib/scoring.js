// Pure helpers for advancing live game state from a plate-appearance outcome.
// No database access, no side effects — caller is responsible for persisting.

const REGULATION_INNINGS = 3;
const MERCY_RUNS_PER_HALF = 6;

function emptyBases() {
  return { first: false, second: false, third: false };
}

function cloneState(state) {
  return {
    inning: state.inning,
    half: state.half,
    outs: state.outs,
    bases: { ...emptyBases(), ...(state.bases || {}) },
    awayScore: state.awayScore || 0,
    homeScore: state.homeScore || 0,
    halfRuns: state.halfRuns || 0,
  };
}

// Number of runners currently on base.
function runnersOn(bases) {
  return [bases.first, bases.second, bases.third].filter(Boolean).length;
}

// Apply runner-advancement for hit outcomes that score everyone on base.
// Returns { bases, runsScored }.
function clearAllRunnersAndPlace(bases, batterToBase) {
  const scored = runnersOn(bases);
  const next = emptyBases();
  if (batterToBase >= 1 && batterToBase <= 3) {
    if (batterToBase === 1) next.first = true;
    if (batterToBase === 2) next.second = true;
    if (batterToBase === 3) next.third = true;
  }
  // batterToBase === 4 (HR) → batter also scores; nobody on base after.
  const total = batterToBase === 4 ? scored + 1 : scored;
  return { bases: next, runsScored: total };
}

// Single: batter to 1st. 3rd scores. 2nd → 3rd. 1st → 2nd.
function applySingle(bases) {
  const runs = bases.third ? 1 : 0;
  return {
    bases: {
      first: true,
      second: !!bases.first,
      third: !!bases.second,
    },
    runsScored: runs,
  };
}

// Apply a caller-supplied list of per-base runner advancements. Any runner
// present on `preBases` without an explicit move stays put (Hold). Returns
// the new bases (batter not yet placed), runs scored, and any extra outs
// from runners thrown out on the basepaths.
function applyExplicitMoves(preBases, moves) {
  const next = { first: false, second: false, third: false };
  const handled = { first: false, second: false, third: false };
  let runsScored = 0;
  let extraOuts = 0;
  moves.forEach(({ from, to }) => {
    handled[from] = true;
    if (to === 'home') runsScored += 1;
    else if (to === 'out') extraOuts += 1;
    else next[to] = true;
  });
  ['first', 'second', 'third'].forEach((b) => {
    if (preBases[b] && !handled[b]) next[b] = true;
  });
  return { bases: next, runsScored, extraOuts };
}

// Walk / HBP: force-advance only. Batter to 1st.
// If 1st occupied, that runner forced to 2nd. If 1st+2nd, 2nd to 3rd. If
// loaded, 3rd scores.
function applyForceWalk(bases) {
  const next = { ...bases, first: true };
  let runs = 0;
  if (bases.first) {
    if (bases.second) {
      if (bases.third) {
        runs = 1;
        next.third = true;
        next.second = true;
      } else {
        next.third = true;
        next.second = true;
      }
    } else {
      next.second = true;
    }
  }
  return { bases: next, runsScored: runs };
}

export function applyAutoAdvance(currentState, pa) {
  const state = cloneState(currentState);
  const prevHomeScore = state.homeScore;
  let runsScored = 0;
  let basesPlayed = state.bases;
  const useExplicitMoves = Array.isArray(pa.runnerMoves) && pa.runnerMoves.length > 0;

  if (useExplicitMoves) {
    const moved = applyExplicitMoves(state.bases, pa.runnerMoves);
    basesPlayed = moved.bases;
    runsScored = moved.runsScored;
    state.outs += moved.extraOuts;
    switch (pa.outcome) {
      case 'home_run':
        runsScored += 1;
        break;
      case 'triple':
        basesPlayed = { ...basesPlayed, third: true };
        break;
      case 'double':
        basesPlayed = { ...basesPlayed, second: true };
        break;
      case 'single':
      case 'walk':
      case 'hit_by_pitch':
      case 'fielders_choice':
        basesPlayed = { ...basesPlayed, first: true };
        break;
      case 'sacrifice_fly':
      case 'strikeout':
      case 'out':
        state.outs += 1;
        break;
      default:
        break;
    }
  } else {
    switch (pa.outcome) {
      case 'home_run': {
        const r = clearAllRunnersAndPlace(state.bases, 4);
        basesPlayed = r.bases; runsScored = r.runsScored;
        break;
      }
      case 'triple': {
        const r = clearAllRunnersAndPlace(state.bases, 3);
        basesPlayed = r.bases; runsScored = r.runsScored;
        break;
      }
      case 'double': {
      // Small CWL field — runners typically score from anywhere.
        const r = clearAllRunnersAndPlace(state.bases, 2);
        basesPlayed = r.bases; runsScored = r.runsScored;
        break;
      }
      case 'single': {
        const r = applySingle(state.bases);
        basesPlayed = r.bases; runsScored = r.runsScored;
        break;
      }
      case 'walk':
      case 'hit_by_pitch': {
        const r = applyForceWalk(state.bases);
        basesPlayed = r.bases; runsScored = r.runsScored;
        break;
      }
      case 'strikeout':
      case 'out': {
        state.outs += 1;
        break;
      }
      case 'sacrifice_fly': {
        state.outs += 1;
        if (state.bases.third) {
          runsScored = 1;
          basesPlayed = { ...state.bases, third: false };
        }
        break;
      }
      case 'fielders_choice': {
      // Batter reaches 1st; one runner is out. Default: out the lead runner.
        state.outs += 1;
        const next = { ...state.bases, first: true };
        if (state.bases.third) next.third = false;
        else if (state.bases.second) next.second = false;
        basesPlayed = next;
        break;
      }
      default:
        break;
    }
  }

  state.bases = basesPlayed;

  // Apply runs to the batting team.
  if (runsScored > 0) {
    if (state.half === 'top') state.awayScore += runsScored;
    else state.homeScore += runsScored;
    state.halfRuns += runsScored;
  }

  // Walk-off: home takes the lead in the bottom of regulation or later.
  let gameEnded = false;
  if (
    state.half === 'bottom'
    && state.inning >= REGULATION_INNINGS
    && state.homeScore > state.awayScore
    && prevHomeScore <= state.awayScore
  ) {
    gameEnded = true;
  }

  // Mercy cap: half-inning ends at 6 runs in innings before regulation's
  // final inning. Runs from the triggering PA all count.
  let mercyTriggered = false;
  if (
    !gameEnded
    && state.inning < REGULATION_INNINGS
    && state.halfRuns >= MERCY_RUNS_PER_HALF
  ) {
    mercyTriggered = true;
  }

  // Inning rollover at 3 outs OR mercy cap. The game may end via the rollover
  // itself (top of 3+ with home leading, bottom of 3+ with score decisive) —
  // in that case we still zero outs/bases so liveState stays within the
  // schema validators, but we skip the half-flip / inning-bump so inning and
  // half honestly reflect where play stopped.
  let halfChanged = false;
  if (!gameEnded && (state.outs >= 3 || mercyTriggered)) {
    halfChanged = true;
    state.outs = 0;
    state.bases = emptyBases();
    state.halfRuns = 0;
    if (state.half === 'top') {
      if (state.inning >= REGULATION_INNINGS && state.homeScore > state.awayScore) {
        gameEnded = true;
      } else {
        state.half = 'bottom';
      }
    } else if (state.inning >= REGULATION_INNINGS && state.homeScore !== state.awayScore) {
      gameEnded = true;
    } else {
      state.half = 'top';
      state.inning += 1;
    }
  }

  return {
    state, runsScored, halfChanged, gameEnded, mercyTriggered,
  };
}

// Rebuild Game liveState + scores from scratch by replaying active PAs in
// sequence order. Used by the undo-last-PA flow so rewinds stay coherent with
// the same pure state machine that created the state in the first place.
export function rebuildGameStateFromPAs(activePAs) {
  const initial = {
    inning: 1,
    half: 'top',
    outs: 0,
    bases: { first: false, second: false, third: false },
    awayScore: 0,
    homeScore: 0,
    halfRuns: 0,
  };
  const final = activePAs.reduce(
    (acc, pa) => applyAutoAdvance(acc.state, {
      half: pa.half,
      outcome: pa.outcome,
      runnerMoves: (pa.runnerMoves || []).map((m) => ({ from: m.from, to: m.to })),
    }),
    { state: initial, gameEnded: false },
  );
  const { state } = final;
  return {
    liveState: {
      inning: state.inning,
      half: state.half === 'top' || state.half === 'bottom' ? state.half : 'top',
      outs: state.outs,
      bases: state.bases,
      halfRuns: state.halfRuns,
    },
    awayScore: state.awayScore,
    homeScore: state.homeScore,
    gameEnded: !!final.gameEnded,
  };
}

// Default basesReached value for a given outcome — used by the admin form to
// auto-fill the "bases reached" field when the user picks an outcome.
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
