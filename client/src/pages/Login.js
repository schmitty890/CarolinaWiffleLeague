import { useState, useContext } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import crest from '../assets/logos/crest.png';
import { API_BASE } from '../config';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const {
    login, user, loading: authLoading,
  } = useContext(AuthContext);
  const navigate = useNavigate();

  if (authLoading) {
    return <div className="min-h-screen bg-cwl-cream" />;
  }
  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Login failed');
      }

      login(data.user, data.token);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cwl-cream flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-lg shadow-md p-8 sm:p-10">
          <div className="flex flex-col items-center">
            <img
              src={crest}
              alt="Carolina Wiffle League crest"
              className="h-40 w-auto"
            />
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-cwl-navy text-center">
              Sign in
            </h1>
            <p className="mt-2 text-sm text-gray-600 text-center">
              Welcome back to the league.
            </p>
          </div>

          <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
            {error && (
              <div className="rounded-md border border-cwl-red/30 bg-red-50 p-3">
                <p className="text-sm text-cwl-red">{error}</p>
              </div>
            )}

            <label htmlFor="email-address" className="block">
              <span className="block text-sm font-medium text-gray-700 mb-1">
                Email address
              </span>
              <input
                id="email-address"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cwl-navy focus:border-cwl-navy transition"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label htmlFor="password" className="block">
              <span className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </span>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cwl-navy focus:border-cwl-navy transition"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-2.5 px-4 rounded-md text-white font-semibold bg-cwl-navy hover:bg-[#001f45] shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cwl-navy disabled:opacity-60 disabled:cursor-not-allowed transition"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-sm text-center text-gray-600">
            Don&apos;t have an account?
            {' '}
            <Link to="/register" className="font-semibold text-cwl-navy hover:underline">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;
