import { useContext } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import crest from '../assets/logos/crest.png';
import { AuthContext } from '../context/AuthContext';
import useSignupSeason from '../hooks/useSignupSeason';

// Pre-launch home page: an interest-first intro shown to every visitor while
// the full site is gated (see PrelaunchGate / config.PRELAUNCH). The pitch:
// wiffle ball is coming — would you play? Two paths in: start a team, or
// join the player pool.
function Landing() {
  const { user } = useContext(AuthContext);
  const {
    season, loading, deadlinePassed, deadlineLabel,
  } = useSignupSeason();

  const year = season?.year || 2027;
  const registrationLive = !!season && !deadlinePassed;

  let teamCta = { label: 'Sign up & start a team', to: '/register?startTeam=1' };
  if (user && user.currentTeam) {
    teamCta = { label: 'View my team', to: '/my-team' };
  } else if (user) {
    teamCta = { label: 'Start a team', to: '/create-team' };
  }
  const playerCta = user
    ? { label: 'Join the player pool', to: '/profile?freeAgent=1' }
    : { label: 'Sign up as a player', to: '/register?freeAgent=1' };

  return (
    <div className="bg-white">
      {/* Hero — the ask: would you play? */}
      <section className="bg-cwl-cream">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center">
          <img
            src={crest}
            alt="Carolina Wiffle League crest"
            className="mx-auto h-44 sm:h-56 w-auto"
          />
          <p className="mt-8 text-sm font-bold uppercase tracking-[0.2em] text-cwl-red">
            Charlotte, NC
          </p>
          <h1 className="mt-3 text-4xl sm:text-6xl font-extrabold tracking-tight text-cwl-navy">
            Wiffle ball is coming.
          </h1>
          <p className="mt-5 text-lg sm:text-xl text-gray-700 max-w-2xl mx-auto">
            {`A real league — written rules, standings, stats, and Saturday games
            at public parks — starting spring ${year}. Right now we're finding
            out who's in.`}
          </p>
          <div className="mt-9">
            <Link
              to="/interest"
              className="inline-block bg-cwl-red hover:bg-red-700 text-white text-lg font-bold px-8 py-4 rounded-md shadow-sm"
            >
              Would you play? Tell us &rarr;
            </Link>
            <p className="mt-3 text-sm text-gray-600">
              30 seconds, no account needed.
            </p>
          </div>
        </div>
      </section>

      {/* Two ways in */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <h2 className="text-2xl sm:text-3xl font-bold text-cwl-navy text-center">
          Ready for more than a survey?
        </h2>
        <p className="mt-3 text-gray-700 text-center max-w-2xl mx-auto">
          Accounts are open now — whether you&rsquo;ve got a whole crew or
          it&rsquo;s just you and a glove.
        </p>
        {!loading && registrationLive && deadlineLabel && (
          <p className="mt-5 text-center">
            <span className="inline-block rounded-full bg-cwl-navy text-white text-sm font-bold px-4 py-1.5">
              {`Team registration closes ${deadlineLabel}`}
            </span>
          </p>
        )}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <PathCard
            title="I'd start a team"
            body="Round up 4–5 friends, pick a name and colors, and claim your
              spot. $30 per team for the whole season — that's the entire cost."
            cta={registrationLive || user ? teamCta : null}
          />
          <PathCard
            title="I'd just want to play"
            body="No team? No problem. Sign up solo, raise your hand as a free
              agent, and captains or the commissioner will draft you onto a
              roster. Playing is free."
            cta={playerCta}
          />
        </div>
      </section>

      {/* What the league is */}
      <section className="bg-cwl-cream border-t border-gray-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
          <h2 className="text-2xl font-bold text-cwl-navy">What you&rsquo;d be getting into</h2>
          <p className="mt-4 text-gray-800 leading-relaxed">
            Three fielders a side, three-inning games, ghost runners, and
            pegging at every base. Backyard rules, taken just seriously enough
            to keep score.
          </p>
          <p className="mt-5">
            <Link to="/join-the-league" className="text-cwl-red font-semibold hover:underline">
              The full pitch &rarr;
            </Link>
            <span className="mx-3 text-gray-400">·</span>
            <Link to="/rules" className="text-cwl-navy font-semibold hover:underline">
              Read the rulebook &rarr;
            </Link>
          </p>
        </div>
      </section>

      {/* Already in */}
      {!user && (
        <section className="bg-white">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-center">
            <p className="text-sm text-gray-600">
              Already signed up?
              {' '}
              <Link to="/login" className="text-cwl-navy font-semibold hover:underline">
                Log in
              </Link>
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

function PathCard({ title, body, cta }) {
  return (
    <div className="h-full p-6 rounded-lg border border-cwl-navy bg-white flex flex-col">
      <h3 className="text-lg font-bold text-cwl-navy">{title}</h3>
      <p className="mt-3 text-sm text-gray-700 leading-relaxed flex-1">{body}</p>
      {cta && (
        <div className="mt-5">
          <Link
            to={cta.to}
            className="inline-block w-full text-center bg-cwl-navy hover:bg-blue-900 text-white font-semibold px-4 py-2.5 rounded-md text-sm"
          >
            {cta.label}
          </Link>
        </div>
      )}
    </div>
  );
}

PathCard.propTypes = {
  title: PropTypes.string.isRequired,
  body: PropTypes.string.isRequired,
  cta: PropTypes.shape({
    label: PropTypes.string.isRequired,
    to: PropTypes.string.isRequired,
  }),
};

PathCard.defaultProps = {
  cta: null,
};

export default Landing;
