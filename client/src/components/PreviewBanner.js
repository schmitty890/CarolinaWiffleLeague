import PropTypes from 'prop-types';

function PreviewBanner({ message }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-8">
      <div className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex items-center gap-3">
        <span className="inline-block text-xs font-bold uppercase tracking-widest bg-amber-200 text-amber-900 px-2 py-0.5 rounded">
          Preview
        </span>
        <span>{message}</span>
      </div>
    </div>
  );
}

PreviewBanner.propTypes = {
  message: PropTypes.string.isRequired,
};

export default PreviewBanner;
