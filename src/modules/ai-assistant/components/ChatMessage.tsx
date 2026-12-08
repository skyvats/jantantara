import { useAppStore } from '../../../store/useAppStore';
import type { AIFeedbackRating, ChatThreadMessage } from '../types/ai';
import { AIChartRenderer } from './AIChartRenderer';
import { AIMapAction } from './AIMapAction';
import { AIResponseFeedback } from './AIResponseFeedback';
import { AnalysisResult } from './AnalysisResult';
import { SourceCitation } from './SourceCitation';

export function ChatMessage({
  message,
  onFollowUp,
  onRate,
}: {
  message: ChatThreadMessage;
  onFollowUp: (prompt: string) => void;
  onRate: (messageId: string, rating: AIFeedbackRating) => void;
}) {
  const mode = useAppStore((s) => s.mode);

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-3xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary rounded-2xl px-4 py-3 shadow-sm">
          <div className="font-mono text-mono-sm opacity-80 mb-1">
            You · {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
          <p className="font-body text-body-md whitespace-pre-wrap">{message.text}</p>
        </div>
      </div>
    );
  }

  if (message.error) {
    return (
      <div className="neu-card p-5 border border-light-error/40 dark:border-dark-error/40 flex flex-col gap-2">
        <div className="flex items-center gap-2 text-light-error dark:text-dark-error font-label text-label-md">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            error
          </span>
          <span>AI Request Could Not Complete ({message.error.code})</span>
        </div>
        <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
          {message.error.message}
        </p>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          All non-AI modules (Maps, Elections, Representatives, ECI/SIR Tracker, Delimitation, and Data Observatory) remain fully operational.
        </p>
      </div>
    );
  }

  const resp = message.response;
  if (!resp) return null;

  return (
    <article className="neu-card p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary" aria-hidden="true">
            psychology
          </span>
          <span className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface">
            JANATANTRA Intelligence
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            · {resp.status === 'partial' ? 'Partial Coverage' : 'Grounded Response'}
          </span>
        </div>

        <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          {resp.usage.cached ? 'Cached · ' : ''}
          {resp.usage.model || 'Gemini'}
          {mode === 'research' && resp.usage.inputTokens !== null
            ? ` · In ${resp.usage.inputTokens} / Out ${resp.usage.outputTokens ?? 0} tok`
            : ''}
        </div>
      </div>

      <div className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface whitespace-pre-wrap leading-relaxed">
        {resp.answer}
      </div>

      <AnalysisResult
        summary={resp.summary}
        findings={resp.findings}
        limitations={resp.limitations}
      />

      <AIChartRenderer visualization={resp.visualization} />

      <AIMapAction mapAction={resp.mapAction} />

      <SourceCitation citations={resp.citations} />

      {mode === 'research' && resp.toolsExecuted && resp.toolsExecuted.length > 0 && (
        <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Verified backend tools executed: {resp.toolsExecuted.join(', ')}
        </div>
      )}

      {resp.followUpSuggestions && resp.followUpSuggestions.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="font-mono text-mono-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Follow-up Queries
          </div>
          <div className="flex flex-wrap gap-2">
            {resp.followUpSuggestions.map((sugg) => (
              <button
                key={sugg}
                type="button"
                onClick={() => onFollowUp(sugg)}
                className="neu-btn px-3 py-1.5 font-label text-label-sm text-light-primary dark:text-dark-primary text-left"
              >
                {sugg}
              </button>
            ))}
          </div>
        </div>
      )}

      <AIResponseFeedback
        currentRating={message.feedback?.rating}
        onRate={(rating) => onRate(message.id, rating)}
      />
    </article>
  );
}
