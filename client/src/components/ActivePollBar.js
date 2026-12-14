import { useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

import { API_BASE } from '../config';

function ActivePollBar() {
  const { user, token } = useContext(AuthContext);
  const location = useLocation();
  const [poll, setPoll] = useState(null);

  useEffect(() => {
    // Only rostered, signed-in players can vote — and we only want to nag
    // people who actually have a vote left to cast.
    if (!user || !user.currentTeam || !token) {
      setPoll(null);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/polls`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        const next = (data.polls || []).find((p) => p.isOpen && !p.myOptionId);
        if (!cancelled) setPoll(next || null);
      } catch (_err) {
        /* non-critical */
      }
    })();
    return () => { cancelled = true; };
    // Refetch on every route change so the bar disappears after the user
    // votes on /polls and navigates away (or any time admin opens/closes a poll).
  }, [user, token, location.pathname]);

  if (!poll) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-amber-900 min-w-0">
          <span className="font-bold uppercase tracking-wider text-[10px] mr-2 text-cwl-red">
            Active poll
          </span>
          <span className="font-semibold">{poll.question}</span>
        </p>
        <Link
          to="/polls"
          className="bg-cwl-navy hover:bg-[#001f45] text-white text-sm font-semibold px-4 py-1.5 rounded-md shrink-0"
        >
          Vote &rarr;
        </Link>
      </div>
    </div>
  );
}

export default ActivePollBar;
