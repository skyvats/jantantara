import { Component, type ErrorInfo, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { AppShell } from './components/layout/AppShell';
import { DelimitationPage } from './modules/delimitation/DelimitationPage';
import { DemographicsPage } from './modules/demographics/DemographicsPage';
import { ElectionCommissionPage } from './modules/election-commission/ElectionCommissionPage';
import { ElectionsPage } from './modules/elections/ElectionsPage';
import { GovernmentStructurePage } from './modules/government/GovernmentStructurePage';
import { LocalGovernancePage } from './modules/local-governance/LocalGovernancePage';
import { DataObservatoryPage } from './modules/observatory/DataObservatoryPage';
import { OverviewPage } from './modules/overview/OverviewPage';
import { PoliticalMapPage } from './modules/political-map/PoliticalMapPage';
import { AssemblyDetailPage } from './modules/representatives/AssemblyDetailPage';
import { RepresentativesPage } from './modules/representatives/RepresentativesPage';
import { LiveDemocracyPage } from './modules/live-democracy/LiveDemocracyPage';
import { ElectionDetailPage } from './modules/live-democracy/ElectionDetailPage';
import { TopicDetailPage } from './modules/live-democracy/TopicDetailPage';
import { AIAssistantPage } from './modules/ai-assistant/pages/AIAssistantPage';
import { useAppStore } from './store/useAppStore';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ModuleErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled via fallback UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container">
          <h2 className="font-headline text-headline-sm">Unable to render module</h2>
          <p className="font-body text-body-md mt-1">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-3 px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const activeModule = useAppStore((s) => s.activeModule);

  const renderModule = () => {
    switch (activeModule) {
      case 'overview':
        return <OverviewPage />;
      case 'live-democracy':
        return <LiveDemocracyPage />;
      case 'election-detail':
        return <ElectionDetailPage />;
      case 'topic-detail':
        return <TopicDetailPage />;
      case 'political-map':
        return <PoliticalMapPage />;
      case 'representatives':
        return <RepresentativesPage />;
      case 'assembly-detail':
        return <AssemblyDetailPage />;
      case 'government':
        return <GovernmentStructurePage />;
      case 'elections':
        return <ElectionsPage />;
      case 'election-commission':
        return <ElectionCommissionPage />;
      case 'demographics':
        return <DemographicsPage />;
      case 'delimitation':
        return <DelimitationPage />;
      case 'local-governance':
        return <LocalGovernancePage />;
      case 'observatory':
        return <DataObservatoryPage />;
      case 'ai-assistant':
        return <AIAssistantPage />;
      default:
        return <OverviewPage />;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <AppShell>
        <ModuleErrorBoundary key={activeModule}>{renderModule()}</ModuleErrorBoundary>
      </AppShell>
    </MotionConfig>
  );
}
