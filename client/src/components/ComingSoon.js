import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import crest from '../assets/logos/crest.png';

function ComingSoon({ title, subtitle, blurb }) {
  return (
    <div className="bg-cwl-cream min-h-[calc(100vh-12rem)]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <img
          src={crest}
          alt="Carolina Wiffle League"
          className="mx-auto h-32 w-auto opacity-60"
        />
        <span className="mt-6 inline-block text-xs font-bold uppercase tracking-widest text-cwl-red">
          Coming Soon
        </span>
        <h1 className="mt-2 text-4xl font-extrabold text-cwl-navy">{title}</h1>
        {subtitle && (
          <p className="mt-3 text-lg text-gray-700">{subtitle}</p>
        )}
        {blurb && (
          <p className="mt-6 text-gray-600 leading-relaxed">{blurb}</p>
        )}
        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to="/"
            className="inline-block bg-cwl-navy hover:bg-blue-900 text-white font-semibold px-5 py-2.5 rounded-md"
          >
            Back to Home
          </Link>
          <Link
            to="/rules"
            className="inline-block bg-white hover:bg-gray-50 border border-cwl-navy text-cwl-navy font-semibold px-5 py-2.5 rounded-md"
          >
            Read the Rulebook
          </Link>
        </div>
      </div>
    </div>
  );
}

ComingSoon.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  blurb: PropTypes.string,
};

ComingSoon.defaultProps = {
  subtitle: '',
  blurb: '',
};

export default ComingSoon;
