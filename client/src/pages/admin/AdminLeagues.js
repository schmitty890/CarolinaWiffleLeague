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

const TIERS = ['Inaugural'];

const emptyForm = {
  id: null,
  name: '',
  description: '',
  tier: 'Inaugural',
  establishedYear: '',
  commissioner: '',
  discordUrl: '',
  discordWebhookUrl: '',
  instagramUrl: '',
};

function AdminLeagues() {
  const { token } = useContext(AuthContext);
  const [leagues, setLeagues] = useState([]);
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formMode, setFormMode] = useState('idle');
  const [saving, setSaving] = useState(false);
  const [hardDeleteTarget, setHardDeleteTarget] = useState(null);
  const [hardDeleting, setHardDeleting] = useState(false);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const loadLeagues = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(
        `${API_BASE}/api/admin/leagues?includeInactive=${includeInactive}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) throw new Error('Failed to load leagues');
      const data = await res.json();
      setLeagues(data.leagues);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, includeInactive]);

  const loadPlayers = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/admin/players`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setPlayers(data.players);
    } catch (err) {
      /* non-critical; commissioner dropdown will just be empty */
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      loadLeagues();
      loadPlayers();
    }
  }, [token, loadLeagues, loadPlayers]);

  const openCreate = () => {
    setForm(emptyForm);
    setFormMode('create');
  };

  const openEdit = (l) => {
    setForm({
      id: l.id,
      name: l.name,
      description: l.description || '',
      tier: l.tier || 'Inaugural',
      establishedYear: l.establishedYear || '',
      commissioner: l.commissioner?.id || '',
      discordUrl: l.discordUrl || '',
      discordWebhookUrl: l.discordWebhookUrl || '',
      instagramUrl: l.instagramUrl || '',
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
        ? `${API_BASE}/api/admin/leagues`
        : `${API_BASE}/api/admin/leagues/${form.id}`;
      const method = formMode === 'create' ? 'POST' : 'PATCH';
      const body = {
        name: form.name,
        description: form.description,
        tier: form.tier,
        establishedYear: form.establishedYear ? Number(form.establishedYear) : null,
        commissioner: form.commissioner || null,
        discordUrl: form.discordUrl,
        discordWebhookUrl: form.discordWebhookUrl,
        instagramUrl: form.instagramUrl,
      };
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      closeForm();
      await loadLeagues();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (l) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Deactivate ${l.name}?`)) return;
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/leagues/${l.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Deactivate failed');
      await loadLeagues();
    } catch (err) {
      setError(err.message);
    }
  };

  const requestHardDelete = (l) => {
    setError('');
    setHardDeleteTarget(l);
  };

  const closeHardDelete = () => {
    if (hardDeleting) return;
    setHardDeleteTarget(null);
  };

  const confirmHardDelete = async () => {
    if (!hardDeleteTarget) return;
    setHardDeleting(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/leagues/${hardDeleteTarget.id}/hard`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      setHardDeleteTarget(null);
      await loadLeagues();
    } catch (err) {
      setError(err.message);
      setHardDeleteTarget(null);
    } finally {
      setHardDeleting(false);
    }
  };

  useEffect(() => {
    if (!hardDeleteTarget) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !hardDeleting) setHardDeleteTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hardDeleteTarget, hardDeleting]);

  const handleReactivate = async (l) => {
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/leagues/${l.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isActive: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reactivate failed');
      await loadLeagues();
    } catch (err) {
      setError(err.message);
    }
  };

  const tierBadgeClasses = () => 'bg-cwl-navy text-white';

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-cwl-navy">Leagues</h1>
        <Button variant="accent" onClick={openCreate}>+ New League</Button>
      </div>

      <div className="mt-4">
        <FormCheckbox
          id="include-inactive"
          label="Show inactive leagues"
          checked={includeInactive}
          onChange={(e) => setIncludeInactive(e.target.checked)}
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
            {formMode === 'create' ? 'New league' : `Edit ${form.name}`}
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              id="league-name"
              label="Name"
              required
              className="sm:col-span-2"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <FormTextarea
              id="league-description"
              label="Description"
              rows={2}
              className="sm:col-span-2"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <FormSelect
              id="league-tier"
              label="Tier"
              hint="(only Inaugural exists for year 1; more can be added later)"
              value={form.tier}
              onChange={(e) => setForm({ ...form, tier: e.target.value })}
            >
              {TIERS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </FormSelect>
            <FormInput
              id="league-year"
              label="Established year"
              type="number"
              min="1900"
              max="2200"
              value={form.establishedYear}
              onChange={(e) => setForm({ ...form, establishedYear: e.target.value })}
            />
            <FormSelect
              id="league-commissioner"
              label="Commissioner"
              className="sm:col-span-2"
              value={form.commissioner}
              onChange={(e) => setForm({ ...form, commissioner: e.target.value })}
            >
              <option value="">— none —</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name || p.email}
                  {p.role === 'admin' ? ' (admin)' : ''}
                </option>
              ))}
            </FormSelect>
            <FormInput
              id="league-discord"
              label="Discord invite URL"
              hint="(shown to signed-in members in footer, home CTA, and profile)"
              type="url"
              placeholder="https://discord.gg/…"
              className="sm:col-span-2"
              value={form.discordUrl}
              onChange={(e) => setForm({ ...form, discordUrl: e.target.value })}
            />
            <FormInput
              id="league-discord-webhook"
              label="Discord webhook URL"
              hint="(auto-posts new news articles to this channel — right-click a Discord channel → Integrations → Webhooks to create one)"
              type="url"
              placeholder="https://discord.com/api/webhooks/…"
              className="sm:col-span-2"
              value={form.discordWebhookUrl}
              onChange={(e) => setForm({ ...form, discordWebhookUrl: e.target.value })}
            />
            <FormInput
              id="league-instagram"
              label="Instagram URL"
              hint="(public — shown site-wide when set)"
              type="url"
              placeholder="https://instagram.com/…"
              className="sm:col-span-2"
              value={form.instagramUrl}
              onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
            />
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
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Tier</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Est.</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Commissioner</th>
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
            {!loading && leagues.length === 0 && (
              <tr>
                <td colSpan="6" className="px-4 py-6 text-center text-gray-500">
                  No leagues yet. Click &quot;New League&quot; to add one.
                </td>
              </tr>
            )}
            {!loading && leagues.length > 0 && (
              leagues.map((l) => (
                <tr key={l.id} className={l.isActive ? '' : 'bg-gray-50 text-gray-500'}>
                  <td className="px-4 py-2 font-medium">{l.name}</td>
                  <td className="px-4 py-2">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${tierBadgeClasses(l.tier)}`}>
                      {l.tier}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    {l.establishedYear || <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-4 py-2">
                    {l.commissioner
                      ? (l.commissioner.name || l.commissioner.email)
                      : <span className="text-gray-400">—</span>}
                  </td>
                  <td className="px-4 py-2">{l.isActive ? 'Active' : 'Inactive'}</td>
                  <td className="px-4 py-2 text-right space-x-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(l)}
                      className="text-cwl-navy hover:underline"
                    >
                      Edit
                    </button>
                    {l.isActive ? (
                      <button
                        type="button"
                        onClick={() => handleDeactivate(l)}
                        className="text-cwl-red hover:underline"
                      >
                        Deactivate
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReactivate(l)}
                        className="text-green-700 hover:underline"
                      >
                        Reactivate
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => requestHardDelete(l)}
                      className="text-cwl-red hover:underline"
                      title="Permanently remove this league"
                    >
                      Delete forever
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {hardDeleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close dialog"
            onClick={closeHardDelete}
            disabled={hardDeleting}
            className="absolute inset-0 bg-black/50 w-full h-full cursor-default"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="league-delete-modal-title"
            className="relative bg-white rounded-lg shadow-xl max-w-md w-full p-6"
          >
            <h2 id="league-delete-modal-title" className="text-lg font-bold text-cwl-red mb-2">
              Delete this league forever?
            </h2>
            <p className="text-sm text-gray-700 mb-2">
              <span className="font-semibold">{hardDeleteTarget.name}</span>
              {' will be permanently removed. This cannot be undone.'}
            </p>
            <p className="text-xs text-gray-500 mb-5">
              Fails if this league has any seasons referencing it &mdash; delete
              those first.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={closeHardDelete} disabled={hardDeleting}>
                Cancel
              </Button>
              <Button variant="accent" onClick={confirmHardDelete} disabled={hardDeleting}>
                {hardDeleting ? 'Deleting\u2026' : 'Delete forever'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminLeagues;
