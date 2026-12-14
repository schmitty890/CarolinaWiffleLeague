import PropTypes from 'prop-types';
import FormField from './FormField';
import { inputClass } from './styles';

function FormSelect({
  id, label, hint, className,
  value, onChange, required, disabled, children,
}) {
  return (
    <FormField id={id} label={label} hint={hint} className={className}>
      <select
        id={id}
        value={value}
        onChange={onChange}
        required={required}
        disabled={disabled}
        className={inputClass}
      >
        {children}
      </select>
    </FormField>
  );
}

FormSelect.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.node.isRequired,
  hint: PropTypes.node,
  className: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  required: PropTypes.bool,
  disabled: PropTypes.bool,
  children: PropTypes.node.isRequired,
};

FormSelect.defaultProps = {
  hint: null,
  className: '',
  value: '',
  required: false,
  disabled: false,
};

export default FormSelect;
