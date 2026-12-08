import { useEffect, useState, type ReactNode } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { api } from '../../services/api';
import type { ModuleId } from '../../types/domain';
import { ConstitutionalDrilldownModal } from '../modals/ConstitutionalDrilldownModal';
import { RajyaSabhaModal } from '../modals/RajyaSabhaModal';
import { ResearchComparisonModal } from '../modals/ResearchComparisonModal';
import { SansadMemberModal } from '../modals/SansadMemberModal';

type NavGroupId = 'explore' | 'elections' | 'structure';

interface NavItem {
  id: ModuleId;
  label: string;
  mobileLabel: string;
  icon: string;
  group: NavGroupId;
}

const NAV_GROUPS: { id: NavGroupId; label: string }[] = [
  { id: 'explore', label: 'Explore' },
  { id: 'elections', label: 'Elections & Rolls' },
  { id: 'structure', label: 'Governance & Data' },
];

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', mobileLabel: 'Overview', icon: 'home', group: 'explore' },
  { id: 'ai-assistant', label: 'Ask Janatantra', mobileLabel: 'Ask AI', icon: 'psychology', group: 'explore' },
  { id: 'live-democracy', label: 'Live Democracy', mobileLabel: 'Live', icon: 'bolt', group: 'explore' },
  { id: 'political-map', label: 'Political Map', mobileLabel: 'Map', icon: 'map', group: 'explore' },
  { id: 'representatives', label: 'Representatives', mobileLabel: 'Leaders', icon: 'groups', group: 'explore' },
  { id: 'elections', label: 'Election Swings', mobileLabel: 'Elections', icon: 'how_to_vote', group: 'elections' },
  { id: 'election-commission', label: 'ECI & SIR Tracker', mobileLabel: 'ECI Roll', icon: 'verified_user', group: 'elections' },
  { id: 'delimitation', label: 'Delimitation 2026', mobileLabel: 'Delimitation', icon: 'grid_view', group: 'elections' },
  { id: 'government', label: 'Gov Structure', mobileLabel: 'Structure', icon: 'account_tree', group: 'structure' },
  { id: 'local-governance', label: 'Local Bodies', mobileLabel: 'Local', icon: 'location_city', group: 'structure' },
  { id: 'demographics', label: 'Demographics', mobileLabel: 'Census', icon: 'query_stats', group: 'structure' },
  { id: 'observatory', label: 'Data Observatory', mobileLabel: 'Observatory', icon: 'database', group: 'structure' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const {
    activeModule,
    setActiveModule,
    mode,
    setMode,
    toggleMode,
    theme,
    toggleTheme,
    railExpanded,
    toggleRail,
    navigationHistory,
    goBack,
    mobileMoreOpen,
    setMobileMoreOpen,
    apiDocsOpen,
    setApiDocsOpen,
    exportModalOpen,
    setExportModalOpen,
    setResearchCompareOpen,
  } = useAppStore();

  const [openApiData, setOpenApiData] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (apiDocsOpen && !openApiData) {
      api.getOpenApiSpec().then(setOpenApiData).catch(() => setOpenApiData(null));
    }
  }, [apiDocsOpen, openApiData]);

  const activeNavLabel =
    NAV_ITEMS.find((n) => n.id === activeModule)?.label ??
    (activeModule === 'assembly-detail'
      ? 'Assembly Constituency'
      : activeModule === 'election-detail'
      ? 'Election Tracker'
      : activeModule === 'topic-detail'
      ? 'Trending Topic'
      : activeModule === 'ai-assistant'
      ? 'Ask Janatantra'
      : 'Overview');

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface transition-colors duration-state-change">
      {/* Collapsible Desktop Icon Rail (hidden on mobile) */}
      <aside
        aria-label="Desktop Navigation Rail"
        className={`hidden md:flex min-h-screen sticky top-0 h-screen bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-r border-white/60 dark:border-white/5 shadow-[4px_0_16px_rgba(163,177,198,0.28)] dark:shadow-[4px_0_18px_rgba(4,8,14,0.65)] flex-col justify-between shrink-0 transition-all duration-surface-enter z-20 ${
          railExpanded ? 'w-60' : 'w-16'
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0">
          {/* Brand Mark */}
          <div className="h-16 px-3.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 flex items-center gap-2.5 overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => setActiveModule('overview')}
              className="w-9 h-9 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-md flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              aria-label="Go to JANATANTRA Overview"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                account_balance
              </span>
            </button>
            {railExpanded && (
              <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap tracking-tight">
                JANATANTRA
              </span>
            )}
          </div>

          {/* Primary Module Navigation (Grouped) */}
          <nav aria-label="Primary Modules" className="p-2.5 flex-1 overflow-y-auto no-scrollbar flex flex-col gap-3">
            {NAV_GROUPS.map((group, groupIdx) => {
              const items = NAV_ITEMS.filter((item) => item.group === group.id);
              return (
                <div
                  key={group.id}
                  className={
                    groupIdx > 0
                      ? 'pt-2.5 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex flex-col gap-1'
                      : 'flex flex-col gap-1'
                  }
                >
                  {railExpanded && (
                    <div className="px-2.5 pb-1 font-mono text-[10px] tracking-wider uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {group.label}
                    </div>
                  )}
                  {items.map((item) => {
                    const isActive = activeModule === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveModule(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        title={!railExpanded ? item.label : undefined}
                        className={`flex items-center gap-3 px-2.5 py-2 rounded-xl font-label text-label-md transition-all duration-state-change text-left whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                          isActive
                            ? 'neu-inset text-light-primary dark:text-dark-primary font-bold'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:neu-btn'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                          {item.icon}
                        </span>
                        {railExpanded && <span className="whitespace-nowrap">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Expand / Collapse Rail Control */}
        <div className="p-2.5 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
          <button
            type="button"
            onClick={toggleRail}
            aria-label={railExpanded ? 'Collapse navigation rail' : 'Expand navigation rail'}
            className="neu-btn w-full flex items-center justify-center gap-2 px-2.5 py-2 text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {railExpanded ? 'chevron_left' : 'chevron_right'}
            </span>
            {railExpanded && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Desktop Sticky Top Masthead */}
        <header className="hidden md:flex sticky top-0 z-30 h-16 bg-light-surface/85 dark:bg-dark-surface/85 backdrop-blur-md border-b border-white/50 dark:border-white/5 px-6 items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setActiveModule('overview')}
              className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap shrink-0 hover:text-light-primary dark:hover:text-dark-primary transition-colors"
            >
              JANATANTRA
            </button>
            <span className="hidden sm:inline-block font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant border-l border-light-outline-variant dark:border-dark-outline-variant pl-3 whitespace-nowrap truncate">
              INDIAN DEMOCRACY EXPLORER · {activeNavLabel.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {mode === 'research' && (
              <button
                type="button"
                onClick={() => setResearchCompareOpen(true)}
                className="neu-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  compare_arrows
                </span>
                <span>Compare Studio</span>
              </button>
            )}

            {/* Citizen / Research Mode Switcher (Neumorphic Inset Well) */}
            <div
              role="group"
              aria-label="Experience Mode"
              className="neu-inset inline-flex items-center p-1 gap-1"
            >
              <button
                type="button"
                aria-pressed={mode === 'citizen'}
                onClick={() => setMode('citizen')}
                className={`px-3 py-1 rounded-xl font-label text-label-md transition-all duration-state-change whitespace-nowrap shrink-0 ${
                  mode === 'citizen'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Citizen Mode
              </button>
              <button
                type="button"
                aria-pressed={mode === 'research'}
                onClick={() => setMode('research')}
                className={`px-3 py-1 rounded-xl font-label text-label-md transition-all duration-state-change whitespace-nowrap shrink-0 ${
                  mode === 'research'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Research Mode
              </button>
            </div>

            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="neu-btn inline-flex items-center justify-center w-9 h-9 text-light-on-surface dark:text-dark-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {theme === 'dark' ? 'light_mode' : 'dark_mode'}
              </span>
            </button>
          </div>
        </header>

        {/* Compact Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 h-14 bg-light-surface/90 dark:bg-dark-surface/90 backdrop-blur-md border-b border-white/50 dark:border-white/5 px-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveModule('overview')}
            className="flex items-center gap-2 shrink-0"
          >
            <div className="w-8 h-8 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center shrink-0 shadow-sm">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                account_balance
              </span>
            </div>
            <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              JANATANTRA
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleMode}
              className="neu-btn px-2.5 py-1 text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap"
            >
              {mode === 'research' ? 'Research' : 'Citizen'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="neu-btn inline-flex items-center justify-center w-8 h-8 text-light-on-surface dark:text-dark-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {theme === 'dark' ? 'light_mode' : 'dark_mode'}
              </span>
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-6 py-5 md:py-8 flex flex-col gap-6 md:gap-8">
          {(activeModule !== 'overview' || navigationHistory.length > 0) && (
            <nav
              aria-label="Workspace Back and Breadcrumb Navigation"
              className="flex flex-wrap items-center justify-between gap-3 -mb-2"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={goBack}
                  className="neu-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 font-label text-label-md text-light-primary dark:text-dark-primary whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>
                    {navigationHistory.length > 0
                      ? `Back to ${navigationHistory[navigationHistory.length - 1].label}`
                      : 'Back to Overview'}
                  </span>
                </button>
                {activeModule !== 'overview' && (
                  <button
                    type="button"
                    onClick={() => setActiveModule('overview')}
                    className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary hover:underline px-2 py-1"
                  >
                    Home
                  </button>
                )}
              </div>

              <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center gap-2">
                <span>JANATANTRA</span>
                <span aria-hidden="true">/</span>
                <span className="text-light-on-surface dark:text-dark-on-surface font-semibold">
                  {activeNavLabel}
                </span>
              </div>
            </nav>
          )}
          {children}

          {/* Data Freshness & Provenance Strip */}
          <footer className="neu-inset px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                LIVE &amp; VERIFIED SOURCES: DIGITAL SANSAD · ECI · STATE VIDHAN SABHA SYNC · CENSUS · LGD
              </span>
            </div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              GEOFENCED PORTALS BRIDGED HONESTLY — UNAVAILABLE FIELDS MARKED EXPLICITLY
            </span>
          </footer>
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation (5 items) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border-t border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-5"
      >
        {(
          [
            { id: 'overview', label: 'Overview', icon: 'dashboard' },
            { id: 'live-democracy', label: 'Live', icon: 'bolt' },
            { id: 'political-map', label: 'Map', icon: 'map' },
            { id: 'representatives', label: 'Leaders', icon: 'groups' },
          ] as const
        ).map((item) => {
          const isActive = activeModule === item.id && !mobileMoreOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveModule(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 ${
                isActive
                  ? 'text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {item.icon}
              </span>
              <span className="font-label text-label-sm">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMoreOpen(!mobileMoreOpen)}
          aria-expanded={mobileMoreOpen}
          className={`flex flex-col items-center justify-center gap-0.5 ${
            mobileMoreOpen ||
              ['ai-assistant', 'elections', 'election-commission', 'government', 'demographics', 'delimitation', 'local-governance', 'observatory'].includes(
                activeModule
              )
                ? 'text-light-primary dark:text-dark-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              menu
            </span>
            <span className="font-label text-label-sm">More</span>
          </button>
        </nav>

        {/* Mobile More Modules Drawer */}
        {mobileMoreOpen && (
          <div
            className="md:hidden fixed inset-0 z-40 bg-black/40 flex items-end"
            onClick={() => setMobileMoreOpen(false)}
          >
            <div
              className="w-full max-h-[75vh] overflow-y-auto bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t border-light-outline-variant dark:border-dark-outline-variant rounded-t-lg p-4 pb-6 flex flex-col gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Explore Modules
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMoreOpen(false)}
                  className="p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  aria-label="Close modules menu"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>
              {NAV_GROUPS.filter((g) => g.id !== 'explore').map((group) => (
                <div key={group.id} className="flex flex-col gap-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant px-1">
                    {group.label}
                  </div>
                  {NAV_ITEMS.filter((i) => i.group === group.id).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveModule(item.id)}
                      className={`flex items-center justify-between p-3 rounded-lg border text-left ${
                        activeModule === item.id
                          ? 'bg-light-surface-variant dark:bg-dark-surface-variant border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                        <span className="font-label text-label-lg">{item.label}</span>
                      </div>
                      <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                    </button>
                  ))}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Research Mode: OpenAPI Docs Modal */}
      {apiDocsOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setApiDocsOpen(false)}
        >
          <div
            className="neu-modal max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex items-center justify-between">
              <div>
                <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  JANATANTRA OpenAPI 3.0 Specification
                </h2>
                <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  GET /api/v1/openapi.json
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApiDocsOpen(false)}
                className="neu-btn p-2 text-light-on-surface dark:text-dark-on-surface"
                aria-label="Close API specification"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-3">
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Versioned civic, spatial M:N intersection, Census 2011, and delimitation REST endpoints served live by the application backend.
              </p>
              <pre className="p-4 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface overflow-x-auto">
                {openApiData ? JSON.stringify(openApiData, null, 2) : 'Loading OpenAPI specification...'}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Research Mode: Download Datasets Modal */}
      {exportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setExportModalOpen(false)}
        >
          <div
            className="neu-modal max-w-lg w-full flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                Download Verified Datasets
              </h2>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="neu-btn p-2 text-light-on-surface dark:text-dark-on-surface"
                aria-label="Close dataset download modal"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-5 flex flex-col gap-3">
              <a
                href="/api/v1/export/states-csv"
                download="janatantra-states-uts.csv"
                className="p-3.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    States &amp; Union Territories Master (CSV)
                  </div>
                  <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    36 rows · LGD codes, seats, Census 2011 baselines
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary">
                  download
                </span>
              </a>

              <a
                href="/api/v1/export/states-geojson"
                download="janatantra-india-states.geojson"
                className="p-3.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    India State &amp; UT Boundaries (GeoJSON)
                  </div>
                  <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    FeatureCollection · WGS84 EPSG:4326
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary">
                  download
                </span>
              </a>

              <a
                href="/api/v1/export/delimitation-xls"
                download="janatantra-delimitation-2026.xls"
                className="p-3.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Delimitation Bill 2026 Workbook (Excel .xls)
                  </div>
                  <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                    543 → 824 Lok Sabha, +50% Assembly &amp; 33% Women&apos;s Seats
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary">
                  table_view
                </span>
              </a>

              <a
                href="/api/v1/export/sir-xls"
                download="janatantra-sir-revision.xls"
                className="p-3.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    ECI Roll &amp; SIR Revision Tracker (Excel .xls)
                  </div>
                  <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Phase I (Bihar) &amp; Phase II (12 States/UTs)
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary">
                  table_view
                </span>
              </a>

              <a
                href="/api/v1/export/election-history-xls"
                download="janatantra-election-history.xls"
                className="p-3.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Historical Election Archive 1951–2025 (Excel .xls)
                  </div>
                  <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    18 Lok Sabha Cycles + State, Council &amp; Municipal Archive
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary">
                  history_edu
                </span>
              </a>

              <a
                href="/api/v1/export/bills-csv"
                download="janatantra-parliament-bills-2026.csv"
                className="p-3.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Parliament Bills Lifecycle 2026 (CSV)
                  </div>
                  <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    PRS BillTrack Status &amp; Ministries
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary">
                  download
                </span>
              </a>
            </div>
          </div>
        </div>
      )}
      {/* Constitutional Snapshot Drilldown, LS & RS MP Modals, and Research Comparison Studio */}
      <ConstitutionalDrilldownModal />
      <SansadMemberModal />
      <RajyaSabhaModal />
      <ResearchComparisonModal />
    </div>
  );
}
