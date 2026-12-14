import { useState } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import crest from '../assets/logos/crest.png';

import { API_BASE } from '../config';

const STORAGE_KEY = 'interestSurveySubmitted';

const QUESTIONS = [
  {
    field: 'interest',
    label: 'Would you play?',
    options: [
      { value: 'in', label: "I'm in", hint: 'Sign me up when it opens' },
      { value: 'maybe', label: 'Maybe', hint: 'Depends on timing / details' },
      { value: 'curious', label: 'Just curious', hint: 'Watching from the bleachers' },
    ],
  },
  {
    field: 'format',
    label: 'What league format would you want?',
    options: [
      { value: 'seasonal', label: 'Seasonal', hint: 'Spring + fall seasons' },
      { value: 'full_year', label: 'One long season', hint: 'Spring through fall' },
      { value: 'summer', label: 'Summer only', hint: 'Short and sweet' },
      { value: 'whatever', label: 'Whatever works', hint: "I'll show up" },
    ],
  },
  {
    field: 'bringing',
    label: 'Who would you bring?',
    options: [
      { value: 'crew', label: 'I have a crew', hint: '3+ friends, ready-made team' },
      { value: 'few', label: 'Me + a friend or two', hint: "We'd join or merge" },
      { value: 'solo', label: 'Just me', hint: 'Find me a team' },
    ],
  },
];

function OptionCards({ question, value, onPick }) {
  return (
    <fieldset>
      <legend className="text-sm font-bold text-cwl-navy">{question.label}</legend>
      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
        {question.options.map((opt) => {
          const selected = value === opt.value;
          const inputId = `${question.field}-${opt.value}`;
          return (
            <label
              key={opt.value}
              htmlFor={inputId}
              className={`flex flex-col p-3 rounded-md border-2 cursor-pointer transition ${
                selected
                  ? 'border-cwl-navy bg-cwl-cream'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <input
                id={inputId}
                type="radio"
                name={question.field}
                value={opt.value}
                checked={selected}
                onChange={() => onPick(question.field, opt.value)}
                className="sr-only"
              />
              <span className="font-semibold text-sm text-cwl-navy">{opt.label}</span>
              <span className="text-xs text-gray-600 mt-0.5">{opt.hint}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

OptionCards.propTypes = {
  question: PropTypes.shape({
    field: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    options: PropTypes.arrayOf(PropTypes.shape({
      value: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      hint: PropTypes.string,
    })).isRequired,
  }).isRequired,
  value: PropTypes.string,
  onPick: PropTypes.func.isRequired,
};

OptionCards.defaultProps = {
  value: '',
};

function Interest() {
  const [answers, setAnswers] = useState({ interest: '', format: '', bringing: '' });
  const [comment, setComment] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState(''); // honeypot — humans never see it
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch (_) {
      return false;
    }
  });

  const pick = (field, value) => setAnswers((a) => ({ ...a, [field]: value }));
  const canSubmit = answers.interest && answers.format && answers.bringing && !submitting;

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/interest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...answers, comment, email, website,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Something went wrong — try again?');
      }
      try { localStorage.setItem(STORAGE_KEY, 'true'); } catch (_) { /* private mode */ }
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="bg-cwl-cream min-h-screen">
        <div className="max-w-xl mx-auto px-4 py-20 text-center">
          <img src={crest} alt="Carolina Wiffle League crest" className="mx-auto h-36 w-auto" />
          <h1 className="mt-6 text-3xl font-extrabold text-cwl-navy">You&rsquo;re on the record ⚾</h1>
          <p className="mt-3 text-gray-700">
            Thanks — this genuinely shapes how we set up the league. If you left
            an email, we&rsquo;ll give you a heads-up the moment signups open.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/join-the-league"
              className="inline-block bg-cwl-red hover:bg-red-700 text-white font-semibold px-6 py-3 rounded-md"
            >
              See how the league works
            </Link>
            <Link
              to="/rules"
              className="inline-block bg-white border-2 border-cwl-navy text-cwl-navy hover:bg-gray-50 font-semibold px-6 py-3 rounded-md"
            >
              Read the rulebook
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white">
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-12">
        <img src={crest} alt="Carolina Wiffle League crest" className="mx-auto h-32 w-auto" />
        <h1 className="mt-5 text-3xl font-extrabold text-cwl-navy text-center">
          Would you play wiffle ball with us?
        </h1>
        <p className="mt-3 text-gray-700 text-center">
          We&rsquo;re a backyard-style wiffle ball league in Charlotte gearing up
          for our first season. 30 seconds, no account needed — tell us if
          you&rsquo;d play and what you&rsquo;d want the league to look like.
        </p>

        {error && (
          <div className="mt-6 rounded-md border border-cwl-red/30 bg-red-50 p-3 text-sm text-cwl-red">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="mt-8 space-y-7">
          {QUESTIONS.map((question) => (
            <OptionCards
              key={question.field}
              question={question}
              value={answers[question.field]}
              onPick={pick}
            />
          ))}

          <label htmlFor="interest-comment" className="block text-sm font-bold text-cwl-navy">
            Anything else?
            <textarea
              id="interest-comment"
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Field ideas, scheduling asks, trash talk…"
              className="mt-2 w-full px-3 py-2 bg-white border border-gray-300 rounded-md text-sm font-normal focus:outline-none focus:ring-2 focus:ring-cwl-navy"
            />
          </label>

          <label htmlFor="interest-email" className="block text-sm font-bold text-cwl-navy">
            Email (optional)
            <input
              id="interest-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-2 w-full px-3 py-2 bg-white border border-gray-300 rounded-md text-sm font-normal focus:outline-none focus:ring-2 focus:ring-cwl-navy"
            />
            <span className="mt-1 block text-xs font-normal text-gray-500">
              We&rsquo;ll email you once when signups open — nothing else, ever.
            </span>
          </label>

          {/* Honeypot: hidden from humans, tempting to bots. */}
          <input
            type="text"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="hidden"
            name="website"
          />

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full bg-cwl-red hover:bg-red-700 text-white font-bold px-6 py-3 rounded-md shadow-sm disabled:opacity-50"
          >
            {submitting ? 'Sending…' : 'Count my vote'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Interest;
