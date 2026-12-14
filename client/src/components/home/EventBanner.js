import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';

// Hardcoded event details. Edit these values when scheduling the next
// public-facing pickup / scrimmage day. A proper Event model + admin UI
// is a future round once the league is up and running.
const EVENT = {
  title: 'Free Pickup Day',
  dateLabel: 'Date TBD — early 2027', // e.g. 'Feb 21, 2027 · 1pm'
  location: 'North NoDa Park',
  blurb: 'No team, no fee, no commitment — show up and swing. Bring a friend, '
    + 'try the rules, meet the league before the 2027 season. Bats and balls provided.',
};

function EventBanner() {
  const { user } = useContext(AuthContext);
  const ctaTo = user ? '/profile?freeAgent=1' : '/register?freeAgent=1';

  return (
    <section className="bg-cwl-navy text-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="rounded-lg border-2 border-cwl-carolina bg-cwl-navy/60 p-6 sm:p-8 text-center">
          <p className="text-base sm:text-lg font-extrabold uppercase tracking-widest text-cwl-carolina">
            {EVENT.title}
          </p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold">
            {`${EVENT.dateLabel} · ${EVENT.location}`}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-blue-100 max-w-2xl mx-auto">
            {EVENT.blurb}
          </p>
          <div className="mt-5 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to={ctaTo}
              className="inline-block bg-cwl-red hover:bg-red-700 text-white font-bold px-6 py-3 rounded-md shadow-sm"
            >
              Count me in →
            </Link>
            <Link
              to="/join-the-league"
              className="inline-block bg-transparent border-2 border-white text-white hover:bg-white hover:text-cwl-navy font-semibold px-6 py-3 rounded-md"
            >
              What&rsquo;s the league?
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default EventBanner;
