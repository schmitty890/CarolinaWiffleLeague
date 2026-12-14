import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import useSignupSeason from '../../hooks/useSignupSeason';

// Home-page banner for the preseason registration window. Renders nothing
// unless a season is open for signups (GET /api/seasons/signup); shows a
// closed notice once the registration deadline has passed.
function SeasonSignupBanner() {
  const { user } = useContext(AuthContext);
  const {
    season, loading, deadlinePassed, deadlineLabel,
  } = useSignupSeason();

  if (loading || !season) return null;

  if (deadlinePassed) {
    return (
      <section className="bg-cwl-navy text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="rounded-lg border border-white/20 bg-cwl-navy/60 p-5 text-center">
            <p className="text-sm sm:text-base text-blue-100">
              <span className="font-bold text-white">
                {`Team registration for the ${season.name} closed ${deadlineLabel}.`}
              </span>
              {' '}
              Missed it? Sign up as a free agent and we&rsquo;ll try to find you
              a roster spot.
            </p>
            <div className="mt-4">
              <Link
                to={user ? '/profile?freeAgent=1' : '/register?freeAgent=1'}
                className="inline-block bg-white text-cwl-navy hover:bg-gray-100 font-bold px-5 py-2.5 rounded-md text-sm"
              >
                Join as a free agent →
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  let primaryCta = { label: 'Sign up & start a team →', to: '/register?startTeam=1' };
  if (user && user.currentTeam) {
    primaryCta = { label: 'View my team →', to: '/my-team' };
  } else if (user) {
    primaryCta = { label: 'Start a team →', to: '/create-team' };
  }

  return (
    <section className="bg-cwl-navy text-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="rounded-lg border-2 border-cwl-carolina bg-cwl-navy/60 p-6 sm:p-8 text-center">
          <p className="text-base sm:text-lg font-extrabold uppercase tracking-widest text-cwl-carolina">
            {`${season.name} — team signups are open`}
          </p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold">
            {deadlineLabel
              ? `Register your team by ${deadlineLabel}`
              : 'Register your team now'}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-blue-100 max-w-2xl mx-auto">
            {`Play starts spring ${season.year}. Round up your crew, pick a name,
            and claim your spot — or sign up solo as a free agent and we'll
            help you find a team.`}
          </p>
          <div className="mt-5 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to={primaryCta.to}
              className="inline-block bg-cwl-red hover:bg-red-700 text-white font-bold px-6 py-3 rounded-md shadow-sm"
            >
              {primaryCta.label}
            </Link>
            <Link
              to="/join-the-league"
              className="inline-block bg-transparent border-2 border-white text-white hover:bg-white hover:text-cwl-navy font-semibold px-6 py-3 rounded-md"
            >
              How it works
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default SeasonSignupBanner;
