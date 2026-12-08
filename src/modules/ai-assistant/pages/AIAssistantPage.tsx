import { useEffect, useState } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { ChatInterface } from '../components/ChatInterface';
import { AIResearchPage } from './AIResearchPage';
import { DocumentAnalysisPage } from './DocumentAnalysisPage';

type AITabId = 'chat' | 'research' | 'document';

export function AIAssistantPage() {
  const aiPreferredTab = useAppStore((s) => s.aiPreferredTab);
  const [activeTab, setActiveTab] = useState<AITabId>(aiPreferredTab);

  useEffect(() => {
    setActiveTab(aiPreferredTab);
  }, [aiPreferredTab]);

  const tabs: Array<{ id: AITabId; label: string; icon: string }> = [
    { id: 'chat', label: 'Ask Janatantra', icon: 'forum' },
    { id: 'research', label: 'Research Studio', icon: 'analytics' },
    { id: 'document', label: 'Document Explainer', icon: 'description' },
  ];

  return (
    <div className="flex flex-col gap-6">
      <header className="neu-card p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="font-mono text-mono-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
            JANATANTRA AI INTELLIGENCE WORKSPACE
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Ask Janatantra
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Grounded Indian political, electoral, parliamentary, SIR, and delimitation assistant powered by verified JANATANTRA datasets.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="AI Intelligence Modes"
          className="neu-inset inline-flex items-center p-1 gap-1 self-start md:self-auto"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl font-label text-label-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                  selected
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {activeTab === 'chat' && <ChatInterface />}
      {activeTab === 'research' && <AIResearchPage />}
      {activeTab === 'document' && <DocumentAnalysisPage />}
    </div>
  );
}
