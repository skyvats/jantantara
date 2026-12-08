import { useEffect, useState } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { useAIChat } from '../hooks/useAIChat';
import { useAIContext } from '../hooks/useAIContext';
import { ChatInput } from './ChatInput';
import { ChatMessage } from './ChatMessage';
import { PromptSuggestions } from './PromptSuggestions';

export function ChatInterface() {
  const aiDraftPrompt = useAppStore((s) => s.aiDraftPrompt);
  const clearAIDraft = useAppStore((s) => s.clearAIDraft);
  const { pageContext, contextLabel, suggestions } = useAIContext();
  const {
    messages,
    status,
    statusError,
    isSending,
    sendMessage,
    runMapQuery,
    setFeedback,
    clearConversation,
    refreshStatus,
  } = useAIChat(pageContext);

  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (aiDraftPrompt) {
      setDraft(aiDraftPrompt);
      clearAIDraft();
    }
  }, [aiDraftPrompt, clearAIDraft]);

  return (
    <div className="flex flex-col gap-5">
      {/* Grounded Status & Active Context Strip */}
      <div className="neu-inset px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <div className="font-mono text-mono-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            Active Context · {contextLabel}
          </div>
          <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Server-side grounded retrieval over Digital Sansad, ECI, Census 2011, SIR, Delimitation 2026 &amp; live civic feeds.
          </div>
        </div>

        <div className="flex items-center gap-3">
          {status ? (
            <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums text-right">
              <div
                className={
                  status.status === 'ready'
                    ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'text-amber-700 dark:text-amber-300 font-semibold'
                }
              >
                {status.status === 'ready'
                  ? `AI Ready · ${status.model}`
                  : status.status === 'unconfigured'
                  ? 'API Key Not Configured on Server'
                  : 'AI Disabled'}
              </div>
              <div>
                Daily Quota: {status.dailyUsed}/{status.dailyLimit} used
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void refreshStatus()}
              className="neu-btn px-3 py-1 font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
            >
              Check AI Status
            </button>
          )}
        </div>
      </div>

      {status && status.status !== 'ready' && (
        <div className="neu-card p-4 border border-amber-500/40 flex flex-col gap-1.5">
          <div className="font-title text-title-sm text-amber-700 dark:text-amber-300 flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              info
            </span>
            <span>Server AI Configuration Notice</span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
            {status.message}
          </p>
        </div>
      )}

      {statusError && (
        <div className="neu-card p-4 border border-light-error/40 text-body-sm text-light-error dark:text-dark-error">
          {statusError}
        </div>
      )}

      {/* Conversation Thread or Starter Suggestions */}
      {messages.length === 0 ? (
        <div className="neu-card p-5 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              Ask Janatantra — Verified Indian Civic &amp; Electoral Intelligence
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Every response distinguishes verified official records, historical archives, news reports, statistical estimates, and missing fields without fabricating data.
            </p>
          </div>
          <PromptSuggestions
            suggestions={suggestions}
            onSelect={(prompt) => void sendMessage(prompt)}
            disabled={isSending}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {messages.map((msg) => (
            <ChatMessage
              key={msg.id}
              message={msg}
              onFollowUp={(prompt) => void sendMessage(prompt)}
              onRate={setFeedback}
            />
          ))}
        </div>
      )}

      <ChatInput
        value={draft}
        onChange={setDraft}
        onSubmit={(text) => void sendMessage(text)}
        onRunMapQuery={(text) => void runMapQuery(text)}
        onClear={clearConversation}
        isSending={isSending}
        hasMessages={messages.length > 0}
        disabledReason={status && status.status !== 'ready' ? status.message : null}
      />
    </div>
  );
}
