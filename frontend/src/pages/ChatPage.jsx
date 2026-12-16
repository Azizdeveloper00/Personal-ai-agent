import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy, MessageSquareText, Send } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import {
  approveAction,
  getApprovals,
  getConversation,
  rejectAction,
  sendChatMessage,
} from '../services/api.js';
import { Badge, Button, Icon, Textarea } from '../components/ui/index.js';

const starterPrompts = [
  'Help me plan a focused day',
  'Break a goal into steps',
  'Explain a topic simply',
  'Draft a meeting agenda',
];

const approvalStatus = {
  pending: { label: 'Pending approval', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'neutral' },
  failed: { label: 'Failed', variant: 'danger' },
};

function formatToolName(name) {
  const words = name.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function formatParameterSummary(args = {}) {
  return Object.entries(args)
    .slice(0, 4)
    .map(([key, value]) => {
      const rendered = typeof value === 'string'
        ? value
        : JSON.stringify(value);
      const shortened = rendered.length > 100 ? `${rendered.slice(0, 97)}...` : rendered;
      return `${key}: ${shortened}`;
    })
    .join(' · ');
}

function ApprovalCard({
  approval,
  errorMessage,
  isResolving,
  onResolve,
}) {
  const status = approvalStatus[approval.status] ?? approvalStatus.pending;

  return (
    <section className="approval-card" aria-label={`${formatToolName(approval.toolName)} approval`}>
      <div className="approval-card__heading">
        <h2>{formatToolName(approval.toolName)}</h2>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>
      <p className="approval-card__explanation">{approval.explanation}</p>
      <p className="approval-card__parameters">
        <span>Parameters</span>
        <code>{formatParameterSummary(approval.arguments) || 'No parameters'}</code>
      </p>
      {approval.status !== 'pending' && approval.resultSummary && (
        <p className="approval-card__result">{approval.resultSummary}</p>
      )}
      {errorMessage && (
        <p className="approval-card__error" role="alert">{errorMessage}</p>
      )}
      {approval.status === 'pending' && (
        <div className="approval-card__actions">
          <Button
            size="sm"
            loading={isResolving}
            disabled={isResolving}
            onClick={() => onResolve(approval.id, 'approve')}
          >
            Approve
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={isResolving}
            onClick={() => onResolve(approval.id, 'reject')}
          >
            Reject
          </Button>
        </div>
      )}
    </section>
  );
}

export default function ChatPage({
  conversationId,
  onActiveConversationChange,
  onConversationUpdated,
}) {
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoadingConversation, setIsLoadingConversation] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [approvalErrors, setApprovalErrors] = useState({});
  const [resolvingApprovalId, setResolvingApprovalId] = useState(null);
  const [copiedMessageId, setCopiedMessageId] = useState(null);
  const textareaRef = useRef(null);
  const endOfMessagesRef = useRef(null);
  const copiedTimeoutRef = useRef(null);
  const activeConversationIdRef = useRef(conversationId);
  const isMountedRef = useRef(true);
  activeConversationIdRef.current = conversationId;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      window.clearTimeout(copiedTimeoutRef.current);
    };
  }, []);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = 'auto';
    const styles = window.getComputedStyle(textarea);
    const lineHeight = Number.parseFloat(styles.lineHeight) || 22;
    const verticalPadding = Number.parseFloat(styles.paddingTop)
      + Number.parseFloat(styles.paddingBottom);
    const verticalBorders = Number.parseFloat(styles.borderTopWidth)
      + Number.parseFloat(styles.borderBottomWidth);
    const maxHeight = lineHeight * 5 + verticalPadding + verticalBorders;
    const nextHeight = Math.min(textarea.scrollHeight, maxHeight);
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [draft]);

  useEffect(() => {
    let active = true;
    setErrorMessage('');

    if (!conversationId) {
      setMessages([]);
      setIsLoadingConversation(false);
      return () => {
        active = false;
      };
    }

    setMessages([]);
    setIsLoadingConversation(true);

    getConversation(conversationId)
      .then((conversation) => {
        if (!active) return;
        setMessages(conversation.messages);
        getApprovals()
          .then((approvals) => {
            if (!active) return;
            const approvalsById = new Map(approvals.map((approval) => [approval.id, approval]));
            setMessages((current) => current.map((message) => ({
              ...message,
              ...(message.pendingApprovals
                ? {
                  pendingApprovals: message.pendingApprovals.map((approval) => (
                    approvalsById.get(approval.id) ?? approval
                  )),
                }
                : {}),
              ...(message.toolCalls
                ? {
                  toolCalls: message.toolCalls.map((toolCall) => {
                    const approval = approvalsById.get(toolCall.approvalId);
                    if (!approval) return toolCall;
                    return {
                      ...toolCall,
                      status: approval.status === 'approved' ? 'succeeded' : approval.status,
                      resultSummary: approval.resultSummary ?? toolCall.resultSummary,
                    };
                  }),
                }
                : {}),
            })));
          })
          .catch((error) => {
            if (active) setErrorMessage(error.message);
          });
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      })
      .finally(() => {
        if (active) setIsLoadingConversation(false);
      });

    return () => {
      active = false;
    };
  }, [conversationId]);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, isLoadingConversation, isSending]);

  function selectPrompt(prompt) {
    setDraft(prompt);
    setErrorMessage('');
    textareaRef.current?.focus();
  }

  async function submitDraft() {
    const submittedDraft = draft;
    const message = submittedDraft.trim();
    const submittedConversationId = conversationId;

    if (!message || isSending || isLoadingConversation) return;

    setErrorMessage('');
    setIsSending(true);

    try {
      const result = await sendChatMessage({
        conversationId: submittedConversationId || undefined,
        message,
      });

      onConversationUpdated?.(result.conversation);
      window.dispatchEvent(new Event('approvals-updated'));

      if (isMountedRef.current
        && activeConversationIdRef.current === submittedConversationId) {
        setMessages(result.conversation.messages);
        setDraft((current) => (current === submittedDraft ? '' : current));
        if (!submittedConversationId) {
          onActiveConversationChange?.(result.conversation.id);
        }
      }
    } catch (error) {
      if (isMountedRef.current
        && activeConversationIdRef.current === submittedConversationId) {
        setErrorMessage(error.message || 'The message could not be sent. Please try again.');
      }
    } finally {
      if (isMountedRef.current) setIsSending(false);
    }
  }

  async function resolveApproval(id, decision) {
    setResolvingApprovalId(id);
    setApprovalErrors((current) => ({ ...current, [id]: '' }));
    try {
      const result = decision === 'approve'
        ? await approveAction(id)
        : await rejectAction(id);
      const updatedApproval = result.approval;
      if (!isMountedRef.current) return;
      setMessages((current) => current.map((message) => ({
        ...message,
        ...(message.pendingApprovals
          ? {
            pendingApprovals: message.pendingApprovals.map((approval) => (
              approval.id === id ? updatedApproval : approval
            )),
          }
          : {}),
        ...(message.toolCalls
          ? {
            toolCalls: message.toolCalls.map((toolCall) => (
              toolCall.approvalId === id
                ? {
                  ...toolCall,
                  status: updatedApproval.status === 'approved'
                    ? 'succeeded'
                    : updatedApproval.status,
                  resultSummary: updatedApproval.resultSummary,
                }
                : toolCall
            )),
          }
          : {}),
      })));
      window.dispatchEvent(new Event('approvals-updated'));
    } catch (error) {
      if (!isMountedRef.current) return;
      setApprovalErrors((current) => ({
        ...current,
        [id]: error.message || 'The approval could not be resolved. Try again.',
      }));
    } finally {
      if (isMountedRef.current) setResolvingApprovalId(null);
    }
  }

  async function copyMessage(message) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedMessageId(message.id);
      window.clearTimeout(copiedTimeoutRef.current);
      copiedTimeoutRef.current = window.setTimeout(() => {
        setCopiedMessageId((current) => (
          current === message.id ? null : current
        ));
      }, 1600);
    } catch (error) {
      setErrorMessage(error.message || 'The reply could not be copied.');
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    void submitDraft();
  }

  function handleComposerKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submitDraft();
    }
  }

  const hasMessages = messages.length > 0;

  return (
    <div className="chat-page">
      <section
        className="chat-page__messages"
        aria-label="Conversation messages"
        aria-live="polite"
      >
        {isLoadingConversation && (
          <p className="chat-loading-status" role="status">Loading conversation...</p>
        )}
        {!isLoadingConversation && !hasMessages && (
          <div className="chat-welcome">
            <span className="chat-welcome__icon" aria-hidden="true">
              <Icon icon={MessageSquareText} size={20} />
            </span>
            <h1>What would you like to work on?</h1>
            <p>
              Ask a question, make a plan, or work through a topic.
              Use tools for calculations, date and time, tasks, notes, and web search when configured.
            </p>
            <div className="chat-welcome__prompts" aria-label="Starter prompts">
              {starterPrompts.map((prompt) => (
                <Button
                  key={prompt}
                  className="chat-welcome__prompt"
                  variant="secondary"
                  size="sm"
                  disabled={isSending}
                  onClick={() => selectPrompt(prompt)}
                >
                  {prompt}
                </Button>
              ))}
            </div>
          </div>
        )}
        {hasMessages && (
          <div className="chat-thread">
            {messages.map((message) => (
              <article
                key={message.id}
                className={`chat-message chat-message--${message.role}`}
              >
                <div className="chat-message__header">
                  <p className="chat-message__role">
                    {message.role === 'user' ? 'You' : 'Assistant'}
                  </p>
                  {message.role === 'assistant' && (
                    <button
                      type="button"
                      className="chat-message__copy"
                      aria-label={copiedMessageId === message.id ? 'Copied reply' : 'Copy reply'}
                      onClick={() => void copyMessage(message)}
                    >
                      <Icon
                        icon={copiedMessageId === message.id ? Check : Copy}
                        size={14}
                      />
                      {copiedMessageId === message.id ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
                {message.role === 'assistant' ? (
                  <div className="chat-message__content">
                    <ReactMarkdown>{message.content}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="chat-message__content">{message.content}</p>
                )}
                {message.toolCalls?.length > 0 && (
                  <ul className="chat-message__tools" aria-label="Tool execution results">
                    {message.toolCalls.map((toolCall, index) => (
                      <li key={toolCall.activityId ?? toolCall.id ?? `${toolCall.toolName}-${index}`}>
                        <span className="chat-message__tool-name">
                          {formatToolName(toolCall.toolName)}
                        </span>
                        <Badge variant={
                          toolCall.status === 'succeeded'
                            ? 'success'
                            : toolCall.status === 'pending_approval'
                              ? 'warning'
                              : toolCall.status === 'rejected'
                                ? 'neutral'
                                : 'danger'
                        }>
                          {toolCall.status === 'succeeded'
                            ? 'Succeeded'
                            : toolCall.status === 'pending_approval'
                              ? 'Pending approval'
                              : toolCall.status === 'rejected'
                                ? 'Rejected'
                                : 'Failed'}
                        </Badge>
                        <span className="chat-message__tool-summary">{toolCall.resultSummary}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {message.pendingApprovals?.map((approval) => (
                  <ApprovalCard
                    key={approval.id}
                    approval={approval}
                    errorMessage={approvalErrors[approval.id]}
                    isResolving={resolvingApprovalId === approval.id}
                    onResolve={resolveApproval}
                  />
                ))}
              </article>
            ))}
            {isSending && (
              <p className="chat-loading-status" role="status">
                Waiting for Gemini...
              </p>
            )}
            <div ref={endOfMessagesRef} />
          </div>
        )}
      </section>

      <form className="chat-composer" onSubmit={handleSubmit}>
        <div className="chat-composer__inner">
          {errorMessage && (
            <div className="chat-error" role="alert">
              <Icon className="chat-error__icon" icon={AlertCircle} size={17} />
              <p className="chat-error__message">{errorMessage}</p>
            </div>
          )}
          <Textarea
            ref={textareaRef}
            label="Message"
            rows={1}
            value={draft}
            disabled={isSending || isLoadingConversation}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleComposerKeyDown}
            placeholder="Write a message..."
            aria-describedby="chat-composer-note"
          />
          <div className="chat-composer__footer">
            <p className="chat-composer__note" id="chat-composer-note">
              Enter to send; Shift+Enter for a new line. Changes to tasks, notes, or memory wait for your approval.
            </p>
            <Button
              type="submit"
              leadingIcon={Send}
              loading={isSending}
              disabled={!draft.trim() || isLoadingConversation}
            >
              {isSending ? 'Sending...' : 'Send'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
