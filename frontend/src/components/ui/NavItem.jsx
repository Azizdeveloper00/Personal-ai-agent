import Icon from './Icon.jsx';
import './NavItem.css';

export default function NavItem({
  active = false,
  count,
  countLabel = 'items',
  href,
  icon,
  label,
  onClick,
}) {
  const hasCount = count !== undefined && count !== null;

  return (
    <a
      className={`nav-item${active ? ' nav-item--active' : ''}`}
      href={href}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
    >
      {icon && <Icon className="nav-item__icon" icon={icon} />}
      <span className="nav-item__label">{label}</span>
      {hasCount && (
        <>
          <span className="nav-item__count" aria-hidden="true">
            {count}
          </span>
          <span className="sr-only">, {count} {countLabel}</span>
        </>
      )}
    </a>
  );
}
