// Central API base URL for every fetch/axios/socket call in the app.
// Local development falls back to the local server; production builds set
// REACT_APP_API_BASE (see DEPLOY.md) so the client talks to the live API.
export const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:5001';

// Pre-launch mode: visitors see only the interest/signup landing experience
// (home page, interest survey, join-the-league, registration, about, rules);
// the rest of the site redirects home until launch. Admins always see the
// full site plus a banner noting what visitors see. Flip the site live by
// building with REACT_APP_PRELAUNCH=false (see DEPLOY.md).
export const PRELAUNCH = process.env.REACT_APP_PRELAUNCH !== 'false';

export default API_BASE;
