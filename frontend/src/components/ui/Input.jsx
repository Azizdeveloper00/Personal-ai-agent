import { forwardRef, useId } from 'react';
import './Input.css';

const Input = forwardRef(function Input(
  {
    as = 'input',
    className = '',
    disabled = false,
    error,
    helperText,
    id,
    label,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const Field = as === 'textarea' ? 'textarea' : 'input';
  const descriptionIds = [
    props['aria-describedby'],
    helperText && `${fieldId}-help`,
    error && `${fieldId}-error`,
  ].filter(Boolean);

  return (
    <div className="field">
      {label && (
        <label className="field__label" htmlFor={fieldId}>
          {label}
        </label>
      )}
      <Field
        {...props}
        ref={ref}
        id={fieldId}
        className={`field__control${as === 'textarea' ? ' field__control--textarea' : ''}${error ? ' field__control--error' : ''}${className ? ` ${className}` : ''}`}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={descriptionIds.length ? descriptionIds.join(' ') : undefined}
      />
      {helperText && (
        <span className="field__message" id={`${fieldId}-help`}>
          {helperText}
        </span>
      )}
      {error && (
        <span className="field__message field__message--error" id={`${fieldId}-error`}>
          {error}
        </span>
      )}
    </div>
  );
});

const Textarea = forwardRef(function Textarea(props, ref) {
  return <Input {...props} as="textarea" ref={ref} />;
});

Input.displayName = 'Input';
Textarea.displayName = 'Textarea';

export { Textarea };
export default Input;
