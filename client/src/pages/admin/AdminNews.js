import {
  useCallback, useContext, useEffect, useRef, useState,
} from 'react';
import { AuthContext } from '../../context/AuthContext';
import FormInput from '../../components/form/FormInput';
import FormSelect from '../../components/form/FormSelect';
import FormTextarea from '../../components/form/FormTextarea';
import FormCheckbox from '../../components/form/FormCheckbox';
import Button from '../../components/form/Button';
import {
  NEWS_CATEGORIES, categoryLabel, categoryBadgeClasses,
} from '../../components/news/categories';

import { API_BASE } from '../../config';

const emptyForm = {
  id: null,
  title: '',
  body: '',
  category: 'announcement',
  team: '',
  postAsSelf: false,
  publishedAt: '',
  imageUrl: '',
  imageCaption: '',
};

function resolveImageUrl(url) {
  if (!url) return '';
  return url.startsWith('http') ? url : `${API_BASE}${url}`;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toDatetimeLocal(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}T${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
}

function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function AdminNews() {
  const { token } = useContext(AuthContext);
  const [posts, setPosts] = useState([]);
  const [teams, setTeams] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formMode, setFormMode] = useState('idle');
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef(null);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(
        `${API_BASE}/api/admin/news?includeInactive=${includeInactive}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) throw new Error('Failed to load news');
      const data = await res.json();
      setPosts(data.news);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, includeInactive]);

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
      load();
      loadTeams();
    }
  }, [token, load, loadTeams]);

  const openCreate = () => {
    setForm({
      ...emptyForm,
      publishedAt: toDatetimeLocal(new Date()),
    });
    setFormMode('create');
  };

  const openEdit = (p) => {
    setForm({
      id: p.id,
      title: p.title,
      body: p.body,
      category: p.category || 'announcement',
      team: p.team?.id || '',
      postAsSelf: !!p.postAsSelf,
      publishedAt: toDatetimeLocal(p.publishedAt),
      imageUrl: p.imageUrl || '',
      imageCaption: p.imageCaption || '',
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
        ? `${API_BASE}/api/admin/news`
        : `${API_BASE}/api/admin/news/${form.id}`;
      const method = formMode === 'create' ? 'POST' : 'PATCH';
      const body = {
        title: form.title,
        body: form.body,
        category: form.category,
        team: form.team || null,
        postAsSelf: form.postAsSelf,
        publishedAt: form.publishedAt ? new Date(form.publishedAt).toISOString() : undefined,
        imageUrl: form.imageUrl,
        imageCaption: form.imageCaption,
      };
      const res = await fetch(url, {
        method,
        headers: authHeaders,
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      closeForm();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch(`${API_BASE}/api/admin/news/image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setForm((f) => ({ ...f, imageUrl: data.url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleDeactivate = async (p) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Unpublish "${p.title}"?`)) return;
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/news/${p.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Deactivate failed');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReactivate = async (p) => {
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/admin/news/${p.id}`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isActive: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reactivate failed');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-cwl-navy">News</h1>
        <Button variant="accent" onClick={openCreate}>+ New Post</Button>
      </div>

      <div className="mt-4">
        <FormCheckbox
          id="include-inactive"
          label="Show unpublished"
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
            {formMode === 'create' ? 'New post' : 'Edit post'}
          </h2>
          <div className="mt-4 space-y-4">
            <FormInput
              id="n-title"
              label="Title"
              required
              placeholder="2026 Season Kicks Off Saturday"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <FormSelect
              id="n-category"
              label="Category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {NEWS_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </FormSelect>
            <FormSelect
              id="n-team"
              label="Team"
              hint="(optional — league-wide if blank)"
              value={form.team}
              onChange={(e) => setForm({ ...form, team: e.target.value })}
            >
              <option value="">— League-wide —</option>
              {(teams ?? []).map((t) => (
                <option key={t.id} value={t.id}>
                  {`${t.name} (${t.abbreviation})`}
                </option>
              ))}
            </FormSelect>
            <FormTextarea
              id="n-body"
              label="Body"
              hint="(blank line = new paragraph)"
              required
              rows={8}
              placeholder="Write your announcement here...&#10;&#10;Leave a blank line between paragraphs."
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
            />

            <div>
              <p className="block text-sm font-medium text-gray-700 mb-1">
                Image
                <span className="ml-1 text-xs font-normal text-gray-400">
                  (optional &mdash; upload or paste a URL)
                </span>
              </p>
              <div className="flex items-start gap-3">
                {form.imageUrl ? (
                  <img
                    src={resolveImageUrl(form.imageUrl)}
                    alt="Article preview"
                    className="h-24 w-24 rounded-md object-cover border border-gray-200 bg-white"
                  />
                ) : (
                  <div className="h-24 w-24 rounded-md border border-dashed border-gray-300 flex items-center justify-center text-xs text-gray-400">
                    No image
                  </div>
                )}
                <div className="flex-1 space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                  <div className="flex items-center gap-3 flex-wrap">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingImage}
                    >
                      {uploadingImage ? 'Uploading…' : 'Upload image'}
                    </Button>
                    {form.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, imageUrl: '', imageCaption: '' })}
                        className="text-xs text-gray-500 hover:text-cwl-red"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    placeholder="…or paste an image URL"
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-cwl-navy focus:border-cwl-navy transition"
                    value={form.imageUrl.startsWith('http') ? form.imageUrl : ''}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <FormInput
              id="n-image-caption"
              label="Image caption"
              hint="(optional — shown below the photo)"
              value={form.imageCaption}
              onChange={(e) => setForm({ ...form, imageCaption: e.target.value })}
            />
            <FormInput
              id="n-published"
              label="Publish date"
              hint="(defaults to now)"
              type="datetime-local"
              value={form.publishedAt}
              onChange={(e) => setForm({ ...form, publishedAt: e.target.value })}
            />
            <FormCheckbox
              id="n-post-as-self"
              label="Post as myself"
              hint="(otherwise byline is Carolina Wiffle League)"
              checked={form.postAsSelf}
              onChange={(e) => setForm({ ...form, postAsSelf: e.target.checked })}
            />
          </div>
          <div className="mt-4 flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving\u2026' : 'Save'}
            </Button>
            <Button variant="secondary" onClick={closeForm}>Cancel</Button>
          </div>
        </form>
      )}

      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Title</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Category</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Team</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Published</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Author</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-700">Status</th>
              <th className="px-4 py-2 text-right font-semibold text-gray-700">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr>
                <td colSpan="7" className="px-4 py-6 text-center text-gray-500">Loading…</td>
              </tr>
            )}
            {!loading && posts.length === 0 && (
              <tr>
                <td colSpan="7" className="px-4 py-6 text-center text-gray-500">
                  No posts yet. Click &quot;New Post&quot; to publish your first one.
                </td>
              </tr>
            )}
            {!loading && posts.length > 0 && posts.map((p) => (
              <tr key={p.id} className={p.isActive ? '' : 'bg-gray-50 text-gray-500'}>
                <td className="px-4 py-2 font-medium max-w-md truncate">{p.title}</td>
                <td className="px-4 py-2 whitespace-nowrap">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded ${categoryBadgeClasses(p.category)}`}>
                    {categoryLabel(p.category)}
                  </span>
                </td>
                <td className="px-4 py-2 whitespace-nowrap">
                  {p.team
                    ? <span className="font-mono text-xs">{p.team.abbreviation}</span>
                    : <span className="text-gray-400">—</span>}
                </td>
                <td className="px-4 py-2 whitespace-nowrap">{formatDate(p.publishedAt)}</td>
                <td className="px-4 py-2 whitespace-nowrap">
                  {p.author?.name || <span className="italic text-gray-600">Carolina Wiffle League</span>}
                </td>
                <td className="px-4 py-2">{p.isActive ? 'Published' : 'Unpublished'}</td>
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
                      className="text-cwl-red hover:underline"
                    >
                      Unpublish
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleReactivate(p)}
                      className="text-green-700 hover:underline"
                    >
                      Republish
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AdminNews;
