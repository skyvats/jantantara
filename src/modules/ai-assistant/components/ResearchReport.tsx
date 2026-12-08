import type { AIResponse } from '../types/ai';
import { AIChartRenderer } from './AIChartRenderer';
import { AIMapAction } from './AIMapAction';
import { AnalysisResult } from './AnalysisResult';
import { SourceCitation } from './SourceCitation';

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ResearchReport({
  title,
  response,
}: {
  title: string;
  response: AIResponse;
}) {
  const handleExportJson = () => {
    downloadBlob(JSON.stringify(response, null, 2), 'janatantra-research-report.json', 'application/json');
  };

  const handleExportCsv = () => {
    const header = 'Label,Value,EpistemicType,SourceRef';
    const rows = response.findings.map((f) =>
      [f.label, f.value, f.epistemicType, f.sourceRef || '']
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    downloadBlob([header, ...rows].join('\n'), 'janatantra-research-findings.csv', 'text/csv;charset=utf-8');
  };

  return (
    <section className="neu-card p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50">
        <div>
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {title}
          </h3>
          <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Model: {response.usage.model || 'Gemini'} · Citations: {response.citations.length}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={response.findings.length === 0}
            className="neu-btn px-3 py-1.5 font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            Export Findings CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="neu-btn px-3 py-1.5 font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
          >
            Export JSON
          </button>
        </div>
      </div>

      <div className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface whitespace-pre-wrap leading-relaxed">
        {response.answer}
      </div>

      <AnalysisResult
        summary={response.summary}
        findings={response.findings}
        limitations={response.limitations}
      />

      <AIChartRenderer visualization={response.visualization} />
      <AIMapAction mapAction={response.mapAction} />
      <SourceCitation citations={response.citations} />
    </section>
  );
}
