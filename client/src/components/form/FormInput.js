import PropTypes from 'prop-types';
import FormField from './FormField';
import { inputClass } from './styles';

function FormInput({
  id, label, hint, className,
  type, value, onChange, onBlur,
  required, placeholder, disabled, autoComplete,
  minLength, maxLength, min, max, step,
  inputClassName,
}) {
  return (
    <FormField id={id} label={label} hint={hint} className={className}>
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        required={required}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete={autoComplete}
        minLength={minLength}
        maxLength={maxLength}
        min={min}
        max={max}
        step={step}
        className={`${inputClass} ${inputClassName}`}
      />
    </FormField>
  );
}

FormInput.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.node.isRequired,
  hint: PropTypes.node,
  className: PropTypes.string,
  type: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
  onBlur: PropTypes.func,
  required: PropTypes.bool,
  placeholder: PropTypes.string,
  disabled: PropTypes.bool,
  autoComplete: PropTypes.string,
  minLength: PropTypes.number,
  maxLength: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  min: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  max: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  step: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  inputClassName: PropTypes.string,
};

FormInput.defaultProps = {
  hint: null,
  className: '',
  type: 'text',
  value: '',
  onBlur: undefined,
  required: false,
  placeholder: '',
  disabled: false,
  autoComplete: undefined,
  minLength: undefined,
  maxLength: undefined,
  min: undefined,
  max: undefined,
  step: undefined,
  inputClassName: '',
};

export default FormInput;
