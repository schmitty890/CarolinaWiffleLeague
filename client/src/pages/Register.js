import { useState, useContext, useEffect } from 'react';
import {
  useNavigate, Navigate, Link, useSearchParams,
} from 'react-router-dom';
import PropTypes from 'prop-types';
import { AuthContext } from '../context/AuthContext';
import crest from '../assets/logos/crest.png';

import { API_BASE } from '../config';

const SHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const emptyForm = {
  email: '',
  password: '',
  firstName: '',
  lastName: '',
  phone: '',
  displayName: '',
  jerseyNumber: '',
  shirtSize: '',
  dob: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
};

function SectionHeading({ children }) {
  return (
    <h2 className="mt-8 mb-4 text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2">
      {children}
    </h2>
  );
}

SectionHeading.propTypes = {
  children: PropTypes.node.isRequired,
};

function FieldLabel({ htmlFor, children, hint }) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700 mb-1">
      {children}
      {hint && <span className="ml-1 text-xs font-normal text-gray-400">{hint}</span>}
    </label>
  );
}

FieldLabel.propTypes = {
  htmlFor: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
  hint: PropTypes.string,
};

FieldLabel.defaultProps = {
  hint: '',
};

const inputClass = 'w-full px-3 py-2.5 bg-white border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cwl-navy focus:border-cwl-navy transition';

function Register() {
  const [searchParams] = useSearchParams();
  const teamSlug = searchParams.get('team');
  const freeAgentParam = searchParams.get('freeAgent') === '1';
  const startTeamParam = searchParams.get('startTeam') === '1';

  const [form, setForm] = useState(emptyForm);
  const [showOptional, setShowOptional] = useState(false);
  const [lookingForTeam, setLookingForTeam] = useState(freeAgentParam);
  const [wantsToStartTeam, setWantsToStartTeam] = useState(startTeamParam);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [teamPreview, setTeamPreview] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, user, loading: authLoading } = useContext(AuthContext);
  const navigate = useNavigate();

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  // If a team slug was passed via the join link, fetch the team to show a
  // "Joining: Team Name" badge above the form.
  useEffect(() => {
    if (!teamSlug) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/teams/${teamSlug}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setTeamPreview(data.team);
      } catch (err) {
        /* non-critical — silently ignore */
      }
    })();
    return () => { cancelled = true; };
  }, [teamSlug]);

  if (authLoading) {
    return <div className="min-h-screen bg-cwl-cream" />;
  }
  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const body = {
        email: form.email,
        password: form.password,
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone || undefined,
        displayName: form.displayName || undefined,
        jerseyNumber: form.jerseyNumber === '' ? undefined : form.jerseyNumber,
        shirtSize: form.shirtSize || undefined,
        dob: form.dob || undefined,
        emergencyContactName: form.emergencyContactName || undefined,
        emergencyContactPhone: form.emergencyContactPhone || undefined,
        lookingForTeam: lookingForTeam || undefined,
        acceptedTerms,
      };

      const response = await fetch(`${API_BASE}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      login(data.user, data.token);

      // If the user came from a team-join link, auto-create the join request
      // now that they're authenticated. Errors here are non-fatal — they can
      // request again from the team page.
      if (teamSlug) {
        try {
          await fetch(`${API_BASE}/api/teams/${teamSlug}/join-requests`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${data.token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({}),
          });
        } catch (err) {
          /* non-fatal */
        }
        navigate(`/join/${teamSlug}`);
        return;
      }

      if (wantsToStartTeam) {
        navigate('/create-team');
        return;
      }

      navigate('/profile');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cwl-cream flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl w-full">
        <div className="bg-white rounded-lg shadow-md p-8 sm:p-10">
          <div className="flex flex-col items-center">
            <img
              src={crest}
              alt="Carolina Wiffle League crest"
              className="h-40 w-auto"
            />
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-cwl-navy text-center">
              Create your account
            </h1>
            <p className="mt-2 text-sm text-gray-600 text-center">
              Join the league.
            </p>
            {teamPreview && (
              <div className="mt-4 px-4 py-2 rounded-md bg-cwl-cream border border-cwl-navy/20 text-sm text-cwl-navy">
                Joining:
                {' '}
                <span className="font-bold">{teamPreview.name}</span>
                {' '}
                — a request will be sent to the captain after signup.
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            {error && (
              <div className="mt-6 rounded-md border border-cwl-red/30 bg-red-50 p-3">
                <p className="text-sm text-cwl-red">{error}</p>
              </div>
            )}

            {/* --- Account --- */}
            <SectionHeading>Account</SectionHeading>

            <div className="space-y-4">
              <div>
                <FieldLabel htmlFor="reg-email">Email address</FieldLabel>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  required
                  className={inputClass}
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={update('email')}
                />
              </div>
              <div>
                <FieldLabel htmlFor="reg-password" hint="(min 6 characters)">Password</FieldLabel>
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  className={inputClass}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={update('password')}
                />
              </div>
            </div>

            {/* --- About you --- */}
            <SectionHeading>About you</SectionHeading>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="reg-first">First name</FieldLabel>
                <input
                  id="reg-first"
                  type="text"
                  autoComplete="given-name"
                  required
                  className={inputClass}
                  value={form.firstName}
                  onChange={update('firstName')}
                />
              </div>
              <div>
                <FieldLabel htmlFor="reg-last">Last name</FieldLabel>
                <input
                  id="reg-last"
                  type="text"
                  autoComplete="family-name"
                  required
                  className={inputClass}
                  value={form.lastName}
                  onChange={update('lastName')}
                />
              </div>
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="reg-phone" hint="(optional)">Phone</FieldLabel>
                <input
                  id="reg-phone"
                  type="tel"
                  autoComplete="tel"
                  className={inputClass}
                  placeholder="(555) 123-4567"
                  value={form.phone}
                  onChange={update('phone')}
                />
              </div>
            </div>

            <p className="mt-6 text-xs text-gray-500">
              You can add your throwing hand, batting side, positions, and other
              details on your profile after signing up.
            </p>

            {/* Free-agent toggle — surfaces the player to admin/captains as
                someone looking to be placed on a team. Hidden when joining via
                a team link (teamSlug present) since intent is already clear. */}
            {!teamSlug && (
              <div className="mt-6 p-4 rounded-md bg-cwl-cream border border-cwl-navy/20 space-y-3">
                <label htmlFor="reg-free-agent" className="flex items-start gap-3 cursor-pointer">
                  <input
                    id="reg-free-agent"
                    type="checkbox"
                    className="mt-1 h-4 w-4 text-cwl-navy focus:ring-cwl-navy border-gray-300 rounded"
                    checked={lookingForTeam}
                    onChange={(e) => setLookingForTeam(e.target.checked)}
                  />
                  <span className="text-sm text-gray-800">
                    <span className="font-semibold text-cwl-navy">I don&rsquo;t have a team yet</span>
                  </span>
                </label>
                <label htmlFor="reg-start-team" className="flex items-start gap-3 cursor-pointer">
                  <input
                    id="reg-start-team"
                    type="checkbox"
                    className="mt-1 h-4 w-4 text-cwl-navy focus:ring-cwl-navy border-gray-300 rounded"
                    checked={wantsToStartTeam}
                    onChange={(e) => setWantsToStartTeam(e.target.checked)}
                  />
                  <span className="text-sm text-gray-800">
                    <span className="font-semibold text-cwl-navy">I want to start a team</span>
                    <span className="ml-1 text-xs font-normal text-gray-500">
                      (we&rsquo;ll send you to the create-team form right after signup)
                    </span>
                  </span>
                </label>
              </div>
            )}

            {/* --- Optional (collapsible) --- */}
            <div className="mt-8">
              <button
                type="button"
                onClick={() => setShowOptional((v) => !v)}
                className="text-sm font-semibold text-cwl-navy hover:underline"
              >
                {showOptional ? 'Hide optional fields ▴' : 'Show optional fields ▾'}
              </button>
            </div>

            {showOptional && (
              <>
                <SectionHeading>Optional</SectionHeading>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <FieldLabel htmlFor="reg-display" hint="(shown on jersey + stats)">
                      Preferred name
                    </FieldLabel>
                    <input
                      id="reg-display"
                      type="text"
                      className={inputClass}
                      placeholder="e.g., Schmitty"
                      value={form.displayName}
                      onChange={update('displayName')}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="reg-jersey">Jersey number</FieldLabel>
                    <input
                      id="reg-jersey"
                      type="number"
                      min="0"
                      max="999"
                      className={inputClass}
                      value={form.jerseyNumber}
                      onChange={update('jerseyNumber')}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="reg-shirt">T-shirt size</FieldLabel>
                    <select
                      id="reg-shirt"
                      className={inputClass}
                      value={form.shirtSize}
                      onChange={update('shirtSize')}
                    >
                      <option value="">—</option>
                      {SHIRT_SIZES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel htmlFor="reg-dob">Date of birth</FieldLabel>
                    <input
                      id="reg-dob"
                      type="date"
                      className={inputClass}
                      value={form.dob}
                      onChange={update('dob')}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="reg-ec-name">Emergency contact name</FieldLabel>
                    <input
                      id="reg-ec-name"
                      type="text"
                      className={inputClass}
                      value={form.emergencyContactName}
                      onChange={update('emergencyContactName')}
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="reg-ec-phone">Emergency contact phone</FieldLabel>
                    <input
                      id="reg-ec-phone"
                      type="tel"
                      className={inputClass}
                      value={form.emergencyContactPhone}
                      onChange={update('emergencyContactPhone')}
                    />
                  </div>
                </div>
              </>
            )}

            <div className="mt-8 p-4 rounded-md bg-gray-50 border border-gray-200">
              <label htmlFor="reg-accept-terms" className="flex items-start gap-3 cursor-pointer">
                <input
                  id="reg-accept-terms"
                  type="checkbox"
                  required
                  className="mt-1 h-4 w-4 text-cwl-navy focus:ring-cwl-navy border-gray-300 rounded"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                />
                <span className="text-sm text-gray-800">
                  I am 18 or older and I agree to the CWL
                  {' '}
                  <Link to="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-cwl-navy hover:underline">
                    Terms &amp; Liability Waiver
                  </Link>
                  . Wiffle ball is a physical sport and I accept the risks of
                  participating.
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading || !acceptedTerms}
              className="mt-6 w-full flex justify-center py-2.5 px-4 rounded-md text-white font-semibold bg-cwl-navy hover:bg-[#001f45] shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cwl-navy disabled:opacity-60 disabled:cursor-not-allowed transition"
            >
              {loading ? 'Creating account...' : 'Sign up'}
            </button>
          </form>

          <p className="mt-6 text-sm text-center text-gray-600">
            Already have an account?
            {' '}
            <Link to="/login" className="font-semibold text-cwl-navy hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Register;
