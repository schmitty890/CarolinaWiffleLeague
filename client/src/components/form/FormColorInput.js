import PropTypes from 'prop-types';
import FormField from './FormField';

// Pair of color picker + hex-text input that stay in sync. onChange receives
// the hex string value (not a native event) so parent state is easy to wire.
function FormColorInput({
  id, label, hint, className,
  value, onChange, disabled,
}) {
  const handlePicker = (e) => onChange(e.target.value);
  const handleText = (e) => onChange(e.target.value);

  return (
    <FormField id={id} label={label} hint={hint} className={className}>
      <div className="flex gap-2 items-center">
        <input
          id={id}
          type="color"
          value={value}
          onChange={handlePicker}
          disabled={disabled}
          className="h-10 w-16 border border-gray-300 rounded-md cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        />
        <input
          type="text"
          aria-label={`${typeof label === 'string' ? label : 'Color'} hex value`}
          value={value}
          onChange={handleText}
          disabled={disabled}
          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-md font-mono text-sm focus:outline-none focus:ring-2 focus:ring-cwl-navy focus:border-cwl-navy transition disabled:opacity-60"
        />
      </div>
    </FormField>
  );
}

FormColorInput.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.node.isRequired,
  hint: PropTypes.node,
  className: PropTypes.string,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};

FormColorInput.defaultProps = {
  hint: null,
  className: '',
  disabled: false,
};

export default FormColorInput;
