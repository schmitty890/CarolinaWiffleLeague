import { useContext } from 'react';
import { Link } from 'react-router-dom';
import crest from '../assets/logos/crest.png';
import { AuthContext } from '../context/AuthContext';
import useSignupSeason from '../hooks/useSignupSeason';

// Pre-launch home page: one page, one question — want to play? Sign up and
// get drafted onto a team. Shown to every visitor while the full site is
// gated (see PrelaunchGate / config.PRELAUNCH).
function Landing() {
  const { user } = useContext(AuthContext);
  const {
    season, loading, deadlinePassed, deadlineLabel,
  } = useSignupSeason();

  const year = season?.year || 2027;
  const registrationLive = !!season && !deadlinePassed;

  // One primary action: get in the draft pool.
  let draftCta = { label: 'Sign up to get drafted', to: '/register?freeAgent=1' };
  if (user && user.currentTeam) {
    draftCta = { label: 'View my team', to: '/my-team' };
  } else if (user) {
    draftCta = { label: 'Join the draft pool', to: '/profile?freeAgent=1' };
  }

  const steps = [
    {
      title: 'Create a free account',
      body: 'Takes two minutes. No fee for players — ever.',
    },
    {
      title: "You're in the player pool",
      body: 'Team captains and the commissioner see everyone who wants to play.',
    },
    {
      title: 'Get drafted onto a team',
      body: `You'll get placed on a roster before opening day. Then just show up
        and swing — spring ${year}.`,
    },
  ];

  return (
    <div className="bg-white">
      {/* Hero — the one question */}
      <section className="bg-cwl-cream">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center">
          <img
            src={crest}
            alt="Carolina Wiffle League crest"
            className="mx-auto h-44 sm:h-56 w-auto"
          />
          <p className="mt-8 text-sm font-bold uppercase tracking-[0.2em] text-cwl-red">
            Charlotte, NC &middot; First pitch spring
            {' '}
            {year}
          </p>
          <h1 className="mt-3 text-4xl sm:text-6xl font-extrabold tracking-tight text-cwl-navy">
            Want to play wiffle ball?
          </h1>
          <p className="mt-5 text-lg sm:text-xl text-gray-700 max-w-2xl mx-auto">
            A real league — written rules, standings, stats, and Saturday games
            at public parks. You don&rsquo;t need a team. You don&rsquo;t need
            experience. Sign up and we&rsquo;ll draft you onto a roster.
          </p>
          <div className="mt-9">
            <Link
              to={draftCta.to}
              className="inline-block bg-cwl-red hover:bg-red-700 text-white text-lg font-bold px-8 py-4 rounded-md shadow-sm"
            >
              {draftCta.label}
              {' '}
              &rarr;
            </Link>
            <p className="mt-3 text-sm text-gray-600">
              Free for players &middot; 18 and up
            </p>
            {!loading && registrationLive && deadlineLabel && (
              <p className="mt-4">
                <span className="inline-block rounded-full bg-cwl-navy text-white text-sm font-bold px-4 py-1.5">
                  {`Signups close ${deadlineLabel}`}
                </span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* How it works — three steps */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <h2 className="text-2xl sm:text-3xl font-bold text-cwl-navy text-center">
          How it works
        </h2>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((step, i) => (
            <div key={step.title} className="p-6 rounded-lg border border-cwl-navy bg-white">
              <span className="inline-flex items-center justify-center h-10 w-10 rounded-full bg-cwl-navy text-white font-mono font-bold">
                {i + 1}
              </span>
              <h3 className="mt-4 text-lg font-bold text-cwl-navy">{step.title}</h3>
              <p className="mt-2 text-sm text-gray-700 leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Secondary paths */}
      <section className="bg-cwl-cream border-t border-gray-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center space-y-4">
          <p className="text-gray-800">
            Got a whole crew already?
            {' '}
            <Link
              to={user ? '/create-team' : '/register?startTeam=1'}
              className="text-cwl-red font-semibold hover:underline"
            >
              Start your own team &rarr;
            </Link>
            {' '}
            <span className="text-gray-600 text-sm">($30 per team for the season — the entire cost.)</span>
          </p>
          <p className="text-gray-800">
            On the fence?
            {' '}
            <Link to="/interest" className="text-cwl-navy font-semibold hover:underline">
              Take the 30-second survey &rarr;
            </Link>
            {' '}
            <span className="text-gray-600 text-sm">(No account needed.)</span>
          </p>
          <p className="text-gray-800">
            Curious how we play?
            {' '}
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

export default Landing;
