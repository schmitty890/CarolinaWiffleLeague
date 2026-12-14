import {
  useCallback, useContext, useEffect, useState,
} from 'react';
import { AuthContext } from '../../context/AuthContext';
import FormInput from '../../components/form/FormInput';
import FormSelect from '../../components/form/FormSelect';
import FormTextarea from '../../components/form/FormTextarea';
import FormCheckbox from '../../components/form/FormCheckbox';
import Button from '../../components/form/Button';

import { API_BASE } from '../../config';

const emptyForm = {
  player: '',
  blurb: '',
  weekStarting: '',
  isActive: true,
};

function fmt(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

function dateInputValue(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
}

function AdminSpotlights() {
  const { token } = useContext(AuthContext);
  const [list, setList] = useState([]);
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/spotlights`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load spotlights');
      const data = await res.json();
      setList(data.spotlights || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadPlayers = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/players`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setPlayers(data.players || []);
    } catch (_err) {
      /* non-critical */
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      load();
      loadPlayers();
    }
  }, [token, load, loadPlayers]);

  const openCreate = () => {
    setForm({
      ...emptyForm,
      weekStarting: dateInputValue(new Date()),
    });
    setCreating(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/spotlights`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          player: form.player,
          blurb: form.blurb,
          weekStarting: form.weekStarting
            ? new Date(form.weekStarting).toISOString()
            : null,
          isActive: form.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setForm(emptyForm);
      setCreating(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (s) => {
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/spotlights/${s.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isActive: !s.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteSpotlight = async (s) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Delete this spotlight for ${s.player?.name}?`)) return;
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/spotlights/${s.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Delete failed');
      }
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-cwl-navy">Player spotlight</h1>
        {!creating && (
          <Button variant="accent" onClick={openCreate}>+ New spotlight</Button>
        )}
      </div>
      <p className="mt-2 text-sm text-gray-600">
        Promote a player to the top of the home page. Only the most recent
        active spotlight is shown.
      </p>

      {error && (
        <div className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</div>
      )}

      {creating && (
        <form
          onSubmit={handleSave}
          className="mt-6 p-5 bg-gray-50 border border-gray-200 rounded-lg"
        >
          <h2 className="text-lg font-bold text-cwl-navy">New spotlight</h2>
          <div className="mt-4 space-y-4">
            <FormSelect
              id="spot-player"
              label="Player"
              required
              value={form.player}
              onChange={(e) => setForm({ ...form, player: e.target.value })}
            >
              <option value="">— Select a player —</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {`${p.name || p.email}${p.currentTeam ? ` · ${p.currentTeam.abbreviation}` : ''}`}
                </option>
              ))}
            </FormSelect>
            <FormTextarea
              id="spot-blurb"
              label="Blurb"
              hint="(short note about why they’re featured — 1–2 sentences)"
              required
              rows={3}
              maxLength={500}
              value={form.blurb}
              onChange={(e) => setForm({ ...form, blurb: e.target.value })}
            />
            <FormInput
              id="spot-week"
              label="Week starting"
              type="date"
              value={form.weekStarting}
              onChange={(e) => setForm({ ...form, weekStarting: e.target.value })}
            />
            <FormCheckbox
              id="spot-active"
              label="Show on home page"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
          </div>
          <div className="mt-5 flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setCreating(false);
                setForm(emptyForm);
                setError('');
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      <div className="mt-6 space-y-3">
        {loading && <p className="text-gray-500">Loading…</p>}
        {!loading && list.length === 0 && (
          <p className="text-gray-500 italic">
            No spotlights yet. Click &quot;New spotlight&quot; to feature a player.
          </p>
        )}
        {list.map((s) => (
          <div
            key={s.id}
            className={`rounded-lg border p-4 ${s.isActive ? 'border-cwl-navy bg-white' : 'border-gray-200 bg-gray-50'}`}
          >
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-cwl-navy">
                    {s.player?.name || 'Unknown player'}
                  </h3>
                  {s.isActive && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-cwl-red text-white">
                      Live
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-gray-700">{s.blurb}</p>
                <p className="mt-1 text-xs text-gray-500">
                  {`Week of ${fmt(s.weekStarting)} · created ${fmt(s.createdAt)}`}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleActive(s)}
                  className="text-xs font-semibold text-cwl-navy hover:underline"
                >
                  {s.isActive ? 'Hide' : 'Make live'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteSpotlight(s)}
                  className="text-xs font-semibold text-cwl-red hover:underline"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default AdminSpotlights;
