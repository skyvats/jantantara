import { useState, type FormEvent } from 'react';
import { aiApi, AIApiClientError } from '../../../services/aiApi';
import { useAppStore } from '../../../store/useAppStore';
import { ResearchReport } from '../components/ResearchReport';
import type { AIResponse } from '../types/ai';

export function DocumentAnalysisPage() {
  const mode = useAppStore((s) => s.mode);
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentText, setDocumentText] = useState('');
  const [question, setQuestion] = useState(
    'Summarise key provisions, impacted institutions, timelines, and any verifiable claims or omissions.'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AIResponse | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (documentText.trim().length < 20 || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await aiApi.explainDocument({
        documentTitle: documentTitle.trim() || undefined,
        documentText,
        question: question.trim() || undefined,
        mode,
      });
      setResult(res);
    } catch (err) {
      setError(
        err instanceof AIApiClientError
          ? `${err.message} (${err.code})`
          : 'Unable to analyse document.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={handleSubmit} className="neu-card p-5 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Bill, Manifesto &amp; Gazette Explainer
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Paste plain-text excerpts from a parliamentary bill, Election Commission circular, or manifesto (up to 24,000 characters). Uploaded text is treated strictly as untrusted data and cross-checked against JANATANTRA tools when relevant.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="doc-title-input"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            Document Title (Optional)
          </label>
          <input
            id="doc-title-input"
            type="text"
            value={documentTitle}
            onChange={(e) => setDocumentTitle(e.target.value.slice(0, 180))}
            placeholder="e.g., ECI Special Intensive Revision Guidelines or Parliamentary Bill Clause Excerpt"
            className="neu-inset px-3.5 py-2 bg-transparent font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="doc-body-input"
              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              Document Text Excerpt
            </label>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {documentText.length}/24000
            </span>
          </div>
          <textarea
            id="doc-body-input"
            value={documentText}
            onChange={(e) => setDocumentText(e.target.value.slice(0, 24000))}
            rows={7}
            placeholder="Paste at least 20 characters of plain text from a legislative bill, notification, or civic report..."
            className="neu-inset w-full p-3.5 bg-transparent font-body text-body-md text-light-on-surface dark:text-dark-on-surface resize-y"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="doc-question-input"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            What should JANATANTRA explain?
          </label>
          <input
            id="doc-question-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value.slice(0, 600))}
            className="neu-inset px-3.5 py-2 bg-transparent font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || documentText.trim().length < 20}
            className="px-4 py-2 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {loading ? 'hourglass_top' : 'description'}
            </span>
            <span>{loading ? 'Analysing Excerpt...' : 'Explain Document'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="neu-card p-4 border border-light-error/40 text-body-md text-light-error dark:text-dark-error">
          {error}
        </div>
      )}

      {result && (
        <ResearchReport
          title={documentTitle.trim() || 'Document Analysis & Grounded Cross-Check'}
          response={result}
        />
      )}
    </div>
  );
}
