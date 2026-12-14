import {
  useEffect, useMemo, useState,
} from 'react';
import PropTypes from 'prop-types';

import { API_BASE } from '../../config';

function pitcherName(roster, pitcherId) {
  if (!pitcherId) return null;
  const p = roster.find((x) => x.id === pitcherId);
  return p ? (p.name || p.email) : null;
}

function ReadOnlyTeamColumn({
  teamLabel, teamName, roster, lineup, pitcher,
}) {
  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
      <div className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
        {`${teamLabel} (read-only)`}
      </div>
      <div className="text-lg font-extrabold text-cwl-navy mb-3">{teamName || 'Unknown team'}</div>

      <div className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">Pitcher</div>
      <div className="mb-4 text-sm text-gray-800">
        {pitcherName(roster, pitcher) || <span className="italic text-gray-400">Not set</span>}
      </div>

      <div className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
        {`Batting order (${lineup.length})`}
      </div>
      {lineup.length === 0 ? (
        <p className="text-xs text-gray-400 italic">Captain hasn’t set this lineup yet.</p>
      ) : (
        <ol className="space-y-1">
          {lineup.map((p, idx) => (
            <li key={p.id} className="flex items-center gap-2 text-sm">
              <span className="font-mono font-bold text-cwl-navy w-5 text-right">{idx + 1}</span>
              <span>{p.name || p.email}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

ReadOnlyTeamColumn.propTypes = {
  teamLabel: PropTypes.string.isRequired,
  teamName: PropTypes.string,
  roster: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  lineup: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  pitcher: PropTypes.string,
};

ReadOnlyTeamColumn.defaultProps = {
  teamName: '',
  pitcher: null,
};

function EditableTeamColumn({
  teamLabel, teamName, roster, lineup, setLineup, pitcher, setPitcher, onSave, saving,
}) {
  const moveUp = (idx) => {
    if (idx === 0) return;
    const next = [...lineup];
    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
    setLineup(next);
  };
  const moveDown = (idx) => {
    if (idx === lineup.length - 1) return;
    const next = [...lineup];
    [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
    setLineup(next);
  };
  const togglePlayer = (playerId) => {
    if (lineup.some((p) => p.id === playerId)) {
      setLineup(lineup.filter((p) => p.id !== playerId));
    } else {
      const player = roster.find((p) => p.id === playerId);
      if (player) setLineup([...lineup, player]);
    }
  };

  const inLineup = new Set(lineup.map((p) => p.id));
  const benched = roster.filter((p) => !inLineup.has(p.id));
  const canSave = lineup.length >= 1 && pitcher;

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <div className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">{teamLabel}</div>
      <div className="text-lg font-extrabold text-cwl-navy mb-3">{teamName || 'Unknown team'}</div>

      <div className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">Pitcher</div>
      <select
        value={pitcher || ''}
        onChange={(e) => setPitcher(e.target.value || null)}
        className="w-full mb-4 px-3 py-2 border border-gray-300 rounded-md bg-white"
      >
        <option value="">— pick pitcher —</option>
        {roster.map((p) => (
          <option key={p.id} value={p.id}>
            {`${p.name || p.email}${p.jerseyNumber != null ? ` #${p.jerseyNumber}` : ''}`}
          </option>
        ))}
      </select>

      <div className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
        {`Batting order (${lineup.length})`}
      </div>
      <ul className="space-y-2 mb-4">
        {lineup.map((p, idx) => (
          <li
            key={p.id}
            className="flex items-center gap-2 px-2 py-1.5 bg-cwl-cream rounded-md"
          >
            <span className="font-mono font-bold text-cwl-navy w-5 text-right">{idx + 1}</span>
            <span className="flex-1 text-sm">{p.name || p.email}</span>
            <button
              type="button"
              onClick={() => moveUp(idx)}
              className="px-2 py-1 text-xs bg-white border border-gray-300 rounded hover:bg-gray-50"
              aria-label="Move up"
              disabled={idx === 0}
            >
              ↑
            </button>
            <button
              type="button"
              onClick={() => moveDown(idx)}
              className="px-2 py-1 text-xs bg-white border border-gray-300 rounded hover:bg-gray-50"
              aria-label="Move down"
              disabled={idx === lineup.length - 1}
            >
              ↓
            </button>
            <button
              type="button"
              onClick={() => togglePlayer(p.id)}
              className="px-2 py-1 text-xs text-cwl-red hover:underline"
            >
              ×
            </button>
          </li>
        ))}
        {lineup.length === 0 && (
          <li className="text-xs text-gray-400 italic">No batters added</li>
        )}
      </ul>

      {benched.length > 0 && (
        <>
          <div className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Bench</div>
          <ul className="space-y-1 mb-4">
            {benched.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => togglePlayer(p.id)}
                  className="w-full text-left px-2 py-1 text-sm text-gray-700 hover:bg-gray-50 rounded"
                >
                  {`+ ${p.name || p.email}`}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <button
        type="button"
        onClick={onSave}
        disabled={!canSave || saving}
        className="w-full h-10 rounded-md bg-cwl-navy hover:bg-blue-900 text-white font-bold text-sm shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {saving ? 'Saving…' : 'Save my lineup'}
      </button>
    </div>
  );
}

EditableTeamColumn.propTypes = {
  teamLabel: PropTypes.string.isRequired,
  teamName: PropTypes.string,
  roster: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  lineup: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  setLineup: PropTypes.func.isRequired,
  pitcher: PropTypes.string,
  setPitcher: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
  saving: PropTypes.bool,
};

EditableTeamColumn.defaultProps = {
  teamName: '',
  pitcher: null,
  saving: false,
};

function bothSidesReady(game) {
  const lu = game?.lineups || {};
  const homeOk = (lu.home || []).length > 0 && lu.homeStartingPitcher;
  const awayOk = (lu.away || []).length > 0 && lu.awayStartingPitcher;
  return homeOk && awayOk;
}

function LineupSetup({
  game, allPlayers, token, editableSides, onSaved,
}) {
  const [homeLineup, setHomeLineup] = useState([]);
  const [awayLineup, setAwayLineup] = useState([]);
  const [homePitcher, setHomePitcher] = useState(null);
  const [awayPitcher, setAwayPitcher] = useState(null);
  const [savingSide, setSavingSide] = useState(null); // 'home' | 'away' | null
  const [error, setError] = useState('');

  // Pre-fill from server-side lineups only when the game loads (not on every
  // parent re-render). Admin can stage both sides locally before hitting Save;
  // saving one side returns an updated game object, and re-running this
  // hydrate on the same game id would wipe the other side's unsaved state.
  useEffect(() => {
    const lu = game.lineups || {};
    const hydrate = (arr) => (arr || [])
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((slot) => slot.player)
      .filter(Boolean);
    setHomeLineup(hydrate(lu.home));
    setAwayLineup(hydrate(lu.away));
    setHomePitcher(lu.homeStartingPitcher?.id || null);
    setAwayPitcher(lu.awayStartingPitcher?.id || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id]);

  const homeRoster = useMemo(() => (
    allPlayers.filter((p) => p.currentTeam?.id === game.homeTeam?.id)
  ), [allPlayers, game.homeTeam?.id]);
  const awayRoster = useMemo(() => (
    allPlayers.filter((p) => p.currentTeam?.id === game.awayTeam?.id)
  ), [allPlayers, game.awayTeam?.id]);

  const saveSide = async (side) => {
    setSavingSide(side);
    setError('');
    try {
      const players = (side === 'home' ? homeLineup : awayLineup)
        .map((p, i) => ({ player: p.id, order: i + 1 }));
      const startingPitcher = side === 'home' ? homePitcher : awayPitcher;
      const res = await fetch(`${API_BASE}/api/games/${game.id}/lineup/${side}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ players, startingPitcher }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      onSaved(data.game);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingSide(null);
    }
  };

  const ready = bothSidesReady(game);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-3xl mx-auto p-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-extrabold text-cwl-navy">Set lineup</h1>
          <a href="/admin/games" className="text-sm text-cwl-red hover:underline">← Admin</a>
        </div>
        <p className="text-sm text-gray-600 mb-4">
          Each captain sets their own team’s lineup.
          Once both sides are saved, you can start scoring.
        </p>

        {error && (
          <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded text-sm text-cwl-red">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {editableSides.away ? (
            <EditableTeamColumn
              teamLabel="Away"
              teamName={game.awayTeam?.name}
              roster={awayRoster}
              lineup={awayLineup}
              setLineup={setAwayLineup}
              pitcher={awayPitcher}
              setPitcher={setAwayPitcher}
              onSave={() => saveSide('away')}
              saving={savingSide === 'away'}
            />
          ) : (
            <ReadOnlyTeamColumn
              teamLabel="Away"
              teamName={game.awayTeam?.name}
              roster={awayRoster}
              lineup={awayLineup}
              pitcher={awayPitcher}
            />
          )}
          {editableSides.home ? (
            <EditableTeamColumn
              teamLabel="Home"
              teamName={game.homeTeam?.name}
              roster={homeRoster}
              lineup={homeLineup}
              setLineup={setHomeLineup}
              pitcher={homePitcher}
              setPitcher={setHomePitcher}
              onSave={() => saveSide('home')}
              saving={savingSide === 'home'}
            />
          ) : (
            <ReadOnlyTeamColumn
              teamLabel="Home"
              teamName={game.homeTeam?.name}
              roster={homeRoster}
              lineup={homeLineup}
              pitcher={homePitcher}
            />
          )}
        </div>

        <div className="sticky bottom-0 mt-6 -mx-4 px-4 py-3 bg-white border-t border-gray-200">
          <button
            type="button"
            onClick={() => onSaved(game)}
            disabled={!ready}
            className="w-full h-14 rounded-md bg-cwl-navy hover:bg-blue-900 text-white font-extrabold text-lg shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Start scoring →
          </button>
          {!ready && (
            <p className="mt-1 text-xs text-gray-500 text-center">
              Both teams need a saved lineup + pitcher before scoring can start.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

LineupSetup.propTypes = {
  game: PropTypes.shape({
    id: PropTypes.string,
    homeTeam: PropTypes.shape({ id: PropTypes.string, name: PropTypes.string }),
    awayTeam: PropTypes.shape({ id: PropTypes.string, name: PropTypes.string }),
    lineups: PropTypes.shape({}),
  }).isRequired,
  allPlayers: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  token: PropTypes.string.isRequired,
  editableSides: PropTypes.shape({
    home: PropTypes.bool,
    away: PropTypes.bool,
  }),
  onSaved: PropTypes.func.isRequired,
};

LineupSetup.defaultProps = {
  editableSides: { home: false, away: false },
};

export default LineupSetup;
