import {
  useCallback, useContext, useEffect, useState,
} from 'react';
import { AuthContext } from '../../context/AuthContext';
import FormInput from '../../components/form/FormInput';
import Button from '../../components/form/Button';

import { API_BASE } from '../../config';

const emptyForm = {
  question: '',
  options: ['', ''],
  closesAt: '',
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

function pct(votes, total) {
  if (!total || total <= 0) return 0;
  return Math.round((votes / total) * 100);
}

function AdminPolls() {
  const { token } = useContext(AuthContext);
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/polls`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load polls');
      const data = await res.json();
      setPolls(data.polls || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const cleaned = form.options.map((o) => o.trim()).filter(Boolean);
      if (cleaned.length < 2) throw new Error('Need at least 2 options');
      if (!form.question.trim()) throw new Error('Question is required');
      const res = await fetch(`${API_BASE}/api/admin/polls`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          question: form.question,
          options: cleaned,
          closesAt: form.closesAt
            ? new Date(form.closesAt).toISOString()
            : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Create failed');
      setForm(emptyForm);
      setCreating(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const togglePoll = async (poll) => {
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/polls/${poll.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isOpen: !poll.isOpen }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const deletePoll = async (poll) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Permanently delete this poll and all its votes?\n\n"${poll.question}"`)) {
      return;
    }
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/polls/${poll.id}`, {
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

  const updateOption = (idx, value) => {
    setForm((f) => ({
      ...f,
      options: f.options.map((o, i) => (i === idx ? value : o)),
    }));
  };

  const addOption = () => {
    if (form.options.length >= 6) return;
    setForm((f) => ({ ...f, options: [...f.options, ''] }));
  };

  const removeOption = (idx) => {
    if (form.options.length <= 2) return;
    setForm((f) => ({
      ...f,
      options: f.options.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-cwl-navy">Polls</h1>
        {!creating && (
          <Button variant="accent" onClick={() => setCreating(true)}>
            + New Poll
          </Button>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</div>
      )}

      {creating && (
        <form
          onSubmit={handleCreate}
          className="mt-6 p-5 bg-gray-50 border border-gray-200 rounded-lg"
        >
          <h2 className="text-lg font-bold text-cwl-navy">New poll</h2>
          <div className="mt-4 space-y-4">
            <FormInput
              id="poll-question"
              label="Question"
              required
              maxLength={500}
              placeholder="e.g., Should we move the mercy rule to 5 runs?"
              value={form.question}
              onChange={(e) => setForm({ ...form, question: e.target.value })}
            />
            <div>
              <p className="block text-sm font-medium text-gray-700 mb-2">
                Options
                <span className="ml-1 text-xs font-normal text-gray-400">
                  (2–6)
                </span>
              </p>
              <div className="space-y-2">
                {form.options.map((opt, idx) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <div key={idx} className="flex gap-2 items-center">
                    <span className="font-mono text-xs text-gray-500 w-5 text-right">
                      {idx + 1}
                      .
                    </span>
                    <input
                      type="text"
                      maxLength={200}
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-cwl-navy focus:border-cwl-navy"
                      value={opt}
                      onChange={(e) => updateOption(idx, e.target.value)}
                    />
                    {form.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeOption(idx)}
                        className="text-xs text-cwl-red hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {form.options.length < 6 && (
                <button
                  type="button"
                  onClick={addOption}
                  className="mt-2 text-xs font-semibold text-cwl-navy hover:underline"
                >
                  + Add option
                </button>
              )}
            </div>
            <FormInput
              id="poll-closes-at"
              label="Auto-close at"
              hint="(optional — leave blank to close manually)"
              type="datetime-local"
              value={form.closesAt}
              onChange={(e) => setForm({ ...form, closesAt: e.target.value })}
            />
          </div>
          <div className="mt-5 flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Creating…' : 'Create poll'}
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

      <div className="mt-6 space-y-4">
        {loading && <p className="text-gray-500">Loading…</p>}
        {!loading && polls.length === 0 && (
          <p className="text-gray-500 italic">
            No polls yet. Click &quot;New Poll&quot; to create one.
          </p>
        )}
        {polls.map((p) => (
          <div key={p.id} className="rounded-lg border border-gray-200 bg-white p-5">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <h3 className="text-lg font-bold text-cwl-navy leading-snug">
                {p.question}
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                    p.isOpen
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {p.isOpen ? 'Open' : 'Closed'}
                </span>
                <button
                  type="button"
                  onClick={() => togglePoll(p)}
                  className="text-xs font-semibold text-cwl-navy hover:underline"
                >
                  {p.isOpen ? 'Close' : 'Reopen'}
                </button>
                <button
                  type="button"
                  onClick={() => deletePoll(p)}
                  className="text-xs font-semibold text-cwl-red hover:underline"
                >
                  Delete
                </button>
              </div>
            </div>
            <ul className="mt-3 space-y-1.5 text-sm">
              {p.options.map((opt) => (
                <li key={opt.id} className="flex items-center justify-between gap-3">
                  <span className="text-gray-800">{opt.label}</span>
                  <span className="font-mono text-xs text-gray-600">
                    {`${pct(opt.votes || 0, p.totalVotes || 0)}%  ·  ${opt.votes || 0}`}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-gray-500">
              {`${p.totalVotes || 0} vote${(p.totalVotes || 0) === 1 ? '' : 's'}`}
              {p.closesAt && (
                <>
                  <span className="mx-2">·</span>
                  {`Auto-closes ${toDatetimeLocal(p.closesAt).replace('T', ' ')}`}
                </>
              )}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default AdminPolls;
