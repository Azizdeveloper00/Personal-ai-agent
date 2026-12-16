import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { Badge, Button, EmptyState } from '../components/ui/index.js';
import {
  approveAction,
  getActivity,
  rejectAction,
} from '../services/api.js';
import FilterTabs from './FilterTabs.jsx';
import PageHeader from './PageHeader.jsx';

const filters = ['All', 'Succeeded', 'Failed', 'Pending Approval', 'Rejected'];
const filterStatuses = {
  All: undefined,
  Succeeded: 'succeeded',
  Failed: 'failed',
  'Pending Approval': 'pending_approval',
  Rejected: 'rejected',
};
const activityStatuses = {
  pending_approval: { label: 'Pending approval', variant: 'warning' },
  succeeded: { label: 'Succeeded', variant: 'success' },
  failed: { label: 'Failed', variant: 'danger' },
  rejected: { label: 'Rejected', variant: 'neutral' },
};

function formatToolName(name) {
  return name.replaceAll('_', ' ');
}

function formatTimestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function ActivityPage() {
  const [filter, setFilter] = useState('All');
  const [entries, setEntries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [resolvingApprovalId, setResolvingApprovalId] = useState(null);
  const status = filterStatuses[filter];

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMessage('');
    getActivity(status)
      .then((result) => {
        if (active) setEntries(result);
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [status]);

  async function resolveApproval(id, decision) {
    setResolvingApprovalId(id);
    setErrorMessage('');
    try {
      const result = decision === 'approve'
        ? await approveAction(id)
        : await rejectAction(id);
      const { approval } = result;
      const resolvedStatus = approval.status === 'approved' ? 'succeeded' : approval.status;
      setEntries((current) => (
        filter === 'Pending Approval'
          ? current.filter((entry) => entry.approvalId !== id)
          : current.map((entry) => (
            entry.approvalId === id
              ? {
                ...entry,
                status: resolvedStatus,
                resultSummary: approval.resultSummary,
                timestamp: approval.resolvedAt,
              }
              : entry
          ))
      ));
      window.dispatchEvent(new Event('approvals-updated'));
    } catch (error) {
      setErrorMessage(error.message || 'The approval could not be resolved. Try again.');
    } finally {
      setResolvingApprovalId(null);
    }
  }

  return (
    <section className="content-page" aria-labelledby="activity-title">
      <PageHeader
        id="activity-title"
        title="Activity"
        description="Review tool activity and resolve actions awaiting your approval."
      />
      <div className="page-toolbar">
        <FilterTabs
          label="Filter activity"
          options={filters}
          value={filter}
          onChange={setFilter}
        />
      </div>
      <p className="page-note">Activity is stored in MongoDB and persists across backend restarts.</p>
      {errorMessage && <p className="collection-feedback collection-feedback--error" role="alert">{errorMessage}</p>}
      {isLoading ? (
        <p className="collection-feedback" role="status">Loading activity...</p>
      ) : entries.length ? (
        <div className="collection-list activity-list" aria-live="polite">
          {entries.map((entry) => (
            <article className="collection-item activity-item" key={entry.id}>
              <div className="collection-item__main">
                <div className="activity-item__heading">
                  <h2>{formatToolName(entry.toolName)}</h2>
                  <Badge variant={activityStatuses[entry.status]?.variant ?? 'neutral'}>
                    {activityStatuses[entry.status]?.label ?? entry.status}
                  </Badge>
                </div>
                <p className="collection-item__description">{entry.resultSummary}</p>
                <time className="activity-item__time" dateTime={entry.timestamp}>
                  {formatTimestamp(entry.timestamp)}
                </time>
                {entry.status === 'pending_approval' && entry.approvalId && (
                  <div className="activity-item__actions">
                    <Button
                      size="sm"
                      loading={resolvingApprovalId === entry.approvalId}
                      disabled={resolvingApprovalId !== null}
                      onClick={() => resolveApproval(entry.approvalId, 'approve')}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={resolvingApprovalId !== null}
                      onClick={() => resolveApproval(entry.approvalId, 'reject')}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="collection-empty">
          <EmptyState
            icon={Activity}
            title={filter === 'All' ? 'No activity recorded' : `No ${filter.toLowerCase()} activity`}
            description={filter === 'Pending Approval'
              ? 'Actions that need your decision will appear here.'
              : 'Tool activity will appear here after an action is recorded.'}
          />
        </div>
      )}
    </section>
  );
}
