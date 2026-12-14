import PropTypes from 'prop-types';

function Base({ filled, className }) {
  return (
    <span
      className={`absolute h-2.5 w-2.5 rotate-45 border ${
        filled ? 'bg-cwl-navy border-cwl-navy' : 'bg-transparent border-gray-400'
      } ${className}`}
    />
  );
}

Base.propTypes = {
  filled: PropTypes.bool.isRequired,
  className: PropTypes.string.isRequired,
};

function BasesDiamond({ first, second, third }) {
  return (
    <span
      className="relative inline-block h-6 w-7"
      aria-label={`Runners on: ${[first && '1st', second && '2nd', third && '3rd'].filter(Boolean).join(', ') || 'none'}`}
    >
      <Base filled={second} className="left-1/2 -translate-x-1/2 top-0" />
      <Base filled={third} className="left-0 top-1/2 -translate-y-1/2" />
      <Base filled={first} className="right-0 top-1/2 -translate-y-1/2" />
    </span>
  );
}

BasesDiamond.propTypes = {
  first: PropTypes.bool,
  second: PropTypes.bool,
  third: PropTypes.bool,
};

BasesDiamond.defaultProps = {
  first: false,
  second: false,
  third: false,
};

export default BasesDiamond;
