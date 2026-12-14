import {
  useCallback, useContext, useEffect, useState,
} from 'react';
import { AuthContext } from '../../context/AuthContext';
import FormInput from '../../components/form/FormInput';
import FormSelect from '../../components/form/FormSelect';
import FormCheckbox from '../../components/form/FormCheckbox';
import Button from '../../components/form/Button';

import { API_BASE } from '../../config';

const STATUSES = ['upcoming', 'active', 'completed'];

const currentYear = new Date().getFullYear();

const emptyForm = {
  id: null,
  name: '',
  league: '',
  year: String(currentYear),
  startDate: '',
  endDate: '',
  status: 'upcoming',
  registrationOpen: false,
  registrationDeadline: '',
};

function toDateInput(d) {
  if (!d) return '';
  return new Date(d).toISOString().slice(0, 10);
}

function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString();
}

function fmtDateLong(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric',
  });
}

function AdminSeasons() {
  const { token } = useContext(AuthContext);
  const [seasons, setSeasons] = useState([]);
  const [leagues, setLeagues] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [leagueFilter, setLeagueFilter] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [formMode, setFormMode] = useState('idle');
  const [saving, setSaving] = useState(false);
  const [candidateDates, setCandidateDates] = useState([]);
  const [candidatePicker, setCandidatePicker] = useState('');
  const [candidateBusy, setCandidateBusy] = useState(false);
  const [candidateError, setCandidateError] = useState('');

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const loadSeasons = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (includeInactive) params.set('includeInactive', 'true');
      if (leagueFilter) params.set('leagueId', leagueFilter);
      const res = await fetch(
        `${API_BASE}/api/admin/seasons?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) throw new Error('Failed to load seasons');
      const data = await res.json();
      setSeasons(data.seasons);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, includeInactive, leagueFilter]);

  const loadLeagues = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/leagues`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setLeagues(data.leagues);
    } catch (err) {
      /* non-critical */
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      loadSeasons();
      loadLeagues();
    }
  }, [token, loadSeasons, loadLeagues]);

  const openCreate = () => {
    setForm({
      ...emptyForm,
      league: leagueFilter || (leagues?.[0]?.id || ''),
    });
    setFormMode('create');
  };

  const openEdit = (s) => {
    setForm({
      id: s.id,
      name: s.name,
      league: s.league?.id || '',
      year: String(s.year),
      startDate: toDateInput(s.startDate),
      endDate: toDateInput(s.endDate),
      status: s.status,
      registrationOpen: !!s.registrationOpen,
      registrationDeadline: toDateInput(s.registrationDeadline),
    });
    setCandidateDates((s.candidateDates || []).map((d) => new Date(d).toISOString()));
    setCandidatePicker('');
    setCandidateError('');
    setFormMode('edit');
  };

  const closeForm = () => {
    setForm(emptyForm);
    setCandidateDates([]);
    setCandidatePicker('');
    setCandidateError('');
    setFormMode('idle');
  };

  const persistCandidateDates = async (next) => {
    setCandidateBusy(true);
    setCandidateError('');
    try {
      const res = await fetch(
        `${API_BASE}/api/admin/seasons/${form.id}/candidate-dates`,
        {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({ dates: next }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setCandidateDates(data.dates.map((d) => new Date(d).toISOString()));
    } catch (err) {
      setCandidateError(err.message);
    } finally {
      setCandidateBusy(false);
    }
  };

  const addCandidateDate = () => {
    if (!candidatePicker) return;
    const iso = new Date(candidatePicker).toISOString();
    if (candidateDates.includes(iso)) {
      setCandidatePicker('');
      return;
    }
    persistCandidateDates([...candidateDates, iso]);
    setCandidatePicker('');
  };

  const removeCandidateDate = (iso) => {
    persistCandidateDates(candidateDates.filter((d) => d !== iso));
  };

  const autoFillSaturdays = async () => {
    setCandidateBusy(true);
    setCandidateError('');
    try {
      const res = await fetch(
        `${API_BASE}/api/admin/seasons/${form.id}/candidate-dates/auto-saturdays`,
        { method: 'POST', headers: authHeaders },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Auto-fill failed');
      setCandidateDates(data.dates.map((d) => new Date(d).toISOString()));
    } catch (err) {
      setCandidateError(err.message);
    } finally {
      setCandidateBusy(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url = formMode === 'create'
        ? `${API_BASE}/api/admin/seasons`
        : `${API_BASE}/api/admin/seasons/${form.id}`;
      const method = formMode === 'create' ? 'POST' : 'PATCH';
      const body = {
        name: form.name,
        league: form.league,
        year: Number(form.year),
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        status: form.status,
        registrationOpen: form.registrationOpen,
        registrationDeadline: form.registrationDeadline || null,
      };
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      closeForm();
      await loadSeasons();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (s) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Deactivate ${s.name}?`)) return;
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/seasons/${s.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Deactivate failed');
      await loadSeasons();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReactivate = async (s) => {
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/seasons/${s.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isActive: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reactivate failed');
      await loadSeasons();
    } catch (err) {
      setError(err.message);
    }
  };

  const statusBadgeClasses = (status) => {
    switch (status) {
      case 'active': return 'bg-green-600 text-white';
      case 'completed': return 'bg-blue-600 text-white';
      case 'upcoming':
      default: return 'bg-gray-200 text-gray-700';
    }
  };

  const noLeagues = !leagues || leagues.length === 0;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-cwl-navy">Seasons</h1>
        <Button
          variant="accent"
          onClick={openCreate}
          disabled={noLeagues}
          title={noLeagues ? 'Create a league first' : ''}
        >
          + New Season
        </Button>
      </div>

      {leagues && leagues.length === 0 && (
        <div className="mt-4 rounded-md bg-yellow-50 border border-yellow-200 p-3 text-sm text-yellow-900">
          Add a league first before creating seasons.
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-end gap-6">
        <FormSelect
          id="league-filter"
          label="Filter by league"
          className="min-w-[200px]"
          value={leagueFilter}
          onChange={(e) => setLeagueFilter(e.target.value)}
        >
          <option value="">All leagues</option>
          {(leagues ?? []).map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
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
            {formMode === 'create' ? 'New season' : `Edit ${form.name}`}
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormSelect
              id="season-league"
              label="League"
              required
              value={form.league}
              onChange={(e) => setForm({ ...form, league: e.target.value })}
            >
              <option value="" disabled>— pick a league —</option>
              {(leagues ?? []).map((l) => (
                <option key={l.id} value={l.id}>
                  {`${l.name} (${l.tier})`}
                </option>
              ))}
            </FormSelect>
            <FormInput
              id="season-name"
              label="Name"
              required
              placeholder="2024 Season"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <FormInput
              id="season-year"
              label="Year"
              type="number"
              required
              min="1900"
              max="2200"
              value={form.year}
              onChange={(e) => setForm({ ...form, year: e.target.value })}
            />
            <FormSelect
              id="season-status"
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </option>
              ))}
            </FormSelect>
            <FormInput
              id="season-start"
              label="Start date"
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
            <FormInput
              id="season-end"
              label="End date"
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
          </div>

          <div className="mt-4 p-4 rounded-md bg-white border border-gray-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-1">
              Preseason registration
            </h3>
            <p className="text-sm text-gray-700 mb-3">
              While registration is open, teams can form for this season before
              it goes active. New teams and join requests are blocked once the
              deadline passes.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <FormCheckbox
                id="season-registration-open"
                label="Registration open"
                checked={form.registrationOpen}
                onChange={(e) => setForm({ ...form, registrationOpen: e.target.checked })}
              />
              <FormInput
                id="season-registration-deadline"
                label="Registration deadline"
                type="date"
                value={form.registrationDeadline}
                onChange={(e) => setForm({ ...form, registrationDeadline: e.target.value })}
              />
            </div>
          </div>

          {formMode === 'edit' && (
            <div className="mt-6 p-4 rounded-md bg-cwl-cream border border-cwl-navy/20">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-1">
                Candidate game dates
              </h3>
              <p className="text-sm text-gray-700 mb-3">
                Dates the league might play. Players opt in or out per date on
                their own profile. Saturdays default to yes; everything else
                requires an explicit yes.
              </p>
              <div className="flex flex-wrap items-end gap-2">
                <FormInput
                  id="candidate-picker"
                  label="Add a date"
                  type="date"
                  value={candidatePicker}
                  onChange={(e) => setCandidatePicker(e.target.value)}
                />
                <Button
                  type="button"
                  variant="primary"
                  onClick={addCandidateDate}
                  disabled={candidateBusy || !candidatePicker}
                >
                  Add date
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={autoFillSaturdays}
                  disabled={candidateBusy}
                  title="Adds every Saturday between the season start and end."
                >
                  Add all Saturdays
                </Button>
              </div>
              {candidateError && (
                <p className="mt-2 text-xs text-cwl-red">{candidateError}</p>
              )}
              <div className="mt-4">
                {candidateDates.length === 0 && (
                  <p className="text-xs text-gray-500 italic">
                    No candidate dates yet. Add at least a few so players can
                    mark their availability.
                  </p>
                )}
                {candidateDates.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {candidateDates.map((iso) => (
                      <li
                        key={iso}
                        className="inline-flex items-center gap-2 bg-white border border-cwl-navy/30 rounded-full pl-3 pr-2 py-1 text-sm text-cwl-navy"
                      >
                        <span>{fmtDateLong(iso)}</span>
                        <button
                          type="button"
                          onClick={() => removeCandidateDate(iso)}
                          disabled={candidateBusy}
                          className="text-cwl-red hover:bg-red-100 rounded-full w-5 h-5 flex items-center justify-center text-xs leading-none"
                          aria-label={`Remove ${fmtDateLong(iso)}`}
                          title="Remove"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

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
              <th className="px-4 py-2 text-left font-semibold text-gray-700">League</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Year</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Dates</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Status</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Active?</th>
              <th className="px-4 py-2 text-right font-semibold text-gray-700">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr>
                <td colSpan="7" className="px-4 py-6 text-center text-gray-500">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && seasons.length === 0 && (
              <tr>
                <td colSpan="7" className="px-4 py-6 text-center text-gray-500">
                  No seasons yet. Click &quot;New Season&quot; to add one.
                </td>
              </tr>
            )}
            {!loading && seasons.length > 0 && (
              seasons.map((s) => (
                <tr key={s.id} className={s.isActive ? '' : 'bg-gray-50 text-gray-500'}>
                  <td className="px-4 py-2 font-medium">{s.name}</td>
                  <td className="px-4 py-2">
                    {s.league
                      ? `${s.league.name} (${s.league.tier})`
                      : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-4 py-2">{s.year}</td>
                  <td className="px-4 py-2 whitespace-nowrap">
                    {s.startDate || s.endDate ? (
                      <>
                        {formatDate(s.startDate) || '?'}
                        {' – '}
                        {formatDate(s.endDate) || '?'}
                      </>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${statusBadgeClasses(s.status)}`}>
                      {s.status}
                    </span>
                    {s.registrationOpen && (
                      <span className="ml-1 text-xs font-semibold px-2 py-0.5 rounded bg-cwl-carolina/20 text-cwl-navy whitespace-nowrap">
                        {s.registrationDeadline
                          ? `signups thru ${formatDate(s.registrationDeadline)}`
                          : 'signups open'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">{s.isActive ? 'Active' : 'Inactive'}</td>
                  <td className="px-4 py-2 text-right space-x-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="text-cwl-navy hover:underline"
                    >
                      Edit
                    </button>
                    {s.isActive ? (
                      <button
                        type="button"
                        onClick={() => handleDeactivate(s)}
                        className="text-cwl-red hover:underline"
                      >
                        Deactivate
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReactivate(s)}
                        className="text-green-700 hover:underline"
                      >
                        Reactivate
                      </button>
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

export default AdminSeasons;
