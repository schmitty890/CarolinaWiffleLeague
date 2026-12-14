import { Link } from 'react-router-dom';
import crest from '../assets/logos/crest.png';

function About() {
  return (
    <div className="bg-cwl-cream min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center">
          <img
            src={crest}
            alt="Carolina Wiffle League crest"
            className="mx-auto h-32 md:h-40 w-auto"
          />
          <h1 className="mt-6 text-4xl sm:text-5xl font-extrabold tracking-tight text-cwl-navy">
            About the League
          </h1>
          <p className="mt-3 text-lg text-gray-700 italic">
            Backyard style ball. Real rules. Est. 2026.
          </p>
        </div>

        <div className="mt-12 space-y-12 text-gray-800 leading-relaxed">
          <section>
            <h2 className="text-2xl font-bold text-cwl-navy">What CWL is</h2>
            <div className="mt-4 space-y-4">
              <p>
                The Carolina Wiffle League is a backyard style wiffle ball
                league playing by our own 2026 rulebook &mdash; three-inning
                games, mercy-rule caps, ghost runners, and pegging at every
                base.
              </p>
              <p>
                It&rsquo;s a real league with a real rulebook, founded in 2026
                and run for the players who play in it. No franchises, no front
                office &mdash; just teams of friends, public parks around
                Charlotte, and games that count.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-cwl-navy">How we play</h2>
            <ul className="mt-4 space-y-2 list-disc list-inside">
              <li>3-inning games, with extra innings until a winner.</li>
              <li>
                6-run mercy cap per inning &mdash; except the third, which has no run limit.
              </li>
              <li>
                Three fielders per side. You need at least three players to take the field.
              </li>
              <li>Medium-fast pitching only &mdash; nothing over 63 mph.</li>
              <li>
                Ghost runners fill in when a roster is short, and get replaced by real
                players when they&rsquo;re available.
              </li>
              <li>Pegging the runner is legal at every base.</li>
            </ul>
            <p className="mt-4">
              The full ruleset lives in the
              {' '}
              <Link to="/rules" className="text-cwl-navy font-semibold hover:underline">
                rulebook
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-cwl-navy">How we run it</h2>
            <div className="mt-4 space-y-4">
              <p>
                Calls that aren&rsquo;t covered in the book are decided by a
                majority vote of the players on the field, with the
                commissioner (or designated league officers) making the final
                ruling if needed.
              </p>
              <p>
                The season runs as a series of monthly meetups. All teams
                gather on the same day at one venue and play a round-robin
                &mdash; every team plays every other team at least once. The
                target is roughly 15 games per team across the regular season.
              </p>
              <p>
                Each team pays a $30 entry fee per season. Keeps the league
                running and gives everyone a real reason to show up.
              </p>
              <p>
                We don&rsquo;t have a home field. Games are played at public
                parks around Charlotte (North NoDa Park has been a favorite),
                and each meetup&rsquo;s location goes up on the
                {' '}
                <Link to="/schedule" className="text-cwl-navy font-semibold hover:underline">
                  schedule
                </Link>
                {' '}
                in advance.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-cwl-navy">Who it&rsquo;s for</h2>
            <p className="mt-4">
              Open to anyone 18 and up &mdash; there&rsquo;s no upper age
              limit. If you can run the bases, swing a bat, and field safely,
              you&rsquo;ve got a place in the league.
            </p>
          </section>
        </div>

        <div className="mt-12 flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            to="/rules"
            className="inline-block bg-cwl-red hover:bg-red-700 text-white font-semibold px-6 py-3 rounded-md shadow-sm text-center"
          >
            Read the Rulebook
          </Link>
          <Link
            to="/register"
            className="inline-block bg-white hover:bg-gray-50 border-2 border-cwl-navy text-cwl-navy font-semibold px-6 py-3 rounded-md text-center"
          >
            Join the League
          </Link>
        </div>
      </div>
    </div>
  );
}

export default About;
