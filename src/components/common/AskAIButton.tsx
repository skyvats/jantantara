import type { AIPageContext } from '../../modules/ai-assistant/types/ai';
import { useAppStore } from '../../store/useAppStore';

export function AskAIButton({
  label = 'Ask Janatantra AI',
  prompt,
  context,
  tab = 'chat',
  className = '',
}: {
  label?: string;
  prompt: string;
  context?: Partial<AIPageContext>;
  tab?: 'chat' | 'research' | 'document';
  className?: string;
}) {
  const openAIAssistant = useAppStore((s) => s.openAIAssistant);

  return (
    <button
      type="button"
      onClick={() => openAIAssistant({ prompt, context, tab })}
      className={`neu-btn inline-flex items-center gap-1.5 px-3 py-1.5 font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0 ${className}`}
    >
      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
        psychology
      </span>
      <span>{label}</span>
    </button>
  );
}
