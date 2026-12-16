import './Badge.css';

const variants = ['neutral', 'accent', 'success', 'warning', 'danger'];

export default function Badge({ children, className = '', variant = 'neutral' }) {
  const safeVariant = variants.includes(variant) ? variant : 'neutral';

  return (
    <span className={`badge badge--${safeVariant}${className ? ` ${className}` : ''}`}>
      <span className="badge__dot" aria-hidden="true" />
      {children}
    </span>
  );
}
