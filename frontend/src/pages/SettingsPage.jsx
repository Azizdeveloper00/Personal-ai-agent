import { Badge } from '../components/ui/index.js';
import PageHeader from './PageHeader.jsx';

const connectionStatus = {
  checking: { label: 'Checking', variant: 'neutral' },
  connected: { label: 'Connected', variant: 'success' },
  unavailable: { label: 'Unavailable', variant: 'danger' },
};

export default function SettingsPage({ apiBaseUrl, backendStatus }) {
  const status = connectionStatus[backendStatus] || connectionStatus.checking;

  return (
    <section className="content-page settings-page" aria-labelledby="settings-title">
      <PageHeader
        id="settings-title"
        title="Settings"
        description="Review agent preferences and service connections."
      />

      <section className="settings-section" aria-labelledby="approval-heading">
        <h2 id="approval-heading">Autonomy &amp; Approval</h2>
        <p className="settings-section__description">
          Read-only tools run automatically. Changes to tasks, notes, or saved
          memory wait for your approval in Chat or Activity.
        </p>
        <div className="settings-section__content settings-approval">
          <Badge variant="success">Approval required for changes</Badge>
        </div>
      </section>

      <section className="settings-section" aria-labelledby="preferences-heading">
        <h2 id="preferences-heading">Agent Preferences</h2>
        <p className="settings-section__description">
          Preference controls are not available yet. No agent behavior can be
          changed or saved from this page.
        </p>
      </section>

      <section className="settings-section" aria-labelledby="legal-heading">
        <h2 id="legal-heading">Privacy &amp; Terms</h2>
        <p className="settings-section__description">
          Review what information the application stores and how its configured AI services are used.
        </p>
        <div className="settings-section__links">
          <a href="#privacy">Privacy Policy</a>
          <a href="#terms">Terms &amp; Conditions</a>
        </div>
      </section>

      <section className="settings-section" aria-labelledby="connection-heading">
        <h2 id="connection-heading">Connection Status</h2>
        <p className="settings-section__description">
          Backend and database status come from the health endpoint; Gemini credentials are not checked.
          Tasks, notes, memories, activity, approvals, and conversations are stored in MongoDB.
        </p>
        <div className="settings-section__content">
          <div className="settings-row">
            <span className="settings-row__label">Backend API</span>
            <span className="settings-row__value">
              <Badge variant={status.variant}>{status.label}</Badge>
            </span>
          </div>
          <div className="settings-row">
            <span className="settings-row__label">API base URL</span>
            <span className="settings-row__value">
              <code>{apiBaseUrl}</code>
            </span>
          </div>
        </div>
      </section>
    </section>
  );
}
