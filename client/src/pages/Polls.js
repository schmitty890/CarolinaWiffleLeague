import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import { AuthContext } from '../context/AuthContext';

import { API_BASE } from '../config';

function pct(votes, total) {
  if (!total || total <= 0) return 0;
  return Math.round((votes / total) * 100);
}

function PollCard({ poll, onVote, currentUser }) {
  const [voting, setVoting] = useState(false);
  const [error, setError] = useState('');
  const hasVoted = !!poll.myOptionId;
  const canSeeResults = poll.totalVotes !== null;
  const onTeam = !!currentUser?.currentTeam;
  const eligibleToVote = onTeam && poll.isOpen && !hasVoted;

  const submit = async (optionId) => {
    setVoting(true);
    setError('');
    try {
      await onVote(poll.id, optionId);
    } catch (err) {
      setError(err.message);
    } finally {
      setVoting(false);
    }
  };

  return (
    <article className="rounded-lg border border-gray-200 bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <h3 className="text-lg sm:text-xl font-bold text-cwl-navy leading-snug">
          {poll.question}
        </h3>
        <span
          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded shrink-0 ${
            poll.isOpen
              ? 'bg-green-100 text-green-800'
              : 'bg-gray-200 text-gray-700'
          }`}
        >
          {poll.isOpen ? 'Open' : 'Closed'}
        </span>
      </div>

      <ul className="mt-4 space-y-2">
        {poll.options.map((opt) => {
          const isMyVote = poll.myOptionId === opt.id;
          if (canSeeResults) {
            const optPct = pct(opt.votes || 0, poll.totalVotes || 0);
            return (
              <li
                key={opt.id}
                className={`relative overflow-hidden rounded-md border ${
                  isMyVote ? 'border-cwl-navy' : 'border-gray-200'
                }`}
              >
                <div
                  className={`absolute inset-y-0 left-0 ${
                    isMyVote ? 'bg-cwl-navy/15' : 'bg-gray-100'
                  }`}
                  style={{ width: `${optPct}%` }}
                />
                <div className="relative flex items-center justify-between px-3 py-2 text-sm">
                  <span className="font-medium text-gray-900">
                    {opt.label}
                    {isMyVote && (
                      <span className="ml-2 text-[10px] uppercase font-bold tracking-wider text-cwl-navy">
                        Your vote
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-xs text-gray-700 shrink-0">
                    {`${optPct}%  ·  ${opt.votes || 0}`}
                  </span>
                </div>
              </li>
            );
          }
          return (
            <li key={opt.id}>
              <button
                type="button"
                onClick={() => submit(opt.id)}
                disabled={!eligibleToVote || voting}
                className="w-full text-left px-3 py-2 rounded-md border border-gray-200 text-sm text-gray-900 hover:border-cwl-navy hover:bg-cwl-cream disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:border-gray-200 disabled:hover:bg-white"
              >
                {opt.label}
              </button>
            </li>
          );
        })}
      </ul>

      {error && (
        <p className="mt-3 text-xs text-cwl-red">{error}</p>
      )}

      <div className="mt-4 text-xs text-gray-500 flex flex-wrap gap-x-4 gap-y-1">
        {canSeeResults && (
          <span>
            {`${poll.totalVotes || 0} vote${(poll.totalVotes || 0) === 1 ? '' : 's'} so far`}
          </span>
        )}
        {!currentUser && (
          <span>
            <Link to="/login" className="font-semibold text-cwl-navy hover:underline">
              Sign in
            </Link>
            {' to vote.'}
          </span>
        )}
        {currentUser && !onTeam && poll.isOpen && (
          <span className="italic">
            Free agents can see polls but only rostered players vote.
          </span>
        )}
        {onTeam && poll.isOpen && !hasVoted && (
          <span className="italic text-cwl-navy">
            One vote per player — pick carefully.
          </span>
        )}
        {hasVoted && poll.isOpen && (
          <span className="italic">
            Thanks for voting. Results update as others vote.
          </span>
        )}
      </div>
    </article>
  );
}

PollCard.propTypes = {
  poll: PropTypes.shape({
    id: PropTypes.string.isRequired,
    question: PropTypes.string.isRequired,
    options: PropTypes.arrayOf(PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      votes: PropTypes.number,
    })).isRequired,
    totalVotes: PropTypes.number,
    isOpen: PropTypes.bool,
    myOptionId: PropTypes.string,
  }).isRequired,
  onVote: PropTypes.func.isRequired,
  currentUser: PropTypes.shape({
    currentTeam: PropTypes.shape({}),
  }),
};

PollCard.defaultProps = {
  currentUser: null,
};

function Polls() {
  const { user, token } = useContext(AuthContext);
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/polls`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error('Failed to load polls');
        const data = await res.json();
        if (!cancelled) setPolls(data.polls || []);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  const onVote = async (pollId, optionId) => {
    const res = await fetch(`${API_BASE}/api/polls/${pollId}/votes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ optionId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Vote failed');
    setPolls((prev) => prev.map((p) => (p.id === pollId ? data.poll : p)));
  };

  const open = polls.filter((p) => p.isOpen);
  const closed = polls.filter((p) => !p.isOpen);

  return (
    <div className="bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-cwl-navy">Polls</h1>
        <p className="mt-2 text-gray-600">
          Quick league questions. Rostered players vote; everyone sees the results.
        </p>

        {loading && (
          <p className="mt-8 text-gray-500">Loading…</p>
        )}
        {error && (
          <div className="mt-8 rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
            {error}
          </div>
        )}

        {!loading && !error && polls.length === 0 && (
          <p className="mt-8 text-gray-600 italic">No polls yet — check back later.</p>
        )}

        {open.length > 0 && (
          <section className="mt-8">
            <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy border-b border-gray-200 pb-2 mb-4">
              Active
            </h2>
            <div className="space-y-4">
              {open.map((p) => (
                <PollCard key={p.id} poll={p} onVote={onVote} currentUser={user} />
              ))}
            </div>
          </section>
        )}

        {closed.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200 pb-2 mb-4">
              Closed
            </h2>
            <div className="space-y-4">
              {closed.map((p) => (
                <PollCard key={p.id} poll={p} onVote={onVote} currentUser={user} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default Polls;
