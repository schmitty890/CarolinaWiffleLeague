import PropTypes from 'prop-types';
import { labelClass, hintClass } from './styles';

// Wraps a form control in a properly-associated label with optional hint text.
// The child is cloned to receive `id`. Used internally by FormInput, FormSelect,
// FormTextarea; can also be composed directly for custom controls.
function FormField({
  id, label, hint, children, className,
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
        {hint && <span className={hintClass}>{hint}</span>}
      </label>
      {children}
    </div>
  );
}

FormField.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.node.isRequired,
  hint: PropTypes.node,
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
};

FormField.defaultProps = {
  hint: null,
  className: '',
};

export default FormField;
