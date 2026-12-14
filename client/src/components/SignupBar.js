import { useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import useSignupSeason from '../hooks/useSignupSeason';

// Routes where the sign-up bar would just duplicate an existing CTA.
const EXCLUDED_PATHS = ['/login', '/register', '/about'];

const STORAGE_KEY = 'signupBarDismissed';

function SignupBar() {
  const { user, loading } = useContext(AuthContext);
  const { season, deadlinePassed, deadlineLabel } = useSignupSeason();
  const location = useLocation();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch (_) {
      return false;
    }
  });

  // Pick up dismissal changes made in another tab.
  useEffect(() => {
    const handler = (e) => {
      if (e.key === STORAGE_KEY) {
        setDismissed(e.newValue === 'true');
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  if (loading) return null;
  if (user) return null;
  if (dismissed) return null;
  if (EXCLUDED_PATHS.includes(location.pathname)) return null;

  const dismiss = () => {
    try { localStorage.setItem(STORAGE_KEY, 'true'); } catch (_) { /* private mode */ }
    setDismissed(true);
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-cwl-navy text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm flex-1 min-w-0">
          {season && !deadlinePassed ? (
            <>
              <span className="font-bold">{`${season.name} team signups are open`}</span>
              {deadlineLabel
                ? ` — register your team by ${deadlineLabel}.`
                : ' — want to play?'}
            </>
          ) : (
            <>
              <span className="font-bold">Carolina Wiffle League</span>
              &rsquo;s next season starts soon &mdash; want to play?
            </>
          )}
        </p>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Link
            to="/register"
            className="inline-flex items-center h-9 px-4 rounded-md bg-cwl-red
              hover:bg-red-700 text-white font-bold text-sm shadow-sm"
          >
            Sign up
          </Link>
          <Link
            to={season && !deadlinePassed ? '/join-the-league' : '/about'}
            className="inline-flex items-center h-9 px-3 rounded-md border
              border-white/30 text-white hover:bg-white/10 font-semibold text-sm"
          >
            Learn more
          </Link>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss sign-up bar"
            className="ml-1 h-9 w-9 flex items-center justify-center rounded-md
              text-white/70 hover:text-white hover:bg-white/10 text-lg leading-none"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
}

export default SignupBar;
