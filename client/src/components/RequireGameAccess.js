import { useContext, useEffect, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import PropTypes from 'prop-types';
import { AuthContext } from '../context/AuthContext';

import { API_BASE } from '../config';

// Allows a route through if the current user is admin OR the captain of either
// team in the game (params.id). Used to wrap /admin/games/:id/score so captains
// can run their own pre-game lineup + live scorekeeping.
function RequireGameAccess({ children }) {
  const {
    user, token, loading: authLoading, isAdmin,
  } = useContext(AuthContext);
  const { id: gameId } = useParams();
  const location = useLocation();

  const [allowed, setAllowed] = useState(null); // null = checking
  useEffect(() => {
    if (authLoading || !user || !gameId) return undefined;
    if (isAdmin) {
      setAllowed(true);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/me/captaining`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (!cancelled) setAllowed(false);
          return;
        }
        const data = await res.json();
        const myTeamIds = new Set((data.teams || []).map((t) => t.id));
        // Need to check whether either game team matches one of my captained teams.
        const gameRes = await fetch(`${API_BASE}/api/games/${gameId}`);
        if (!gameRes.ok) {
          if (!cancelled) setAllowed(false);
          return;
        }
        const { game } = await gameRes.json();
        const isMine = myTeamIds.has(game?.homeTeam?.id) || myTeamIds.has(game?.awayTeam?.id);
        if (!cancelled) setAllowed(!!isMine);
      } catch (err) {
        if (!cancelled) setAllowed(false);
      }
    })();
    return () => { cancelled = true; };
  }, [authLoading, user, isAdmin, gameId, token]);

  if (authLoading || allowed === null) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Loading…
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!allowed) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-cwl-navy">Access denied</h1>
        <p className="mt-3 text-gray-600">
          This scorekeeping page is for the team captains in this game and the commissioner.
        </p>
      </div>
    );
  }

  return children;
}

RequireGameAccess.propTypes = {
  children: PropTypes.node.isRequired,
};

export default RequireGameAccess;
