import {
  useCallback, useContext, useEffect, useState,
} from 'react';
import { AuthContext } from '../../context/AuthContext';
import FormInput from '../../components/form/FormInput';
import FormSelect from '../../components/form/FormSelect';
import FormCheckbox from '../../components/form/FormCheckbox';
import Button from '../../components/form/Button';

import { API_BASE } from '../../config';

const emptyForm = {
  id: null,
  email: '',
  name: '',
  role: 'player',
  password: '',
  currentTeam: '',
};

function AdminPlayers() {
  const { token, user } = useContext(AuthContext);
  const [players, setPlayers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [freeAgentsOnly, setFreeAgentsOnly] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formMode, setFormMode] = useState('idle');
  const [saving, setSaving] = useState(false);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      // When showing inactive, we still fetch both from the server and then
      // narrow to just inactive below so the view is exclusive.
      if (includeInactive) params.set('includeInactive', 'true');
      if (freeAgentsOnly) params.set('lookingForTeam', 'true');
      const res = await fetch(
        `${API_BASE}/api/admin/players?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) throw new Error('Failed to load players');
      const data = await res.json();
      const list = includeInactive
        ? (data.players || []).filter((p) => !p.isActive)
        : (data.players || []);
      setPlayers(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, includeInactive, freeAgentsOnly]);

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

  useEffect(() => {
    if (token) {
      loadPlayers();
      loadTeams();
    }
  }, [token, loadPlayers, loadTeams]);

  const openCreate = () => {
    setForm(emptyForm);
    setFormMode('create');
  };

  const openEdit = (p) => {
    setForm({
      id: p.id,
      email: p.email,
      name: p.name || '',
      role: p.role,
      password: '',
      currentTeam: p.currentTeam?.id || '',
    });
    setFormMode('edit');
  };

  const closeForm = () => {
    setForm(emptyForm);
    setFormMode('idle');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url = formMode === 'create'
        ? `${API_BASE}/api/admin/players`
        : `${API_BASE}/api/admin/players/${form.id}`;
      const method = formMode === 'create' ? 'POST' : 'PATCH';
      const body = {
        email: form.email,
        name: form.name,
        role: form.role,
      };
      if (form.password) body.password = form.password;
      // Only admin edit supports team assignment (POST /admin/players doesn't accept it yet)
      if (formMode === 'edit') {
        body.currentTeam = form.currentTeam || null;
      }
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      closeForm();
      await loadPlayers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (p) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Deactivate ${p.email}? They won't be able to log in. You can reactivate them later from the inactive-players view.`)) {
      return;
    }
    // Keep the deactivated player visible so admin can undo without having
    // to hunt for them.
    setIncludeInactive(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/players/${p.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Deactivate failed');
      await loadPlayers();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReactivate = async (p) => {
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/players/${p.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isActive: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reactivate failed');
      await loadPlayers();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-cwl-navy">Players</h1>
        <Button variant="accent" onClick={openCreate}>+ New Player</Button>
      </div>

      <div className="mt-4 flex flex-wrap gap-6">
        <FormCheckbox
          id="include-inactive"
          label="Show deactivated players only"
          checked={includeInactive}
          onChange={(e) => setIncludeInactive(e.target.checked)}
        />
        <FormCheckbox
          id="free-agents-only"
          label="Free agents only"
          hint="(no current team)"
          checked={freeAgentsOnly}
          onChange={(e) => setFreeAgentsOnly(e.target.checked)}
        />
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
            {formMode === 'create' ? 'New player' : `Edit ${form.email}`}
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              id="player-name"
              label="Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <FormInput
              id="player-email"
              label="Email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <FormSelect
              id="player-role"
              label="Role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="player">Player</option>
              <option value="admin">Admin</option>
            </FormSelect>
            <FormInput
              id="player-password"
              label={formMode === 'create' ? 'Password' : 'New password'}
              hint={formMode === 'create' ? '(min 6 characters)' : '(leave blank to keep)'}
              type="password"
              required={formMode === 'create'}
              minLength={formMode === 'create' ? 6 : undefined}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            {formMode === 'edit' && (
              <FormSelect
                id="player-team"
                label="Team"
                hint="(blank = free agent)"
                className="sm:col-span-2"
                value={form.currentTeam}
                onChange={(e) => setForm({ ...form, currentTeam: e.target.value })}
              >
                <option value="">— Free agent —</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {`${t.name} (${t.abbreviation})`}
                  </option>
                ))}
              </FormSelect>
            )}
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
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Email</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Team</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Role</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Status</th>
              <th className="px-4 py-2 text-right font-semibold text-gray-700">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr>
                <td colSpan="6" className="px-4 py-6 text-center text-gray-500">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && players.length === 0 && (
              <tr>
                <td colSpan="6" className="px-4 py-6 text-center text-gray-500">
                  No players yet. Click &quot;New Player&quot; to add one.
                </td>
              </tr>
            )}
            {!loading && players.length > 0 && (
              players.map((p) => (
                <tr key={p.id} className={p.isActive ? '' : 'bg-gray-50 text-gray-500'}>
                  <td className="px-4 py-2">{p.name || <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-2">{p.email}</td>
                  <td className="px-4 py-2">
                    {p.currentTeam
                      ? `${p.currentTeam.abbreviation} · ${p.currentTeam.name}`
                      : <span className="text-gray-400 italic">Free agent</span>}
                  </td>
                  <td className="px-4 py-2">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                      p.role === 'admin'
                        ? 'bg-cwl-navy text-white'
                        : 'bg-gray-200 text-gray-700'
                    }`}
                    >
                      {p.role}
                    </span>
                  </td>
                  <td className="px-4 py-2">{p.isActive ? 'Active' : 'Inactive'}</td>
                  <td className="px-4 py-2 text-right space-x-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="text-cwl-navy hover:underline"
                    >
                      Edit
                    </button>
                    {p.isActive ? (
                      <button
                        type="button"
                        onClick={() => handleDeactivate(p)}
                        disabled={p.id === user?.id}
                        className="text-cwl-red hover:underline disabled:text-gray-400 disabled:no-underline disabled:cursor-not-allowed"
                        title={p.id === user?.id ? "You can't deactivate yourself" : ''}
                      >
                        Deactivate
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReactivate(p)}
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

export default AdminPlayers;
