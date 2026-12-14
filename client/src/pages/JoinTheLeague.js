import { useContext } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import crest from '../assets/logos/crest.png';
import { AuthContext } from '../context/AuthContext';
import useSignupSeason from '../hooks/useSignupSeason';

// Public, shareable invite page — the link the commissioner texts or posts
// anywhere to recruit teams and players for the upcoming season. Works
// logged-out; adapts its CTAs for signed-in users.
function JoinTheLeague() {
  const { user } = useContext(AuthContext);
  const {
    season, loading, deadlinePassed, deadlineLabel,
  } = useSignupSeason();

  const seasonName = season?.name || 'the upcoming season';
  const year = season?.year || new Date().getFullYear() + 1;
  const registrationLive = !!season && !deadlinePassed;

  let teamCta = { label: 'Sign up & start a team', to: '/register?startTeam=1' };
  if (user && user.currentTeam) {
    teamCta = { label: 'View my team', to: '/my-team' };
  } else if (user) {
    teamCta = { label: 'Start a team', to: '/create-team' };
  }
  const playerCta = user
    ? { label: 'Flag me as a free agent', to: '/profile?freeAgent=1' }
    : { label: 'Sign up as a player', to: '/register?freeAgent=1' };

  return (
    <div className="bg-white">
      <section className="bg-cwl-cream">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 text-center">
          <img
            src={crest}
            alt="Carolina Wiffle League crest"
            className="mx-auto h-40 sm:h-52 w-auto"
          />
          <h1 className="mt-6 text-3xl sm:text-5xl font-extrabold tracking-tight text-cwl-navy">
            {registrationLive
              ? `Play in the ${seasonName}`
              : 'Join the Carolina Wiffle League'}
          </h1>
          <p className="mt-4 text-lg text-gray-700">
            {`Backyard style wiffle ball in Charlotte — real rules, real standings,
            $30 per team. Play starts spring ${year}.`}
          </p>
          {!loading && registrationLive && deadlineLabel && (
            <p className="mt-3 inline-block rounded-full bg-cwl-navy text-white text-sm font-bold px-4 py-1.5">
              {`Team registration closes ${deadlineLabel}`}
            </p>
          )}
          {!loading && season && deadlinePassed && (
            <p className="mt-3 inline-block rounded-full bg-gray-200 text-gray-700 text-sm font-bold px-4 py-1.5">
              {`Team registration for the ${seasonName} closed ${deadlineLabel}`}
            </p>
          )}
          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            {registrationLive && (
              <Link
                to={teamCta.to}
                className="inline-block bg-cwl-red hover:bg-red-700 text-white font-semibold px-6 py-3 rounded-md shadow-sm"
              >
                {teamCta.label}
              </Link>
            )}
            <Link
              to={playerCta.to}
              className="inline-block bg-white hover:bg-gray-50 border-2 border-cwl-navy text-cwl-navy font-semibold px-6 py-3 rounded-md"
            >
              {playerCta.label}
            </Link>
          </div>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="text-2xl sm:text-3xl font-bold text-cwl-navy">What you&rsquo;re signing up for</h2>
        <div className="mt-5 space-y-4 text-gray-800 leading-relaxed">
          <p>
            Three fielders a side, three-inning games, medium-fast pitching
            (nothing over 63 mph), ghost runners, and pegging at every base.
            We play by our own league rulebook — every rule, sub-rule, and edge
            case is written down.
          </p>
          <p>
            Games run on weekends at public parks around Charlotte, with each
            week&rsquo;s field posted to the schedule in advance. Open to anyone
            18 and up.
          </p>
          <p>
            Each team pays a $30 entry fee for the season. That&rsquo;s the whole
            cost — it keeps the league running and gives everyone a real reason
            to show up.
          </p>
          <p>
            <Link to="/rules" className="text-cwl-navy font-semibold hover:underline">
              Read the full rulebook &rarr;
            </Link>
          </p>
        </div>
      </section>

      <section className="bg-cwl-cream border-t border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <h2 className="text-2xl sm:text-3xl font-bold text-cwl-navy text-center">
            Two ways in
          </h2>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            <PathCard
              title="Start a team"
              steps={[
                'Create your account and your team — name, colors, logo. You become captain immediately.',
                'Share your team’s join link; friends register and request to join in one step.',
                'Pay the $30 team fee to the commissioner to lock in your spot.',
              ]}
              cta={registrationLive ? teamCta : null}
            />
            <PathCard
              title="Join as a free agent"
              steps={[
                'Create your account and check "I’m looking for a team" on your profile.',
                'Captains and the commissioner browse the free-agent pool and send invites.',
                'Accept an invite and you’re rostered — just show up and swing.',
              ]}
              cta={playerCta}
            />
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-center">
          <p className="text-gray-700">
            Not sure yet?
            {' '}
            <Link to="/interest" className="text-cwl-red font-semibold hover:underline">
              Tell us what you&rsquo;d want the league to look like →
            </Link>
            {' '}
            (30 seconds, no account needed.)
          </p>
        </div>
      </section>

      <section className="bg-cwl-navy text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
          <h2 className="text-2xl font-bold">Questions?</h2>
          <p className="mt-2 text-blue-100">
            Check the
            {' '}
            <Link to="/about" className="underline font-semibold">about page</Link>
            {' '}
            for the full story, or reach out to the commissioner once
            you&rsquo;re signed up.
          </p>
        </div>
      </section>
    </div>
  );
}

function PathCard({ title, steps, cta }) {
  return (
    <div className="h-full p-6 rounded-lg border border-cwl-navy bg-white flex flex-col">
      <h3 className="text-lg font-bold text-cwl-navy">{title}</h3>
      <ol className="mt-4 space-y-3 flex-1">
        {steps.map((step, i) => (
          <li key={step} className="flex items-start gap-3">
            <span className="shrink-0 inline-flex items-center justify-center h-7 w-7 rounded-full bg-cwl-navy text-white font-mono font-bold text-sm">
              {i + 1}
            </span>
            <p className="text-sm text-gray-700">{step}</p>
          </li>
        ))}
      </ol>
      {cta && (
        <div className="mt-5 text-right">
          <Link
            to={cta.to}
            className="text-xs font-semibold uppercase tracking-wider text-cwl-red hover:underline"
          >
            {cta.label}
            {' '}
            &rarr;
          </Link>
        </div>
      )}
    </div>
  );
}

PathCard.propTypes = {
  title: PropTypes.string.isRequired,
  steps: PropTypes.arrayOf(PropTypes.string).isRequired,
  cta: PropTypes.shape({
    label: PropTypes.string.isRequired,
    to: PropTypes.string.isRequired,
  }),
};

PathCard.defaultProps = {
  cta: null,
};

export default JoinTheLeague;
