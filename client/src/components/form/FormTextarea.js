import PropTypes from 'prop-types';
import FormField from './FormField';
import { inputClass } from './styles';

function FormTextarea({
  id, label, hint, className,
  value, onChange, required, placeholder, disabled, rows,
  maxLength,
}) {
  return (
    <FormField id={id} label={label} hint={hint} className={className}>
      <textarea
        id={id}
        value={value}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
        disabled={disabled}
        rows={rows}
        maxLength={maxLength}
        className={inputClass}
      />
    </FormField>
  );
}

FormTextarea.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.node.isRequired,
  hint: PropTypes.node,
  className: PropTypes.string,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  required: PropTypes.bool,
  placeholder: PropTypes.string,
  disabled: PropTypes.bool,
  rows: PropTypes.number,
  maxLength: PropTypes.number,
};

FormTextarea.defaultProps = {
  hint: null,
  className: '',
  value: '',
  required: false,
  placeholder: '',
  disabled: false,
  rows: 4,
  maxLength: undefined,
};

export default FormTextarea;
