import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../../services/api';
import { aiApi, AIApiClientError } from '../../../services/aiApi';
import type { StateUnit } from '../../../types/domain';
import { ResearchReport } from '../components/ResearchReport';
import { useAIContext } from '../hooks/useAIContext';
import type { AIResponse } from '../types/ai';

export function AIResearchPage() {
  const { pageContext } = useAIContext();
  const [states, setStates] = useState<StateUnit[]>([]);
  const [selectedStateIds, setSelectedStateIds] = useState<string[]>(['in-up', 'in-kl', 'in-jh']);
  const [scenario, setScenario] = useState<
    'existing-1971' | 'illustrative-2026-bill' | 'census-2011-proportional'
  >('illustrative-2026-bill');
  const [electionId, setElectionId] = useState('ls-2024');
  const [question, setQuestion] = useState(
    'Compare seat shares, population per MP, literacy rates, and 2026 delimitation impact across the selected states.'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AIResponse | null>(null);

  useEffect(() => {
    api
      .getStates()
      .then((res) => setStates(res.data))
      .catch(() => setStates([]));
  }, []);

  const toggleState = (id: string) => {
    setSelectedStateIds((prev) => {
      if (prev.includes(id)) return prev.filter((s) => s !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await aiApi.research({
        question: question.trim(),
        stateIds: selectedStateIds,
        electionId: electionId || undefined,
        scenario,
        pageContext,
      });
      setReport(res);
    } catch (err) {
      setError(
        err instanceof AIApiClientError
          ? `${err.message} (${err.code})`
          : 'Unable to run research analysis.'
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
            Comparative Research Studio
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Select up to 4 States/UTs and a delimitation/election baseline to synthesize a multi-table comparative research brief.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="research-scenario-select"
              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              Delimitation Analytical Scenario
            </label>
            <select
              id="research-scenario-select"
              value={scenario}
              onChange={(e) =>
                setScenario(
                  e.target.value as
                    | 'existing-1971'
                    | 'illustrative-2026-bill'
                    | 'census-2011-proportional'
                )
              }
              className="neu-inset px-3 py-2 text-body-md bg-transparent text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="illustrative-2026-bill">2026 Delimitation Bill (824 Seats Model)</option>
              <option value="existing-1971">Existing Constitutional Baseline (543 Seats)</option>
              <option value="census-2011-proportional">Census 2011 Proportional Model</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="research-election-select"
              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              Election Cycle Reference
            </label>
            <select
              id="research-election-select"
              value={electionId}
              onChange={(e) => setElectionId(e.target.value)}
              className="neu-inset px-3 py-2 text-body-md bg-transparent text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="ls-2024">Lok Sabha General Election 2024</option>
              <option value="ls-2019">Lok Sabha General Election 2019</option>
              <option value="jharkhand-2024">Jharkhand Assembly 2024</option>
              <option value="maharashtra-2024">Maharashtra Assembly 2024</option>
              <option value="delhi-2025">Delhi Assembly 2025</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
            Selected States / UTs ({selectedStateIds.length}/4)
          </div>
          <div className="neu-inset p-3 max-h-40 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {states.map((st) => {
              const checked = selectedStateIds.includes(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleState(st.id)}
                  aria-pressed={checked}
                  className={`px-2.5 py-1.5 rounded-lg text-left font-label text-label-sm transition-colors truncate ${
                    checked
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-variant/60 dark:hover:bg-dark-surface-variant/60'
                  }`}
                >
                  {st.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="research-question-input"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            Research Question
          </label>
          <textarea
            id="research-question-input"
            value={question}
            onChange={(e) => setQuestion(e.target.value.slice(0, 1500))}
            rows={3}
            className="neu-inset w-full p-3 bg-transparent font-body text-body-md text-light-on-surface dark:text-dark-on-surface resize-y"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="px-4 py-2 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {loading ? 'hourglass_top' : 'analytics'}
            </span>
            <span>{loading ? 'Synthesizing Brief...' : 'Generate Research Brief'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="neu-card p-4 border border-light-error/40 text-body-md text-light-error dark:text-dark-error">
          {error}
        </div>
      )}

      {report && <ResearchReport title="Comparative Civic Research Brief" response={report} />}
    </div>
  );
}
