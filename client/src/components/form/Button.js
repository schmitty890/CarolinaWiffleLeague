import PropTypes from 'prop-types';

const VARIANT_CLASSES = {
  primary: 'bg-cwl-navy hover:bg-[#001f45] text-white focus:ring-cwl-navy',
  accent: 'bg-cwl-red hover:bg-red-700 text-white focus:ring-cwl-red',
  secondary: 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 focus:ring-gray-400',
};

const SIZE_CLASSES = {
  md: 'px-4 py-2 text-sm',
  sm: 'px-3 py-1.5 text-xs',
};

function Button({
  variant, size, type, disabled, onClick, title, className, children,
}) {
  const base = 'inline-flex items-center justify-center font-semibold rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition whitespace-nowrap';
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  return (
    <button
      // eslint-disable-next-line react/button-has-type
      type={type}
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={`${base} ${variantClass} ${sizeClass} ${className}`}
    >
      {children}
    </button>
  );
}

Button.propTypes = {
  variant: PropTypes.oneOf(['primary', 'accent', 'secondary']),
  size: PropTypes.oneOf(['md', 'sm']),
  type: PropTypes.oneOf(['button', 'submit', 'reset']),
  disabled: PropTypes.bool,
  onClick: PropTypes.func,
  title: PropTypes.string,
  className: PropTypes.string,
  children: PropTypes.node.isRequired,
};

Button.defaultProps = {
  variant: 'primary',
  size: 'md',
  type: 'button',
  disabled: false,
  onClick: undefined,
  title: '',
  className: '',
};

export default Button;
