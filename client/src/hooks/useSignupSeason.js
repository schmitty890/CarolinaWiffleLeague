import { useEffect, useState } from 'react';

import { API_BASE } from '../config';

/**
 * The season currently open for preseason team registration (or null when no
 * signup window is live). Exposes derived helpers so banner/CTA components
 * don't each re-implement deadline math:
 *  - deadline: Date | null
 *  - deadlinePassed: boolean (false when no deadline is set)
 *  - deadlineLabel: e.g. "March 1, 2027" (empty when no deadline)
 */
export default function useSignupSeason() {
  const [season, setSeason] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/seasons/signup`)
      .then((res) => (res.ok ? res.json() : { season: null }))
      .then((data) => {
        if (!cancelled) setSeason(data.season);
      })
      .catch(() => {
        if (!cancelled) setSeason(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const deadline = season?.registrationDeadline
    ? new Date(season.registrationDeadline)
    : null;
  const deadlinePassed = !!deadline && deadline.getTime() < Date.now();
  const deadlineLabel = deadline
    ? deadline.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : '';

  return {
    season, loading, deadline, deadlinePassed, deadlineLabel,
  };
}
