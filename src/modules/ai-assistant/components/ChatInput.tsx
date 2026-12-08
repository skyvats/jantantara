import { useState, type FormEvent, type KeyboardEvent } from 'react';

export function ChatInput({
  value,
  onChange,
  onSubmit,
  onRunMapQuery,
  onClear,
  isSending,
  hasMessages,
  disabledReason,
}: {
  value: string;
  onChange: (next: string) => void;
  onSubmit: (text: string) => void;
  onRunMapQuery: (text: string) => void;
  onClear: () => void;
  isSending: boolean;
  hasMessages: boolean;
  disabledReason?: string | null;
}) {
  const [mapQueryMode, setMapQueryMode] = useState(false);
  const maxChars = 1500;
  const trimmed = value.trim();

  const triggerSend = () => {
    if (!trimmed || isSending) return;
    if (mapQueryMode) {
      onRunMapQuery(trimmed);
    } else {
      onSubmit(trimmed);
    }
    onChange('');
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    triggerSend();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      triggerSend();
    }
  };

  return (
    <form onSubmit={handleFormSubmit} className="neu-card p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMapQueryMode(false)}
            aria-pressed={!mapQueryMode}
            className={`px-3 py-1.5 rounded-xl font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
              !mapQueryMode
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                : 'neu-btn text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Civic &amp; Election Chat
          </button>
          <button
            type="button"
            onClick={() => setMapQueryMode(true)}
            aria-pressed={mapQueryMode}
            className={`px-3 py-1.5 rounded-xl font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
              mapQueryMode
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                : 'neu-btn text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Map Filter Assistant
          </button>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {value.length}/{maxChars}
          </span>
          {hasMessages && (
            <button
              type="button"
              onClick={onClear}
              className="neu-btn px-3 py-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap shrink-0"
            >
              Clear Thread
            </button>
          )}
        </div>
      </div>

      <label htmlFor="ask-janatantra-input" className="sr-only">
        Ask Janatantra a grounded question about Indian elections, MPs, constituencies, SIR, or delimitation
      </label>
      <textarea
        id="ask-janatantra-input"
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, maxChars))}
        onKeyDown={handleKeyDown}
        rows={3}
        placeholder={
          mapQueryMode
            ? 'Example: Highlight Uttar Pradesh constituencies with close margins or show states with >35 Lok Sabha seats...'
            : 'Ask about Lok Sabha elections, MPs/MLAs, Jharkhand or state profiles, 2026 delimitation projections, SIR roll revisions, or latest civic news...'
        }
        className="neu-inset w-full p-3.5 bg-transparent font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary resize-y"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {disabledReason
            ? disabledReason
            : 'Press Enter to send · Shift+Enter for new line · Grounded strictly via JANATANTRA tools'}
        </span>
        <button
          type="submit"
          disabled={!trimmed || isSending}
          className="px-4 py-2 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50 shadow-sm hover:opacity-95 transition-opacity"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {isSending ? 'hourglass_top' : mapQueryMode ? 'map_search' : 'send'}
          </span>
          <span>{isSending ? 'Analysing...' : mapQueryMode ? 'Query Map' : 'Ask Janatantra'}</span>
        </button>
      </div>
    </form>
  );
}
