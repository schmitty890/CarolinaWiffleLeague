import { Navigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import usePrelaunch from '../hooks/usePrelaunch';

// Wraps routes that stay hidden until launch. During pre-launch, visitors
// are sent to the landing page; admins pass through to preview everything.
function PrelaunchGate({ children }) {
  const { gated, prelaunch, loading } = usePrelaunch();
  if (!prelaunch) return children;
  if (loading) return null; // auth still resolving — avoid a redirect flash
  if (gated) return <Navigate to="/" replace />;
  return children;
}

PrelaunchGate.propTypes = {
  children: PropTypes.node.isRequired,
};

export default PrelaunchGate;
