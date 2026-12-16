import { Menu, X } from 'lucide-react';
import { Button, Badge } from '../ui/index.js';
import './Topbar.css';

const statusPresentation = {
  checking: { label: 'Checking API', variant: 'neutral' },
  connected: { label: 'API connected', variant: 'success' },
  unavailable: { label: 'API unavailable', variant: 'danger' },
};

export default function Topbar({
  backendStatus,
  isSidebarOpen,
  menuButtonRef,
  onMenuClick,
  title,
}) {
  const status = statusPresentation[backendStatus] || statusPresentation.checking;

  return (
    <header className="topbar">
      <div className="topbar__heading">
        <Button
          ref={menuButtonRef}
          className="topbar__menu-button"
          variant="ghost"
          leadingIcon={isSidebarOpen ? X : Menu}
          onClick={onMenuClick}
          aria-label={isSidebarOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={isSidebarOpen}
          aria-controls="app-sidebar"
        />
        <p className="topbar__title">{title}</p>
      </div>
      <span className="topbar__status" role="status" aria-live="polite">
        <Badge variant={status.variant}>{status.label}</Badge>
      </span>
    </header>
  );
}
