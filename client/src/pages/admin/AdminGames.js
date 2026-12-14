import {
  useCallback, useContext, useEffect, useMemo, useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { AuthContext } from '../../context/AuthContext';
import FormInput from '../../components/form/FormInput';
import FormSelect from '../../components/form/FormSelect';
import FormTextarea from '../../components/form/FormTextarea';
import FormCheckbox from '../../components/form/FormCheckbox';
import Button from '../../components/form/Button';
import GameCard from '../../components/games/GameCard';
import PlateAppearanceForm from '../../components/games/PlateAppearanceForm';
import PlateAppearanceList from '../../components/games/PlateAppearanceList';
import GameBoxScore from '../../components/games/GameBoxScore';

import { API_BASE } from '../../config';

const STATUSES = ['scheduled', 'in_progress', 'final', 'postponed', 'cancelled'];
const HALVES = [
  { value: 'top', label: 'Top' },
  { value: 'middle', label: 'Middle' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'end', label: 'End' },
];

const emptyForm = {
  id: null,
  season: '',
  awayTeam: '',
  homeTeam: '',
  date: '',
  location: '',
  status: 'scheduled',
  awayScore: '0',
  homeScore: '0',
  notes: '',
  liveInning: '1',
  liveHalf: 'top',
  liveOuts: '0',
  liveOnFirst: false,
  liveOnSecond: false,
  liveOnThird: false,
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toDatetimeLocal(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}T${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
}

function formatGameDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function statusBadgeClasses(status) {
  switch (status) {
    case 'final': return 'bg-blue-600 text-white';
    case 'in_progress': return 'bg-green-600 text-white';
    case 'postponed': return 'bg-yellow-500 text-white';
    case 'cancelled': return 'bg-gray-400 text-white';
    case 'scheduled':
    default: return 'bg-gray-200 text-gray-700';
  }
}

function AdminGames() {
  const { token } = useContext(AuthContext);
  const [games, setGames] = useState([]);
  const [seasons, setSeasons] = useState(null);
  const [teams, setTeams] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [seasonFilter, setSeasonFilter] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [formMode, setFormMode] = useState('idle');
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [allPlayers, setAllPlayers] = useState([]);
  const [pas, setPAs] = useState([]);
  const [pasLoading, setPAsLoading] = useState(false);
  const [editingPA, setEditingPA] = useState(null);
  const [paFormOpen, setPaFormOpen] = useState(false);
  const [paSaving, setPaSaving] = useState(false);
  const [postponeDayOpen, setPostponeDayOpen] = useState(false);
  const [quickGameOpen, setQuickGameOpen] = useState(false);

  const navigate = useNavigate();

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const loadGames = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (includeInactive) params.set('includeInactive', 'true');
      if (seasonFilter) params.set('seasonId', seasonFilter);
      const res = await fetch(
        `${API_BASE}/api/admin/games?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) throw new Error('Failed to load games');
      const data = await res.json();
      setGames(data.games);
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

  const loadTeams = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/teams`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setTeams(data.teams);
    } catch (err) {
      /* non-critical */
    }
  }, [token]);

  const loadAllPlayers = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/players`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setAllPlayers(data.players || []);
    } catch (err) {
      /* non-critical */
    }
  }, [token]);

  const loadPAs = useCallback(async (gameId) => {
    if (!gameId) return;
    setPAsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/admin/games/${gameId}/plate-appearances`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setPAs(data.plateAppearances || []);
    } catch (err) {
      /* non-critical */
    } finally {
      setPAsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      loadGames();
      loadSeasons();
      loadTeams();
      loadAllPlayers();
    }
  }, [token, loadGames, loadSeasons, loadTeams, loadAllPlayers]);

  // Defensive: refetch the games list whenever the tab/window regains focus.
  // Catches the case where the user navigated away (e.g., to /score), came
  // back, and the existing on-mount fetch raced with stale state.
  useEffect(() => {
    const refetch = () => { if (token) loadGames(); };
    window.addEventListener('focus', refetch);
    return () => window.removeEventListener('focus', refetch);
  }, [token, loadGames]);

  // Load PAs when entering edit mode for an existing game.
  useEffect(() => {
    if (formMode === 'edit' && form.id) {
      loadPAs(form.id);
    } else {
      setPAs([]);
      setPaFormOpen(false);
      setEditingPA(null);
    }
  }, [formMode, form.id, loadPAs]);

  const teamsForSelectedSeason = useMemo(() => {
    const list = teams ?? [];
    return form.season
      ? list.filter((t) => t.season?.id === form.season)
      : list;
  }, [teams, form.season]);

  // Roster split: players with currentTeam matching the away/home teams.
  const rosters = useMemo(() => {
    const filterByTeam = (teamId) => allPlayers.filter(
      (p) => p.isActive && p.currentTeam?.id === teamId,
    );
    return {
      home: filterByTeam(form.homeTeam),
      away: filterByTeam(form.awayTeam),
    };
  }, [allPlayers, form.homeTeam, form.awayTeam]);

  const handleAddPA = () => {
    setEditingPA(null);
    setPaFormOpen(true);
  };

  const handleEditPA = (pa) => {
    setEditingPA(pa);
    setPaFormOpen(true);
  };

  const handleSavePA = async (body) => {
    if (!form.id) return;
    setPaSaving(true);
    setError('');
    try {
      const url = editingPA
        ? `${API_BASE}/api/admin/plate-appearances/${editingPA.id}`
        : `${API_BASE}/api/admin/games/${form.id}/plate-appearances`;
      const method = editingPA ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      // Keep form open for create mode (rapid sequential at-bats).
      // Edits close after save since admin is correcting one specific PA.
      if (editingPA) {
        setPaFormOpen(false);
        setEditingPA(null);
      }
      await loadPAs(form.id);
      // Refresh game so liveState/score updates from auto-advance flow back
      // into the form (the form watches game.liveState for inning/half).
      await loadGames();
    } catch (err) {
      setError(err.message);
    } finally {
      setPaSaving(false);
    }
  };

  const handleDeletePA = async (pa) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Delete this plate appearance?')) return;
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/plate-appearances/${pa.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      await loadPAs(form.id);
    } catch (err) {
      setError(err.message);
    }
  };

  const previewGame = useMemo(() => {
    const list = teams ?? [];
    const findTeam = (id) => list.find((t) => t.id === id) || null;
    return {
      id: form.id || 'preview',
      status: form.status,
      date: form.date ? new Date(form.date).toISOString() : new Date().toISOString(),
      awayTeam: findTeam(form.awayTeam),
      homeTeam: findTeam(form.homeTeam),
      awayScore: Number(form.awayScore) || 0,
      homeScore: Number(form.homeScore) || 0,
      liveState: form.status === 'in_progress'
        ? {
          inning: Number(form.liveInning) || 1,
          half: form.liveHalf,
          outs: Number(form.liveOuts) || 0,
          bases: {
            first: form.liveOnFirst,
            second: form.liveOnSecond,
            third: form.liveOnThird,
          },
        }
        : undefined,
    };
  }, [teams, form]);

  const openCreate = () => {
    setForm({
      ...emptyForm,
      season: seasonFilter || (seasons?.[0]?.id || ''),
    });
    setFormMode('create');
  };

  const formFromGame = (g) => {
    const ls = g.liveState || {};
    const bases = ls.bases || {};
    return {
      id: g.id,
      season: g.season?.id || '',
      awayTeam: g.awayTeam?.id || '',
      homeTeam: g.homeTeam?.id || '',
      date: toDatetimeLocal(g.date),
      location: g.location || '',
      status: g.status,
      awayScore: String(g.awayScore ?? 0),
      homeScore: String(g.homeScore ?? 0),
      notes: g.notes || '',
      liveInning: String(ls.inning ?? 1),
      liveHalf: ls.half || 'top',
      liveOuts: String(ls.outs ?? 0),
      liveOnFirst: !!bases.first,
      liveOnSecond: !!bases.second,
      liveOnThird: !!bases.third,
    };
  };

  const openEdit = (g) => {
    setForm(formFromGame(g));
    setFormMode('edit');
  };

  const closeForm = () => {
    setForm(emptyForm);
    setFormMode('idle');
  };

  const handleSeasonChange = (e) => {
    const nextSeason = e.target.value;
    const teamsList = teams ?? [];
    setForm((f) => ({
      ...f,
      season: nextSeason,
      // Clear team selections if they don't belong to the new season
      awayTeam: teamsList.find((t) => t.id === f.awayTeam && t.season?.id === nextSeason) ? f.awayTeam : '',
      homeTeam: teamsList.find((t) => t.id === f.homeTeam && t.season?.id === nextSeason) ? f.homeTeam : '',
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url = formMode === 'create'
        ? `${API_BASE}/api/admin/games`
        : `${API_BASE}/api/admin/games/${form.id}`;
      const method = formMode === 'create' ? 'POST' : 'PATCH';
      const body = {
        season: form.season,
        awayTeam: form.awayTeam,
        homeTeam: form.homeTeam,
        date: form.date ? new Date(form.date).toISOString() : null,
        location: form.location,
        status: form.status,
        awayScore: Number(form.awayScore) || 0,
        homeScore: Number(form.homeScore) || 0,
        notes: form.notes,
        liveState: form.status === 'in_progress'
          ? {
            inning: Number(form.liveInning) || 1,
            half: form.liveHalf,
            outs: Number(form.liveOuts) || 0,
            bases: {
              first: form.liveOnFirst,
              second: form.liveOnSecond,
              third: form.liveOnThird,
            },
          }
          : null,
      };
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      // Re-hydrate from server response so the form mirrors saved state.
      // For creates, this also flips us into 'edit' mode (form.id is now set),
      // so the next save updates the same game instead of creating a duplicate.
      if (data.game) setForm(formFromGame(data.game));
      setFormMode('edit');
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 2000);
      await loadGames();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (g) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Deactivate game on ${formatGameDate(g.date)}?`)) return;
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/games/${g.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Deactivate failed');
      await loadGames();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReactivate = async (g) => {
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/games/${g.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isActive: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reactivate failed');
      await loadGames();
    } catch (err) {
      setError(err.message);
    }
  };

  const noSeasons = !seasons || seasons.length === 0;
  const noTeams = !teams || teams.length === 0;
  const cantCreate = noSeasons || noTeams;
  const supportLoaded = seasons != null && teams != null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-cwl-navy">Games</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => setPostponeDayOpen(true)}
          >
            Postpone day…
          </Button>
          <Button
            variant="secondary"
            onClick={() => setQuickGameOpen(true)}
            disabled={cantCreate}
            title={cantCreate ? 'Create a season and teams first' : 'Pick two teams, today’s date, jump straight to scoring'}
          >
            Quick game
          </Button>
          <Button
            variant="accent"
            onClick={openCreate}
            disabled={cantCreate}
            title={cantCreate ? 'Create a season and teams first' : ''}
          >
            + New Game
          </Button>
        </div>
      </div>

      {postponeDayOpen && (
        <PostponeDayModal
          token={token}
          games={games}
          onClose={() => setPostponeDayOpen(false)}
          onDone={async () => {
            setPostponeDayOpen(false);
            await loadGames();
          }}
        />
      )}

      {quickGameOpen && (
        <QuickGameModal
          token={token}
          seasons={seasons}
          teams={teams}
          onClose={() => setQuickGameOpen(false)}
          onCreated={(gameId) => {
            setQuickGameOpen(false);
            navigate(`/admin/games/${gameId}/score`);
          }}
        />
      )}

      {supportLoaded && cantCreate && (
        <div className="mt-4 rounded-md bg-yellow-50 border border-yellow-200 p-3 text-sm text-yellow-900">
          {seasons.length === 0
            ? 'Add a season first before creating games.'
            : 'Add at least two teams before creating games.'}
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
            {formMode === 'create' ? 'New game' : 'Edit game'}
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormSelect
              id="g-season"
              label="Season"
              required
              className="sm:col-span-2"
              value={form.season}
              onChange={handleSeasonChange}
            >
              <option value="" disabled>— pick a season —</option>
              {(seasons ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {`${s.name} (${s.year})${s.league ? ` — ${s.league.name}` : ''}`}
                </option>
              ))}
            </FormSelect>
            <FormSelect
              id="g-away"
              label="Away team"
              required
              value={form.awayTeam}
              onChange={(e) => setForm({ ...form, awayTeam: e.target.value })}
            >
              <option value="" disabled>— pick —</option>
              {teamsForSelectedSeason.map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === form.homeTeam}>
                  {`${t.name} (${t.abbreviation})`}
                </option>
              ))}
            </FormSelect>
            <FormSelect
              id="g-home"
              label="Home team"
              required
              value={form.homeTeam}
              onChange={(e) => setForm({ ...form, homeTeam: e.target.value })}
            >
              <option value="" disabled>— pick —</option>
              {teamsForSelectedSeason.map((t) => (
                <option key={t.id} value={t.id} disabled={t.id === form.awayTeam}>
                  {`${t.name} (${t.abbreviation})`}
                </option>
              ))}
            </FormSelect>
            <FormInput
              id="g-date"
              type="datetime-local"
              label="Date & time"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
            <AvailabilityCheck
              date={form.date}
              awayTeamId={form.awayTeam}
              homeTeamId={form.homeTeam}
              teams={teams || []}
            />
            <FormInput
              id="g-location"
              label="Location"
              placeholder="North NoDa Park"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
            <FormSelect
              id="g-status"
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </FormSelect>
            <FormInput
              id="g-away-score"
              type="number"
              min="0"
              label="Away score"
              inputClassName="font-mono"
              value={form.awayScore}
              onChange={(e) => setForm({ ...form, awayScore: e.target.value })}
            />
            <FormInput
              id="g-home-score"
              type="number"
              min="0"
              label="Home score"
              inputClassName="font-mono"
              value={form.homeScore}
              onChange={(e) => setForm({ ...form, homeScore: e.target.value })}
            />
            <FormTextarea
              id="g-notes"
              label="Notes"
              rows={2}
              className="sm:col-span-2"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          {form.status === 'in_progress' && (
            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
                Live state
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormInput
                  id="g-live-inning"
                  type="number"
                  min="1"
                  max="9"
                  label="Inning"
                  inputClassName="font-mono"
                  value={form.liveInning}
                  onChange={(e) => setForm({ ...form, liveInning: e.target.value })}
                />
                <FormSelect
                  id="g-live-half"
                  label="Half"
                  value={form.liveHalf}
                  onChange={(e) => setForm({ ...form, liveHalf: e.target.value })}
                >
                  {HALVES.map((h) => (
                    <option key={h.value} value={h.value}>{h.label}</option>
                  ))}
                </FormSelect>
                <FormSelect
                  id="g-live-outs"
                  label="Outs"
                  value={form.liveOuts}
                  onChange={(e) => setForm({ ...form, liveOuts: e.target.value })}
                >
                  <option value="0">0</option>
                  <option value="1">1</option>
                  <option value="2">2</option>
                </FormSelect>
              </div>
              <div className="mt-4 flex flex-wrap gap-6">
                <FormCheckbox
                  id="g-on-first"
                  label="Runner on 1st"
                  checked={form.liveOnFirst}
                  onChange={(e) => setForm({ ...form, liveOnFirst: e.target.checked })}
                />
                <FormCheckbox
                  id="g-on-second"
                  label="Runner on 2nd"
                  checked={form.liveOnSecond}
                  onChange={(e) => setForm({ ...form, liveOnSecond: e.target.checked })}
                />
                <FormCheckbox
                  id="g-on-third"
                  label="Runner on 3rd"
                  checked={form.liveOnThird}
                  onChange={(e) => setForm({ ...form, liveOnThird: e.target.checked })}
                />
              </div>
            </div>
          )}

          <div className="mt-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
              Public preview
              <span className="ml-2 text-[10px] font-normal text-gray-500 normal-case">
                (this is what site visitors will see in the home scoreboard)
              </span>
            </h3>
            <div className="bg-gray-50 border border-gray-200 rounded-md p-4 inline-block">
              <div className="pointer-events-none">
                <GameCard game={previewGame} />
              </div>
            </div>
          </div>

          {formMode === 'edit' && (
            <div className="mt-6">
              <div className="flex items-center justify-between border-b border-gray-200 pb-2 mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cwl-navy">
                  Plate appearances
                  <span className="ml-2 text-[10px] font-normal text-gray-500 normal-case">
                    (each saved PA auto-advances bases / outs / score)
                  </span>
                </h3>
                {!paFormOpen && (
                  <Button size="sm" variant="accent" onClick={handleAddPA}>
                    + Add Plate Appearance
                  </Button>
                )}
              </div>

              {pasLoading
                ? <div className="text-sm text-gray-500">Loading PAs…</div>
                : (
                  <PlateAppearanceList
                    pas={pas}
                    onEdit={handleEditPA}
                    onDelete={handleDeletePA}
                  />
                )}

              {paFormOpen && (
                <PlateAppearanceForm
                  game={games.find((g) => g.id === form.id) || previewGame}
                  batterRoster={rosters}
                  pitcherRoster={rosters}
                  existingPA={editingPA}
                  saving={paSaving}
                  onSave={handleSavePA}
                  onCancel={() => { setPaFormOpen(false); setEditingPA(null); }}
                />
              )}

              <GameBoxScore pas={pas} />
            </div>
          )}

          <div className="mt-4 flex items-center gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
            <Button variant="secondary" onClick={closeForm}>Close</Button>
            {savedFlash && (
              <span className="text-sm font-semibold text-green-700">Saved ✓</span>
            )}
          </div>
        </form>
      )}

      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Date</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Matchup</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Score</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Status</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Location</th>
              <th className="px-4 py-2 text-right font-semibold text-gray-700">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr>
                <td colSpan="6" className="px-4 py-6 text-center text-gray-500">Loading…</td>
              </tr>
            )}
            {!loading && games.length === 0 && (
              <tr>
                <td colSpan="6" className="px-4 py-6 text-center text-gray-500">
                  No games yet. Click &quot;New Game&quot; to add one.
                </td>
              </tr>
            )}
            {!loading && games.length > 0 && (
              games.map((g) => (
                <tr key={g.id} className={g.isActive ? '' : 'bg-gray-50 text-gray-500'}>
                  <td className="px-4 py-2 whitespace-nowrap">{formatGameDate(g.date)}</td>
                  <td className="px-4 py-2">
                    <span className="font-mono font-semibold">{g.awayTeam?.abbreviation || '?'}</span>
                    <span className="mx-1 text-gray-400">@</span>
                    <span className="font-mono font-semibold">{g.homeTeam?.abbreviation || '?'}</span>
                  </td>
                  <td className="px-4 py-2 font-mono whitespace-nowrap">
                    {g.status === 'scheduled' ? (
                      <span className="text-gray-400">—</span>
                    ) : (
                      `${g.awayScore} - ${g.homeScore}`
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${statusBadgeClasses(g.status)}`}>
                      {g.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-2 truncate max-w-xs">
                    {g.location || <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-4 py-2 text-right space-x-3 whitespace-nowrap">
                    {(g.status === 'scheduled' || g.status === 'in_progress') && (
                      <a
                        href={`/admin/games/${g.id}/score`}
                        className="inline-flex items-center px-2 py-0.5 rounded bg-cwl-red text-white text-xs font-bold hover:bg-red-700"
                      >
                        {g.status === 'in_progress' ? 'Score live' : 'Score'}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(g)}
                      className="text-cwl-navy hover:underline"
                    >
                      Edit
                    </button>
                    {g.isActive ? (
                      <button
                        type="button"
                        onClick={() => handleDeactivate(g)}
                        className="text-cwl-red hover:underline"
                      >
                        Deactivate
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReactivate(g)}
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

function QuickGameModal({
  token, seasons, teams, onClose, onCreated,
}) {
  const activeSeason = useMemo(() => {
    if (!seasons) return null;
    return seasons.find((s) => s.isActive && s.status === 'active')
      || seasons.find((s) => s.isActive && s.status === 'upcoming')
      || null;
  }, [seasons]);

  const teamsInSeason = useMemo(() => {
    if (!activeSeason || !teams) return [];
    return teams.filter((t) => (t.season?.id || t.season) === activeSeason.id);
  }, [teams, activeSeason]);

  const [awayTeam, setAwayTeam] = useState('');
  const [homeTeam, setHomeTeam] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = !!activeSeason && !!awayTeam && !!homeTeam
    && awayTeam !== homeTeam && !submitting;

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/games`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          season: activeSeason.id,
          awayTeam,
          homeTeam,
          date: new Date().toISOString(),
          status: 'scheduled',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create game');
      onCreated(data.game.id);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        onClick={submitting ? undefined : onClose}
        className="absolute inset-0 bg-black/50 w-full h-full cursor-default"
      />
      <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <form onSubmit={submit}>
          <h2 className="text-lg font-bold text-cwl-navy mb-1">Quick game</h2>
          <p className="text-xs text-gray-500 mb-4">
            {activeSeason
              ? `Today’s date, ${activeSeason.name}. Pick the teams and start scoring.`
              : 'No active season — set one in Seasons before starting a quick game.'}
          </p>

          {activeSeason && (
            <div className="space-y-4">
              <FormSelect
                id="quick-away"
                label="Away team"
                required
                value={awayTeam}
                onChange={(e) => setAwayTeam(e.target.value)}
              >
                <option value="" disabled>— pick a team —</option>
                {teamsInSeason.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    disabled={t.id === homeTeam}
                  >
                    {`${t.name} (${t.abbreviation})`}
                  </option>
                ))}
              </FormSelect>
              <FormSelect
                id="quick-home"
                label="Home team"
                required
                value={homeTeam}
                onChange={(e) => setHomeTeam(e.target.value)}
              >
                <option value="" disabled>— pick a team —</option>
                {teamsInSeason.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    disabled={t.id === awayTeam}
                  >
                    {`${t.name} (${t.abbreviation})`}
                  </option>
                ))}
              </FormSelect>
            </div>
          )}

          {error && <p className="mt-3 text-sm text-cwl-red">{error}</p>}

          <div className="mt-5 flex justify-end gap-3">
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={!canSubmit}
            >
              {submitting ? 'Starting…' : 'Start now'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

QuickGameModal.propTypes = {
  token: PropTypes.string.isRequired,
  seasons: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string,
    isActive: PropTypes.bool,
    status: PropTypes.string,
  })),
  teams: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string,
    abbreviation: PropTypes.string,
  })),
  onClose: PropTypes.func.isRequired,
  onCreated: PropTypes.func.isRequired,
};

QuickGameModal.defaultProps = {
  seasons: null,
  teams: null,
};

function PostponeDayModal({
  token, games, onClose, onDone,
}) {
  const today = new Date();
  const defaultDate = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;

  const [date, setDate] = useState(defaultDate);
  const [reason, setReason] = useState('rain');
  const [actionStatus, setActionStatus] = useState('postponed');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  const affectedCount = useMemo(() => {
    if (!date) return 0;
    const [y, m, d] = date.split('-').map(Number);
    if (!y || !m || !d) return 0;
    const start = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    const end = new Date(y, m - 1, d + 1, 0, 0, 0, 0).getTime();
    return (games || []).filter((g) => {
      if (g.status !== 'scheduled') return false;
      const t = new Date(g.date).getTime();
      return t >= start && t < end;
    }).length;
  }, [date, games]);

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/games/postpone-day`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ date, status: actionStatus, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Postpone failed');
      setDone(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        onClick={submitting ? undefined : onClose}
        className="absolute inset-0 bg-black/50 w-full h-full cursor-default"
      />
      <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        {done ? (
          <>
            <h2 className="text-lg font-bold text-cwl-navy mb-2">
              {`${done.updated} game${done.updated === 1 ? '' : 's'} ${actionStatus}`}
            </h2>
            <p className="text-sm text-gray-700 mb-5">
              {done.news
                ? 'A news post was created and (if a Discord webhook is configured) the announcement has been pushed to Discord.'
                : 'No scheduled games were found on that date — nothing to do.'}
            </p>
            <div className="flex justify-end">
              <Button onClick={onDone}>Done</Button>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <h2 className="text-lg font-bold text-cwl-navy mb-1">
              Postpone or cancel a game day
            </h2>
            <p className="text-xs text-gray-500 mb-4">
              Flips every scheduled game on the chosen date and auto-publishes a news
              post (which fans out to Discord if the webhook is configured).
            </p>
            <div className="space-y-4">
              <FormInput
                id="postpone-date"
                label="Date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
              <FormSelect
                id="postpone-status"
                label="Action"
                value={actionStatus}
                onChange={(e) => setActionStatus(e.target.value)}
              >
                <option value="postponed">Postpone (makeup TBD)</option>
                <option value="cancelled">Cancel (no makeup)</option>
              </FormSelect>
              <FormInput
                id="postpone-reason"
                label="Reason"
                hint="(shown in the news post and on the game page)"
                placeholder="e.g., rain, field unsafe, lightning"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <p className="text-sm text-gray-700">
                {affectedCount === 0
                  ? 'No scheduled games on this date.'
                  : `This will ${actionStatus === 'postponed' ? 'postpone' : 'cancel'} ${affectedCount} scheduled game${affectedCount === 1 ? '' : 's'} on ${date}.`}
              </p>
            </div>
            {error && (
              <p className="mt-3 text-sm text-cwl-red">{error}</p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <Button
                variant="secondary"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || affectedCount === 0}
              >
                {submitting ? 'Working…' : `Confirm ${actionStatus === 'postponed' ? 'postpone' : 'cancel'}`}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

PostponeDayModal.propTypes = {
  token: PropTypes.string.isRequired,
  games: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

function localDayKey(input) {
  if (!input) return null;
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function AvailabilityCheck({
  date, awayTeamId, homeTeamId, teams,
}) {
  const [awayDates, setAwayDates] = useState([]);
  const [homeDates, setHomeDates] = useState([]);

  const awayTeam = teams.find((t) => t.id === awayTeamId);
  const homeTeam = teams.find((t) => t.id === homeTeamId);

  useEffect(() => {
    let cancelled = false;
    if (!awayTeam?.slug) {
      setAwayDates([]);
      return undefined;
    }
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/teams/${awayTeam.slug}/availability`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setAwayDates((data.dates || []).map(localDayKey).filter(Boolean));
      } catch (_e) { /* silent */ }
    })();
    return () => { cancelled = true; };
  }, [awayTeam?.slug]);

  useEffect(() => {
    let cancelled = false;
    if (!homeTeam?.slug) {
      setHomeDates([]);
      return undefined;
    }
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/teams/${homeTeam.slug}/availability`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setHomeDates((data.dates || []).map(localDayKey).filter(Boolean));
      } catch (_e) { /* silent */ }
    })();
    return () => { cancelled = true; };
  }, [homeTeam?.slug]);

  if (!date || !awayTeam || !homeTeam) return null;

  // The availability banner is for scheduling future games. Once a game is
  // today or earlier, the captains are at the field — the warning is noise.
  const tomorrowMidnight = new Date();
  tomorrowMidnight.setHours(0, 0, 0, 0);
  tomorrowMidnight.setDate(tomorrowMidnight.getDate() + 1);
  if (new Date(date).getTime() < tomorrowMidnight.getTime()) return null;

  const day = localDayKey(date);
  const awaySaid = awayDates.includes(day);
  const homeSaid = homeDates.includes(day);
  const awayHasAny = awayDates.length > 0;
  const homeHasAny = homeDates.length > 0;

  let tone;
  let message;
  if (awaySaid && homeSaid) {
    tone = 'bg-green-50 border-green-300 text-green-900';
    message = `✓ Both ${awayTeam.abbreviation} and ${homeTeam.abbreviation} marked this date as available.`;
  } else if (!awayHasAny && !homeHasAny) {
    tone = 'bg-gray-50 border-gray-200 text-gray-700';
    message = 'Neither team has marked any availability yet.';
  } else if (awaySaid && !homeSaid) {
    tone = 'bg-yellow-50 border-yellow-300 text-yellow-900';
    message = homeHasAny
      ? `⚠ ${awayTeam.abbreviation} can play, but ${homeTeam.abbreviation} hasn’t marked this date.`
      : `⚠ ${awayTeam.abbreviation} can play. ${homeTeam.abbreviation} hasn’t marked any availability yet.`;
  } else if (homeSaid && !awaySaid) {
    tone = 'bg-yellow-50 border-yellow-300 text-yellow-900';
    message = awayHasAny
      ? `⚠ ${homeTeam.abbreviation} can play, but ${awayTeam.abbreviation} hasn’t marked this date.`
      : `⚠ ${homeTeam.abbreviation} can play. ${awayTeam.abbreviation} hasn’t marked any availability yet.`;
  } else {
    tone = 'bg-red-50 border-red-300 text-red-900';
    message = '✗ Neither team marked this date as available.';
  }

  return (
    <div className={`rounded-md border p-2 text-xs ${tone}`}>
      {message}
    </div>
  );
}

AvailabilityCheck.propTypes = {
  date: PropTypes.string,
  awayTeamId: PropTypes.string,
  homeTeamId: PropTypes.string,
  teams: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
};

AvailabilityCheck.defaultProps = {
  date: '',
  awayTeamId: '',
  homeTeamId: '',
};

export default AdminGames;
