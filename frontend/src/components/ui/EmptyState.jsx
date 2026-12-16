import { Inbox } from 'lucide-react';
import { useId } from 'react';
import Icon from './Icon.jsx';
import './EmptyState.css';

export default function EmptyState({
  action,
  description,
  icon = Inbox,
  title,
}) {
  const titleId = useId();

  return (
    <section className="empty-state" aria-labelledby={titleId}>
      <span className="empty-state__icon">
        <Icon icon={icon} size={20} />
      </span>
      <h3 className="empty-state__title" id={titleId}>
        {title}
      </h3>
      {description && <p className="empty-state__description">{description}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </section>
  );
}
