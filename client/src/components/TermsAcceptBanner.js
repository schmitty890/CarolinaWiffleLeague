import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

import { API_BASE } from '../config';

function TermsAcceptBanner() {
  const { user, token, updateUser } = useContext(AuthContext);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState('');

  if (!user || user.acceptedTermsAt) return null;

  const accept = async () => {
    setAccepting(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/users/me/accept-terms`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Accept failed');
      updateUser(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="bg-amber-50 border-b border-amber-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-amber-900">
          <span className="font-bold">Heads up:</span>
          {' '}
          Please review and accept our
          {' '}
          <Link to="/terms" className="font-semibold text-cwl-navy hover:underline">
            Terms &amp; Liability Waiver
          </Link>
          {' '}
          to keep playing.
        </p>
        <div className="flex items-center gap-3">
          {error && <span className="text-xs text-cwl-red">{error}</span>}
          <button
            type="button"
            onClick={accept}
            disabled={accepting}
            className="bg-cwl-navy hover:bg-[#001f45] text-white text-sm font-semibold px-4 py-1.5 rounded-md disabled:opacity-60"
          >
            {accepting ? 'Accepting…' : 'I accept'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default TermsAcceptBanner;
