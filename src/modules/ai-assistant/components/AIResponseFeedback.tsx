import type { AIFeedbackRating } from '../types/ai';

export function AIResponseFeedback({
  currentRating,
  onRate,
}: {
  currentRating?: AIFeedbackRating;
  onRate: (rating: AIFeedbackRating) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Verify critical figures with linked primary records above.
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onRate('helpful')}
          aria-pressed={currentRating === 'helpful'}
          className={`px-2.5 py-1 rounded-lg font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
            currentRating === 'helpful'
              ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
              : 'neu-btn text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            thumb_up
          </span>
          <span>Helpful</span>
        </button>
        <button
          type="button"
          onClick={() => onRate('needs_work')}
          aria-pressed={currentRating === 'needs_work'}
          className={`px-2.5 py-1 rounded-lg font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
            currentRating === 'needs_work'
              ? 'bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary'
              : 'neu-btn text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            flag
          </span>
          <span>Flag Issue</span>
        </button>
      </div>
    </div>
  );
}
