import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { PRELAUNCH } from '../config';

// Single source of truth for pre-launch gating.
//   prelaunch — the build-time flag (site not publicly launched yet)
//   gated     — true when THIS viewer should only see the landing experience
//   loading   — auth still resolving; don't redirect yet
export default function usePrelaunch() {
  const { isAdmin, loading } = useContext(AuthContext);
  return {
    prelaunch: PRELAUNCH,
    gated: PRELAUNCH && !isAdmin,
    isAdmin,
    loading,
  };
}
