import {
  useContext, useEffect, useMemo, useState,
} from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import { AuthContext } from '../../context/AuthContext';
import Avatar from '../../components/Avatar';

import { API_BASE } from '../../config';

function formatShortDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function StatTile({
  label, value, subtitle, variant,
}) {
  const variants = {
    navy: 'border-cwl-navy text-cwl-navy',
    gray: 'border-gray-200 text-gray-700',
    red: 'border-cwl-red/30 text-cwl-red',
  };
  const v = variants[variant] || variants.gray;
  return (
    <div className={`p-5 rounded-lg border-2 bg-white ${v.split(' ')[0]}`}>
      <p className="text-xs font-bold uppercase tracking-wider text-gray-500">{label}</p>
      <p className={`mt-1 text-3xl font-extrabold ${v.split(' ').slice(1).join(' ')}`}>
        {value === null || value === undefined ? '—' : value}
      </p>
      {subtitle && <p className="mt-2 text-sm text-gray-600">{subtitle}</p>}
    </div>
  );
}

StatTile.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  subtitle: PropTypes.string,
  variant: PropTypes.oneOf(['navy', 'gray', 'red']),
};

StatTile.defaultProps = {
  value: null,
  subtitle: '',
  variant: 'gray',
};

// One-box announcement blast: emails every active, opted-in user. The server
// refuses with a clear error when SMTP isn't configured, so this is safe to
// show unconditionally.
function EmailAnnouncementCard({ token }) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState('');
  const [sendError, setSendError] = useState('');

  const send = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Email this announcement to every active player who allows league emails?')) return;
    setSending(true);
    setResult('');
    setSendError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/announcements/email`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ subject, body, link }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Send failed');
      const bits = [`Sent to ${data.sent} player${data.sent === 1 ? '' : 's'}`];
      if (data.failed > 0) bits.push(`${data.failed} failed`);
      if (data.optedOut > 0) bits.push(`${data.optedOut} opted out`);
      setResult(`${bits.join(' · ')}.`);
      setSubject('');
      setBody('');
      setLink('');
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  };

  const canSend = subject.trim().length > 0 && body.trim().length > 0 && !sending;
  const inputClass = 'w-full px-3 py-2 bg-white border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-cwl-navy';

  return (
    <section className="mt-8">
      <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
        Email announcement
      </h2>
      <div className="bg-white border border-gray-200 rounded-lg p-5 space-y-3">
        <p className="text-sm text-gray-600">
          Sends a plain-text email to every active player who hasn&rsquo;t turned
          off league emails on their profile. Good for season signup pushes and
          big schedule news.
        </p>
        <label htmlFor="announce-subject" className="block text-sm font-medium text-gray-700">
          Subject
          <input
            id="announce-subject"
            type="text"
            className={`mt-1 ${inputClass}`}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="2027 season — team signups are open"
          />
        </label>
        <label htmlFor="announce-body" className="block text-sm font-medium text-gray-700">
          Message
          <textarea
            id="announce-body"
            rows={5}
            className={`mt-1 ${inputClass}`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="What's happening, what to do, and by when."
          />
        </label>
        <label htmlFor="announce-link" className="block text-sm font-medium text-gray-700">
          Link (optional)
          <input
            id="announce-link"
            type="url"
            className={`mt-1 ${inputClass}`}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://…/join-the-league"
          />
        </label>
        {sendError && (
          <p className="text-sm text-cwl-red">{sendError}</p>
        )}
        {result && (
          <p className="text-sm text-green-700 font-semibold">{result}</p>
        )}
        <button
          type="button"
          onClick={send}
          disabled={!canSend}
          className="bg-cwl-navy hover:bg-[#001f45] text-white px-5 py-2 rounded-md text-sm font-semibold disabled:opacity-60"
        >
          {sending ? 'Sending…' : 'Send to all players'}
        </button>
      </div>
    </section>
  );
}

EmailAnnouncementCard.propTypes = {
  token: PropTypes.string,
};

EmailAnnouncementCard.defaultProps = {
  token: '',
};

function AdminDashboard() {
  const { token, user } = useContext(AuthContext);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [pendingRequests, setPendingRequests] = useState([]);

  const loadPendingRequests = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/admin/join-requests`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setPendingRequests(data.joinRequests || []);
    } catch (err) {
      /* non-critical */
    }
  };

  useEffect(() => {
    loadPendingRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const decideRequest = async (req, status) => {
    try {
      const res = await fetch(`${API_BASE}/api/join-requests/${req.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Update failed');
      }
      await loadPendingRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/admin/stats`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Failed to load stats');
        const data = await res.json();
        setStats(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const maxDaily = useMemo(() => {
    if (!stats?.signupsLast30Days) return 0;
    return Math.max(1, ...stats.signupsLast30Days.map((d) => d.count));
  }, [stats]);

  return (
    <div>
      <h1 className="text-3xl font-bold text-cwl-navy">Commissioner Dashboard</h1>
      <p className="mt-2 text-gray-600">
        Welcome
        {user?.name ? `, ${user.name}` : ''}
        . Site activity and shortcuts below.
      </p>

      {error && (
        <div className="mt-6 rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Activity tiles */}
      <section className="mt-8">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
          Players
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <StatTile
            label="Active"
            value={stats?.players.total}
            subtitle="Registered & enabled"
            variant="navy"
          />
          <StatTile
            label="Inactive"
            value={stats?.players.inactive}
            subtitle="Deactivated"
            variant="gray"
          />
          <StatTile
            label="Admins"
            value={stats?.players.admins}
            subtitle="With admin role"
            variant="red"
          />
          <StatTile
            label="New this week"
            value={stats?.players.newThisWeek}
            subtitle="Last 7 days"
            variant="navy"
          />
          <StatTile
            label="New this month"
            value={stats?.players.newThisMonth}
            subtitle="Last 30 days"
            variant="navy"
          />
        </div>
      </section>

      {/* Pending join requests */}
      <section className="mt-8">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
          Pending join requests
          {pendingRequests.length > 0 && (
            <span className="ml-2 inline-flex items-center justify-center min-w-[18px] h-[18px] text-[10px] bg-cwl-red text-white rounded-full px-1">
              {pendingRequests.length}
            </span>
          )}
        </h2>
        <div className="bg-white border border-gray-200 rounded-lg">
          {pendingRequests.length === 0 ? (
            <p className="p-4 text-sm text-gray-500 italic">No pending requests across any team.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {pendingRequests.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-cwl-navy">
                      {r.player?.name || r.player?.email || 'Unknown'}
                      <span className="ml-2 text-xs font-normal text-gray-500">
                        →
                        {' '}
                        {r.team?.name || 'Team'}
                      </span>
                    </div>
                    {r.message && (
                      <div className="mt-1 text-xs text-gray-700 italic">
                        &ldquo;
                        {r.message}
                        &rdquo;
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => decideRequest(r, 'accepted')}
                      className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-xs font-semibold"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => decideRequest(r, 'declined')}
                      className="bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 px-3 py-1 rounded text-xs font-semibold"
                    >
                      Decline
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="mt-3 text-xs">
          <Link to="/admin/players" className="text-cwl-navy hover:underline font-semibold">
            Browse free agents in Players →
          </Link>
        </div>
      </section>

      {/* Signups chart */}
      <section className="mt-8">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
          Signups &mdash; last 30 days
        </h2>
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          {loading && <p className="text-sm text-gray-500">Loading…</p>}
          {!loading && stats && (
            <div>
              <div className="flex items-end gap-1 h-32">
                {stats.signupsLast30Days.map((day) => {
                  const h = maxDaily === 0 ? 0 : (day.count / maxDaily) * 100;
                  return (
                    <div
                      key={day.date}
                      className="flex-1 flex flex-col items-center justify-end group relative"
                      title={`${day.date}: ${day.count} signup${day.count === 1 ? '' : 's'}`}
                    >
                      <div
                        className="w-full rounded-t bg-cwl-navy/80 hover:bg-cwl-navy transition"
                        style={{ height: `${h}%`, minHeight: day.count > 0 ? '4px' : '0' }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between text-xs text-gray-500">
                <span>{formatShortDate(stats.signupsLast30Days[0]?.date)}</span>
                <span>
                  {formatShortDate(
                    stats.signupsLast30Days[stats.signupsLast30Days.length - 1]?.date,
                  )}
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Recent signups */}
      <section className="mt-8">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
          Recent signups
        </h2>
        <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
          {loading && <p className="p-4 text-sm text-gray-500">Loading…</p>}
          {!loading && stats && stats.recentSignups.length === 0 && (
            <p className="p-4 text-sm text-gray-500">No signups yet.</p>
          )}
          {!loading && stats && stats.recentSignups.map((u) => (
            <Link
              key={u.id}
              to={`/players/${u.id}`}
              className="flex items-center gap-3 p-3 hover:bg-gray-50 transition-colors"
            >
              <Avatar user={u} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-cwl-navy truncate hover:underline">
                  {u.name}
                  {u.role === 'admin' && (
                    <span className="ml-2 text-xs bg-cwl-navy text-white px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider">
                      admin
                    </span>
                  )}
                </p>
                <p className="text-xs text-gray-500 truncate">{u.email}</p>
              </div>
              <p className="text-xs text-gray-500 whitespace-nowrap">
                {formatShortDate(u.createdAt)}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Team distribution */}
      <section className="mt-8">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
          Team distribution
        </h2>
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          {loading && <p className="text-sm text-gray-500">Loading…</p>}
          {!loading && stats && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-gray-700">Rostered</span>
                <span className="font-mono">{stats.teams.rostered}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-gray-700 italic">Free agents</span>
                <span className="font-mono">{stats.teams.freeAgents}</span>
              </div>
              {stats.teams.byTeam.length > 0 && (
                <div className="pt-3 border-t border-gray-100 space-y-2">
                  {stats.teams.byTeam.map((t) => (
                    <div key={t.teamId} className="flex items-center gap-3">
                      <span
                        className="inline-block h-3 w-3 rounded-sm border border-gray-200 flex-shrink-0"
                        style={{ backgroundColor: t.primaryColor }}
                      />
                      <span className="text-sm text-gray-800 truncate flex-1">
                        <span className="font-mono font-semibold">{t.abbreviation}</span>
                        <span className="mx-1">·</span>
                        {t.name}
                      </span>
                      <span className="text-sm font-mono text-gray-700">{t.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <EmailAnnouncementCard token={token} />

      {/* Shortcut cards to manage entities */}
      <section className="mt-8">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
          Manage
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/admin/players"
            className="block p-4 rounded-lg border border-gray-200 bg-white hover:shadow-md transition"
          >
            <p className="text-sm font-bold text-cwl-navy">Players</p>
            <p className="mt-1 text-xs text-gray-600">Accounts, roles, team assignments</p>
          </Link>
          <Link
            to="/admin/leagues"
            className="block p-4 rounded-lg border border-gray-200 bg-white hover:shadow-md transition"
          >
            <p className="text-sm font-bold text-cwl-navy">Leagues</p>
            <p className="mt-1 text-xs text-gray-600">Major &amp; farm leagues</p>
          </Link>
          <Link
            to="/admin/seasons"
            className="block p-4 rounded-lg border border-gray-200 bg-white hover:shadow-md transition"
          >
            <p className="text-sm font-bold text-cwl-navy">Seasons</p>
            <p className="mt-1 text-xs text-gray-600">Per-league yearly seasons</p>
          </Link>
          <Link
            to="/admin/teams"
            className="block p-4 rounded-lg border border-gray-200 bg-white hover:shadow-md transition"
          >
            <p className="text-sm font-bold text-cwl-navy">Teams</p>
            <p className="mt-1 text-xs text-gray-600">Rosters, colors, logos</p>
          </Link>
          <Link
            to="/admin/draft"
            className="block p-4 rounded-lg border border-gray-200 bg-white hover:shadow-md transition"
          >
            <p className="text-sm font-bold text-cwl-navy">Draft board</p>
            <p className="mt-1 text-xs text-gray-600">Place free agents on teams</p>
          </Link>
          <Link
            to="/admin/interest"
            className="block p-4 rounded-lg border border-gray-200 bg-white hover:shadow-md transition"
          >
            <p className="text-sm font-bold text-cwl-navy">Interest survey</p>
            <p className="mt-1 text-xs text-gray-600">Who&rsquo;d play &amp; what format they want</p>
          </Link>
        </div>
      </section>
    </div>
  );
}

export default AdminDashboard;
