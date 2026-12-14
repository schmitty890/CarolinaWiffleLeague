import {
  useContext, useEffect, useRef, useState,
} from 'react';
import { Navigate, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import InvitePanel from '../components/team/InvitePanel';
import TeamAvailabilityTally from '../components/availability/TeamAvailabilityTally';

import { API_BASE } from '../config';

const inputClass = 'w-full px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cwl-navy focus:border-cwl-navy transition';

function toForm(team) {
  if (!team) return null;
  return {
    name: team.name || '',
    abbreviation: team.abbreviation || '',
    logoUrl: team.logoUrl || '',
    primaryColor: team.primaryColor || '#002D62',
    secondaryColor: team.secondaryColor || '#FFFFFF',
  };
}

function MyTeam() {
  const { user, token, loading: authLoading } = useContext(AuthContext);
  const [team, setTeam] = useState(null);
  const [form, setForm] = useState(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [requests, setRequests] = useState([]);
  const [freeAgents, setFreeAgents] = useState([]);
  const [showFreeAgents, setShowFreeAgents] = useState(false);
  const [roster, setRoster] = useState([]);
  const editFormRef = useRef(null);

  // When we flip into edit mode, scroll the form into view — the Edit
  // button sits next to the team header up top, but the edit form renders
  // way down near the Team details section. Without a scroll the click
  // visually does nothing.
  useEffect(() => {
    if (editing && editFormRef.current) {
      editFormRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [editing]);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/users/me/team`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Failed to load team');
        const data = await res.json();
        if (!cancelled) {
          setTeam(data.team);
          setForm(toForm(data.team));
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  // Pending join requests + free agents (only meaningful once team is loaded).
  const loadRequests = async () => {
    if (!team || !token) return;
    try {
      const res = await fetch(`${API_BASE}/api/teams/${team.slug}/join-requests`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setRequests(data.joinRequests || []);
    } catch (err) {
      /* non-critical */
    }
  };
  const loadFreeAgents = async () => {
    if (!team || !token) return;
    try {
      const res = await fetch(`${API_BASE}/api/teams/${team.slug}/free-agents`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setFreeAgents(data.players || []);
    } catch (err) {
      /* non-critical */
    }
  };
  const loadRoster = async () => {
    if (!team) return;
    try {
      const res = await fetch(`${API_BASE}/api/users`);
      if (!res.ok) return;
      const data = await res.json();
      setRoster((data.users || []).filter((u) => u.currentTeam?.id === team.id));
    } catch (err) {
      /* non-critical */
    }
  };
  useEffect(() => {
    loadRequests();
    loadFreeAgents();
    loadRoster();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team, token]);

  const transferCaptaincy = async (successorId) => {
    const successor = roster.find((p) => p.id === successorId);
    if (!successor) return;
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Hand captaincy over to ${successor.name || successor.email}? You'll remain on the roster as a regular player. You won't be able to edit team details after this.`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/users/me/team/captain`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ newCaptainId: successorId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transfer failed');
      // You're no longer captain → the captain-only endpoints will start
      // 404-ing. Clear the team so the stub renders.
      setTeam(null);
      setForm(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const removePlayer = async (player) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Remove ${player.name || player.email}? They'll go back to the free-agent pool.`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/teams/${team.slug}/roster/${player.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Remove failed');
      }
      await loadRoster();
      await loadFreeAgents();
    } catch (err) {
      setError(err.message);
    }
  };

  const invitePlayer = async (player) => {
    try {
      const res = await fetch(`${API_BASE}/api/teams/${team.slug}/invites`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ playerId: player.id }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Invite failed');
      }
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  };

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
      // Accepting moves a player between lists (free agents → roster) and
      // clears the request. Re-fetch all three in parallel so the UI
      // reflects the change immediately without a manual refresh.
      await Promise.all([loadRequests(), loadRoster(), loadFreeAgents()]);
    } catch (err) {
      setError(err.message);
    }
  };

  if (authLoading) {
    return <div className="max-w-3xl mx-auto px-4 py-10 text-gray-500">Loading…</div>;
  }
  if (!user) return <Navigate to="/login" replace />;

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const cancel = () => {
    setForm(toForm(team));
    setEditing(false);
    setError('');
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/users/me/team`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setTeam(data.team);
      setForm(toForm(data.team));
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="max-w-3xl mx-auto px-4 py-10 text-gray-500">Loading your team…</div>;
  }

  if (!team) {
    // Not a captain — send them somewhere useful instead of a dead-end stub.
    // Rostered players → their team's public page. Free agents → browse.
    const myTeam = user?.currentTeam;
    if (myTeam?.slug) {
      return <Navigate to={`/teams/${myTeam.slug}`} replace />;
    }
    return <Navigate to="/teams" replace />;
  }

  const primaryColor = team.primaryColor || '#002D62';
  // Requests the players sent us vs. invites we sent out.
  const incomingRequests = requests.filter((r) => (r.initiatedBy || 'player') === 'player');
  const sentInvites = requests.filter((r) => r.initiatedBy === 'team');
  const invitedIds = new Set(sentInvites.map((r) => r.player?.id).filter(Boolean));

  return (
    <div className="bg-cwl-cream min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-white rounded-lg shadow-md p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="h-20 w-20 rounded-lg flex items-center justify-center overflow-hidden text-white font-extrabold text-2xl"
                style={{ backgroundColor: primaryColor }}
              >
                {team.logoUrl ? (
                  <img src={team.logoUrl} alt={`${team.name} logo`} className="h-full w-full object-contain" />
                ) : (
                  <span className="tracking-widest">{team.abbreviation}</span>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">My team</p>
                <h1 className="text-3xl font-extrabold tracking-tight text-cwl-navy">{team.name}</h1>
                <div className="mt-2">
                  {team.entryFeePaid ? (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-green-600 text-white">
                      Paid &middot; Active in league
                    </span>
                  ) : (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-yellow-500 text-white">
                      {`Unpaid · $${team.entryFeeAmount || 30} entry fee`}
                    </span>
                  )}
                </div>
              </div>
            </div>
            {!editing && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="bg-cwl-navy hover:bg-[#001f45] text-white px-4 py-2 rounded-md text-sm font-semibold"
              >
                Edit team
              </button>
            )}
          </div>

          {!team.entryFeePaid && (
            <div className="mt-6 rounded-md border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-900">
              <p className="font-semibold">Your team isn&rsquo;t active in the league yet.</p>
              <p className="mt-1">
                {`Venmo the commissioner $${team.entryFeeAmount || 30} to register your team. Once payment is received, your team will appear publicly on the Teams page and in Standings.`}
              </p>
            </div>
          )}

          {error && (
            <div className="mt-6 rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
              {error}
            </div>
          )}

          <InvitePanel team={team} />

          {/* Pending join requests */}
          <div className="mt-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
              Pending join requests
              {incomingRequests.length > 0 && (
                <span className="ml-2 inline-flex items-center justify-center min-w-[18px] h-[18px] text-[10px] bg-cwl-red text-white rounded-full px-1">
                  {incomingRequests.length}
                </span>
              )}
            </h2>
            {incomingRequests.length === 0 ? (
              <p className="text-sm text-gray-500 italic">No pending requests.</p>
            ) : (
              <ul className="space-y-2">
                {incomingRequests.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white border border-gray-200 rounded-md"
                  >
                    {r.player?.id ? (
                      <Link
                        to={`/players/${r.player.id}`}
                        className="min-w-0 -m-1 p-1 rounded hover:bg-gray-50"
                      >
                        <div className="font-semibold text-cwl-navy hover:underline">
                          {r.player?.name || r.player?.email || 'Unknown'}
                        </div>
                        <div className="text-xs text-gray-500">
                          {`${r.player?.throws ? `Throws ${r.player.throws}` : ''}${r.player?.bats ? ` · Bats ${r.player.bats}` : ''}`}
                        </div>
                        {r.message && (
                          <div className="mt-1 text-xs text-gray-700 italic">
                            &ldquo;
                            {r.message}
                            &rdquo;
                          </div>
                        )}
                      </Link>
                    ) : (
                      <div className="min-w-0">
                        <div className="font-semibold text-cwl-navy">
                          {r.player?.name || r.player?.email || 'Unknown'}
                        </div>
                      </div>
                    )}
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

          {/* Invites we've sent that players haven't answered yet */}
          {sentInvites.length > 0 && (
            <div className="mt-6">
              <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
                Invites sent
              </h2>
              <ul className="space-y-2">
                {sentInvites.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white border border-gray-200 rounded-md"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-cwl-navy">
                        {r.player?.name || r.player?.email || 'Unknown'}
                      </div>
                      <div className="text-xs text-gray-500">
                        Waiting on them to accept from their profile.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => decideRequest(r, 'declined')}
                      className="bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 px-3 py-1 rounded text-xs font-semibold"
                    >
                      Cancel invite
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Current roster */}
          <div className="mt-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3">
              Roster
              <span className="ml-2 text-gray-400 normal-case font-normal">
                (
                {roster.length}
                )
              </span>
            </h2>
            {roster.length === 0 ? (
              <p className="text-sm text-gray-500 italic">
                No one on the roster yet — share your join link above to recruit.
              </p>
            ) : (
              <ul className="space-y-2">
                {roster.map((p) => {
                  const isCaptain = team.captain && team.captain.id === p.id;
                  return (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white border border-gray-200 rounded-md"
                    >
                      <Link
                        to={`/players/${p.id}`}
                        className="min-w-0 -m-1 p-1 rounded hover:bg-gray-50"
                      >
                        <div className="font-semibold text-cwl-navy hover:underline">
                          {p.name || p.email}
                          {isCaptain && (
                            <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded bg-cwl-navy text-white text-[10px] font-bold uppercase tracking-wider">
                              Captain
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {`${p.throws ? `Throws ${p.throws}` : ''}${p.bats ? ` · Bats ${p.bats}` : ''}${Array.isArray(p.positions) && p.positions.length ? ` · ${p.positions.join(', ')}` : ''}`}
                        </div>
                      </Link>
                      {!isCaptain && (
                        <button
                          type="button"
                          onClick={() => removePlayer(p)}
                          className="text-cwl-red hover:underline text-xs font-semibold"
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Free agents (collapsible) */}
          <div className="mt-6">
            <button
              type="button"
              onClick={() => setShowFreeAgents((v) => !v)}
              className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-3 w-full text-left"
            >
              {`Free agents (${freeAgents.length})`}
              <span className="ml-1 text-gray-400 normal-case font-normal">
                {showFreeAgents ? '▴' : '▾'}
              </span>
            </button>
            {showFreeAgents && (
              freeAgents.length === 0 ? (
                <p className="text-sm text-gray-500 italic">
                  No free agents at the moment. Players opt in via their profile.
                </p>
              ) : (
                <ul className="space-y-2">
                  {freeAgents.map((p) => {
                    const alreadyInvited = invitedIds.has(p.id);
                    return (
                      <li
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white border border-gray-200 rounded-md text-sm"
                      >
                        <Link
                          to={`/players/${p.id}`}
                          className="min-w-0 -m-1 p-1 rounded hover:bg-gray-50"
                        >
                          <div className="font-semibold text-cwl-navy hover:underline">{p.name || p.email}</div>
                          <div className="text-xs text-gray-500 mt-0.5">
                            {`${p.throws ? `Throws ${p.throws}` : ''}${p.bats ? ` · Bats ${p.bats}` : ''}${Array.isArray(p.positions) && p.positions.length ? ` · ${p.positions.join(', ')}` : ''}`}
                          </div>
                        </Link>
                        {alreadyInvited ? (
                          <span className="text-xs font-semibold text-gray-500">Invited ✓</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => invitePlayer(p)}
                            className="bg-cwl-navy hover:bg-[#001f45] text-white px-3 py-1 rounded text-xs font-semibold"
                          >
                            Invite
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )
            )}
          </div>

          <TeamAvailabilityTally token={token} />

          {/* Captaincy transfer — only meaningful if there's at least one
              other roster member to hand things off to. */}
          {roster.filter((p) => p.id !== user?.id).length > 0 && (
            <div className="mt-8 pt-4 border-t border-gray-200">
              <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy pb-2 mb-2">
                Transfer captaincy
              </h2>
              <p className="text-xs text-gray-500 mb-3">
                Hand the captain role off to a roster member. You&rsquo;ll stay on
                the team as a regular player and can leave later from your profile
                to become a free agent.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  id="successor-select"
                  defaultValue=""
                  className="h-9 px-2 text-sm border border-gray-300 rounded-md bg-white text-cwl-navy"
                  aria-label="Select the next captain"
                  onChange={(e) => {
                    const id = e.target.value;
                    if (id) transferCaptaincy(id);
                    // reset so subsequent selections re-trigger
                    e.target.value = '';
                  }}
                >
                  <option value="">Select a new captain…</option>
                  {roster
                    .filter((p) => p.id !== user?.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name || p.email}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          {!editing && form && (
            <div className="mt-8">
              <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
                Team details
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <div>
                  <dt className="text-gray-500">Name</dt>
                  <dd className="text-gray-900 font-medium">{team.name}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Abbreviation</dt>
                  <dd className="text-gray-900 font-medium font-mono">{team.abbreviation}</dd>
                </div>
                <div>
                  <dt className="text-gray-500">Colors</dt>
                  <dd className="flex gap-2 items-center mt-1">
                    <span
                      className="inline-block h-5 w-5 rounded border border-gray-200"
                      style={{ backgroundColor: team.primaryColor }}
                    />
                    <span
                      className="inline-block h-5 w-5 rounded border border-gray-200"
                      style={{ backgroundColor: team.secondaryColor }}
                    />
                    <span className="text-xs font-mono text-gray-500">
                      {team.primaryColor}
                      {' / '}
                      {team.secondaryColor}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-gray-500">Logo URL</dt>
                  <dd className="text-gray-900 font-medium truncate">
                    {team.logoUrl || <span className="text-gray-400">None set</span>}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {editing && form && (
            <form ref={editFormRef} onSubmit={save} className="mt-8 space-y-4 scroll-mt-24">
              <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-2">
                Edit team details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="mt-name" className="block text-sm font-medium text-gray-700 mb-1">
                    Team name
                    <input
                      id="mt-name"
                      type="text"
                      required
                      className={`mt-1 ${inputClass}`}
                      value={form.name}
                      onChange={update('name')}
                    />
                  </label>
                </div>
                <div>
                  <label htmlFor="mt-abbrev" className="block text-sm font-medium text-gray-700 mb-1">
                    Abbreviation
                    <span className="ml-1 text-xs font-normal text-gray-400">(up to 4 chars)</span>
                    <input
                      id="mt-abbrev"
                      type="text"
                      required
                      maxLength="4"
                      className={`mt-1 uppercase font-mono ${inputClass}`}
                      value={form.abbreviation}
                      onChange={(e) => setForm(
                        { ...form, abbreviation: e.target.value.toUpperCase() },
                      )}
                    />
                  </label>
                </div>
                <div>
                  <label htmlFor="mt-primary" className="block text-sm font-medium text-gray-700 mb-1">
                    Primary color
                    <div className="mt-1 flex gap-2 items-center">
                      <input
                        id="mt-primary"
                        type="color"
                        className="h-10 w-16 border border-gray-300 rounded-md cursor-pointer"
                        value={form.primaryColor}
                        onChange={update('primaryColor')}
                      />
                      <input
                        type="text"
                        aria-label="Primary color hex"
                        className={`font-mono text-sm ${inputClass}`}
                        value={form.primaryColor}
                        onChange={update('primaryColor')}
                      />
                    </div>
                  </label>
                </div>
                <div>
                  <label htmlFor="mt-secondary" className="block text-sm font-medium text-gray-700 mb-1">
                    Secondary color
                    <div className="mt-1 flex gap-2 items-center">
                      <input
                        id="mt-secondary"
                        type="color"
                        className="h-10 w-16 border border-gray-300 rounded-md cursor-pointer"
                        value={form.secondaryColor}
                        onChange={update('secondaryColor')}
                      />
                      <input
                        type="text"
                        aria-label="Secondary color hex"
                        className={`font-mono text-sm ${inputClass}`}
                        value={form.secondaryColor}
                        onChange={update('secondaryColor')}
                      />
                    </div>
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="mt-logo" className="block text-sm font-medium text-gray-700 mb-1">
                    Logo URL
                    <span className="ml-1 text-xs font-normal text-gray-400">
                      (leave blank to use abbreviation)
                    </span>
                    <input
                      id="mt-logo"
                      type="url"
                      placeholder="https://.../logo.png"
                      className={`mt-1 ${inputClass}`}
                      value={form.logoUrl}
                      onChange={update('logoUrl')}
                    />
                  </label>
                </div>
              </div>
              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-cwl-navy hover:bg-[#001f45] text-white px-5 py-2 rounded-md text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving\u2026' : 'Save changes'}
                </button>
                <button
                  type="button"
                  onClick={cancel}
                  className="px-5 py-2 rounded-md text-sm font-semibold text-gray-700 hover:bg-gray-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default MyTeam;
