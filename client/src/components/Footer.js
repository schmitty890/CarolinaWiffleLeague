import { useContext } from 'react';
import { Link } from 'react-router-dom';
import badge from '../assets/logos/crest.png';
import usePrimaryLeague from '../hooks/usePrimaryLeague';
import { AuthContext } from '../context/AuthContext';
import { InstagramIcon, DiscordIcon } from './icons/SocialIcons';

function Footer() {
  const { league } = usePrimaryLeague();
  const { user } = useContext(AuthContext);
  const discordUrl = league?.discordUrl;
  const instagramUrl = league?.instagramUrl;
  const showCommunity = !!(instagramUrl || discordUrl);

  return (
    <footer className="bg-white border-t border-gray-200 mt-16">
      <div className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
        <div className="md:flex md:items-start md:justify-between md:gap-12">
          <div className="max-w-md">
            <div className="flex items-center gap-3">
              <img src={badge} alt="Carolina Wiffle League" className="h-12 w-auto" />
              <span className="text-lg font-bold text-cwl-navy tracking-tight">
                Carolina Wiffle League
              </span>
            </div>
            <p className="mt-4 text-sm text-gray-600 leading-relaxed">
              The official home of the Carolina Wiffle League — rules, rosters,
              and results. Est. 2026.
            </p>
          </div>

          <nav className="mt-10 md:mt-0">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              League
            </h3>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <Link to="/about" className="text-gray-700 hover:text-cwl-navy">
                  About
                </Link>
              </li>
              <li>
                <Link to="/schedule" className="text-gray-700 hover:text-cwl-navy">
                  Schedule
                </Link>
              </li>
              <li>
                <Link to="/standings" className="text-gray-700 hover:text-cwl-navy">
                  Standings
                </Link>
              </li>
              <li>
                <Link to="/stats" className="text-gray-700 hover:text-cwl-navy">
                  Stats
                </Link>
              </li>
              <li>
                <Link to="/teams" className="text-gray-700 hover:text-cwl-navy">
                  Teams
                </Link>
              </li>
              <li>
                <Link to="/news" className="text-gray-700 hover:text-cwl-navy">
                  News
                </Link>
              </li>
              <li>
                <Link to="/polls" className="text-gray-700 hover:text-cwl-navy">
                  Polls
                </Link>
              </li>
              <li>
                <Link to="/rules" className="text-gray-700 hover:text-cwl-navy">
                  Rulebook
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-gray-700 hover:text-cwl-navy">
                  Terms &amp; Waiver
                </Link>
              </li>
            </ul>
          </nav>

          {showCommunity && (
            <nav className="mt-10 md:mt-0">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Community
              </h3>
              <div className="mt-4 flex items-center gap-4">
                {instagramUrl && (
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    title="Instagram"
                    className="text-gray-600 hover:text-cwl-navy"
                  >
                    <InstagramIcon className="h-6 w-6" />
                  </a>
                )}
                {discordUrl && user && (
                  <a
                    href={discordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Join our Discord"
                    title="Join our Discord"
                    className="text-gray-600 hover:text-cwl-navy"
                  >
                    <DiscordIcon className="h-6 w-6" />
                  </a>
                )}
              </div>
              {discordUrl && !user && (
                <p className="mt-3 text-sm">
                  <Link
                    to="/register"
                    className="text-gray-700 hover:text-cwl-navy"
                  >
                    Sign up for Discord invite
                  </Link>
                </p>
              )}
            </nav>
          )}
        </div>

        <div className="mt-10 border-t border-gray-200 pt-6">
          <p className="text-xs text-gray-500">
            &copy;
            {' '}
            {new Date().getFullYear()}
            {' '}
            Carolina Wiffle League. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
