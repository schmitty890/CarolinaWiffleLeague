import {
  useContext, useEffect, useState,
} from 'react';
import {
  Link, Navigate, useNavigate, useParams,
} from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

import { API_BASE } from '../config';

function JoinTeam() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, token } = useContext(AuthContext);
  const [team, setTeam] = useState(null);
  const [pending, setPending] = useState(null); // existing pending request, if any
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/teams/${slug}`);
        if (!res.ok) throw new Error('Team not found');
        const data = await res.json();
        if (!cancelled) setTeam(data.team);
        if (token) {
          const me = await fetch(`${API_BASE}/api/me/join-requests`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (me.ok) {
            const meData = await me.json();
            const match = (meData.joinRequests || []).find((r) => r.team?.slug === slug);
            if (match && !cancelled) setPending(match);
          }
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [slug, token]);

  // Logged out → bounce to register, with team context preserved.
  if (!loading && !user) {
    return <Navigate to={`/register?team=${slug}&from=join`} replace />;
  }

  if (loading) {
    return <div className="max-w-md mx-auto py-16 text-center text-gray-500">Loading…</div>;
  }

  if (error || !team) {
    return (
      <div className="max-w-md mx-auto py-16 text-center px-4">
        <h1 className="text-2xl font-bold text-cwl-navy">Team not found</h1>
        <p className="mt-2 text-gray-600">{error || "That team doesn't exist."}</p>
        <Link
          to="/teams"
          className="mt-6 inline-block bg-cwl-navy hover:bg-[#001f45] text-white font-semibold px-5 py-2.5 rounded-md"
        >
          Browse teams
        </Link>
      </div>
    );
  }

  // currentTeam may arrive as a populated object (auth middleware now
  // populates it) or as a raw id string from older code paths / stale caches.
  // Extract an id from either shape so onTeam / onOtherTeam are reliable.
  const currentTeamId = typeof user.currentTeam === 'object'
    ? user.currentTeam?.id
    : user.currentTeam || null;
  const currentTeamName = typeof user.currentTeam === 'object'
    ? user.currentTeam?.name
    : null;
  const onTeam = !!currentTeamId && currentTeamId === team.id;
  const onOtherTeam = !!currentTeamId && currentTeamId !== team.id;
  const isCaptain = onTeam && team.captain?.id && team.captain.id === user.id;
  const primary = team.primaryColor || '#002D62';

  const handleRequest = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/teams/${slug}/join-requests`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      setSubmitted(true);
      setPending(data.joinRequest || pending);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-cwl-cream py-12 px-4">
      <div className="max-w-md mx-auto bg-white rounded-lg shadow-md overflow-hidden">
        <div className="px-6 py-8 text-center text-white" style={{ backgroundColor: primary }}>
          {team.logoUrl ? (
            <img src={team.logoUrl} alt={`${team.name} logo`} className="h-20 w-20 mx-auto rounded-full bg-white object-contain" />
          ) : (
            <div className="h-20 w-20 mx-auto rounded-full bg-white/10 flex items-center justify-center text-3xl font-extrabold">
              {team.abbreviation}
            </div>
          )}
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">{team.name}</h1>
          <p className="mt-1 text-sm text-white/80 font-mono uppercase tracking-widest">
            {team.abbreviation}
          </p>
        </div>

        <div className="px-6 py-8">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-cwl-red">
              {error}
            </div>
          )}

          {onTeam && isCaptain && (
            <>
              <p className="text-center text-cwl-navy font-semibold">
                You&rsquo;re the captain of this team.
              </p>
              <p className="mt-2 text-center text-sm text-gray-600">
                This is the public recruitment page free agents see when you share
                the link. Anyone not on a team can request to join from here.
              </p>
              <Link
                to={`/teams/${slug}`}
                className="mt-6 block text-center bg-cwl-navy hover:bg-[#001f45] text-white font-semibold px-5 py-2.5 rounded-md"
              >
                View team page
              </Link>
            </>
          )}

          {onTeam && !isCaptain && (
            <>
              <p className="text-center text-cwl-navy font-semibold">
                You&rsquo;re already on this team.
              </p>
              <Link
                to={`/teams/${slug}`}
                className="mt-6 block text-center bg-cwl-navy hover:bg-[#001f45] text-white font-semibold px-5 py-2.5 rounded-md"
              >
                View team page
              </Link>
            </>
          )}

          {onOtherTeam && (
            <>
              <p className="text-center text-gray-700">
                {currentTeamName ? (
                  <>
                    You&rsquo;re currently on
                    {' '}
                    <span className="font-semibold">{currentTeamName}</span>
                    . Leave that team first to join
                    {' '}
                    {team.name}
                    .
                  </>
                ) : (
                  <>
                    You&rsquo;re currently on another team. Leave that team first
                    to join
                    {' '}
                    {team.name}
                    .
                  </>
                )}
              </p>
              <p className="mt-3 text-center text-xs text-gray-500">
                You can leave your current team from
                {' '}
                <Link to="/profile" className="text-cwl-red hover:underline font-semibold">your profile</Link>
                {' '}
                to become a free agent. Mid-season transfers are handled by the commissioner.
              </p>
            </>
          )}

          {!onTeam && !onOtherTeam && (submitted || pending) && (
            <>
              <p className="text-center text-cwl-navy font-semibold">
                Request sent ✓
              </p>
              <p className="mt-2 text-center text-sm text-gray-600">
                The captain has been notified. You&rsquo;ll be added to the roster once they accept.
              </p>
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="mt-6 w-full bg-cwl-navy hover:bg-[#001f45] text-white font-semibold px-5 py-2.5 rounded-md"
              >
                Go to your profile
              </button>
            </>
          )}

          {!onTeam && !onOtherTeam && !submitted && !pending && (
            <>
              <p className="text-center text-gray-700">
                Request to join
                {' '}
                <span className="font-semibold">{team.name}</span>
                ?
                The captain will review and add you to the roster.
              </p>
              <button
                type="button"
                onClick={handleRequest}
                disabled={submitting}
                className="mt-6 w-full bg-cwl-red hover:bg-red-700 text-white font-bold px-5 py-3 rounded-md disabled:opacity-60"
              >
                {submitting ? 'Sending…' : `Request to join ${team.abbreviation}`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default JoinTeam;
