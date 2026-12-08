import type { AIFindingItem } from '../types/ai';

const EPISTEMIC_LABELS: Record<AIFindingItem['epistemicType'], string> = {
  verified_official: 'Verified Official Fact',
  historical_record: 'Historical Record',
  news_reported: 'News-Reported Claim',
  estimate: 'Analytical Estimate',
  ai_interpretation: 'AI Synthesis',
  unavailable: 'Data Not Available',
};

const EPISTEMIC_ACCENT: Record<AIFindingItem['epistemicType'], string> = {
  verified_official: 'text-emerald-700 dark:text-emerald-300',
  historical_record: 'text-light-primary dark:text-dark-primary',
  news_reported: 'text-sky-700 dark:text-sky-300',
  estimate: 'text-amber-700 dark:text-amber-300',
  ai_interpretation: 'text-light-tertiary dark:text-dark-tertiary',
  unavailable: 'text-light-error dark:text-dark-error',
};

export function AnalysisResult({
  summary,
  findings,
  limitations,
}: {
  summary: string;
  findings: AIFindingItem[];
  limitations: string[];
}) {
  return (
    <div className="flex flex-col gap-3">
      {summary && (
        <div className="neu-inset px-3.5 py-2.5 text-body-sm text-light-on-surface dark:text-dark-on-surface">
          <span className="font-mono text-mono-sm uppercase tracking-wider text-light-primary dark:text-dark-primary mr-2">
            Summary
          </span>
          <span>{summary}</span>
        </div>
      )}

      {findings.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="font-mono text-mono-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Structured Findings
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {findings.map((item, idx) => (
              <div key={`${item.label}-${idx}`} className="neu-inset px-3.5 py-2.5 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.label}
                  </span>
                  <span className={`font-mono text-mono-sm ${EPISTEMIC_ACCENT[item.epistemicType]}`}>
                    {EPISTEMIC_LABELS[item.epistemicType]}
                  </span>
                </div>
                <div className="font-body text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {item.value}
                </div>
                {item.sourceRef && (
                  <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Source: {item.sourceRef}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {limitations.length > 0 && (
        <div className="neu-inset px-3.5 py-2.5 flex flex-col gap-1">
          <div className="font-mono text-mono-sm uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Data Scope &amp; Limitations
          </div>
          <ul className="list-disc pl-5 flex flex-col gap-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {limitations.map((lim, idx) => (
              <li key={idx}>{lim}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
