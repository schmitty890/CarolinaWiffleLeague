// Central API base URL for every fetch/axios/socket call in the app.
// Local development falls back to the local server; production builds set
// REACT_APP_API_BASE (see DEPLOY.md) so the client talks to the live API.
export const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:5001';

export default API_BASE;
