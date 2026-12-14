import {
  useCallback, useEffect, useMemo, useState,
} from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import BasesDiamond from '../../components/games/BasesDiamond';
import OutsDots from '../../components/games/OutsDots';
import { halfInningLabel, defaultBasesReached } from '../../components/games/baseball';
import OutcomeSheet from './OutcomeSheet';

import { API_BASE } from '../../config';

function dateLabel(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase();
}

function RosterSheet({
  game, allPlayers, editableSides, onCancel, onAdd, onMarkLeft, onSwap, onMove, saving,
}) {
  const [pickingSide, setPickingSide] = useState(null);
  const [swapping, setSwapping] = useState(null); // { side, playerId } | null

  const renderSide = (side) => {
    const team = side === 'home' ? game.homeTeam : game.awayTeam;
    const teamId = team?.id;
    const slots = ((game.lineups || {})[side] || [])
      .filter((s) => s.player)
      .slice()
      .sort((a, b) => a.order - b.order);
    const editable = !!editableSides[side];
    const inLineupIds = new Set(slots.map((s) => s.player?.id || s.player));
    const roster = (allPlayers || []).filter((p) => (
      p.currentTeam?.id === teamId && !inLineupIds.has(p.id)
    ));

    return (
      <div className="border border-gray-200 rounded-md overflow-hidden">
        <div className="px-3 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <span className="font-bold text-cwl-navy text-sm">{team?.name || side}</span>
          <span className="text-[10px] uppercase tracking-wider text-gray-500">
            {`${slots.filter((s) => s.status !== 'left').length} active`}
          </span>
        </div>
        <ul className="divide-y divide-gray-100">
          {slots.length === 0 && (
            <li className="px-3 py-2 text-xs text-gray-500 italic">No lineup set.</li>
          )}
          {slots.map((slot, i) => {
            const isLeft = slot.status === 'left';
            const isFirst = i === 0;
            const isLast = i === slots.length - 1;
            const isSwappingThis = swapping?.side === side
              && swapping?.playerId === slot.player.id;
            return (
              <li key={slot.player.id} className="text-sm">
                <div
                  className={`px-3 py-2 flex items-center justify-between gap-2 ${isLeft ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {editable && !isLeft && (
                      <span className="flex flex-col leading-none">
                        <button
                          type="button"
                          onClick={() => onMove(side, slot.player.id, 'up')}
                          disabled={isFirst || saving}
                          aria-label="Move up"
                          className="text-cwl-navy hover:bg-gray-100 disabled:opacity-30
                            disabled:cursor-not-allowed rounded h-4 w-5 text-[10px]"
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          onClick={() => onMove(side, slot.player.id, 'down')}
                          disabled={isLast || saving}
                          aria-label="Move down"
                          className="text-cwl-navy hover:bg-gray-100 disabled:opacity-30
                            disabled:cursor-not-allowed rounded h-4 w-5 text-[10px]"
                        >
                          ▼
                        </button>
                      </span>
                    )}
                    <span className="font-mono text-xs text-gray-500 w-5 text-right">{slot.order}</span>
                    <span className="font-semibold text-cwl-navy truncate">
                      {slot.player.name || slot.player.email}
                    </span>
                    {isLeft && (
                      <span className="px-1.5 py-0.5 rounded bg-gray-200 text-[9px] font-bold uppercase tracking-wider text-gray-700">
                        Left
                      </span>
                    )}
                  </div>
                  {editable && !isLeft && (
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setSwapping(
                          isSwappingThis ? null : { side, playerId: slot.player.id },
                        )}
                        disabled={saving}
                        className="text-[11px] font-semibold uppercase tracking-wider
                          text-cwl-navy hover:underline disabled:opacity-50"
                      >
                        {isSwappingThis ? 'Cancel' : 'Sub'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onMarkLeft(side, slot.player.id)}
                        disabled={saving}
                        className="text-[11px] font-semibold uppercase tracking-wider
                          text-cwl-red hover:underline disabled:opacity-50"
                      >
                        Left ✗
                      </button>
                    </div>
                  )}
                </div>
                {isSwappingThis && (
                  <div className="border-t border-gray-200 bg-cwl-cream/60">
                    <div className="px-3 py-1.5 flex items-center justify-between">
                      <span className="text-[11px] uppercase tracking-wider font-semibold text-gray-700 truncate">
                        {`Sub ${slot.player.name || slot.player.email} for…`}
                      </span>
                    </div>
                    <ul className="max-h-48 overflow-y-auto divide-y divide-gray-100 bg-white">
                      {roster.length === 0 && (
                        <li className="px-3 py-2 text-xs text-gray-500 italic">
                          No bench players available — everyone&rsquo;s already in the lineup.
                        </li>
                      )}
                      {roster.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={async () => {
                              await onSwap(side, slot.player.id, p.id);
                              setSwapping(null);
                            }}
                            disabled={saving}
                            className="w-full text-left px-3 py-2 hover:bg-gray-50 disabled:opacity-50 text-sm"
                          >
                            <span className="font-semibold text-cwl-navy">
                              {p.name || p.email}
                            </span>
                            {p.jerseyNumber != null && (
                              <span className="ml-2 text-xs font-mono text-gray-500">{`#${p.jerseyNumber}`}</span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {editable && pickingSide !== side && (
          <button
            type="button"
            onClick={() => setPickingSide(side)}
            className="w-full px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-cwl-navy bg-cwl-cream hover:bg-yellow-50 border-t border-gray-200"
          >
            + Add player
          </button>
        )}
        {editable && pickingSide === side && (
          <div className="border-t border-gray-200">
            <div className="px-3 py-1.5 bg-gray-50 flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-gray-600">
                Pick a player
              </span>
              <button
                type="button"
                onClick={() => setPickingSide(null)}
                className="text-[11px] text-gray-500 hover:text-cwl-navy"
              >
                Close
              </button>
            </div>
            <ul className="max-h-48 overflow-y-auto divide-y divide-gray-100">
              {roster.length === 0 && (
                <li className="px-3 py-2 text-xs text-gray-500 italic">
                  Everyone on the roster is already in the lineup.
                </li>
              )}
              {roster.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={async () => {
                      await onAdd(side, p.id);
                      setPickingSide(null);
                    }}
                    disabled={saving}
                    className="w-full text-left px-3 py-2 hover:bg-gray-50 disabled:opacity-50 text-sm"
                  >
                    <span className="font-semibold text-cwl-navy">
                      {p.name || p.email}
                    </span>
                    {p.jerseyNumber != null && (
                      <span className="ml-2 text-xs font-mono text-gray-500">{`#${p.jerseyNumber}`}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
      <button
        type="button"
        onClick={onCancel}
        aria-label="Close roster sheet"
        className="absolute inset-0 bg-black/50"
      />
      <div className="relative w-full sm:max-w-lg sm:rounded-lg bg-white rounded-t-2xl shadow-2xl p-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-extrabold text-cwl-navy">Mid-game roster</h2>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1 text-sm text-gray-600 hover:bg-gray-100 rounded-md"
          >
            Done
          </button>
        </div>
        <p className="text-xs text-gray-500 mb-3">
          Add late arrivals, sub a player out (current count carries over),
          reorder the lineup with ▲▼, or mark a player as left. The batting
          order skips left players from the next at-bat onward.
        </p>
        <div className="space-y-3">
          {renderSide('away')}
          {renderSide('home')}
        </div>
      </div>
    </div>
  );
}

RosterSheet.propTypes = {
  game: PropTypes.shape({
    awayTeam: PropTypes.shape({ id: PropTypes.string, name: PropTypes.string }),
    homeTeam: PropTypes.shape({ id: PropTypes.string, name: PropTypes.string }),
    lineups: PropTypes.shape({}),
  }).isRequired,
  allPlayers: PropTypes.arrayOf(PropTypes.shape({})),
  editableSides: PropTypes.shape({
    home: PropTypes.bool,
    away: PropTypes.bool,
  }).isRequired,
  onCancel: PropTypes.func.isRequired,
  onAdd: PropTypes.func.isRequired,
  onMarkLeft: PropTypes.func.isRequired,
  onSwap: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
  saving: PropTypes.bool,
};

RosterSheet.defaultProps = {
  allPlayers: [],
  saving: false,
};

function PitcherSheet({
  fieldingRoster, currentPitcherId, onPick, onCancel, saving,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
      <button
        type="button"
        onClick={onCancel}
        aria-label="Close pitcher picker"
        className="absolute inset-0 bg-black/50"
      />
      <div className="relative w-full sm:max-w-md sm:rounded-lg bg-white rounded-t-2xl shadow-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-extrabold text-cwl-navy">Swap pitcher</h2>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1 text-sm text-gray-600 hover:bg-gray-100 rounded-md"
          >
            Cancel
          </button>
        </div>
        <p className="text-xs text-gray-500 mb-3">Pick a new pitcher from the fielding team’s roster.</p>
        <ul className="max-h-80 overflow-y-auto divide-y divide-gray-100">
          {fieldingRoster.length === 0 && (
            <li className="py-3 text-sm text-gray-500 italic">
              No players on the fielding team’s roster.
            </li>
          )}
          {fieldingRoster.map((p) => {
            const isCurrent = p.id === currentPitcherId;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onPick(p.id)}
                  disabled={saving || isCurrent}
                  className={`w-full text-left p-3 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between ${isCurrent ? 'bg-cwl-cream' : ''}`}
                >
                  <div>
                    <div className="font-semibold text-cwl-navy">
                      {p.name || p.email}
                      {p.jerseyNumber != null && (
                        <span className="ml-2 text-xs font-mono text-gray-500">{`#${p.jerseyNumber}`}</span>
                      )}
                    </div>
                    {p.throws && (
                      <div className="text-xs text-gray-500 mt-0.5">{`Throws ${p.throws}`}</div>
                    )}
                  </div>
                  {isCurrent && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-cwl-navy">Current</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

PitcherSheet.propTypes = {
  fieldingRoster: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  currentPitcherId: PropTypes.string,
  onPick: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  saving: PropTypes.bool,
};

PitcherSheet.defaultProps = {
  currentPitcherId: null,
  saving: false,
};

const FIELDING_POSITIONS = ['LF', 'RF'];

function FieldingSheet({
  fieldingRoster, currentPitcherId, slots, onSave, onCancel, saving,
}) {
  // Local working copy so the captain can stage multiple edits and save once.
  const [draft, setDraft] = useState(() => slots.map((s) => ({
    playerId: s.player?.id || s.player || '',
    position: FIELDING_POSITIONS.includes(s.position) ? s.position : 'LF',
  })));

  const setSlot = (i, patch) => {
    setDraft((d) => d.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  };
  const removeSlot = (i) => {
    setDraft((d) => d.filter((_, idx) => idx !== i));
  };
  const addSlot = () => {
    // Default the new slot's position to whichever of LF/RF isn't already
    // taken — captain can override.
    const taken = new Set(draft.map((s) => s.position));
    const nextPosition = FIELDING_POSITIONS.find((p) => !taken.has(p)) || 'LF';
    setDraft((d) => [...d, { playerId: '', position: nextPosition }]);
  };

  const usedIds = new Set();
  draft.forEach((s) => { if (s.playerId) usedIds.add(s.playerId); });
  if (currentPitcherId) usedIds.add(currentPitcherId);

  const canSave = draft.every((s) => s.playerId && FIELDING_POSITIONS.includes(s.position));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center">
      <button
        type="button"
        onClick={onCancel}
        aria-label="Close fielding picker"
        className="absolute inset-0 bg-black/50"
      />
      <div className="relative w-full sm:max-w-md sm:rounded-lg bg-white rounded-t-2xl shadow-2xl p-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-extrabold text-cwl-navy">Edit fielders</h2>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1 text-sm text-gray-600 hover:bg-gray-100 rounded-md"
          >
            Cancel
          </button>
        </div>
        <p className="text-xs text-gray-500 mb-3">
          The pitcher is set separately. Add up to 2 other fielders and pick
          LF or RF for each.
        </p>
        <ul className="space-y-3">
          {draft.map((slot, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <li key={i} className="flex flex-wrap items-center gap-2 border border-gray-200 rounded-md p-2">
              <select
                value={slot.position}
                onChange={(e) => setSlot(i, { position: e.target.value })}
                aria-label="Position"
                className="w-20 px-2 py-1 text-sm border border-gray-300 rounded-md
                  text-cwl-navy font-mono focus:outline-none focus:ring-2
                  focus:ring-cwl-navy"
              >
                {FIELDING_POSITIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <select
                value={slot.playerId}
                onChange={(e) => setSlot(i, { playerId: e.target.value })}
                aria-label="Fielder"
                className="flex-1 px-2 py-1 text-sm border border-gray-300 rounded-md
                  text-cwl-navy focus:outline-none focus:ring-2 focus:ring-cwl-navy"
              >
                <option value="">— pick a player —</option>
                {fieldingRoster
                  .filter((p) => p.id === slot.playerId
                    || (!usedIds.has(p.id) && p.id !== currentPitcherId))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name || p.email}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() => removeSlot(i)}
                className="text-[11px] font-semibold uppercase tracking-wider
                  text-cwl-red hover:underline"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        {draft.length < 2 && (
          <button
            type="button"
            onClick={addSlot}
            className="mt-3 w-full px-3 py-2 text-sm font-semibold text-cwl-navy
              bg-cwl-cream hover:bg-yellow-50 border border-cwl-navy/30 rounded-md"
          >
            + Add fielder
          </button>
        )}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => onSave(draft.filter((s) => s.playerId))}
            disabled={!canSave || saving}
            className="flex-1 px-3 py-2 text-sm font-bold text-white bg-cwl-navy
              hover:bg-blue-900 rounded-md disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

FieldingSheet.propTypes = {
  fieldingRoster: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  currentPitcherId: PropTypes.string,
  slots: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  onSave: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  saving: PropTypes.bool,
};

FieldingSheet.defaultProps = {
  currentPitcherId: null,
  saving: false,
};

function FinalPanel({
  gameId, awayTeam, homeTeam, awayScore, homeScore,
}) {
  const awayName = awayTeam?.name || 'Away';
  const homeName = homeTeam?.name || 'Home';
  let summary;
  if (awayScore > homeScore) summary = `${awayName} win, ${awayScore}–${homeScore}`;
  else if (homeScore > awayScore) summary = `${homeName} win, ${homeScore}–${awayScore}`;
  else summary = `Tied, ${homeScore}–${awayScore}`;

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="max-w-sm w-full text-center bg-white border border-gray-200 rounded-xl shadow-sm p-6 space-y-4">
        <span className="inline-block px-3 py-1 rounded-full bg-cwl-red text-white text-xs font-extrabold tracking-[0.2em]">
          FINAL
        </span>
        <p className="text-lg font-extrabold text-cwl-navy leading-snug">{summary}</p>
        <div className="flex flex-col gap-2 pt-2">
          <Link
            to={`/games/${gameId}`}
            className="block w-full h-11 leading-[44px] rounded-md bg-cwl-navy hover:bg-blue-900 text-white font-bold text-sm"
          >
            View box score
          </Link>
          <Link
            to="/admin/games"
            className="block w-full h-11 leading-[44px] rounded-md border border-gray-300 text-cwl-navy font-bold text-sm hover:bg-gray-50"
          >
            Back to games
          </Link>
        </div>
      </div>
    </div>
  );
}

FinalPanel.propTypes = {
  gameId: PropTypes.string.isRequired,
  awayTeam: PropTypes.shape({ name: PropTypes.string }),
  homeTeam: PropTypes.shape({ name: PropTypes.string }),
  awayScore: PropTypes.number,
  homeScore: PropTypes.number,
};

FinalPanel.defaultProps = {
  awayTeam: null,
  homeTeam: null,
  awayScore: 0,
  homeScore: 0,
};

function LiveScorekeep({
  game, token, allPlayers, editableSides, onGameRefresh, onEditLineups,
}) {
  const [balls, setBalls] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [batterIndex, setBatterIndex] = useState({ home: 0, away: 0 });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pitcherSheetOpen, setPitcherSheetOpen] = useState(false);
  const [fieldingSheetOpen, setFieldingSheetOpen] = useState(false);
  const [savingFielding, setSavingFielding] = useState(false);
  const [rosterSheetOpen, setRosterSheetOpen] = useState(false);
  const [rosterSaving, setRosterSaving] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [swappingPitcher, setSwappingPitcher] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [error, setError] = useState('');
  const [mercyNotice, setMercyNotice] = useState(false);

  const ls = game.liveState || {
    half: 'top', inning: 1, outs: 0, bases: {},
  };
  const isTopHalf = ls.half === 'top';

  // The team batting now (top → away, bottom → home).
  const battingSide = isTopHalf ? 'away' : 'home';
  const fieldingSide = isTopHalf ? 'home' : 'away';

  const lineups = useMemo(() => game.lineups || {}, [game.lineups]);
  const battingSlots = useMemo(() => (
    (lineups[battingSide] || [])
      .filter((s) => s.player)
      .slice()
      .sort((a, b) => a.order - b.order)
  ), [lineups, battingSide]);

  const slotsSize = Math.max(1, battingSlots.length);

  // Walk forward from `fromIdx`, wrapping, skipping any slot marked 'left'.
  // Returns the index of the next active slot, or -1 if everyone has left.
  const findActiveFrom = (slots, fromIdx) => {
    const size = slots.length;
    if (size === 0) return -1;
    for (let step = 0; step < size; step += 1) {
      const idx = (((fromIdx + step) % size) + size) % size;
      if (slots[idx]?.status !== 'left') return idx;
    }
    return -1;
  };

  const findActiveBackwardFrom = (slots, fromIdx) => {
    const size = slots.length;
    if (size === 0) return -1;
    for (let step = 0; step < size; step += 1) {
      const idx = (((fromIdx - step) % size) + size) % size;
      if (slots[idx]?.status !== 'left') return idx;
    }
    return -1;
  };

  const currentBatterIdx = useMemo(
    () => findActiveFrom(battingSlots, batterIndex[battingSide]),
    [battingSlots, batterIndex, battingSide],
  );
  const currentBatter = currentBatterIdx >= 0
    ? (battingSlots[currentBatterIdx]?.player || null)
    : null;

  // Next 3 active batters after the current one (wrapping). Powers the
  // "Up next" strip on the main score view.
  const upNextSlots = useMemo(() => {
    const out = [];
    const size = battingSlots.length;
    if (size === 0 || currentBatterIdx < 0) return out;
    let cursor = currentBatterIdx;
    for (let i = 0; i < 3; i += 1) {
      cursor = findActiveFrom(battingSlots, (cursor + 1) % size);
      if (cursor < 0 || cursor === currentBatterIdx) break;
      out.push(battingSlots[cursor]);
    }
    return out;
  }, [battingSlots, currentBatterIdx]);

  const startingPitcherKey = isTopHalf ? 'homeStartingPitcher' : 'awayStartingPitcher';
  const currentPitcher = lineups[startingPitcherKey] || null;

  const fielding = useMemo(() => game.fielding || {}, [game.fielding]);
  const fieldingSlots = useMemo(() => (
    (fielding[fieldingSide] || []).filter((s) => s.player)
  ), [fielding, fieldingSide]);

  // Fielding team's full roster — sourced from /api/users so we can offer any
  // rostered player as a pitcher swap target (not just the lineup).
  const fieldingTeamId = isTopHalf ? game.homeTeam?.id : game.awayTeam?.id;
  const fieldingRoster = useMemo(() => (
    (allPlayers || []).filter((p) => p.currentTeam?.id === fieldingTeamId)
  ), [allPlayers, fieldingTeamId]);

  const canSwapPitcher = !!editableSides[fieldingSide];
  const canUndo = !!(editableSides.home || editableSides.away);
  const isFinal = game.status === 'final';

  // Auto-dismiss the mercy-rule banner after a few seconds.
  useEffect(() => {
    if (!mercyNotice) return undefined;
    const t = setTimeout(() => setMercyNotice(false), 4000);
    return () => clearTimeout(t);
  }, [mercyNotice]);

  // Reset count when half flips (server-side auto-advance).
  useEffect(() => {
    setBalls(0);
    setStrikes(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ls.half, ls.inning]);

  const commitPA = useCallback(async ({ outcome, runnerMoves = [] }) => {
    if (!currentBatter || !currentPitcher) {
      setError('Pick a batter and pitcher first.');
      return;
    }
    setCommitting(true);
    setError('');
    try {
      const body = {
        inning: ls.inning,
        half: ls.half,
        batter: currentBatter.id,
        pitcher: currentPitcher.id,
        outcome,
        basesReached: defaultBasesReached(outcome),
        runnerMoves,
        finalCount: { balls, strikes },
        notes: '',
      };
      const res = await fetch(`${API_BASE}/api/admin/games/${game.id}/plate-appearances`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');

      // Advance batter pointer for the side that just batted, skipping any
      // slots flagged as left mid-game.
      setBatterIndex((b) => {
        if (slotsSize === 0) return b;
        const next = findActiveFrom(battingSlots, (currentBatterIdx + 1) % slotsSize);
        return { ...b, [battingSide]: next >= 0 ? next : currentBatterIdx };
      });
      setBalls(0);
      setStrikes(0);
      setSheetOpen(false);
      if (data.mercyTriggered) setMercyNotice(true);
      // Refresh game so the parent picks up new liveState (bases / outs / score / half).
      await onGameRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setCommitting(false);
    }
  }, [
    currentBatter, currentPitcher, ls.inning, ls.half, balls, strikes,
    game.id, token, battingSide, battingSlots, slotsSize, currentBatterIdx,
    onGameRefresh,
  ]);

  const swapPitcher = async (newPitcherId) => {
    setSwappingPitcher(true);
    setError('');
    try {
      // Build the body: keep the existing lineup as-is, just change the
      // starting pitcher. Need to send the players array for the side too.
      const sidePlayers = (lineups[fieldingSide] || [])
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((slot, i) => ({ player: slot.player?.id || slot.player, order: i + 1 }));
      const res = await fetch(`${API_BASE}/api/games/${game.id}/lineup/${fieldingSide}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ players: sidePlayers, startingPitcher: newPitcherId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Swap failed');
      setPitcherSheetOpen(false);
      await onGameRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSwappingPitcher(false);
    }
  };

  const saveFielding = async (side, slots) => {
    setSavingFielding(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/games/${game.id}/fielding/${side}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ slots }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setFieldingSheetOpen(false);
      await onGameRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingFielding(false);
    }
  };

  const addPlayerToLineup = async (side, playerId) => {
    setRosterSaving(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/games/${game.id}/lineup/${side}/players`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ playerId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Add failed');
      await onGameRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setRosterSaving(false);
    }
  };

  const markPlayerLeft = async (side, playerId) => {
    setRosterSaving(true);
    setError('');
    try {
      const res = await fetch(
        `${API_BASE}/api/games/${game.id}/lineup/${side}/players/${playerId}/leave`,
        {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Mark left failed');
      await onGameRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setRosterSaving(false);
    }
  };

  const swapBatter = async (side, oldPlayerId, newPlayerId) => {
    setRosterSaving(true);
    setError('');
    try {
      const res = await fetch(
        `${API_BASE}/api/games/${game.id}/lineup/${side}/players/${oldPlayerId}/swap`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ newPlayerId }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sub failed');
      await onGameRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setRosterSaving(false);
    }
  };

  const reorderLineup = async (side, orderedPlayerIds) => {
    // Snapshot the current batter so we can re-anchor the rotation index
    // after the lineup re-sorts — the numeric index would otherwise point
    // at a different player.
    const anchorPlayerId = side === battingSide ? (currentBatter?.id || null) : null;
    setRosterSaving(true);
    setError('');
    try {
      const res = await fetch(
        `${API_BASE}/api/games/${game.id}/lineup/${side}/order`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ orderedPlayerIds }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reorder failed');
      if (anchorPlayerId && data.game?.lineups?.[side]) {
        const newSlots = (data.game.lineups[side] || [])
          .filter((s) => s.player)
          .slice()
          .sort((a, b) => a.order - b.order);
        const newIdx = newSlots.findIndex((s) => (s.player?.id || s.player) === anchorPlayerId);
        if (newIdx >= 0) {
          setBatterIndex((b) => ({ ...b, [side]: newIdx }));
        }
      }
      await onGameRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setRosterSaving(false);
    }
  };

  const moveLineupPlayer = (side, playerId, direction) => {
    const orderedIds = ((lineups[side] || []) || [])
      .filter((s) => s.player)
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((s) => s.player?.id || s.player);
    const idx = orderedIds.indexOf(playerId);
    if (idx < 0) return undefined;
    const swapWith = direction === 'up' ? idx - 1 : idx + 1;
    if (swapWith < 0 || swapWith >= orderedIds.length) return undefined;
    const next = [...orderedIds];
    [next[idx], next[swapWith]] = [next[swapWith], next[idx]];
    return reorderLineup(side, next);
  };

  const undoLastPA = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Undo last play? This rewinds the score, outs, and bases.')) return;
    setUndoing(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/games/${game.id}/plate-appearances/undo-last`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Undo failed');

      // Roll back the batter index for whichever side was batting in the
      // undone PA (derived from its half, not the current half — the undo may
      // have flipped us back across a half-inning boundary).
      const undoneSide = data.undonePA?.half === 'top' ? 'away' : 'home';
      setBatterIndex((b) => {
        const undoneSlots = (lineups[undoneSide] || [])
          .filter((s) => s.player)
          .slice()
          .sort((a, b2) => a.order - b2.order);
        const size = undoneSlots.length;
        if (size === 0) return b;
        const target = findActiveBackwardFrom(undoneSlots, b[undoneSide] - 1);
        return { ...b, [undoneSide]: target >= 0 ? target : b[undoneSide] };
      });
      setBalls(0);
      setStrikes(0);
      await onGameRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setUndoing(false);
    }
  };

  const undoHalfInning = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Undo the entire half-inning? Every play from this half will be removed.')) return;
    setUndoing(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/games/${game.id}/plate-appearances/undo-half-inning`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Undo failed');

      // The wiped half's batters were all on the same side; roll their batter
      // index back by the number of PAs removed.
      const undoneSide = data.undoneHalf === 'top' ? 'away' : 'home';
      const count = Number(data.undoneCount) || 0;
      setBatterIndex((b) => {
        const undoneSlots = (lineups[undoneSide] || [])
          .filter((s) => s.player)
          .slice()
          .sort((a, b2) => a.order - b2.order);
        const size = undoneSlots.length;
        if (size === 0) return b;
        // Step backward `count` active slots — skip 'left' along the way.
        let cursor = b[undoneSide];
        for (let i = 0; i < count; i += 1) {
          cursor = findActiveBackwardFrom(undoneSlots, cursor - 1);
          if (cursor < 0) break;
        }
        const target = cursor >= 0 ? cursor : findActiveFrom(undoneSlots, 0);
        return { ...b, [undoneSide]: target >= 0 ? target : b[undoneSide] };
      });
      setBalls(0);
      setStrikes(0);
      await onGameRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setUndoing(false);
    }
  };

  // Pitch buttons.
  const handleBall = () => {
    const next = balls + 1;
    if (next >= 4) {
      commitPA({ outcome: 'walk' });
    } else {
      setBalls(next);
    }
  };
  const handleStrike = () => {
    const next = strikes + 1;
    if (next >= 3) {
      commitPA({ outcome: 'strikeout' });
    } else {
      setStrikes(next);
    }
  };
  const handleFoul = () => {
    if (strikes >= 2) return; // foul-strike rule
    setStrikes(strikes + 1);
  };
  const handleInPlay = () => setSheetOpen(true);
  const handleOutcomePick = ({ outcome, runnerMoves }) => {
    commitPA({ outcome, runnerMoves });
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Top status bar */}
      <header className="sticky top-0 z-10 bg-cwl-navy text-white px-3 py-2">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
          <div className="flex items-center gap-1">
            <Link to="/admin/games" className="px-2 py-1 hover:bg-blue-900 rounded">← Admin</Link>
            {canUndo && (
              <button
                type="button"
                onClick={undoLastPA}
                disabled={undoing || committing}
                className="px-2 py-1 hover:bg-blue-900 rounded disabled:opacity-50"
              >
                ↶ Undo
              </button>
            )}
            {canUndo && (
              <button
                type="button"
                onClick={undoHalfInning}
                disabled={undoing || committing}
                className="px-2 py-1 hover:bg-blue-900 rounded disabled:opacity-50"
              >
                ↺ Undo half
              </button>
            )}
            {canUndo && onEditLineups && (
              <button
                type="button"
                onClick={onEditLineups}
                className="px-2 py-1 hover:bg-blue-900 rounded"
              >
                Lineups
              </button>
            )}
            {(editableSides.home || editableSides.away) && (
              <button
                type="button"
                onClick={() => setRosterSheetOpen(true)}
                className="px-2 py-1 hover:bg-blue-900 rounded"
              >
                Roster
              </button>
            )}
          </div>
          <span>
            {`${dateLabel(game.date)} · ${halfInningLabel(ls)}`}
            {game.status === 'final' && (
              <span className="ml-2 px-1.5 py-0.5 rounded bg-cwl-red text-white text-[10px] font-bold tracking-wider">
                FINAL
              </span>
            )}
          </span>
          <span className="font-mono text-base tabular-nums">{`${balls}-${strikes}`}</span>
        </div>
      </header>

      {/* Score row */}
      <div className="bg-white border-b border-gray-200 px-3 py-2 grid grid-cols-[1fr_auto] items-center">
        <div className="space-y-0.5">
          <div className="flex items-center justify-between">
            <span className={`text-sm font-semibold ${isTopHalf ? 'text-cwl-navy' : 'text-gray-700'}`}>
              {game.awayTeam?.name || 'Away'}
            </span>
            <span className="font-mono font-extrabold text-xl tabular-nums">{game.awayScore || 0}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className={`text-sm font-semibold ${!isTopHalf ? 'text-cwl-navy' : 'text-gray-700'}`}>
              {game.homeTeam?.name || 'Home'}
            </span>
            <span className="font-mono font-extrabold text-xl tabular-nums">{game.homeScore || 0}</span>
          </div>
        </div>
        <div className="pl-4 flex items-center gap-3">
          <BasesDiamond
            first={!!ls.bases?.first}
            second={!!ls.bases?.second}
            third={!!ls.bases?.third}
          />
          <OutsDots outs={ls.outs || 0} />
        </div>
      </div>

      {/* Current batter / Up next / In the field */}
      <div className="px-3 py-3 bg-cwl-cream border-b border-gray-200">
        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Now batting</div>
        <div className="text-lg font-extrabold text-cwl-navy">
          {currentBatter
            ? `${currentBatter.name || currentBatter.email}${currentBatter.jerseyNumber != null ? ` #${currentBatter.jerseyNumber}` : ''}`
            : <span className="text-cwl-red">No lineup set</span>}
        </div>

        {upNextSlots.length > 0 && (
          <button
            type="button"
            onClick={() => setRosterSheetOpen(true)}
            className="mt-1 text-xs text-gray-600 hover:text-cwl-navy text-left w-full"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mr-1">
              Up next:
            </span>
            {upNextSlots.map((s, i) => {
              const first = (s.player.name || s.player.email || '').split(' ')[0];
              return (
                <span key={s.player.id}>
                  {i > 0 && <span className="text-gray-400 mx-1">·</span>}
                  <span className="font-mono text-[10px] text-gray-500">
                    {`#${s.order}`}
                  </span>
                  {' '}
                  <span>{first}</span>
                </span>
              );
            })}
          </button>
        )}

        <div className="mt-2 pt-2 border-t border-cwl-navy/10">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              In the field
            </span>
            {canSwapPitcher && (
              <button
                type="button"
                onClick={() => setFieldingSheetOpen(true)}
                className="text-[10px] font-bold uppercase tracking-wider text-cwl-red hover:underline"
              >
                Edit
              </button>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-baseline gap-1">
              <span className="font-mono text-[10px] text-gray-500">P</span>
              <span className="font-semibold text-cwl-navy">
                {currentPitcher
                  ? (currentPitcher.name?.split(' ')[0] || currentPitcher.email)
                  : '—'}
              </span>
              {canSwapPitcher && (
                <button
                  type="button"
                  onClick={() => setPitcherSheetOpen(true)}
                  className="text-[10px] font-bold uppercase tracking-wider text-cwl-red hover:underline ml-1"
                >
                  Swap
                </button>
              )}
            </span>
            {fieldingSlots.map((slot) => (
              <span key={slot.player.id} className="inline-flex items-baseline gap-1">
                <span className="font-mono text-[10px] text-gray-500">
                  {slot.position || 'F'}
                </span>
                <span className="font-semibold text-cwl-navy">
                  {slot.player.name?.split(' ')[0] || slot.player.email}
                </span>
              </span>
            ))}
            {fieldingSlots.length === 0 && (
              <span className="text-gray-400 italic">No other fielders set</span>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="mx-3 mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-cwl-red">
          {error}
        </div>
      )}

      {mercyNotice && (
        <div className="mx-3 mt-2 p-2 bg-amber-50 border border-amber-300 rounded text-xs font-bold text-amber-900">
          Mercy rule — 6-run cap reached. Half-inning ended.
        </div>
      )}

      {/* Pitch buttons (live) or Final panel (status === 'final') */}
      {isFinal ? (
        <FinalPanel
          gameId={game.id}
          awayTeam={game.awayTeam}
          homeTeam={game.homeTeam}
          awayScore={game.awayScore || 0}
          homeScore={game.homeScore || 0}
        />
      ) : (
        <div className="flex-1 grid grid-cols-2 gap-2 p-3">
          <button
            type="button"
            onClick={handleBall}
            disabled={committing}
            className="rounded-lg bg-green-600 hover:bg-green-700 active:bg-green-800 text-white font-extrabold text-2xl shadow-md disabled:opacity-50 min-h-[80px]"
          >
            BALL
          </button>
          <button
            type="button"
            onClick={handleStrike}
            disabled={committing}
            className="rounded-lg bg-cwl-red hover:bg-red-700 active:bg-red-800 text-white font-extrabold text-2xl shadow-md disabled:opacity-50 min-h-[80px]"
          >
            STRIKE
          </button>
          <button
            type="button"
            onClick={handleFoul}
            disabled={committing}
            className="rounded-lg bg-yellow-500 hover:bg-yellow-600 active:bg-yellow-700 text-white font-extrabold text-2xl shadow-md disabled:opacity-50 min-h-[80px]"
          >
            FOUL
          </button>
          <button
            type="button"
            onClick={handleInPlay}
            disabled={committing}
            className="rounded-lg bg-cwl-navy hover:bg-blue-900 active:bg-blue-950 text-white font-extrabold text-2xl shadow-md disabled:opacity-50 min-h-[80px]"
          >
            IN PLAY
          </button>
        </div>
      )}

      {sheetOpen && (
        <OutcomeSheet
          onPick={handleOutcomePick}
          onCancel={() => setSheetOpen(false)}
          bases={ls.bases}
        />
      )}

      {pitcherSheetOpen && (
        <PitcherSheet
          fieldingRoster={fieldingRoster}
          currentPitcherId={currentPitcher?.id}
          onPick={swapPitcher}
          onCancel={() => setPitcherSheetOpen(false)}
          saving={swappingPitcher}
        />
      )}

      {fieldingSheetOpen && (
        <FieldingSheet
          fieldingRoster={fieldingRoster}
          currentPitcherId={currentPitcher?.id}
          slots={fieldingSlots}
          onSave={(slots) => saveFielding(fieldingSide, slots)}
          onCancel={() => setFieldingSheetOpen(false)}
          saving={savingFielding}
        />
      )}

      {rosterSheetOpen && (
        <RosterSheet
          game={game}
          allPlayers={allPlayers}
          editableSides={editableSides}
          onCancel={() => setRosterSheetOpen(false)}
          onAdd={addPlayerToLineup}
          onMarkLeft={markPlayerLeft}
          onSwap={swapBatter}
          onMove={moveLineupPlayer}
          saving={rosterSaving}
        />
      )}
    </div>
  );
}

LiveScorekeep.propTypes = {
  game: PropTypes.shape({
    id: PropTypes.string,
    date: PropTypes.string,
    status: PropTypes.string,
    awayScore: PropTypes.number,
    homeScore: PropTypes.number,
    awayTeam: PropTypes.shape({ id: PropTypes.string, name: PropTypes.string }),
    homeTeam: PropTypes.shape({ id: PropTypes.string, name: PropTypes.string }),
    liveState: PropTypes.shape({
      inning: PropTypes.number,
      half: PropTypes.string,
      outs: PropTypes.number,
      bases: PropTypes.shape({}),
    }),
    lineups: PropTypes.shape({}),
    fielding: PropTypes.shape({
      home: PropTypes.arrayOf(PropTypes.shape({})),
      away: PropTypes.arrayOf(PropTypes.shape({})),
    }),
  }).isRequired,
  token: PropTypes.string.isRequired,
  allPlayers: PropTypes.arrayOf(PropTypes.shape({})),
  editableSides: PropTypes.shape({
    home: PropTypes.bool,
    away: PropTypes.bool,
  }),
  onGameRefresh: PropTypes.func.isRequired,
  onEditLineups: PropTypes.func,
};

LiveScorekeep.defaultProps = {
  allPlayers: [],
  editableSides: { home: false, away: false },
  onEditLineups: null,
};

export default LiveScorekeep;
