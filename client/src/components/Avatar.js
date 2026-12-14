import PropTypes from 'prop-types';

import { API_BASE } from '../config';

const SIZES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-12 w-12 text-base',
  lg: 'h-20 w-20 text-2xl',
  xl: 'h-32 w-32 text-4xl',
};

function initialsFor(user) {
  const first = (user.firstName || '').trim();
  const last = (user.lastName || '').trim();
  const combined = (first.charAt(0) + last.charAt(0)).toUpperCase();
  if (combined) return combined;
  const displayOrName = (user.displayName || user.name || '').trim();
  if (displayOrName) return displayOrName.charAt(0).toUpperCase();
  return (user.email || '?').charAt(0).toUpperCase();
}

function Avatar({ user, size }) {
  const sizeClass = SIZES[size] || SIZES.md;
  const bg = user?.currentTeam?.primaryColor || '#6b7280';

  if (user?.avatarUrl) {
    const src = user.avatarUrl.startsWith('http')
      ? user.avatarUrl
      : `${API_BASE}${user.avatarUrl}`;
    return (
      <img
        src={src}
        alt={user.name ? `${user.name} profile` : 'Profile'}
        className={`${sizeClass} rounded-full object-cover border border-gray-200 bg-gray-100`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full flex items-center justify-center font-bold text-white select-none`}
      style={{ backgroundColor: bg }}
      aria-label={user?.name ? `${user.name} profile` : 'Profile'}
    >
      {initialsFor(user || {})}
    </div>
  );
}

Avatar.propTypes = {
  user: PropTypes.shape({
    name: PropTypes.string,
    firstName: PropTypes.string,
    lastName: PropTypes.string,
    displayName: PropTypes.string,
    email: PropTypes.string,
    avatarUrl: PropTypes.string,
    currentTeam: PropTypes.shape({
      primaryColor: PropTypes.string,
    }),
  }),
  size: PropTypes.oneOf(['sm', 'md', 'lg', 'xl']),
};

Avatar.defaultProps = {
  user: null,
  size: 'md',
};

export default Avatar;
