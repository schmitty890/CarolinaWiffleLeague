import './App.css';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ChromeLayout from './components/ChromeLayout';
import ScrollToTop from './components/ScrollToTop';
import RequireAdmin from './components/RequireAdmin';
import RequireGameAccess from './components/RequireGameAccess';
import AdminLayout from './components/admin/AdminLayout';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Rulebook from './pages/Rulebook';
import About from './pages/About';
import Terms from './pages/Terms';
import Schedule from './pages/Schedule';
import Standings from './pages/Standings';
import Stats from './pages/Stats';
import Teams from './pages/Teams';
import TeamDetail from './pages/TeamDetail';
import Players from './pages/Players';
import PlayerProfile from './pages/PlayerProfile';
import CreateTeam from './pages/CreateTeam';
import Profile from './pages/Profile';
import MyTeam from './pages/MyTeam';
import News from './pages/News';
import NewsDetail from './pages/NewsDetail';
import Polls from './pages/Polls';
import GameDetail from './pages/GameDetail';
import JoinTeam from './pages/JoinTeam';
import JoinTheLeague from './pages/JoinTheLeague';
import Interest from './pages/Interest';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminPlayers from './pages/admin/AdminPlayers';
import AdminLeagues from './pages/admin/AdminLeagues';
import AdminSeasons from './pages/admin/AdminSeasons';
import AdminTeams from './pages/admin/AdminTeams';
import AdminGames from './pages/admin/AdminGames';
import AdminNews from './pages/admin/AdminNews';
import AdminPolls from './pages/admin/AdminPolls';
import AdminSpotlights from './pages/admin/AdminSpotlights';
import AdminDraft from './pages/admin/AdminDraft';
import AdminInterest from './pages/admin/AdminInterest';
import ScorekeepPage from './pages/scorekeep/ScorekeepPage';

function App() {
  return (
    <Router>
      <AuthProvider>
        <ScrollToTop />
        <div className="App">
          <Routes>
            {/* Routes wrapped in the standard chrome (Navbar + Footer) */}
            <Route element={<ChromeLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/rules" element={<Rulebook />} />
              <Route path="/about" element={<About />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/schedule" element={<Schedule />} />
              <Route path="/games/:id" element={<GameDetail />} />
              <Route path="/join/:slug" element={<JoinTeam />} />
              <Route path="/join-the-league" element={<JoinTheLeague />} />
              <Route path="/interest" element={<Interest />} />
              <Route path="/standings" element={<Standings />} />
              <Route path="/stats" element={<Stats />} />
              <Route path="/teams" element={<Teams />} />
              <Route path="/teams/:slug" element={<TeamDetail />} />
              <Route path="/players" element={<Players />} />
              <Route path="/players/:id" element={<PlayerProfile />} />
              <Route path="/create-team" element={<CreateTeam />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/my-team" element={<MyTeam />} />
              <Route path="/news" element={<News />} />
              <Route path="/news/:id" element={<NewsDetail />} />
              <Route path="/polls" element={<Polls />} />
              <Route
                path="/admin"
                element={(
                  <RequireAdmin>
                    <AdminLayout />
                  </RequireAdmin>
                )}
              >
                <Route index element={<AdminDashboard />} />
                <Route path="players" element={<AdminPlayers />} />
                <Route path="leagues" element={<AdminLeagues />} />
                <Route path="seasons" element={<AdminSeasons />} />
                <Route path="teams" element={<AdminTeams />} />
                <Route path="games" element={<AdminGames />} />
                <Route path="news" element={<AdminNews />} />
                <Route path="polls" element={<AdminPolls />} />
                <Route path="spotlights" element={<AdminSpotlights />} />
                <Route path="draft" element={<AdminDraft />} />
                <Route path="interest" element={<AdminInterest />} />
              </Route>
            </Route>

            {/* Chromeless full-screen route — phone-first scorekeeping
                Captains of either team in the game can access; admin always. */}
            <Route
              path="/admin/games/:id/score"
              element={(
                <RequireGameAccess>
                  <ScorekeepPage />
                </RequireGameAccess>
              )}
            />
          </Routes>
        </div>
      </AuthProvider>
    </Router>
  );
}

export default App;
