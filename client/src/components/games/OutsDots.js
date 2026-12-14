import PropTypes from 'prop-types';

function OutsDots({ outs }) {
  const safe = Math.max(0, Math.min(2, outs ?? 0));
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`${safe} ${safe === 1 ? 'out' : 'outs'}`}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`h-1.5 w-1.5 rounded-full border ${
            i < safe ? 'bg-gray-700 border-gray-700' : 'bg-transparent border-gray-400'
          }`}
        />
      ))}
    </span>
  );
}

OutsDots.propTypes = {
  outs: PropTypes.number,
};

OutsDots.defaultProps = {
  outs: 0,
};

export default OutsDots;
