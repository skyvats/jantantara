import { useAppStore } from '../../../store/useAppStore';
import type { AIMapAction as AIMapActionType } from '../types/ai';

export function AIMapAction({ mapAction }: { mapAction: AIMapActionType | null }) {
  const applyAIMapAction = useAppStore((s) => s.applyAIMapAction);

  if (!mapAction) return null;

  const filterParts: string[] = [`Layer: ${mapAction.layer}`];
  if (mapAction.filters.partyCode) filterParts.push(`Party: ${mapAction.filters.partyCode}`);
  if (mapAction.filters.stateId) filterParts.push(`State: ${mapAction.filters.stateId}`);
  if (mapAction.filters.category) filterParts.push(`Category: ${mapAction.filters.category}`);
  if (typeof mapAction.filters.marginBelow === 'number') {
    filterParts.push(`Margin < ${mapAction.filters.marginBelow.toLocaleString('en-IN')}`);
  }
  if (typeof mapAction.filters.turnoutAbove === 'number') {
    filterParts.push(`Turnout >= ${mapAction.filters.turnoutAbove}%`);
  }
  if (typeof mapAction.filters.matchedCount === 'number') {
    filterParts.push(`Matched: ${mapAction.filters.matchedCount}`);
  }

  return (
    <div className="neu-inset px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-col gap-0.5">
        <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary" aria-hidden="true">
            map
          </span>
          <span>{mapAction.title}</span>
        </div>
        <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {filterParts.join(' · ')}
        </div>
      </div>

      <button
        type="button"
        onClick={() => applyAIMapAction(mapAction)}
        className="neu-btn px-3.5 py-2 font-label text-label-md text-light-primary dark:text-dark-primary inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          travel_explore
        </span>
        <span>Open on Political Map</span>
      </button>
    </div>
  );
}
