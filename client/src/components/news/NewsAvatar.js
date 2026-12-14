import PropTypes from 'prop-types';
import crest from '../../assets/logos/crest.png';

import { API_BASE } from '../../config';

const SIZES = {
  xs: 'h-6 w-6 text-[9px]',
  sm: 'h-10 w-10 text-xs',
  md: 'h-16 w-16 text-sm',
  lg: 'h-20 w-20 text-base',
};

function NewsAvatar({ team, size, bare }) {
  const sizeClass = SIZES[size] || SIZES.md;

  if (team?.logoUrl) {
    const src = team.logoUrl.startsWith('http')
      ? team.logoUrl
      : `${API_BASE}${team.logoUrl}`;
    const framing = bare
      ? 'object-contain shrink-0'
      : 'rounded-full object-contain bg-white border border-gray-200 shrink-0';
    return (
      <img
        src={src}
        alt={`${team.name} logo`}
        className={`${sizeClass} ${framing}`}
      />
    );
  }

  if (team) {
    return (
      <div
        className={`${sizeClass} rounded-full flex items-center justify-center font-bold font-mono text-white select-none shrink-0`}
        style={{ backgroundColor: team.primaryColor || '#002D62' }}
        aria-label={`${team.name} logo`}
      >
        {team.abbreviation}
      </div>
    );
  }

  const crestFraming = bare
    ? 'object-contain shrink-0'
    : 'rounded-full object-contain bg-cwl-navy border border-gray-200 shrink-0';
  return (
    <img
      src={crest}
      alt="Carolina Wiffle League"
      className={`${sizeClass} ${crestFraming}`}
    />
  );
}

NewsAvatar.propTypes = {
  team: PropTypes.shape({
    name: PropTypes.string,
    abbreviation: PropTypes.string,
    logoUrl: PropTypes.string,
    primaryColor: PropTypes.string,
  }),
  size: PropTypes.oneOf(['xs', 'sm', 'md', 'lg']),
  bare: PropTypes.bool,
};

NewsAvatar.defaultProps = {
  team: null,
  size: 'md',
  bare: false,
};

export default NewsAvatar;
