import PropTypes from 'prop-types';

// A standalone checkbox control. Label sits inline to the right of the box.
// For checkboxes grouped with other inputs in a form grid, use as-is; the
// parent is responsible for spacing / grid placement.
function FormCheckbox({
  id, label, hint, checked, onChange, disabled, className,
}) {
  return (
    <label
      htmlFor={id}
      className={`inline-flex items-start gap-2 cursor-pointer ${className}`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="mt-0.5 h-4 w-4 text-cwl-navy focus:ring-cwl-navy border-gray-300 rounded"
      />
      <span className="text-sm text-gray-800">
        {label}
        {hint && (
          <span className="ml-1 text-xs font-normal text-gray-400">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}

FormCheckbox.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.node.isRequired,
  hint: PropTypes.node,
  checked: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  className: PropTypes.string,
};

FormCheckbox.defaultProps = {
  hint: null,
  disabled: false,
  className: '',
};

export default FormCheckbox;
