import { useEffect } from 'react';
import { io } from 'socket.io-client';

import { API_BASE } from '../config';

// Singleton socket reused across all hooks. Lazily created on first call so
// pages that never use live updates don't open a connection.
let socket = null;

function getSocket() {
  if (!socket) {
    socket = io(API_BASE, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
  }
  return socket;
}

/**
 * Subscribe to updates across ALL currently-live games. Used by the home
 * scoreboard carousel to rerender as games change state.
 *
 * @param {(game) => void} onUpdate called with the full updated game payload
 */
export function useLiveGames(onUpdate) {
  useEffect(() => {
    const s = getSocket();
    s.emit('subscribe:live');
    const handler = ({ game }) => { if (game) onUpdate(game); };
    s.on('game:updated', handler);
    return () => {
      s.off('game:updated', handler);
      s.emit('unsubscribe:live');
    };
  }, [onUpdate]);
}

/**
 * Subscribe to updates for a single game. Used by the per-game detail page.
 *
 * @param {string} gameId
 * @param {{
 *   onUpdate?: (game) => void,
 *   onPA?: ({ pa, game }) => void,
 *   onSub?: ({ sub, game }) => void,
 * }} handlers
 */
export function useGameRoom(gameId, { onUpdate, onPA, onSub } = {}) {
  useEffect(() => {
    if (!gameId) return undefined;
    const s = getSocket();
    s.emit('subscribe:game', { gameId });
    const updateHandler = ({ game }) => { if (game && onUpdate) onUpdate(game); };
    const paHandler = (payload) => { if (payload && onPA) onPA(payload); };
    const subHandler = (payload) => { if (payload && onSub) onSub(payload); };
    s.on('game:updated', updateHandler);
    s.on('game:pa-added', paHandler);
    s.on('game:sub-added', subHandler);
    return () => {
      s.off('game:updated', updateHandler);
      s.off('game:pa-added', paHandler);
      s.off('game:sub-added', subHandler);
      s.emit('unsubscribe:game', { gameId });
    };
  }, [gameId, onUpdate, onPA, onSub]);
}
