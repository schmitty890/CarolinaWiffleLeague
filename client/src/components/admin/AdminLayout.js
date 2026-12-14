import { NavLink, Outlet } from 'react-router-dom';

const sections = [
  {
    label: 'Dashboard', to: '/admin', end: true, active: true,
  },
  { label: 'Players', to: '/admin/players', active: true },
  { label: 'Leagues', to: '/admin/leagues', active: true },
  { label: 'Seasons', to: '/admin/seasons', active: true },
  { label: 'Teams', to: '/admin/teams', active: true },
  { label: 'Draft board', to: '/admin/draft', active: true },
  { label: 'Interest survey', to: '/admin/interest', active: true },
  { label: 'Games', to: '/admin/games', active: true },
  { label: 'News', to: '/admin/news', active: true },
  { label: 'Polls', to: '/admin/polls', active: true },
  { label: 'Spotlight', to: '/admin/spotlights', active: true },
];

function AdminLayout() {
  return (
    <div className="min-h-[calc(100vh-6rem)] bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:grid lg:grid-cols-[220px_1fr] lg:gap-8">
        <aside className="mb-6 lg:mb-0">
          <div className="bg-white border border-gray-200 rounded-lg p-4 sticky top-28">
            <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">
              Commissioner
            </p>
            <nav className="flex flex-col space-y-1">
              {sections.map((s) => (s.active ? (
                <NavLink
                  key={s.label}
                  to={s.to}
                  end={s.end}
                  className={({ isActive }) => `px-3 py-2 rounded-md text-sm font-medium ${
                    isActive
                      ? 'bg-cwl-navy text-white'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {s.label}
                </NavLink>
              ) : (
                <span
                  key={s.label}
                  className="px-3 py-2 rounded-md text-sm font-medium text-gray-400 cursor-not-allowed"
                  title="Coming soon"
                >
                  {s.label}
                  {' '}
                  <span className="text-[10px] uppercase tracking-wider ml-1">
                    soon
                  </span>
                </span>
              )))}
            </nav>
          </div>
        </aside>
        <main className="bg-white border border-gray-200 rounded-lg p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
