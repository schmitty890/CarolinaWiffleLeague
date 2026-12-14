import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../Avatar';

import { API_BASE } from '../../config';

function SpotlightCard() {
  const [spotlight, setSpotlight] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/spotlights/current`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setSpotlight(data.spotlight || null);
      } catch (_err) {
        /* non-critical */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (!spotlight || !spotlight.player) return null;

  const { player, blurb } = spotlight;
  const team = player.currentTeam;

  return (
    <section className="bg-white border-y border-gray-200">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="rounded-lg border border-cwl-navy bg-white p-5 sm:p-6 flex items-start gap-4 sm:gap-5">
          <Avatar user={player} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-cwl-red">
              Player of the Week
            </div>
            <h3 className="mt-1 text-xl sm:text-2xl font-extrabold text-cwl-navy leading-tight">
              <Link to={`/players/${player.id}`} className="hover:underline">
                {player.name || 'Player'}
              </Link>
            </h3>
            {team && (
              <p className="mt-0.5 text-xs text-gray-500">
                <span className="font-mono font-semibold">{team.abbreviation}</span>
                {' · '}
                {team.name}
              </p>
            )}
            <p className="mt-3 text-sm text-gray-700 leading-relaxed">{blurb}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default SpotlightCard;
