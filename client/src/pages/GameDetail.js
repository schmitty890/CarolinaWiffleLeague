import {
  useCallback, useEffect, useState,
} from 'react';
import { Link, useParams } from 'react-router-dom';
import NewsAvatar from '../components/news/NewsAvatar';
import BasesDiamond from '../components/games/BasesDiamond';
import OutsDots from '../components/games/OutsDots';
import GameBoxScore from '../components/games/GameBoxScore';
import LineScore from '../components/games/LineScore';
import PlayLog from '../components/games/PlayLog';
import RecentPlays from '../components/games/RecentPlays';
import { halfInningLabel } from '../components/games/baseball';
import { useGameRoom } from '../hooks/useGameSocket';

import { API_BASE } from '../config';

function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function GameDetail() {
  const { id } = useParams();
  const [game, setGame] = useState(null);
  const [pas, setPAs] = useState([]);
  const [subs, setSubs] = useState([]);
  const [error, setError] = useState('');

  // Initial load.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [gameRes, pasRes, subsRes] = await Promise.all([
          fetch(`${API_BASE}/api/games/${id}`),
          fetch(`${API_BASE}/api/games/${id}/plate-appearances`),
          fetch(`${API_BASE}/api/games/${id}/substitutions`),
        ]);
        if (!gameRes.ok) throw new Error('Failed to load game');
        const gameData = await gameRes.json();
        const pasData = pasRes.ok ? await pasRes.json() : { plateAppearances: [] };
        const subsData = subsRes.ok ? await subsRes.json() : { substitutions: [] };
        if (cancelled) return;
        setGame(gameData.game);
        setPAs(pasData.plateAppearances || []);
        setSubs(subsData.substitutions || []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  // Live updates via socket.io.
  const onUpdate = useCallback((updated) => setGame(updated), []);
  const onPA = useCallback(({ pa, game: updatedGame }) => {
    setPAs((prev) => [...prev, pa]);
    if (updatedGame) setGame(updatedGame);
  }, []);
  const onSub = useCallback(({ sub, game: updatedGame }) => {
    setSubs((prev) => [...prev, sub]);
    if (updatedGame) setGame(updatedGame);
  }, []);
  useGameRoom(id, { onUpdate, onPA, onSub });

  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
          {error}
        </div>
      </div>
    );
  }
  if (!game) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-gray-500 text-center">
        Loading game…
      </div>
    );
  }

  const isLive = game.status === 'in_progress';
  const isFinal = game.status === 'final';
  const ls = game.liveState || {};
  const winnerSide = isFinal && (game.awayScore > game.homeScore ? 'away' : 'home');

  return (
    <div className="bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link to="/schedule" className="text-sm text-cwl-red hover:underline">
          &larr; Back to schedule
        </Link>

        <div className="mt-4 text-xs font-bold uppercase tracking-wider text-gray-500">
          {formatDate(game.date)}
          {game.location ? ` · ${game.location}` : ''}
        </div>

        {game.status === 'postponed' && (
          <div className="mt-4 rounded-md border border-yellow-300 bg-yellow-50 p-4">
            <p className="text-sm font-bold text-yellow-900">
              🌧️ This game is postponed.
            </p>
            <p className="mt-1 text-sm text-yellow-900">
              {game.postponedReason ? `Reason: ${game.postponedReason}. ` : ''}
              Makeup TBD &mdash; check the schedule for updates.
            </p>
          </div>
        )}

        {game.status === 'cancelled' && (
          <div className="mt-4 rounded-md border border-gray-300 bg-gray-50 p-4">
            <p className="text-sm font-bold text-gray-900">
              This game is cancelled.
            </p>
            {game.postponedReason && (
              <p className="mt-1 text-sm text-gray-700">
                {`Reason: ${game.postponedReason}.`}
              </p>
            )}
          </div>
        )}

        {/* Matchup header */}
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <NewsAvatar team={game.awayTeam} size="lg" />
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-gray-500">Away</div>
              <div className={`text-xl sm:text-2xl font-extrabold truncate ${winnerSide === 'away' ? 'text-cwl-navy' : 'text-gray-800'}`}>
                {game.awayTeam?.name || 'TBD'}
              </div>
            </div>
            <div className={`ml-auto font-mono text-3xl sm:text-4xl font-extrabold tabular-nums ${winnerSide === 'away' ? 'text-cwl-navy' : 'text-gray-800'}`}>
              {game.awayScore || 0}
            </div>
          </div>
          <div className="text-gray-400 text-lg font-bold">vs</div>
          <div className="flex items-center gap-3 min-w-0">
            <NewsAvatar team={game.homeTeam} size="lg" />
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-gray-500">Home</div>
              <div className={`text-xl sm:text-2xl font-extrabold truncate ${winnerSide === 'home' ? 'text-cwl-navy' : 'text-gray-800'}`}>
                {game.homeTeam?.name || 'TBD'}
              </div>
            </div>
            <div className={`ml-auto font-mono text-3xl sm:text-4xl font-extrabold tabular-nums ${winnerSide === 'home' ? 'text-cwl-navy' : 'text-gray-800'}`}>
              {game.homeScore || 0}
            </div>
          </div>
        </div>

        {/* Live state row */}
        {isLive && (
          <div className="mt-6 p-4 bg-cwl-cream border border-cwl-navy/20 rounded-lg flex flex-wrap items-center gap-4">
            <span className="text-sm font-bold uppercase tracking-wider text-cwl-red">LIVE</span>
            <span className="text-sm font-bold uppercase tracking-wider text-cwl-navy">
              {halfInningLabel(ls)}
            </span>
            <span className="flex items-center gap-2">
              <BasesDiamond
                first={!!ls.bases?.first}
                second={!!ls.bases?.second}
                third={!!ls.bases?.third}
              />
              <OutsDots outs={ls.outs || 0} />
            </span>
          </div>
        )}

        {isFinal && (
          <div className="mt-6 inline-block px-3 py-1 bg-blue-600 text-white rounded text-xs font-bold uppercase tracking-wider">
            Final
          </div>
        )}

        {!isLive && !isFinal && (
          <div className="mt-6 text-sm text-gray-600">
            First pitch:
            {' '}
            <span className="font-semibold">{formatDate(game.date)}</span>
          </div>
        )}

        {/* Line score */}
        <section className="mt-8">
          <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
            Line score
          </h2>
          <LineScore game={game} pas={pas} />
        </section>

        {/* Recent plays */}
        {(pas.length > 0 || subs.length > 0) && (
          <section className="mt-8">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
              Recent plays
            </h2>
            <RecentPlays pas={pas} subs={subs} limit={10} />
          </section>
        )}

        {/* Box score */}
        <section className="mt-8">
          <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
            Box score
          </h2>
          <GameBoxScore game={game} pas={pas} subs={subs} />
        </section>

        {/* Play log */}
        <section className="mt-8">
          <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
            Play log
          </h2>
          <PlayLog game={game} pas={pas} />
        </section>
      </div>
    </div>
  );
}

export default GameDetail;
