import { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';

import { API_BASE } from '../../config';

// "Team invites" panel for free agents: pending team-initiated join requests
// addressed to the signed-in player, with Accept / Decline. Renders nothing
// when there are no invites.
function TeamInvitesSection({ token, onAccepted }) {
  const [invites, setInvites] = useState([]);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/me/join-requests`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setInvites((data.joinRequests || []).filter((r) => r.initiatedBy === 'team'));
    } catch (_err) { /* non-critical */ }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const decide = async (invite, status) => {
    setBusyId(invite.id);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/join-requests/${invite.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      if (status === 'accepted' && onAccepted) {
        await onAccepted();
      }
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  if (invites.length === 0) return null;

  return (
    <section className="mt-10 pt-6 border-t border-gray-200">
      <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-2">
        Team invites
        <span className="ml-2 inline-flex items-center justify-center min-w-[18px] h-[18px] text-[10px] bg-cwl-red text-white rounded-full px-1">
          {invites.length}
        </span>
      </h2>
      <p className="text-sm text-gray-600 mb-3">
        These teams want you on their roster. Accepting puts you on the team
        and clears your other pending requests.
      </p>
      {error && (
        <p className="mb-3 text-sm text-cwl-red">{error}</p>
      )}
      <ul className="space-y-2">
        {invites.map((inv) => (
          <li
            key={inv.id}
            className="flex flex-wrap items-center justify-between gap-3 p-3 bg-cwl-cream border border-cwl-navy/20 rounded-md"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="h-10 w-10 rounded-md flex items-center justify-center text-white font-bold text-xs flex-shrink-0"
                style={{ backgroundColor: inv.team?.primaryColor || '#002D62' }}
              >
                {inv.team?.abbreviation || '?'}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-cwl-navy">{inv.team?.name || 'A team'}</div>
                <div className="text-xs text-gray-500">invited you to join</div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busyId === inv.id}
                onClick={() => decide(inv, 'accepted')}
                className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-xs font-semibold disabled:opacity-60"
              >
                Accept
              </button>
              <button
                type="button"
                disabled={busyId === inv.id}
                onClick={() => decide(inv, 'declined')}
                className="bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 px-3 py-1 rounded text-xs font-semibold disabled:opacity-60"
              >
                Decline
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

TeamInvitesSection.propTypes = {
  token: PropTypes.string,
  onAccepted: PropTypes.func,
};

TeamInvitesSection.defaultProps = {
  token: '',
  onAccepted: null,
};

export default TeamInvitesSection;
