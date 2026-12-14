import {
  useContext, useEffect, useMemo, useState,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import { AuthContext } from '../context/AuthContext';
import useSignupSeason from '../hooks/useSignupSeason';
import Avatar from '../components/Avatar';
import FormInput from '../components/form/FormInput';
import FormCheckbox from '../components/form/FormCheckbox';
import FormColorInput from '../components/form/FormColorInput';
import FormField from '../components/form/FormField';
import Button from '../components/form/Button';

import { API_BASE } from '../config';

function FreeAgentPicker({ freeAgents, selected, setSelected }) {
  const [filter, setFilter] = useState('');
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return freeAgents;
    return freeAgents.filter((p) => (p.name || '').toLowerCase().includes(q));
  }, [freeAgents, filter]);

  const toggle = (id) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  if (freeAgents.length === 0) {
    return (
      <p className="text-sm text-gray-500 italic">
        No other free agents are available to invite right now. You&rsquo;ll be the
        captain as soon as you create the team.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <input
        type="text"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Search free agents by name…"
        className="w-full px-3 py-2 bg-white border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-cwl-navy"
      />
      <div className="border border-gray-200 rounded-md divide-y divide-gray-100 max-h-60 overflow-y-auto">
        {filtered.length === 0 && (
          <p className="p-3 text-xs text-gray-500 italic">No matches.</p>
        )}
        {filtered.map((p) => {
          const checked = selected.has(p.id);
          return (
            <label
              key={p.id}
              htmlFor={`fa-${p.id}`}
              className={`flex items-center gap-3 p-2 cursor-pointer hover:bg-gray-50 ${checked ? 'bg-cwl-cream/50' : ''}`}
            >
              <input
                id={`fa-${p.id}`}
                type="checkbox"
                checked={checked}
                onChange={() => toggle(p.id)}
                className="h-4 w-4 text-cwl-navy border-gray-300 rounded"
              />
              <Avatar user={p} size="sm" />
              <span className="text-sm font-semibold text-cwl-navy">{p.name}</span>
              {p.jerseyNumber != null && (
                <span className="ml-auto font-mono text-xs text-gray-500">{`#${p.jerseyNumber}`}</span>
              )}
            </label>
          );
        })}
      </div>
    </div>
  );
}

FreeAgentPicker.propTypes = {
  freeAgents: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string,
  })).isRequired,
  selected: PropTypes.instanceOf(Set).isRequired,
  setSelected: PropTypes.func.isRequired,
};

function CreateTeam() {
  const { user, token } = useContext(AuthContext);
  const {
    season: signupSeason, deadlinePassed, deadlineLabel,
  } = useSignupSeason();
  const navigate = useNavigate();
  const [teamName, setTeamName] = useState('');
  const [abbreviation, setAbbreviation] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#002D62');
  const [openToFreeAgents, setOpenToFreeAgents] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [freeAgents, setFreeAgents] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Free-agent pool for the picker.
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${API_BASE}/api/users`);
        if (!r.ok) return;
        const d = await r.json();
        const agents = (d.users || []).filter((u) => !u.currentTeam && u.id !== user?.id);
        setFreeAgents(agents);
      } catch (_err) { /* non-critical */ }
    })();
  }, [user?.id]);

  const onPickLogo = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setLogoFile(f);
    const reader = new FileReader();
    reader.onload = (evt) => setLogoPreview(evt.target?.result || '');
    reader.readAsDataURL(f);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const body = new FormData();
      body.append('teamName', teamName);
      body.append('abbreviation', abbreviation);
      body.append('primaryColor', primaryColor);
      body.append('openToFreeAgents', openToFreeAgents ? 'true' : 'false');
      body.append('invitedMembers', JSON.stringify(Array.from(selected)));
      if (logoFile) body.append('logo', logoFile);
      const r = await fetch(`${API_BASE}/api/teams`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Failed to create team');
      navigate('/my-team');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <h1 className="text-2xl font-extrabold text-cwl-navy">Create a team</h1>
        <p className="mt-4 text-sm text-gray-600">
          <Link to="/login" className="text-cwl-red hover:underline font-semibold">Sign in</Link>
          {' '}
          to create a team.
        </p>
      </div>
    );
  }

  if (signupSeason && deadlinePassed) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <h1 className="text-2xl font-extrabold text-cwl-navy">Create a team</h1>
        <p className="mt-4 text-sm text-gray-600">
          {`Team registration for the ${signupSeason.name} closed ${deadlineLabel}. `}
          You can still
          {' '}
          <Link to="/profile" className="text-cwl-red hover:underline font-semibold">
            flag yourself as a free agent
          </Link>
          {' '}
          and we&rsquo;ll try to find you a roster spot.
        </p>
      </div>
    );
  }

  if (user.currentTeam) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <h1 className="text-2xl font-extrabold text-cwl-navy">Create a team</h1>
        <p className="mt-4 text-sm text-gray-600">
          {`You're already on ${user.currentTeam.name || 'a team'}. Leave your team via `}
          <Link to="/profile" className="text-cwl-red hover:underline font-semibold">your profile</Link>
          {' '}
          before creating a new one.
        </p>
      </div>
    );
  }

  const canSubmit = teamName.trim().length >= 2
    && abbreviation.trim().length >= 1
    && !submitting;

  return (
    <div className="bg-white">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Link to="/teams" className="text-sm text-cwl-red hover:underline">&larr; Back to teams</Link>
        <h1 className="mt-3 text-3xl font-extrabold text-cwl-navy">Create your team</h1>
        <p className="mt-2 text-sm text-gray-600">
          Pick a name, abbreviation, and color. You&rsquo;ll be named captain
          immediately and any invited free agents will get a join request to
          accept.
        </p>
        {signupSeason && (
          <p className="mt-3 inline-block rounded-full bg-cwl-navy text-white text-xs font-bold px-3 py-1.5">
            {deadlineLabel
              ? `Creating for the ${signupSeason.name} — registration closes ${deadlineLabel}`
              : `Creating for the ${signupSeason.name}`}
          </p>
        )}

        {error && (
          <div className="mt-6 rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <FormInput
            id="teamName"
            label="Team name"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="e.g., Backyard Bombers"
            required
            minLength={2}
            maxLength={40}
          />
          <FormInput
            id="abbreviation"
            label="Abbreviation"
            hint="Up to 4 letters. Auto-uppercased."
            value={abbreviation}
            onChange={(e) => setAbbreviation(e.target.value.toUpperCase())}
            placeholder="BB"
            required
            maxLength={4}
          />
          <FormColorInput
            id="primaryColor"
            label="Primary color"
            value={primaryColor}
            onChange={setPrimaryColor}
          />

          <FormField id="logo" label="Team logo" hint="Encouraged but not required. PNG / JPG / WEBP / GIF up to 2MB.">
            <div className="flex items-center gap-3">
              {logoPreview ? (
                <img
                  src={logoPreview}
                  alt="Logo preview"
                  className="h-16 w-16 rounded-full object-contain bg-white border border-gray-200"
                />
              ) : (
                <div
                  className="h-16 w-16 rounded-full flex items-center justify-center font-bold text-white text-sm"
                  style={{ backgroundColor: primaryColor }}
                >
                  {abbreviation || '?'}
                </div>
              )}
              <input id="logo" type="file" accept="image/*" onChange={onPickLogo} />
            </div>
            <div className="mt-3 rounded-md bg-cwl-cream border border-cwl-navy/20 p-3 text-xs text-gray-700">
              <span className="font-semibold text-cwl-navy">Tip:</span>
              {' '}
              Custom team logos only &mdash; think mascot, wordmark, real team
              identity. No stock photos or random images. Commissioner may ask
              you to swap if it&rsquo;s off-brand.
            </div>
          </FormField>

          <FormCheckbox
            id="openToFreeAgents"
            label="Open to free agents"
            hint="Let the commissioner place additional free-agent players on your roster."
            checked={openToFreeAgents}
            onChange={(e) => setOpenToFreeAgents(e.target.checked)}
          />

          <FormField
            id="invitedMembers"
            label="Invited players (free agents only)"
            hint="Only players who aren’t on a team can be invited. They’ll get a join request to accept."
          >
            <FreeAgentPicker
              freeAgents={freeAgents}
              selected={selected}
              setSelected={setSelected}
            />
          </FormField>

          <div className="rounded-md border border-cwl-navy/20 bg-cwl-cream p-4 text-sm text-gray-800">
            <span className="font-semibold text-cwl-navy">$30 entry fee</span>
            {' '}
            per team, due to the commissioner before your team appears on the
            public Teams list. You can recruit and roster up before then.
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button type="submit" variant="primary" disabled={!canSubmit}>
              {submitting ? 'Creating…' : 'Create team'}
            </Button>
            <Link to="/teams" className="text-sm text-gray-600 hover:underline">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateTeam;
