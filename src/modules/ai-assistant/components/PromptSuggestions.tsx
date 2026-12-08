export function PromptSuggestions({
  suggestions,
  onSelect,
  disabled,
}: {
  suggestions: string[];
  onSelect: (prompt: string) => void;
  disabled?: boolean;
}) {
  if (!suggestions.length) return null;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="font-mono text-mono-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Suggested Grounded Inquiries
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {suggestions.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(prompt)}
            className="neu-btn px-4 py-3 text-left flex items-start justify-between gap-3 text-body-sm text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary disabled:opacity-50"
          >
            <span>{prompt}</span>
            <span className="material-symbols-outlined text-[16px] shrink-0 mt-0.5 text-light-primary dark:text-dark-primary" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
