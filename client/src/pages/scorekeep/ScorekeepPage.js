import {
  useCallback, useContext, useEffect, useState,
} from 'react';
import { useParams } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import LineupSetup from './LineupSetup';
import LiveScorekeep from './LiveScorekeep';

import { API_BASE } from '../../config';

function hasLineupsSet(game) {
  const lu = game?.lineups || {};
  const homeReady = (lu.home || []).length > 0 && lu.homeStartingPitcher;
  const awayReady = (lu.away || []).length > 0 && lu.awayStartingPitcher;
  return homeReady && awayReady;
}

function ScorekeepPage() {
  const { id } = useParams();
  const { user, token, isAdmin } = useContext(AuthContext);
  const [game, setGame] = useState(null);
  const [allPlayers, setAllPlayers] = useState([]);
  const [error, setError] = useState('');
  const [forceLineup, setForceLineup] = useState(false);

  // Public game endpoint — captains aren't admin, but the route now populates
  // lineups for any caller. Auth header still passed in case server cares.
  const loadGame = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`${API_BASE}/api/games/${id}`);
      if (!res.ok) throw new Error('Failed to load game');
      const data = await res.json();
      setGame(data.game);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  // Public users directory — gives us the summary fields (name, currentTeam,
  // throws/bats/positions/jerseyNumber) needed to filter rosters per side.
  const loadPlayers = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/users`);
      if (!res.ok) return;
      const data = await res.json();
      setAllPlayers(data.users || []);
    } catch (err) {
      /* non-critical */
    }
  }, []);

  useEffect(() => {
    loadGame();
    loadPlayers();
  }, [loadGame, loadPlayers]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-sm rounded-md border border-cwl-red/30 bg-red-50 p-4 text-sm text-cwl-red">
          {error}
        </div>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Loading game…
      </div>
    );
  }

  const showLineup = forceLineup || !hasLineupsSet(game);

  // Determine which lineup sides this user can edit. Admin can edit either;
  // a captain can only edit the side where their captained team is playing.
  const editableSides = (() => {
    if (isAdmin) return { home: true, away: true };
    if (!user) return { home: false, away: false };
    return {
      home: game.homeTeam?.captain?.id === user.id || game.homeTeam?.captain === user.id,
      away: game.awayTeam?.captain?.id === user.id || game.awayTeam?.captain === user.id,
    };
  })();

  if (showLineup) {
    return (
      <LineupSetup
        game={game}
        allPlayers={allPlayers}
        token={token}
        editableSides={editableSides}
        onSaved={(updatedGame) => {
          setGame(updatedGame);
          setForceLineup(false);
        }}
      />
    );
  }

  return (
    <LiveScorekeep
      game={game}
      token={token}
      allPlayers={allPlayers}
      editableSides={editableSides}
      onGameRefresh={loadGame}
      onEditLineups={() => setForceLineup(true)}
    />
  );
}

export default ScorekeepPage;
