import { useEffect, useRef, useState } from 'react';
import { getApprovals, getConversations, getHealth } from '../../services/api.js';
import ActivityPage from '../../pages/ActivityPage.jsx';
import ChatPage from '../../pages/ChatPage.jsx';
import MemoryPage from '../../pages/MemoryPage.jsx';
import NotesPage from '../../pages/NotesPage.jsx';
import PrivacyPolicyPage from '../../pages/PrivacyPolicyPage.jsx';
import SettingsPage from '../../pages/SettingsPage.jsx';
import TermsPage from '../../pages/TermsPage.jsx';
import TasksPage from '../../pages/TasksPage.jsx';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import './AppShell.css';

const viewTitles = {
  chat: 'Chat',
  tasks: 'Tasks',
  notes: 'Notes',
  memory: 'Memory',
  activity: 'Activity',
  settings: 'Settings',
  privacy: 'Privacy Policy',
  terms: 'Terms & Conditions',
};

function getViewFromLocation() {
  const view = window.location.hash.slice(1);
  return Object.hasOwn(viewTitles, view) ? view : 'chat';
}

export default function AppShell() {
  const [activeView, setActiveView] = useState(getViewFromLocation);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [chatSessionKey, setChatSessionKey] = useState(0);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [conversationStatus, setConversationStatus] = useState('loading');
  const [backendStatus, setBackendStatus] = useState('checking');
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [pendingApprovalStatus, setPendingApprovalStatus] = useState('loading');
  const sidebarRef = useRef(null);
  const closeButtonRef = useRef(null);
  const menuButtonRef = useRef(null);
  const sidebarWasOpen = useRef(false);

  useEffect(() => {
    let active = true;

    getHealth()
      .then(() => {
        if (active) setBackendStatus('connected');
      })
      .catch(() => {
        if (active) setBackendStatus('unavailable');
      });

    getConversations()
      .then((items) => {
        if (active) {
          setConversations(items);
          setConversationStatus('ready');
        }
      })
      .catch(() => {
        if (active) setConversationStatus('error');
      });

    function refreshPendingApprovals() {
      getApprovals('pending')
        .then((approvals) => {
          if (active) {
            setPendingApprovalCount(approvals.length);
            setPendingApprovalStatus('ready');
          }
        })
        .catch(() => {
          if (active) setPendingApprovalStatus('error');
        });
    }

    refreshPendingApprovals();
    window.addEventListener('approvals-updated', refreshPendingApprovals);

    return () => {
      active = false;
      window.removeEventListener('approvals-updated', refreshPendingApprovals);
    };
  }, []);

  useEffect(() => {
    const handleLocationChange = () => setActiveView(getViewFromLocation());
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  useEffect(() => {
    if (isSidebarOpen) {
      closeButtonRef.current?.focus();
    } else if (sidebarWasOpen.current) {
      menuButtonRef.current?.focus();
    }

    sidebarWasOpen.current = isSidebarOpen;
  }, [isSidebarOpen]);

  useEffect(() => {
    if (!isSidebarOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleDrawerKeyDown(event) {
      if (event.key === 'Escape') {
        setIsSidebarOpen(false);
        return;
      }

      if (event.key !== 'Tab' || !sidebarRef.current) return;

      const focusableItems = Array.from(
        sidebarRef.current.querySelectorAll('a[href], button:not(:disabled)'),
      );
      const firstItem = focusableItems[0];
      const lastItem = focusableItems[focusableItems.length - 1];

      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem?.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem?.focus();
      }
    }

    window.addEventListener('keydown', handleDrawerKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleDrawerKeyDown);
    };
  }, [isSidebarOpen]);

  function navigateTo(view) {
    if (!Object.hasOwn(viewTitles, view)) return;

    if (view !== activeView) {
      window.history.pushState(null, '', `#${view}`);
      setActiveView(view);
    }

    setIsSidebarOpen(false);
  }

  function startNewChat() {
    setActiveConversationId(null);
    setChatSessionKey((key) => key + 1);
    navigateTo('chat');
  }

  function selectConversation(id) {
    setActiveConversationId(id);
    navigateTo('chat');
  }

  function updateConversation(conversation) {
    const summary = {
      id: conversation.id,
      title: conversation.title,
      pinned: conversation.pinned ?? false,
      updatedAt: conversation.updatedAt,
    };

    setConversations((current) => [
      ...current.filter((item) => item.id !== summary.id),
      summary,
    ].sort((a, b) => (
      Number(b.pinned) - Number(a.pinned)
      || Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
    )));
    setConversationStatus('ready');
  }

  function removeConversation(conversation) {
    setConversations((current) => current.filter((item) => item.id !== conversation.id));
    if (activeConversationId === conversation.id) startNewChat();
  }

  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() || '/api (same origin)';

  return (
    <div className="app-shell">
      <Sidebar
        activeView={activeView}
        closeButtonRef={closeButtonRef}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onNavigate={navigateTo}
        onNewChat={startNewChat}
        conversations={conversations}
        conversationStatus={conversationStatus}
        onConversationUpdated={updateConversation}
        onConversationDeleted={removeConversation}
        pendingApprovalCount={pendingApprovalCount}
        pendingApprovalStatus={pendingApprovalStatus}
        activeConversationId={activeConversationId}
        onSelectConversation={selectConversation}
        ref={sidebarRef}
      />
      {isSidebarOpen && (
        <button
          type="button"
          className="app-shell__backdrop"
          aria-label="Close navigation"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      <div className="app-shell__workspace">
        <Topbar
          backendStatus={backendStatus}
          isSidebarOpen={isSidebarOpen}
          menuButtonRef={menuButtonRef}
          onMenuClick={() => setIsSidebarOpen((open) => !open)}
          title={viewTitles[activeView]}
        />
        <main
          className={`app-shell__main${activeView === 'chat' ? ' app-shell__main--chat' : ''}`}
          key={activeView}
        >
          {activeView === 'chat' && (
            <ChatPage
              key={chatSessionKey}
              conversationId={activeConversationId}
              onConversationUpdated={updateConversation}
              onActiveConversationChange={setActiveConversationId}
            />
          )}
          {activeView === 'tasks' && <TasksPage />}
          {activeView === 'notes' && <NotesPage />}
          {activeView === 'memory' && <MemoryPage />}
          {activeView === 'activity' && <ActivityPage />}
          {activeView === 'settings' && (
            <SettingsPage apiBaseUrl={apiBaseUrl} backendStatus={backendStatus} />
          )}
          {activeView === 'privacy' && <PrivacyPolicyPage />}
          {activeView === 'terms' && <TermsPage />}
        </main>
      </div>
    </div>
  );
}
