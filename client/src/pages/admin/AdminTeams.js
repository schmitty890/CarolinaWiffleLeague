import {
  useCallback, useContext, useEffect, useState,
} from 'react';
import { AuthContext } from '../../context/AuthContext';
import FormInput from '../../components/form/FormInput';
import FormSelect from '../../components/form/FormSelect';
import FormCheckbox from '../../components/form/FormCheckbox';
import FormColorInput from '../../components/form/FormColorInput';
import Button from '../../components/form/Button';

import { API_BASE } from '../../config';

const emptyForm = {
  id: null,
  name: '',
  slug: '',
  abbreviation: '',
  season: '',
  primaryColor: '#002D62',
  secondaryColor: '#FFFFFF',
  logoUrl: '',
  captain: '',
  entryFeePaid: false,
  entryFeeAmount: '30',
};

function slugify(str) {
  return (str || '')
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function AdminTeams() {
  const { token } = useContext(AuthContext);
  const [teams, setTeams] = useState([]);
  const [seasons, setSeasons] = useState(null);
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [seasonFilter, setSeasonFilter] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [formMode, setFormMode] = useState('idle');
  const [saving, setSaving] = useState(false);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const loadTeams = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (includeInactive) params.set('includeInactive', 'true');
      if (seasonFilter) params.set('seasonId', seasonFilter);
      const res = await fetch(
        `${API_BASE}/api/admin/teams?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) throw new Error('Failed to load teams');
      const data = await res.json();
      setTeams(data.teams);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, includeInactive, seasonFilter]);

  const loadSeasons = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/seasons`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setSeasons(data.seasons);
    } catch (err) {
      /* non-critical */
    }
  }, [token]);

  const loadPlayers = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/players`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setPlayers(data.players);
    } catch (err) {
      /* non-critical */
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      loadTeams();
      loadSeasons();
      loadPlayers();
    }
  }, [token, loadTeams, loadSeasons, loadPlayers]);

  const openCreate = () => {
    setForm({
      ...emptyForm,
      season: seasonFilter || (seasons?.[0]?.id || ''),
    });
    setFormMode('create');
  };

  const openEdit = (t) => {
    // If the team's stored captain is no longer on this team's roster (e.g.
    // an admin moved them elsewhere), drop the stale selection so the
    // filtered dropdown doesn't silently leave an unrenderable value.
    const captainId = t.captain?.id || '';
    const captainOnRoster = captainId
      && players.some((p) => p.id === captainId && p.currentTeam?.id === t.id);
    setForm({
      id: t.id,
      name: t.name,
      slug: t.slug,
      abbreviation: t.abbreviation,
      season: t.season?.id || '',
      primaryColor: t.primaryColor || '#002D62',
      secondaryColor: t.secondaryColor || '#FFFFFF',
      logoUrl: t.logoUrl || '',
      captain: captainOnRoster ? captainId : '',
      entryFeePaid: !!t.entryFeePaid,
      entryFeeAmount: t.entryFeeAmount != null ? String(t.entryFeeAmount) : '30',
    });
    setFormMode('edit');
  };

  const closeForm = () => {
    setForm(emptyForm);
    setFormMode('idle');
  };

  const handleNameBlur = () => {
    if (formMode === 'create' && !form.slug && form.name) {
      setForm((f) => ({ ...f, slug: slugify(f.name) }));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url = formMode === 'create'
        ? `${API_BASE}/api/admin/teams`
        : `${API_BASE}/api/admin/teams/${form.id}`;
      const method = formMode === 'create' ? 'POST' : 'PATCH';
      const body = {
        name: form.name,
        slug: form.slug,
        abbreviation: form.abbreviation,
        season: form.season,
        primaryColor: form.primaryColor,
        secondaryColor: form.secondaryColor,
        logoUrl: form.logoUrl,
        captain: form.captain || null,
        entryFeePaid: form.entryFeePaid,
        entryFeeAmount: form.entryFeeAmount === '' ? undefined : Number(form.entryFeeAmount),
      };
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      closeForm();
      await loadTeams();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (t) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Deactivate ${t.name}?`)) return;
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/teams/${t.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Deactivate failed');
      await loadTeams();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSetApproval = async (t, next) => {
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/teams/${t.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isApproved: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      await loadTeams();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReactivate = async (t) => {
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/teams/${t.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isActive: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reactivate failed');
      await loadTeams();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleHardDelete = async (t) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Permanently delete ${t.name}? This wipes the team from the database and cannot be undone. Pending join requests will also be deleted.`)) {
      return;
    }
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/teams/${t.id}/permanent`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Permanent delete failed');
      await loadTeams();
    } catch (err) {
      setError(err.message);
    }
  };

  const formatShortDate = (d) => {
    if (!d) return null;
    return new Date(d).toLocaleDateString(undefined, {
      month: 'short', day: 'numeric', year: 'numeric',
    });
  };

  const noSeasons = !seasons || seasons.length === 0;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-cwl-navy">Teams</h1>
        <Button
          variant="accent"
          onClick={openCreate}
          disabled={noSeasons}
          title={noSeasons ? 'Create a season first' : ''}
        >
          + New Team
        </Button>
      </div>

      {seasons && seasons.length === 0 && (
        <div className="mt-4 rounded-md bg-yellow-50 border border-yellow-200 p-3 text-sm text-yellow-900">
          Add a season first before creating teams.
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-6">
        <FormSelect
          id="season-filter"
          label="Filter by season"
          className="min-w-[200px]"
          value={seasonFilter}
          onChange={(e) => setSeasonFilter(e.target.value)}
        >
          <option value="">All seasons</option>
          {(seasons ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {`${s.name} (${s.year})`}
            </option>
          ))}
        </FormSelect>
        <div className="pb-2">
          <FormCheckbox
            id="include-inactive"
            label="Show inactive"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
          />
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {formMode !== 'idle' && (
        <form
          onSubmit={handleSave}
          className="mt-6 p-5 bg-gray-50 border border-gray-200 rounded-lg"
        >
          <h2 className="text-lg font-bold text-cwl-navy">
            {formMode === 'create' ? 'New team' : `Edit ${form.name}`}
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormSelect
              id="team-season"
              label="Season"
              required
              value={form.season}
              onChange={(e) => setForm({ ...form, season: e.target.value })}
            >
              <option value="" disabled>— pick a season —</option>
              {(seasons ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {`${s.name} (${s.year})${s.league ? ` — ${s.league.name}` : ''}`}
                </option>
              ))}
            </FormSelect>
            <FormInput
              id="team-name"
              label="Name"
              required
              placeholder="Backyard Bombers"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              onBlur={handleNameBlur}
            />
            <FormInput
              id="team-abbrev"
              label="Abbreviation"
              hint="(up to 4 chars)"
              required
              maxLength="4"
              placeholder="BB"
              inputClassName="uppercase font-mono"
              value={form.abbreviation}
              onChange={(e) => setForm(
                { ...form, abbreviation: e.target.value.toUpperCase() },
              )}
            />
            <FormInput
              id="team-slug"
              label="Slug"
              hint="(auto from name; used in URL)"
              placeholder="backyard-bombers"
              inputClassName="font-mono text-sm"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
            />
            <FormColorInput
              id="team-primary"
              label="Primary color"
              value={form.primaryColor}
              onChange={(val) => setForm({ ...form, primaryColor: val })}
            />
            <FormColorInput
              id="team-secondary"
              label="Secondary color"
              value={form.secondaryColor}
              onChange={(val) => setForm({ ...form, secondaryColor: val })}
            />
            <FormInput
              id="team-logo"
              label="Logo URL"
              type="url"
              placeholder="https://.../logo.png"
              className="sm:col-span-2"
              value={form.logoUrl}
              onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
            />
            {(() => {
              const eligibleCaptains = form.id
                ? players.filter((p) => p.currentTeam?.id === form.id)
                : [];
              let captainHint = '(team lead who pays the entry fee)';
              if (!form.id) {
                captainHint = 'Save the team first, then come back to set a captain once players are on the roster.';
              } else if (eligibleCaptains.length === 0) {
                captainHint = 'This team has no players yet. Assign a player from /admin/players first, then set a captain.';
              }
              return (
                <FormSelect
                  id="team-captain"
                  label="Captain"
                  hint={captainHint}
                  className="sm:col-span-2"
                  value={form.captain}
                  onChange={(e) => setForm({ ...form, captain: e.target.value })}
                >
                  <option value="">— no captain —</option>
                  {eligibleCaptains.map((p) => (
                    <option key={p.id} value={p.id}>
                      {`${p.name || p.email}${p.email && p.name ? ` · ${p.email}` : ''}`}
                    </option>
                  ))}
                </FormSelect>
              );
            })()}
            <FormInput
              id="team-fee-amount"
              label="Entry fee ($)"
              type="number"
              min="0"
              inputClassName="font-mono"
              value={form.entryFeeAmount}
              onChange={(e) => setForm({ ...form, entryFeeAmount: e.target.value })}
            />
            <div className="flex items-end pb-2">
              <FormCheckbox
                id="team-fee-paid"
                label="Paid"
                hint="(teams stay invisible to the public until paid)"
                checked={form.entryFeePaid}
                onChange={(e) => setForm({ ...form, entryFeePaid: e.target.checked })}
              />
            </div>
          </div>
          <div className="mt-4 flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
            <Button variant="secondary" onClick={closeForm}>Cancel</Button>
          </div>
        </form>
      )}

      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Name</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Abbr</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Captain</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Paid</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Approved</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Season</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Colors</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Logo</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Status</th>
              <th className="px-4 py-2 text-right font-semibold text-gray-700">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr>
                <td colSpan="10" className="px-4 py-6 text-center text-gray-500">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && teams.length === 0 && (
              <tr>
                <td colSpan="10" className="px-4 py-6 text-center text-gray-500">
                  No teams yet. Click &quot;New Team&quot; to add one.
                </td>
              </tr>
            )}
            {!loading && teams.length > 0 && (
              teams.map((t) => (
                <tr key={t.id} className={t.isActive ? '' : 'bg-gray-50 text-gray-500'}>
                  <td className="px-4 py-2 font-medium">{t.name}</td>
                  <td className="px-4 py-2 font-mono">{t.abbreviation}</td>
                  <td className="px-4 py-2">
                    {t.captain
                      ? (t.captain.name || t.captain.email || '—')
                      : <span className="text-gray-400 italic">None</span>}
                  </td>
                  <td className="px-4 py-2">
                    {t.entryFeePaid ? (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-green-600 text-white">
                        PAID
                      </span>
                    ) : (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-yellow-500 text-white">
                        UNPAID
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {t.isApproved ? (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-green-600 text-white">
                        APPROVED
                      </span>
                    ) : (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-gray-300 text-gray-700">
                        PENDING
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {t.season
                      ? `${t.season.name} (${t.season.year})`
                      : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex gap-1">
                      <span
                        className="inline-block h-5 w-5 rounded border border-gray-300"
                        style={{ backgroundColor: t.primaryColor }}
                        title={t.primaryColor}
                      />
                      <span
                        className="inline-block h-5 w-5 rounded border border-gray-300"
                        style={{ backgroundColor: t.secondaryColor }}
                        title={t.secondaryColor}
                      />
                      <span className="sr-only">
                        {`Primary ${t.primaryColor}, secondary ${t.secondaryColor}`}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    {t.logoUrl
                      ? <img src={t.logoUrl} alt="" className="h-8 w-8 object-contain" />
                      : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-4 py-2">
                    <div>{t.isActive ? 'Active' : 'Inactive'}</div>
                    <div className="text-[10px] text-gray-500 mt-0.5">
                      {`Created ${formatShortDate(t.createdAt) || '—'}`}
                    </div>
                    {!t.isActive && t.deactivatedAt && (
                      <div className="text-[10px] text-gray-500">
                        {`Deactivated ${formatShortDate(t.deactivatedAt)}`}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right space-x-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="text-cwl-navy hover:underline"
                    >
                      Edit
                    </button>
                    {t.isActive && (
                      t.isApproved ? (
                        <button
                          type="button"
                          onClick={() => handleSetApproval(t, false)}
                          className="text-gray-600 hover:underline"
                          title="Hide this team from the public listing without deactivating it"
                        >
                          Unapprove
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetApproval(t, true)}
                          className="text-green-700 hover:underline font-semibold"
                          title="Publish this team on the public listing"
                        >
                          Activate
                        </button>
                      )
                    )}
                    {t.isActive ? (
                      <button
                        type="button"
                        onClick={() => handleDeactivate(t)}
                        className="text-cwl-red hover:underline"
                      >
                        Deactivate
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleReactivate(t)}
                          className="text-green-700 hover:underline"
                        >
                          Reactivate
                        </button>
                        <button
                          type="button"
                          onClick={() => handleHardDelete(t)}
                          className="text-cwl-red hover:underline font-semibold"
                        >
                          Delete permanently
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AdminTeams;
