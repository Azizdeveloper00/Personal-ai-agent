import {
  Activity,
  Brain,
  Command,
  FileText,
  ListTodo,
  MessageSquareText,
  MessagesSquare,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { forwardRef, useEffect, useRef, useState } from 'react';
import {
  deleteConversation,
  updateConversation,
} from '../../services/api.js';
import {
  Button,
  EmptyState,
  Icon,
  NavItem,
} from '../ui/index.js';
import './Sidebar.css';

const primaryNavigation = [
  { id: 'chat', label: 'Chat', icon: MessageSquareText },
  { id: 'tasks', label: 'Tasks', icon: ListTodo },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'memory', label: 'Memory', icon: Brain },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const recentConversationLimit = 4;

function sortByUpdatedAt(a, b) {
  return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
}

const Sidebar = forwardRef(function Sidebar(
  {
    activeConversationId,
    activeView,
    closeButtonRef,
    conversationStatus,
    conversations,
    isOpen,
    pendingApprovalCount,
    pendingApprovalStatus,
    onClose,
    onNavigate,
    onNewChat,
    onSelectConversation,
    onConversationUpdated,
    onConversationDeleted,
  },
  ref,
) {
  const [showAllConversations, setShowAllConversations] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [editingConversationId, setEditingConversationId] = useState(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [mutatingConversationId, setMutatingConversationId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const menuRef = useRef(null);
  const menuTriggerRef = useRef(null);
  const renameInputRef = useRef(null);
  const cancelRenameRef = useRef(false);

  const sortedConversations = [...conversations].sort((a, b) => (
    Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
    || sortByUpdatedAt(a, b)
  ));
  const pinnedConversations = sortedConversations.filter((conversation) => conversation.pinned);
  const unpinnedConversations = sortedConversations.filter((conversation) => !conversation.pinned);
  const visibleConversations = [
    ...pinnedConversations,
    ...(showAllConversations
      ? unpinnedConversations
      : unpinnedConversations.slice(0, recentConversationLimit)),
  ];
  const hiddenConversationCount = Math.max(
    0,
    unpinnedConversations.length - recentConversationLimit,
  );

  useEffect(() => {
    if (!contextMenu) return undefined;
    menuRef.current?.querySelector('button')?.focus();

    function closeOnOutsidePointer(event) {
      if (!menuRef.current?.contains(event.target)) setContextMenu(null);
    }

    function closeOnKeyDown(event) {
      if (event.key === 'Escape' || event.key === 'Tab') {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeContextMenu({ restoreFocus: true });
        } else {
          setContextMenu(null);
        }
      }
    }

    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnKeyDown);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnKeyDown);
    };
  }, [contextMenu]);

  useEffect(() => {
    if (editingConversationId) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [editingConversationId]);

  function renderNavigationItem(item) {
    return (
      <NavItem
        key={item.id}
        active={activeView === item.id}
        href={`#${item.id}`}
        icon={item.icon}
        label={item.label}
        count={item.id === 'activity' && pendingApprovalCount > 0
          ? pendingApprovalCount
          : undefined}
        countLabel="pending approvals"
        onClick={(event) => {
          event.preventDefault();
          onNavigate(item.id);
        }}
      />
    );
  }

  function openContextMenu(event, conversation) {
    event.preventDefault();
    const menuWidth = 192;
    const menuHeight = 148;
    const anchor = event.currentTarget.getBoundingClientRect?.();
    const usesPointerPosition = event.type === 'contextmenu';
    const x = usesPointerPosition ? event.clientX : anchor?.right ?? 0;
    const y = usesPointerPosition ? event.clientY : anchor?.bottom ?? 0;
    menuTriggerRef.current = event.currentTarget.matches('button')
      ? event.currentTarget
      : event.currentTarget.querySelector('.sidebar-conversation__actions');
    setContextMenu({
      conversationId: conversation.id,
      x: Math.max(8, Math.min(x, window.innerWidth - menuWidth - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - menuHeight - 8)),
    });
  }

  function closeContextMenu({ restoreFocus = false } = {}) {
    setContextMenu(null);
    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        if (menuTriggerRef.current?.isConnected) menuTriggerRef.current.focus();
      });
    }
  }

  function startRename(conversation) {
    setContextMenu(null);
    setErrorMessage('');
    cancelRenameRef.current = false;
    setTitleDraft(conversation.title);
    setEditingConversationId(conversation.id);
  }

  function cancelRename() {
    cancelRenameRef.current = true;
    setEditingConversationId(null);
    setTitleDraft('');
  }

  async function saveRename(conversation, value) {
    const title = value.trim();
    if (!title) {
      setErrorMessage('Conversation titles cannot be empty.');
      return;
    }
    if (title === conversation.title) {
      setEditingConversationId(null);
      setTitleDraft('');
      return;
    }

    setMutatingConversationId(conversation.id);
    setErrorMessage('');
    try {
      const updated = await updateConversation(conversation.id, { title });
      onConversationUpdated(updated);
      setEditingConversationId(null);
      setTitleDraft('');
    } catch (error) {
      setErrorMessage(error.message || 'The conversation could not be renamed.');
    } finally {
      setMutatingConversationId(null);
    }
  }

  async function togglePinned(conversation) {
    closeContextMenu({ restoreFocus: true });
    setMutatingConversationId(conversation.id);
    setErrorMessage('');
    try {
      const updated = await updateConversation(conversation.id, {
        pinned: !conversation.pinned,
      });
      onConversationUpdated(updated);
    } catch (error) {
      setErrorMessage(error.message || 'The pin setting could not be updated.');
    } finally {
      setMutatingConversationId(null);
    }
  }

  async function removeConversation(conversation) {
    closeContextMenu({ restoreFocus: true });
    if (!window.confirm(`Delete "${conversation.title}"?`)) return;

    setMutatingConversationId(conversation.id);
    setErrorMessage('');
    try {
      const deleted = await deleteConversation(conversation.id);
      onConversationDeleted(deleted);
    } catch (error) {
      setErrorMessage(error.message || 'The conversation could not be deleted.');
    } finally {
      setMutatingConversationId(null);
    }
  }

  function handleMenuKeyDown(event) {
    const menuItems = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]') ?? []);
    const currentIndex = menuItems.indexOf(document.activeElement);
    let nextIndex;

    if (event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % menuItems.length;
    if (event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + menuItems.length) % menuItems.length;
    }
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = menuItems.length - 1;
    if (nextIndex !== undefined) {
      event.preventDefault();
      menuItems[nextIndex]?.focus();
    }
  }

  return (
    <aside
      ref={ref}
      id="app-sidebar"
      className={`sidebar${isOpen ? ' sidebar--open' : ''}`}
      aria-label="Primary navigation"
      aria-labelledby="sidebar-title"
      role={isOpen ? 'dialog' : undefined}
      aria-modal={isOpen ? true : undefined}
    >
      <div className="sidebar__header">
        <a
          className="sidebar__brand"
          href="#chat"
          onClick={(event) => {
            event.preventDefault();
            onNavigate('chat');
          }}
        >
          <span className="sidebar__brand-icon">
            <Icon icon={Command} size={17} />
          </span>
          <span id="sidebar-title">Personal AI Agent</span>
        </a>
        <Button
          ref={closeButtonRef}
          className="sidebar__close"
          variant="ghost"
          leadingIcon={X}
          onClick={onClose}
          aria-label="Close navigation"
        />
      </div>

      <div className="sidebar__new-chat">
        <Button
          className="sidebar__new-chat-button"
          leadingIcon={Plus}
          onClick={onNewChat}
        >
          New Chat
        </Button>
      </div>

      <nav className="sidebar__navigation" aria-label="Workspace">
        <div className="sidebar__nav-group">
          {primaryNavigation.map(renderNavigationItem)}
        </div>
        {pendingApprovalStatus === 'error' && (
          <p className="sidebar__approval-status" role="status">
            Pending approval count is unavailable.
          </p>
        )}
      </nav>

      <section className="sidebar__history" aria-labelledby="history-heading">
        <h2 id="history-heading">Conversation history</h2>
        {conversationStatus === 'loading' && (
          <p className="sidebar__history-status" role="status">Loading conversations...</p>
        )}
        {conversationStatus === 'error' && (
          <p className="sidebar__history-status" role="status">
            Conversation history is unavailable.
          </p>
        )}
        {errorMessage && (
          <p className="sidebar__history-error" role="alert">{errorMessage}</p>
        )}
        {conversationStatus === 'ready' && conversations.length === 0 && (
          <EmptyState
            icon={MessagesSquare}
            title="No conversations yet"
            description="Start a chat to begin your history."
          />
        )}
        {conversationStatus === 'ready' && conversations.length > 0 && (
          <>
            <nav className="sidebar__history-list" aria-label="Conversation history">
              {visibleConversations.map((conversation) => (
                <div
                  className={`sidebar-conversation${activeConversationId === conversation.id ? ' sidebar-conversation--active' : ''}`}
                  key={conversation.id}
                  onContextMenu={(event) => openContextMenu(event, conversation)}
                >
                  <Icon
                    className="sidebar-conversation__icon"
                    icon={MessagesSquare}
                    size={16}
                  />
                  {editingConversationId === conversation.id ? (
                    <input
                      ref={renameInputRef}
                      className="sidebar-conversation__rename"
                      aria-label={`Rename ${conversation.title}`}
                      maxLength={120}
                      value={titleDraft}
                      onChange={(event) => setTitleDraft(event.target.value)}
                      onClick={(event) => event.stopPropagation()}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          event.currentTarget.blur();
                        } else if (event.key === 'Escape') {
                          event.preventDefault();
                          cancelRename();
                        }
                      }}
                      onBlur={() => {
                        if (cancelRenameRef.current) {
                          cancelRenameRef.current = false;
                          return;
                        }
                        void saveRename(conversation, titleDraft);
                      }}
                    />
                  ) : (
                    <button
                      className="sidebar-conversation__select"
                      type="button"
                      aria-current={activeConversationId === conversation.id ? 'page' : undefined}
                      disabled={mutatingConversationId === conversation.id}
                      onClick={() => onSelectConversation(conversation.id)}
                    >
                      <span className="sidebar-conversation__title" title={conversation.title}>
                        {conversation.title}
                      </span>
                    </button>
                  )}
                  {conversation.pinned && (
                  <span className="sidebar-conversation__pin" title="Pinned">
                    <span className="sr-only">Pinned</span>
                    <Icon icon={Pin} size={13} />
                    </span>
                  )}
                  <button
                    className="sidebar-conversation__actions"
                    type="button"
                    aria-label={`Actions for ${conversation.title}`}
                    aria-haspopup="menu"
                    aria-expanded={contextMenu?.conversationId === conversation.id}
                    title="Conversation actions"
                    onClick={(event) => openContextMenu(event, conversation)}
                  >
                    <Icon icon={MoreHorizontal} size={16} />
                  </button>
                </div>
              ))}
            </nav>
            {hiddenConversationCount > 0 && (
              <button
                type="button"
                className="sidebar__history-toggle"
                aria-expanded={showAllConversations}
                onClick={() => setShowAllConversations((visible) => !visible)}
              >
                {showAllConversations ? 'Show less' : `Show ${hiddenConversationCount} more`}
              </button>
            )}
          </>
        )}
      </section>

      <footer className="sidebar__footer" aria-label="Legal information">
        <a
          href="#privacy"
          onClick={(event) => {
            event.preventDefault();
            onNavigate('privacy');
          }}
        >
          Privacy Policy
        </a>
        <a
          href="#terms"
          onClick={(event) => {
            event.preventDefault();
            onNavigate('terms');
          }}
        >
          Terms &amp; Conditions
        </a>
      </footer>

      {contextMenu && createPortal(
        <div
          ref={menuRef}
          className="sidebar-context-menu"
          role="menu"
          aria-label="Conversation actions"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onKeyDown={handleMenuKeyDown}
        >
          {(() => {
            const conversation = conversations.find(
              (item) => item.id === contextMenu.conversationId,
            );
            if (!conversation) return null;
            return (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void togglePinned(conversation)}
                >
                  <Icon icon={Pin} size={15} />
                  <span>{conversation.pinned ? 'Unpin' : 'Pin'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => startRename(conversation)}
                >
                  <Icon icon={Pencil} size={15} />
                  <span>Rename</span>
                </button>
                <button
                  type="button"
                  className="sidebar-context-menu__delete"
                  role="menuitem"
                  onClick={() => void removeConversation(conversation)}
                >
                  <Icon icon={Trash2} size={15} />
                  <span>Delete</span>
                </button>
              </>
            );
          })()}
        </div>,
        document.body,
      )}
    </aside>
  );
});

Sidebar.displayName = 'Sidebar';

export default Sidebar;
