import { useEffect, useState } from 'react';

import { API_BASE } from '../config';

export default function usePrimaryLeague() {
  const [league, setLeague] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/leagues/primary`)
      .then((res) => (res.ok ? res.json() : { league: null }))
      .then((data) => {
        if (!cancelled) setLeague(data.league);
      })
      .catch(() => {
        if (!cancelled) setLeague(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { league, loading };
}
