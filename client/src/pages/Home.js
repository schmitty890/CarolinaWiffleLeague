import { useContext } from 'react';
import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import crest from '../assets/logos/crest.png';
import usePrimaryLeague from '../hooks/usePrimaryLeague';
import { AuthContext } from '../context/AuthContext';
import LatestNewsSection from '../components/news/LatestNewsSection';
import EventBanner from '../components/home/EventBanner';
import SeasonSignupBanner from '../components/home/SeasonSignupBanner';
import ActivePollBanner from '../components/home/ActivePollBanner';
import SpotlightCard from '../components/home/SpotlightCard';
import { InstagramIcon, DiscordIcon } from '../components/icons/SocialIcons';

const features = [
  {
    title: 'Rulebook',
    description: 'The official 2026 rulebook — every rule, sub-rule, and edge case.',
    to: '/rules',
    status: 'active',
  },
  {
    title: 'Schedule',
    description: 'Upcoming games, locations, and matchups across the season.',
    to: '/schedule',
    status: 'active',
  },
  {
    title: 'Standings',
    description: 'Live standings, win/loss records, and run differentials.',
    to: '/standings',
    status: 'active',
  },
  {
    title: 'Teams',
    description: 'Rosters, team pages, and player profiles.',
    to: '/teams',
    status: 'active',
  },
];

function Home() {
  const { league } = usePrimaryLeague();
  const { user } = useContext(AuthContext);
  const discordUrl = league?.discordUrl;
  const instagramUrl = league?.instagramUrl;

  return (
    <div className="bg-white">
      <section className="bg-cwl-cream">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center">
          <img
            src={crest}
            alt="Carolina Wiffle League crest"
            className="mx-auto h-56 md:h-72 w-auto"
          />
          <h1 className="mt-8 text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-cwl-navy">
            Carolina Wiffle League
          </h1>
          <p className="mt-4 text-lg sm:text-xl text-gray-700 italic">
            Backyard style ball. Real rules. Est. 2026.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/rules"
              className="inline-block bg-cwl-red hover:bg-red-700 text-white font-semibold px-6 py-3 rounded-md shadow-sm"
            >
              Read the Rulebook
            </Link>
            <Link
              to="/register"
              className="inline-block bg-white hover:bg-gray-50 border-2 border-cwl-navy text-cwl-navy font-semibold px-6 py-3 rounded-md"
            >
              Join the League
            </Link>
          </div>
          <p className="mt-5 text-sm text-gray-600">
            On the fence?
            {' '}
            <Link to="/interest" className="text-cwl-red font-semibold hover:underline">
              Tell us if you&rsquo;d play →
            </Link>
          </p>
        </div>
      </section>

      <SeasonSignupBanner />

      <EventBanner />

      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-3xl font-bold text-cwl-navy">About the League</h2>
        <div className="mt-6 space-y-4 text-gray-800 leading-relaxed">
          <p>
            The Carolina Wiffle League is a backyard style wiffle ball league playing by
            our own 2026 rulebook — three-inning games, mercy-rule caps, ghost
            runners, and pegging at every base.
          </p>
          <p>
            Three fielders per team, medium-fast pitching only (nothing
            over 63 mph), and every call not in the book is decided by a
            majority vote of the players on the field, with the commissioner
            (or designated league officers) making the final ruling if needed.
          </p>
          <p>
            We don&rsquo;t have a home field &mdash; games are played at public
            parks around Charlotte (North NoDa Park&rsquo;s been a favorite),
            with each week&rsquo;s location posted to the Schedule in advance.
          </p>
          <p>
            Each team pays a $30 entry fee per season. Keeps the league running
            and gives everyone a real reason to show up.
          </p>
          <p>
            Open to anyone 18 and up &mdash; there&rsquo;s no upper age limit.
            If you can run the bases, swing a bat, and field safely, you&rsquo;ve
            got a place in the league.
          </p>
          <p>
            <Link to="/about" className="text-cwl-navy font-semibold hover:underline">
              Read the full story &rarr;
            </Link>
          </p>
        </div>
      </section>

      <section className="bg-cwl-cream border-t border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h2 className="text-3xl font-bold text-cwl-navy text-center">
            How it works
          </h2>
          <p className="mt-2 text-gray-700 text-center">
            Two paths into the league.
          </p>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
            <HowItWorksCard
              title="Join as a player"
              steps={[
                { n: 1, label: 'Create your account', detail: 'Quick signup — email, name, password, and agree to the waiver.' },
                { n: 2, label: 'Fill out your profile', detail: 'Add handedness, positions, and check "I’m looking for a team" if you’re unrostered.' },
                { n: 3, label: 'Get on a team', detail: 'Request to join from a team page, or get invited by a captain.' },
                { n: 4, label: 'Show up and swing', detail: 'Check the Schedule for your next game.' },
              ]}
              cta={{ label: 'Create an account', to: '/register' }}
            />
            <HowItWorksCard
              title="Start a team"
              note={(
                <>
                  New here? Sign up and start a team in one go &mdash;
                  {' '}
                  <Link to="/register?startTeam=1" className="text-cwl-navy font-semibold hover:underline">
                    create your account
                  </Link>
                  .
                </>
              )}
              steps={[
                { n: 1, label: 'Create your team', detail: 'Pick a name, abbreviation, colors, and (optionally) a logo. You become captain immediately.' },
                { n: 2, label: 'Pay the $30 team fee', detail: 'Send to the commissioner. Locks your team into the season and lists you publicly.' },
                { n: 3, label: 'Invite your players', detail: 'Share your team’s join link — players register + request to join in one step.' },
                { n: 4, label: 'Show up and swing', detail: 'Mark availability, set your lineup, and play.' },
              ]}
              cta={{ label: 'Start a team', to: '/create-team' }}
            />
          </div>
        </div>
      </section>

      <SpotlightCard />

      <ActivePollBanner />

      <LatestNewsSection />

      <section className="bg-gray-50 border-t border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <h2 className="text-3xl font-bold text-cwl-navy text-center">
            Explore the League
          </h2>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature) => {
              const isActive = feature.status === 'active';
              const card = (
                <div
                  className={`h-full p-6 rounded-lg border transition-shadow ${
                    isActive
                      ? 'bg-white border-cwl-navy hover:shadow-md'
                      : 'bg-gray-100 border-gray-200'
                  }`}
                >
                  <h3 className="text-lg font-bold text-cwl-navy">
                    {feature.title}
                  </h3>
                  <p className={`mt-2 text-sm ${isActive ? 'text-gray-700' : 'text-gray-500'}`}>
                    {feature.description}
                  </p>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wider">
                    {isActive ? (
                      <span className="text-cwl-red">View &rarr;</span>
                    ) : (
                      <span className="text-gray-400">Coming soon</span>
                    )}
                  </p>
                </div>
              );
              return isActive ? (
                <Link key={feature.title} to={feature.to} className="block">
                  {card}
                </Link>
              ) : (
                <div key={feature.title}>{card}</div>
              );
            })}
          </div>
        </div>
      </section>

      {(!user || discordUrl || instagramUrl) && (
      <section className="bg-cwl-navy text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
          {user ? (
            <>
              <h2 className="text-2xl sm:text-3xl font-bold">
                Connect with the league
              </h2>
              <p className="mt-2 text-blue-100">
                Catch up on Discord or follow us on Instagram.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-4 justify-center">
                {discordUrl && (
                  <a
                    href={discordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-cwl-red hover:bg-red-700 text-white font-semibold px-6 py-3 rounded-md"
                  >
                    <DiscordIcon className="h-5 w-5" />
                    Join the Discord
                  </a>
                )}
                {instagramUrl && (
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-white text-cwl-navy hover:bg-gray-100 font-semibold px-6 py-3 rounded-md"
                  >
                    <InstagramIcon className="h-5 w-5" />
                    Follow on Instagram
                  </a>
                )}
              </div>
              {discordUrl && (
                <p className="mt-4 text-xs text-blue-100/80 italic">
                  On Discord, each team has its own private channel — your group
                  chat, captain-managed like a text thread.
                </p>
              )}
            </>
          ) : (
            <>
              <h2 className="text-2xl sm:text-3xl font-bold">
                Join the league
              </h2>
              <p className="mt-2 text-blue-100">
                {discordUrl
                  ? 'Sign up to get the Discord invite and manage your profile.'
                  : 'Sign in to manage your profile, or register if you’re new.'}
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-4 justify-center">
                {instagramUrl && (
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-white text-cwl-navy hover:bg-gray-100 font-semibold px-6 py-3 rounded-md"
                  >
                    <InstagramIcon className="h-5 w-5" />
                    Follow on Instagram
                  </a>
                )}
                <Link
                  to="/login"
                  className="inline-block bg-transparent border-2 border-white text-white hover:bg-white hover:text-cwl-navy font-semibold px-6 py-3 rounded-md"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  className="inline-block bg-cwl-red hover:bg-red-700 text-white font-semibold px-6 py-3 rounded-md"
                >
                  {discordUrl ? 'Sign up for Discord' : 'Register'}
                </Link>
              </div>
              {discordUrl && (
                <p className="mt-4 text-xs text-blue-100/80 italic">
                  On Discord, each team gets its own private channel — your
                  group chat, captain-managed like a text thread.
                </p>
              )}
            </>
          )}
        </div>
      </section>
      )}
    </div>
  );
}

function HowItWorksCard({
  title, note, steps, cta,
}) {
  return (
    <div className="h-full p-6 rounded-lg border border-cwl-navy bg-white flex flex-col">
      <h3 className="text-lg font-bold text-cwl-navy">{title}</h3>
      {note && <p className="mt-1 text-sm text-gray-600">{note}</p>}
      <ol className="mt-5 space-y-4 flex-1">
        {steps.map((s) => (
          <li key={s.n} className="flex items-start gap-3">
            <span className="shrink-0 inline-flex items-center justify-center h-7 w-7 rounded-full bg-cwl-navy text-white font-mono font-bold text-sm">
              {s.n}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-cwl-navy">{s.label}</p>
              <p className="mt-0.5 text-sm text-gray-700">{s.detail}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 text-right">
        <Link
          to={cta.to}
          className="text-xs font-semibold uppercase tracking-wider text-cwl-red hover:underline"
        >
          {cta.label}
          {' '}
          &rarr;
        </Link>
      </div>
    </div>
  );
}

HowItWorksCard.propTypes = {
  title: PropTypes.string.isRequired,
  note: PropTypes.node,
  steps: PropTypes.arrayOf(PropTypes.shape({
    n: PropTypes.number.isRequired,
    label: PropTypes.string.isRequired,
    detail: PropTypes.string.isRequired,
  })).isRequired,
  cta: PropTypes.shape({
    label: PropTypes.string.isRequired,
    to: PropTypes.string.isRequired,
  }).isRequired,
};

HowItWorksCard.defaultProps = {
  note: null,
};

export default Home;
