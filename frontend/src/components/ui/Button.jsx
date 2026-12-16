import { forwardRef } from 'react';
import { LoaderCircle } from 'lucide-react';
import Icon from './Icon.jsx';
import './Button.css';

const variants = ['primary', 'secondary', 'ghost', 'danger'];
const sizes = ['sm', 'md', 'lg'];

const Button = forwardRef(function Button(
  {
    children,
    className = '',
    disabled = false,
    leadingIcon,
    loading = false,
    size = 'md',
    trailingIcon,
    type = 'button',
    variant = 'primary',
    ...props
  },
  ref,
) {
  const isDisabled = disabled || loading;
  const safeVariant = variants.includes(variant) ? variant : 'primary';
  const safeSize = sizes.includes(size) ? size : 'md';

  return (
    <button
      {...props}
      ref={ref}
      className={`button button--${safeVariant} button--${safeSize}${className ? ` ${className}` : ''}`}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
    >
      {loading ? (
        <Icon className="button__spinner" icon={LoaderCircle} />
      ) : (
        leadingIcon && <Icon className="button__icon" icon={leadingIcon} />
      )}
      <span>{children}</span>
      {!loading && trailingIcon && <Icon className="button__icon" icon={trailingIcon} />}
    </button>
  );
});

Button.displayName = 'Button';

export default Button;
