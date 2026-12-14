import { useContext, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import usePrelaunch from '../hooks/usePrelaunch';
import logo from '../assets/logos/crest.png';

const fullNavItems = [
  { label: 'Home', to: '/', end: true },
  { label: 'About', to: '/about' },
  { label: 'Schedule', to: '/schedule' },
  { label: 'Standings', to: '/standings' },
  { label: 'Stats', to: '/stats' },
  { label: 'Teams', to: '/teams' },
  { label: 'Players', to: '/players' },
  { label: 'News', to: '/news' },
  { label: 'Rules', to: '/rules' },
];

// Pre-launch visitors only see the intro surfaces.
const prelaunchNavItems = [
  { label: 'Home', to: '/', end: true },
  { label: 'Join the league', to: '/join-the-league' },
  { label: 'Would you play?', to: '/interest' },
  { label: 'About', to: '/about' },
  { label: 'Rules', to: '/rules' },
];

const desktopLinkClass = ({ isActive }) => `px-3 py-2 rounded-md text-sm font-medium transition ${
  isActive
    ? 'text-cwl-navy bg-gray-100'
    : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
}`;

const mobileLinkClass = ({ isActive }) => `block px-3 py-2 rounded-md text-base font-medium ${
  isActive
    ? 'text-cwl-navy bg-gray-100'
    : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
}`;

function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user, logout, isAdmin } = useContext(AuthContext);
  const { gated } = usePrelaunch();
  const navigate = useNavigate();

  const navItems = gated ? prelaunchNavItems : fullNavItems;

  // Smart "Team" link — shown to logged-in users only. Captains and rostered
  // players go to /my-team (the smart-redirect routes them); free agents
  // skip straight to the team browser (or, pre-launch, the invite page).
  let teamLink = null;
  if (user) {
    teamLink = user.currentTeam
      ? { label: 'My Team', to: '/my-team' }
      : { label: 'Find a team', to: gated ? '/join-the-league' : '/teams' };
  }

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMobileMenuOpen(false);
  };

  const closeMobile = () => setIsMobileMenuOpen(false);

  return (
    <nav className="bg-white shadow-lg sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-40">
          <div className="flex items-center">
            <Link to="/" className="flex-shrink-0 flex items-center" onClick={closeMobile}>
              <img
                className="h-36 w-auto"
                src={logo}
                alt="Carolina Wiffle League"
              />
            </Link>

            <div className="hidden lg:ml-8 lg:flex lg:space-x-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={desktopLinkClass}
                >
                  {item.label}
                </NavLink>
              ))}
              {teamLink && (
                <NavLink to={teamLink.to} className={desktopLinkClass}>
                  {teamLink.label}
                </NavLink>
              )}
              {isAdmin && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) => `px-3 py-2 rounded-md text-sm font-semibold transition ${
                    isActive
                      ? 'text-white bg-cwl-red'
                      : 'text-cwl-red hover:bg-gray-100'
                  }`}
                >
                  Admin
                </NavLink>
              )}
            </div>
          </div>

          <div className="hidden lg:flex lg:items-center lg:space-x-3">
            {user ? (
              <>
                <Link
                  to="/profile"
                  className="text-gray-700 hover:text-cwl-navy px-2 py-2 text-sm font-medium truncate max-w-[160px]"
                >
                  {user.name || user.email}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-medium"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-gray-700 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="bg-cwl-red hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm font-medium"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center lg:hidden">
            <button
              type="button"
              aria-label="Toggle menu"
              className="inline-flex items-center justify-center p-2 rounded-md text-gray-700 hover:text-gray-900 hover:bg-gray-100 focus:outline-none"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? (
                <svg className="h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="h-6 w-6" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="lg:hidden border-t border-gray-200">
            <div className="px-2 pt-2 pb-3 space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={closeMobile}
                  className={mobileLinkClass}
                >
                  {item.label}
                </NavLink>
              ))}
              {teamLink && (
                <NavLink
                  to={teamLink.to}
                  onClick={closeMobile}
                  className={mobileLinkClass}
                >
                  {teamLink.label}
                </NavLink>
              )}
              {isAdmin && (
                <NavLink
                  to="/admin"
                  onClick={closeMobile}
                  className={({ isActive }) => `block px-3 py-2 rounded-md text-base font-semibold ${
                    isActive
                      ? 'text-white bg-cwl-red'
                      : 'text-cwl-red hover:bg-gray-100'
                  }`}
                >
                  Admin
                </NavLink>
              )}

              <div className="border-t border-gray-200 pt-2 mt-2">
                {user ? (
                  <>
                    <Link
                      to="/profile"
                      onClick={closeMobile}
                      className="block px-3 py-2 text-gray-700 hover:bg-gray-100 text-base font-medium"
                    >
                      {user.name || user.email}
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="block w-full text-left bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-md text-base font-medium"
                    >
                      Sign Out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={closeMobile}
                      className="block text-gray-700 hover:bg-gray-100 hover:text-gray-900 px-3 py-2 rounded-md text-base font-medium"
                    >
                      Login
                    </Link>
                    <Link
                      to="/register"
                      onClick={closeMobile}
                      className="block bg-cwl-red hover:bg-red-700 text-white px-3 py-2 rounded-md text-base font-medium mt-1"
                    >
                      Sign Up
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
