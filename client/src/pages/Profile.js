import {
  useContext, useEffect, useRef, useState,
} from 'react';
import {
  Navigate, useNavigate, useSearchParams,
} from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import usePrimaryLeague from '../hooks/usePrimaryLeague';
import { InstagramIcon, DiscordIcon } from '../components/icons/SocialIcons';
import PlayerAvailabilitySection from '../components/availability/PlayerAvailabilitySection';
import TeamInvitesSection from '../components/team/TeamInvitesSection';

import { API_BASE } from '../config';

const THROWS = [
  { value: 'R', label: 'Right' },
  { value: 'L', label: 'Left' },
];
const BATS = [
  { value: 'R', label: 'Right' },
  { value: 'L', label: 'Left' },
  { value: 'S', label: 'Switch' },
];
const POSITIONS = [
  { value: 'P', label: 'Pitcher' },
  { value: 'IF', label: 'Infield' },
  { value: 'OF', label: 'Outfield' },
];
const SHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const labelOf = (options, value) => options.find((o) => o.value === value)?.label || '—';
const positionsLabel = (arr = []) => (arr.length
  ? arr.map((v) => labelOf(POSITIONS, v)).join(', ')
  : '—');

const inputClass = 'w-full px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cwl-navy focus:border-cwl-navy transition';

function toDateInputValue(d) {
  if (!d) return '';
  return new Date(d).toISOString().slice(0, 10);
}

function formToBody(form) {
  return {
    firstName: form.firstName,
    lastName: form.lastName,
    displayName: form.displayName,
    phone: form.phone,
    avatarUrl: form.avatarUrl,
    throws: form.throws,
    bats: form.bats,
    positions: form.positions,
    jerseyNumber: form.jerseyNumber === '' ? '' : Number(form.jerseyNumber),
    shirtSize: form.shirtSize,
    dob: form.dob,
    emergencyContactName: form.emergencyContactName,
    emergencyContactPhone: form.emergencyContactPhone,
    lookingForTeam: !!form.lookingForTeam,
    allowsLeagueEmails: !!form.allowsLeagueEmails,
  };
}

function userToForm(u) {
  return {
    firstName: u.firstName || '',
    lastName: u.lastName || '',
    displayName: u.displayName || '',
    phone: u.phone || '',
    avatarUrl: u.avatarUrl || '',
    throws: u.throws || '',
    bats: u.bats || '',
    positions: Array.isArray(u.positions) ? u.positions : [],
    jerseyNumber: u.jerseyNumber ?? '',
    shirtSize: u.shirtSize || '',
    dob: toDateInputValue(u.dob),
    emergencyContactName: u.emergencyContactName || '',
    emergencyContactPhone: u.emergencyContactPhone || '',
    lookingForTeam: !!u.lookingForTeam,
    allowsLeagueEmails: u.allowsLeagueEmails !== false,
  };
}

function Profile() {
  const {
    user, token, updateUser, logout, loading: authLoading,
  } = useContext(AuthContext);
  const { league } = usePrimaryLeague();
  const discordUrl = league?.discordUrl;
  const instagramUrl = league?.instagramUrl;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(user ? userToForm(user) : null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (user && !form) setForm(userToForm(user));
  }, [user, form]);

  // Honor `?freeAgent=1` deep-link from the home banner: open the editor with
  // the lookingForTeam box pre-checked, then strip the param so reload doesn't
  // re-trigger.
  useEffect(() => {
    if (!user || !form) return;
    if (searchParams.get('freeAgent') === '1' && !user.currentTeam) {
      setForm((f) => (f ? { ...f, lookingForTeam: true } : f));
      setEditing(true);
      const next = new URLSearchParams(searchParams);
      next.delete('freeAgent');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, form, searchParams]);

  useEffect(() => {
    if (!showDeleteModal) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !deleting) setShowDeleteModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showDeleteModal, deleting]);

  if (authLoading) {
    return <div className="max-w-3xl mx-auto px-4 py-10 text-gray-500">Loading…</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const cancel = () => {
    setForm(userToForm(user));
    setEditing(false);
    setError('');
  };

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const togglePosition = (value) => setForm((f) => ({
    ...f,
    positions: f.positions.includes(value)
      ? f.positions.filter((p) => p !== value)
      : [...f.positions, value],
  }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/users/me`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formToBody(form)),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      updateUser(data.user);
      setForm(userToForm(data.user));
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const res = await fetch(`${API_BASE}/api/users/me/avatar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      updateUser(data.user);
      setForm((f) => ({ ...f, avatarUrl: data.user.avatarUrl }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const requestDelete = () => {
    setError('');
    setShowDeleteModal(true);
  };

  const leaveTeam = async () => {
    if (!user.currentTeam) return;
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Leave ${user.currentTeam.name}? You'll be marked as a free agent.`)) return;
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/users/me/team`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Leave failed');
      updateUser(data.user);
      setForm(userToForm(data.user));
    } catch (err) {
      setError(err.message);
    }
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setShowDeleteModal(false);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/users/me`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      logout();
      navigate('/');
    } catch (err) {
      setError(err.message);
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  const isIncomplete = !user.throws || !user.bats || !(user.positions && user.positions.length > 0);

  const teamBadge = user.currentTeam ? (
    <span
      className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-semibold text-white"
      style={{ backgroundColor: user.currentTeam.primaryColor || '#002D62' }}
    >
      <span className="font-mono text-xs opacity-80">{user.currentTeam.abbreviation}</span>
      {user.currentTeam.name}
    </span>
  ) : (
    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-gray-200 text-gray-700">
      Free Agent
    </span>
  );

  return (
    <div className="bg-cwl-cream min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {isIncomplete && !editing && (
          <div className="mb-6 rounded-lg border-2 border-cwl-navy/30 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-cwl-navy">
                Welcome! Finish setting up your player profile
              </h2>
              <p className="mt-1 text-sm text-gray-700">
                Add your throwing hand, batting side, and preferred positions so
                the commissioner can roster you.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="bg-cwl-navy hover:bg-[#001f45] text-white px-4 py-2 rounded-md text-sm font-semibold whitespace-nowrap"
            >
              Finish profile
            </button>
          </div>
        )}

        <div className="bg-white rounded-lg shadow-md p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <Avatar user={user} size="xl" />
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-cwl-navy">
                  {user.name}
                </h1>
                <p className="mt-1 text-sm text-gray-600">{user.email}</p>
                <div className="mt-3 flex items-center gap-3">
                  {teamBadge}
                  {user.currentTeam && (
                    <button
                      type="button"
                      onClick={leaveTeam}
                      className="text-xs text-cwl-red hover:underline"
                    >
                      Leave team
                    </button>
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
                Edit profile
              </button>
            )}
          </div>

          {error && (
            <div className="mt-6 rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
              {error}
            </div>
          )}

          {!editing && form && (
            <div className="mt-8 space-y-8">
              <section>
                <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
                  About you
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <dt className="text-gray-500">First name</dt>
                    <dd className="text-gray-900 font-medium">{user.firstName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Last name</dt>
                    <dd className="text-gray-900 font-medium">{user.lastName || '—'}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-gray-500">Preferred name</dt>
                    <dd className="text-gray-900 font-medium">{user.displayName || '—'}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-gray-500">Phone</dt>
                    <dd className="text-gray-900 font-medium">{user.phone || '—'}</dd>
                  </div>
                </dl>
              </section>

              <section>
                <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
                  How you play
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <dt className="text-gray-500">Throws</dt>
                    <dd className="text-gray-900 font-medium">{labelOf(THROWS, user.throws)}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Bats</dt>
                    <dd className="text-gray-900 font-medium">{labelOf(BATS, user.bats)}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Positions</dt>
                    <dd className="text-gray-900 font-medium">{positionsLabel(user.positions)}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Jersey #</dt>
                    <dd className="text-gray-900 font-medium font-mono">{user.jerseyNumber ?? '—'}</dd>
                  </div>
                </dl>
              </section>

              <section>
                <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
                  Other
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div>
                    <dt className="text-gray-500">T-shirt size</dt>
                    <dd className="text-gray-900 font-medium">{user.shirtSize || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Date of birth</dt>
                    <dd className="text-gray-900 font-medium">
                      {user.dob ? new Date(user.dob).toLocaleDateString(undefined, { timeZone: 'UTC' }) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Emergency contact</dt>
                    <dd className="text-gray-900 font-medium">{user.emergencyContactName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Emergency phone</dt>
                    <dd className="text-gray-900 font-medium">{user.emergencyContactPhone || '—'}</dd>
                  </div>
                </dl>
              </section>
            </div>
          )}

          {!editing && form && (
            <>
              {!user.currentTeam && (
                <TeamInvitesSection
                  token={token}
                  onAccepted={async () => {
                    // Accepting an invite changes the signed-in user (they
                    // now have a team) — refresh the auth context.
                    const res = await fetch(`${API_BASE}/api/auth/me`, {
                      headers: { Authorization: `Bearer ${token}` },
                    });
                    if (res.ok) {
                      const data = await res.json();
                      if (data.user) updateUser(data.user);
                    }
                  }}
                />
              )}

              <PlayerAvailabilitySection token={token} />

              {user.currentTeam ? (
                <section className="mt-10 pt-6 border-t border-gray-200">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-2">
                    My team
                  </h2>
                  <p className="text-sm text-gray-600 mb-3">
                    {'You’re on the '}
                    <span className="font-semibold text-cwl-navy">
                      {user.currentTeam.name}
                    </span>
                    {' roster. Visit My Team to manage availability, see your roster, and (if you’re captain) edit team details.'}
                  </p>
                  <a
                    href="/my-team"
                    className="inline-block bg-white border border-cwl-navy text-cwl-navy hover:bg-gray-50 px-4 py-2 rounded-md text-sm font-semibold"
                  >
                    Go to My Team
                  </a>
                </section>
              ) : (
                <section className="mt-10 pt-6 border-t border-gray-200">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-2">
                    Looking for a team?
                  </h2>
                  <p className="text-sm text-gray-600 mb-3">
                    Browse the teams page to ask around, or set yourself as
                    available so captains can find you.
                  </p>
                  <a
                    href="/teams"
                    className="inline-block bg-white border border-cwl-navy text-cwl-navy hover:bg-gray-50 px-4 py-2 rounded-md text-sm font-semibold"
                  >
                    Find a team
                  </a>
                </section>
              )}

              {(discordUrl || instagramUrl) && (
                <section className="mt-10 pt-6 border-t border-gray-200">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-2">
                    Community
                  </h2>
                  <p className="text-sm text-gray-600 mb-3">
                    Welcome to the league — here&rsquo;s where to find us.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {discordUrl && (
                      <a
                        href={discordUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 bg-white border border-cwl-navy text-cwl-navy hover:bg-gray-50 px-4 py-2 rounded-md text-sm font-semibold"
                      >
                        <DiscordIcon className="h-4 w-4" />
                        Join our Discord
                      </a>
                    )}
                    {instagramUrl && (
                      <a
                        href={instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 bg-white border border-cwl-navy text-cwl-navy hover:bg-gray-50 px-4 py-2 rounded-md text-sm font-semibold"
                      >
                        <InstagramIcon className="h-4 w-4" />
                        Follow on Instagram
                      </a>
                    )}
                  </div>
                </section>
              )}

              <section className="mt-10 pt-6 border-t border-gray-200">
                <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-red mb-2">
                  Danger zone
                </h2>
                <p className="text-sm text-gray-600 mb-3">
                  Deleting your account signs you out and prevents login. The commissioner can
                  reactivate your account later.
                </p>
                <button
                  type="button"
                  onClick={requestDelete}
                  className="bg-white border border-cwl-red text-cwl-red hover:bg-red-50 px-4 py-2 rounded-md text-sm font-semibold"
                >
                  Delete my account
                </button>
              </section>
            </>
          )}

          {editing && form && (
            <form onSubmit={save} className="mt-8 space-y-8">
              <section>
                <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
                  About you
                </h2>
                <div className="mb-4 flex items-start gap-4">
                  <Avatar user={{ ...user, avatarUrl: form.avatarUrl }} size="lg" />
                  <div className="flex-1">
                    <label htmlFor="p-avatar" className="block text-sm font-medium text-gray-700 mb-1">
                      Profile picture
                      <span className="ml-1 text-xs font-normal text-gray-400">
                        (upload a photo, or paste an image URL)
                      </span>
                      <input
                        id="p-avatar"
                        type="url"
                        placeholder="https://.../photo.jpg"
                        className={`mt-1 ${inputClass}`}
                        value={form.avatarUrl}
                        onChange={update('avatarUrl')}
                      />
                    </label>
                    <div className="mt-2 flex items-center gap-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileChange}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="bg-white border border-cwl-navy text-cwl-navy hover:bg-gray-50 px-3 py-1.5 rounded-md text-xs font-semibold disabled:opacity-60"
                      >
                        {uploading ? 'Uploading\u2026' : 'Upload a photo'}
                      </button>
                      {form.avatarUrl && (
                        <button
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, avatarUrl: '' }))}
                          className="text-xs text-gray-500 hover:text-cwl-red"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="p-first" className="block text-sm font-medium text-gray-700 mb-1">
                      First name
                      <input
                        id="p-first"
                        type="text"
                        required
                        className={`mt-1 ${inputClass}`}
                        value={form.firstName}
                        onChange={update('firstName')}
                      />
                    </label>
                  </div>
                  <div>
                    <label htmlFor="p-last" className="block text-sm font-medium text-gray-700 mb-1">
                      Last name
                      <input
                        id="p-last"
                        type="text"
                        required
                        className={`mt-1 ${inputClass}`}
                        value={form.lastName}
                        onChange={update('lastName')}
                      />
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="p-display" className="block text-sm font-medium text-gray-700 mb-1">
                      Preferred name
                      <input
                        id="p-display"
                        type="text"
                        className={`mt-1 ${inputClass}`}
                        value={form.displayName}
                        onChange={update('displayName')}
                      />
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="p-phone" className="block text-sm font-medium text-gray-700 mb-1">
                      Phone
                      <input
                        id="p-phone"
                        type="tel"
                        required
                        className={`mt-1 ${inputClass}`}
                        value={form.phone}
                        onChange={update('phone')}
                      />
                    </label>
                  </div>
                </div>
              </section>

              <section>
                <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
                  How you play
                </h2>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-1">
                      Throws
                      <span className="ml-1 text-xs font-normal text-gray-400">
                        (which hand you throw with)
                      </span>
                    </p>
                    <div className="flex gap-6 mt-1">
                      {THROWS.map((opt) => (
                        <label
                          key={opt.value}
                          htmlFor={`p-throws-${opt.value}`}
                          className="inline-flex items-center cursor-pointer"
                        >
                          <input
                            id={`p-throws-${opt.value}`}
                            type="radio"
                            name="throws"
                            value={opt.value}
                            checked={form.throws === opt.value}
                            onChange={update('throws')}
                            className="h-4 w-4 text-cwl-navy focus:ring-cwl-navy border-gray-300"
                          />
                          <span className="ml-2 text-sm text-gray-800">{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-1">
                      Bats
                      <span className="ml-1 text-xs font-normal text-gray-400">
                        (which side you bat from; switch = both)
                      </span>
                    </p>
                    <div className="flex gap-6 mt-1">
                      {BATS.map((opt) => (
                        <label
                          key={opt.value}
                          htmlFor={`p-bats-${opt.value}`}
                          className="inline-flex items-center cursor-pointer"
                        >
                          <input
                            id={`p-bats-${opt.value}`}
                            type="radio"
                            name="bats"
                            value={opt.value}
                            checked={form.bats === opt.value}
                            onChange={update('bats')}
                            className="h-4 w-4 text-cwl-navy focus:ring-cwl-navy border-gray-300"
                          />
                          <span className="ml-2 text-sm text-gray-800">{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-1">
                      Positions
                      <span className="ml-1 text-xs font-normal text-gray-400">
                        (pick any you can play — helps the commissioner roster you)
                      </span>
                    </p>
                    <div className="flex gap-6 mt-1">
                      {POSITIONS.map((opt) => (
                        <label
                          key={opt.value}
                          htmlFor={`p-pos-${opt.value}`}
                          className="inline-flex items-center cursor-pointer"
                        >
                          <input
                            id={`p-pos-${opt.value}`}
                            type="checkbox"
                            checked={form.positions.includes(opt.value)}
                            onChange={() => togglePosition(opt.value)}
                            className="h-4 w-4 text-cwl-navy focus:ring-cwl-navy border-gray-300 rounded"
                          />
                          <span className="ml-2 text-sm text-gray-800">{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="p-jersey" className="block text-sm font-medium text-gray-700 mb-1">
                      Jersey number
                      <span className="ml-1 text-xs font-normal text-gray-400">
                        (what you&rsquo;d want on the back of your jersey)
                      </span>
                      <input
                        id="p-jersey"
                        type="number"
                        min="0"
                        max="999"
                        className={`mt-1 ${inputClass}`}
                        value={form.jerseyNumber}
                        onChange={update('jerseyNumber')}
                      />
                    </label>
                  </div>
                </div>
              </section>

              <section>
                <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
                  Other
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="p-shirt" className="block text-sm font-medium text-gray-700 mb-1">
                      T-shirt size
                      <select
                        id="p-shirt"
                        className={`mt-1 ${inputClass}`}
                        value={form.shirtSize}
                        onChange={update('shirtSize')}
                      >
                        <option value="">—</option>
                        {SHIRT_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </label>
                  </div>
                  <div>
                    <label htmlFor="p-dob" className="block text-sm font-medium text-gray-700 mb-1">
                      Date of birth
                      <input
                        id="p-dob"
                        type="date"
                        className={`mt-1 ${inputClass}`}
                        value={form.dob}
                        onChange={update('dob')}
                      />
                    </label>
                  </div>
                  <div>
                    <label htmlFor="p-ec-name" className="block text-sm font-medium text-gray-700 mb-1">
                      Emergency contact name
                      <span className="ml-1 text-xs font-normal text-gray-400">
                        (who to call if you get hurt)
                      </span>
                      <input
                        id="p-ec-name"
                        type="text"
                        className={`mt-1 ${inputClass}`}
                        value={form.emergencyContactName}
                        onChange={update('emergencyContactName')}
                      />
                    </label>
                  </div>
                  <div>
                    <label htmlFor="p-ec-phone" className="block text-sm font-medium text-gray-700 mb-1">
                      Emergency contact phone
                      <input
                        id="p-ec-phone"
                        type="tel"
                        className={`mt-1 ${inputClass}`}
                        value={form.emergencyContactPhone}
                        onChange={update('emergencyContactPhone')}
                      />
                    </label>
                  </div>
                </div>
              </section>

              {!user.currentTeam && (
                <section className="p-4 rounded-md bg-cwl-cream border border-cwl-navy/20">
                  <label htmlFor="profile-free-agent" className="flex items-start gap-3 cursor-pointer">
                    <input
                      id="profile-free-agent"
                      type="checkbox"
                      className="mt-1 h-4 w-4 text-cwl-navy focus:ring-cwl-navy border-gray-300 rounded"
                      checked={!!form.lookingForTeam}
                      onChange={(e) => setForm({ ...form, lookingForTeam: e.target.checked })}
                    />
                    <span className="text-sm text-gray-800">
                      <span className="font-semibold text-cwl-navy">I&rsquo;m looking for a team</span>
                      {' '}
                      — show me to the commissioner and team captains as a free agent.
                    </span>
                  </label>
                </section>
              )}

              <section className="p-4 rounded-md bg-gray-50 border border-gray-200">
                <label htmlFor="profile-league-emails" className="flex items-start gap-3 cursor-pointer">
                  <input
                    id="profile-league-emails"
                    type="checkbox"
                    className="mt-1 h-4 w-4 text-cwl-navy focus:ring-cwl-navy border-gray-300 rounded"
                    checked={!!form.allowsLeagueEmails}
                    onChange={(e) => setForm({ ...form, allowsLeagueEmails: e.target.checked })}
                  />
                  <span className="text-sm text-gray-800">
                    <span className="font-semibold text-cwl-navy">Email me league announcements</span>
                    {' '}
                    — season signups, schedule news, and other big league updates.
                  </span>
                </label>
              </section>

              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-cwl-navy hover:bg-[#001f45] text-white px-5 py-2 rounded-md text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save changes'}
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

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close dialog"
            onClick={closeDeleteModal}
            disabled={deleting}
            className="absolute inset-0 bg-black/50 w-full h-full cursor-default"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            className="relative bg-white rounded-lg shadow-xl max-w-md w-full p-6"
          >
            <h2 id="delete-modal-title" className="text-lg font-bold text-cwl-navy mb-2">
              Delete your account?
            </h2>
            <p className="text-sm text-gray-600 mb-5">
              You&rsquo;ll be signed out and won&rsquo;t be able to log back in.
              The commissioner can reactivate your account if you change your mind.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="px-4 py-2 rounded-md text-sm font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="bg-cwl-red hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-semibold disabled:opacity-60"
              >
                {deleting ? 'Deleting\u2026' : 'Delete account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Profile;
