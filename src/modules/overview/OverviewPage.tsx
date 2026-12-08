import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import { INDIA_SVG_PATHS } from '../../data/indiaSvgPaths';
import { NewsThumbnail } from '../../components/news/NewsThumbnail';
import type {
  CivicNewsItem,
  ElectionEventRecord,
  ParliamentBillRecord,
  ParliamentarySessionRecord,
  SearchResultItem,
  StateUnit,
  TrendingTopicRecord,
} from '../../types/domain';

function latLngToSvg(lat: number, lng: number): [number, number] {
  const x = ((lng - 68.193) / (97.401 - 68.193)) * (388.7 - 12.5) + 12.5;
  const y = ((35.491 - lat) / (35.491 - 6.762)) * (426.4 - 34.7) + 34.7;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

const FEATURED_NODES = [
  {
    id: 'dl',
    label: 'New Delhi (PC-04)',
    stateId: 'in-dl',
    pcId: 'pc-new-delhi',
    pcName: 'New Delhi',
    coords: latLngToSvg(28.6139, 77.209),
  },
  {
    id: 'up',
    label: 'Varanasi (PC-77)',
    stateId: 'in-up',
    pcId: 'pc-varanasi',
    pcName: 'Varanasi',
    coords: latLngToSvg(25.3176, 82.9739),
  },
  {
    id: 'jh',
    label: 'Bokaro / Dhanbad · 827001',
    stateId: 'in-jh',
    pcId: 'pc-dhanbad',
    pcName: 'Dhanbad',
    coords: latLngToSvg(23.6693, 86.1511),
  },
  {
    id: 'mh',
    label: 'Mumbai North (PC-26)',
    stateId: 'in-mh',
    pcId: 'pc-mumbai-north',
    pcName: 'Mumbai North',
    coords: latLngToSvg(19.229, 72.857),
  },
  {
    id: 'ka',
    label: 'Bangalore South (PC-26)',
    stateId: 'in-ka',
    pcId: 'pc-bengaluru-south',
    pcName: 'Bangalore South',
    coords: latLngToSvg(12.9279, 77.5833),
  },
];

export function OverviewPage() {
  const {
    mode,
    setActiveModule,
    navigateToMapEntity,
    navigateToAssembly,
    setDrilldownModal,
    setSelectedSansadMpsno,
    openRajyaSabhaMember,
    openElectionCommission,
    openLiveDemocracy,
    navigateToElection,
    navigateToTopic,
    setApiDocsOpen,
    setExportModalOpen,
    setResearchCompareOpen,
  } = useAppStore();

  const [atlasLayer, setAtlasLayer] = useState<'electoral' | 'admin'>('electoral');
  const [states, setStates] = useState<StateUnit[]>([]);
  const [hoveredStateId, setHoveredStateId] = useState<string | null>(null);
  const [pinnedStateId, setPinnedStateId] = useState<string>('in-jh');
  const [query, setQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState('ALL');
  const [suggestions, setSuggestions] = useState<SearchResultItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [liveSyncSummary, setLiveSyncSummary] = useState<{
    syncedStateCount: number;
    syncedMlaTotal: number;
  } | null>(null);
  const [syncingPortals, setSyncingPortals] = useState(false);
  const [liveNewsroom, setLiveNewsroom] = useState<{
    activeElections: ElectionEventRecord[];
    upcomingElections: ElectionEventRecord[];
    latestNews: CivicNewsItem[];
    trendingTopics: TrendingTopicRecord[];
    sessions: ParliamentarySessionRecord[];
    bills: ParliamentBillRecord[];
  } | null>(null);
  const [newsroomTab, setNewsroomTab] = useState<'news' | 'polls' | 'parliament'>('news');
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api
      .getStates()
      .then((res) => setStates(res.data))
      .catch(() => setStates([]));

    api
      .getLiveSyncStatus()
      .then((res) =>
        setLiveSyncSummary({
          syncedStateCount: res.data.syncedStateCount,
          syncedMlaTotal: res.data.syncedMlaTotal,
        })
      )
      .catch(() => setLiveSyncSummary(null));

    api
      .getLiveDemocracyOverview()
      .then((res) =>
        setLiveNewsroom({
          activeElections: res.data.activeElections,
          upcomingElections: res.data.upcomingElections,
          latestNews: res.data.latestNews,
          trendingTopics: res.data.trendingTopics,
          sessions: res.data.sessions,
          bills: res.data.bills,
        })
      )
      .catch(() => setLiveNewsroom(null));
  }, []);

  const handleForceLiveSync = () => {
    setSyncingPortals(true);
    api
      .refreshLiveSync()
      .then((res) =>
        setLiveSyncSummary({
          syncedStateCount: res.data.syncedStateCount,
          syncedMlaTotal: res.data.syncedMlaTotal,
        })
      )
      .catch(() => null)
      .finally(() => setSyncingPortals(false));
  };

  const stateById = useMemo(() => new Map(states.map((s) => [s.id, s])), [states]);
  const spotlightState = stateById.get(hoveredStateId ?? pinnedStateId) ?? states[0] ?? null;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      setActiveIndex(-1);
      return;
    }
    const timer = setTimeout(() => {
      setIsSearching(true);
      api
        .search(trimmed, searchCategory)
        .then((res) => {
          setSuggestions(res.data);
          setActiveIndex(-1);
          setShowSuggestions(true);
        })
        .catch(() => setSuggestions([]))
        .finally(() => setIsSearching(false));
    }, 160);
    return () => clearTimeout(timer);
  }, [query, searchCategory]);

  const handleSelectSuggestion = (item: SearchResultItem) => {
    setShowSuggestions(false);
    setActiveIndex(-1);
    setQuery(item.title);

    if (item.category === 'Representative' && /^\d+$/.test(item.entityId)) {
      setSelectedSansadMpsno(Number(item.entityId));
      return;
    }

    if (item.category === 'Rajya Sabha MP' && /^\d+$/.test(item.entityId)) {
      openRajyaSabhaMember(Number(item.entityId));
      return;
    }

    if (item.category === 'Assembly AC' || item.category === 'MLA') {
      navigateToAssembly(item.acId ?? item.entityId, item.stateId ?? null);
      return;
    }

    if (item.targetModule === 'political-map') {
      const isPc = item.category === 'Lok Sabha PC' || item.category === 'PIN Code';
      const isDist = item.category === 'District';
      navigateToMapEntity({
        stateId: item.stateId ?? item.entityId,
        constituencyId: isPc || isDist ? item.entityId : null,
        constituencyName:
          item.category === 'Lok Sabha PC'
            ? item.title.replace(/\s*\(PC-\d+\)\s*$/i, '').replace(/\s*\(Lok Sabha PC\)\s*$/i, '')
            : isDist
            ? item.title.replace(/\s*\(District\)\s*$/i, '')
            : null,
        layer: isPc ? 'lok_sabha' : isDist ? 'districts' : 'states',
      });
    } else {
      setActiveModule(item.targetModule);
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === 'Escape') setShowSuggestions(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && suggestions[activeIndex]) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setShowSuggestions(false);
      setActiveIndex(-1);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && suggestions[activeIndex]) {
      handleSelectSuggestion(suggestions[activeIndex]);
      return;
    }
    if (suggestions.length > 0) {
      handleSelectSuggestion(suggestions[0]);
      return;
    }
    if (query.trim()) {
      api
        .search(query.trim(), searchCategory)
        .then((res) => {
          if (res.data.length > 0) {
            handleSelectSuggestion(res.data[0]);
          } else {
            setShowSuggestions(true);
          }
        })
        .catch(() => setShowSuggestions(true));
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* 1. Asymmetric Editorial Hero Command Stage */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="relative z-30 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        {/* Left Command & Universal Search Card (7 cols) */}
        <div className="lg:col-span-7 neu-card p-6 md:p-8 flex flex-col justify-between gap-6">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="font-semibold text-light-secondary dark:text-dark-secondary">
                Digital Sansad · ECI Rolls · Vidhan Sabha Sync
              </span>
              {liveSyncSummary && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {liveSyncSummary.syncedMlaTotal.toLocaleString('en-IN')} MLAs Synced ({liveSyncSummary.syncedStateCount} States)
                  </span>
                </>
              )}
            </div>

            <h1 className="font-display text-display-lg-mobile md:text-[40px] md:leading-[46px] md:tracking-[-0.8px] font-extrabold text-light-on-surface dark:text-dark-on-surface text-balance">
              Explore India’s living democracy in real time.
            </h1>

            <p className="font-body text-body-md md:text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
              {mode === 'research'
                ? 'Research Mode active: compare States, Assembly rolls & Delimitation 2026 seat projections side-by-side, inspect ECI SIR audits, and export structured datasets.'
                : 'Search across 28 States, 8 Union Territories, 543 Lok Sabha seats, 4,182 Assembly Constituencies, sitting MPs & MLAs, ECI SIR rolls, or PIN codes like 827001 Bokaro.'}
            </p>
          </div>

          {/* Search Container + Quick Action Jumps */}
          <div ref={searchContainerRef} className="relative z-40 flex flex-col gap-3">
            {mode === 'research' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    'ALL',
                    'State / UT',
                    'Lok Sabha PC',
                    'Assembly AC',
                    'District',
                    'Representative',
                    'Rajya Sabha MP',
                    'MLA',
                    'PIN Code',
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSearchCategory(cat)}
                    className={`px-2.5 py-1 rounded-xl font-mono text-mono-sm transition-all whitespace-nowrap shrink-0 ${
                      searchCategory === cat
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                        : 'neu-btn text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSearchSubmit} role="search" className="relative w-full">
              <div className="neu-inset flex items-center w-full focus-within:ring-2 focus-within:ring-light-primary/35 dark:focus-within:ring-dark-primary/35">
                <span
                  className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary pl-4 shrink-0"
                  aria-hidden="true"
                >
                  travel_explore
                </span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  onFocus={() => {
                    if (query.trim() && (suggestions.length > 0 || !isSearching)) {
                      setShowSuggestions(true);
                    }
                  }}
                  aria-label="Search states, constituencies, districts, MPs, MLAs, or PIN codes"
                  aria-expanded={showSuggestions}
                  aria-autocomplete="list"
                  placeholder="Search Jharkhand, Bokaro, Shwettaa Singh, 827001, Varanasi, Rahul Gandhi..."
                  className="w-full bg-transparent border-0 px-3 py-3.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:outline-none focus:ring-0"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setSuggestions([]);
                      setShowSuggestions(false);
                    }}
                    aria-label="Clear search query"
                    className="p-1.5 mr-1 text-light-outline dark:text-dark-outline hover:text-light-on-surface dark:hover:text-dark-on-surface"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Submit search"
                  className="mr-1.5 px-4 py-2 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-md font-label text-label-md hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  {isSearching ? 'Searching...' : 'Explore'}
                </button>
              </div>

              <AnimatePresence>
                {showSuggestions && query.trim().length > 0 && (
                  <motion.ul
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.14 }}
                    role="listbox"
                    aria-label="Search suggestions"
                    className="neu-popover absolute left-0 right-0 z-50 mt-2 max-h-96 overflow-y-auto divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40"
                  >
                    {suggestions.length === 0 ? (
                      <li className="px-4 py-3 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {isSearching
                          ? `Searching civic index for "${query}"...`
                          : `No matching civic records found for "${query}". Try Jharkhand, Bokaro, Dhanbad, 827001, Wayanad, or an MP/MLA name.`}
                      </li>
                    ) : (
                      suggestions.map((item, idx) => {
                        const isFocused = idx === activeIndex;
                        return (
                          <li key={item.id} role="option" aria-selected={isFocused}>
                            <button
                              type="button"
                              onMouseEnter={() => setActiveIndex(idx)}
                              onClick={() => handleSelectSuggestion(item)}
                              className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                                isFocused
                                  ? 'bg-light-surface-variant/70 dark:bg-dark-surface-variant/70 text-light-primary dark:text-dark-primary'
                                  : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low/60 dark:hover:bg-dark-surface-container/60'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-body text-body-md font-medium truncate">
                                  {item.title}
                                </div>
                                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                                  {item.subtitle}
                                </div>
                              </div>
                              <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary shrink-0">
                                {item.category} · {item.code}
                              </span>
                            </button>
                          </li>
                        );
                      })
                    )}
                  </motion.ul>
                )}
              </AnimatePresence>
            </form>

            {/* Quick Jump Controls + Research Utilities */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigateToAssembly('ac-in-jh-036', 'in-jh')}
                  className="neu-btn px-3 py-1.5 text-light-secondary dark:text-dark-secondary font-mono text-mono-sm whitespace-nowrap shrink-0"
                >
                  Bokaro AC-36 · 827001
                </button>
                <button
                  type="button"
                  onClick={() => openElectionCommission('sir-tracker')}
                  className="neu-btn px-3 py-1.5 text-light-primary dark:text-dark-primary font-mono text-mono-sm whitespace-nowrap shrink-0"
                >
                  SIR 2025–2026 Tracker
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigateToMapEntity({
                      stateId: 'in-jh',
                      constituencyId: 'pc-dhanbad',
                      constituencyName: 'Dhanbad',
                      layer: 'lok_sabha',
                    })
                  }
                  className="neu-btn px-3 py-1.5 text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm whitespace-nowrap shrink-0"
                >
                  Jharkhand · 81 ACs
                </button>
              </div>

              {mode === 'research' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setResearchCompareOpen(true)}
                    className="neu-btn inline-flex items-center gap-1 px-3 py-1.5 text-light-secondary dark:text-dark-secondary font-label text-label-sm whitespace-nowrap"
                  >
                    Compare Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => setApiDocsOpen(true)}
                    className="neu-btn px-3 py-1.5 text-light-on-surface dark:text-dark-on-surface font-label text-label-sm whitespace-nowrap"
                  >
                    API Docs
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap"
                  >
                    Export CSV
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Architectural Visual Stage (5 cols — crisp imagery with measured scrim) */}
        <div className="lg:col-span-5 neu-card relative overflow-hidden min-h-[280px] flex flex-col justify-between p-6">
          <img
            src="/src/assets/images/civic_hero_backdrop_1796465819165.jpg"
            alt="Civic dome architectural illustration representing Indian Parliament and democracy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/48 to-slate-950/20" />

          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="font-mono text-mono-sm text-white/90 font-semibold">
              REPUBLIC OF INDIA · 2026
            </span>
            <button
              type="button"
              onClick={handleForceLiveSync}
              disabled={syncingPortals}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/65 hover:bg-slate-950/85 text-white border border-white/20 backdrop-blur-sm font-label text-label-sm transition-colors whitespace-nowrap shrink-0"
            >
              <span
                className={`material-symbols-outlined text-[15px] ${syncingPortals ? 'animate-spin' : ''}`}
                aria-hidden="true"
              >
                sync
              </span>
              <span>{syncingPortals ? 'Syncing...' : 'Refresh Live Sync'}</span>
            </button>
          </div>

          <div className="relative z-10 flex flex-col gap-3">
            <div>
              <div className="font-mono text-mono-sm text-amber-300 font-semibold">
                96.88 CR REGISTERED ELECTORS · 10.52L BOOTHS
              </div>
              <h2 className="font-headline text-headline-md text-white mt-0.5 text-balance">
                Parliament, Assemblies, ECI Rolls &amp; OpenStreetMap GIS
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/15">
              <button
                type="button"
                onClick={() => navigateToMapEntity({ layer: 'lok_sabha' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-light-secondary dark:bg-dark-secondary text-white font-label text-label-md hover:opacity-95 whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  map
                </span>
                <span>Open Political Atlas</span>
              </button>
              <button
                type="button"
                onClick={() => openLiveDemocracy('live-results')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white backdrop-blur-sm font-label text-label-sm whitespace-nowrap"
              >
                <span>Live Democracy Hub →</span>
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 2. Full-Width Constitutional Snapshot Drilldown Strip (4 Interactive Cards) */}
      <section aria-label="Constitutional Snapshot Drilldowns" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Constitutional Chambers &amp; Federal Units
          </h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Click any figure to drill into live MPs, MLAs, parties &amp; Delimitation 2026
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          <button
            type="button"
            onClick={() => setDrilldownModal('lok-sabha')}
            className="neu-card-interactive group text-left p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
                543
              </span>
              <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary group-hover:underline">
                Drilldown →
              </span>
            </div>
            <div>
              <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                Lok Sabha Seats
              </div>
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                18th House · 2026 Bill → 824 seats
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setDrilldownModal('rajya-sabha')}
            className="neu-card-interactive group text-left p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
                245
              </span>
              <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary group-hover:underline">
                Drilldown →
              </span>
            </div>
            <div>
              <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                Rajya Sabha Seats
              </div>
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                244 Sitting Members · Digital Sansad
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setDrilldownModal('assembly')}
            className="neu-card-interactive group text-left p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
                4,120+
              </span>
              <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary group-hover:underline">
                Drilldown →
              </span>
            </div>
            <div>
              <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                Assembly Seats
              </div>
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                31 Legislatures + Live MLAs
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setDrilldownModal('states')}
            className="neu-card-interactive group text-left p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
                28 / 8
              </span>
              <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary group-hover:underline">
                Drilldown →
              </span>
            </div>
            <div>
              <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                States &amp; UTs
              </div>
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                Relational State Graph Inspector
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* 3. Interactive India Vector Atlas + Live State Spotlight Inspector */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Clean Single-Elevation India Map Stage (7 cols) */}
        <article className="lg:col-span-7 neu-card p-5 md:p-6 flex flex-col justify-between gap-4">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Political &amp; Administrative Atlas
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Hover any State to preview it on the right, or click to launch OpenStreetMap GIS boundaries.
              </p>
            </div>

            <div className="neu-inset p-1 inline-flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setAtlasLayer('electoral')}
                className={`px-3 py-1.5 rounded-xl font-label text-label-sm transition-all whitespace-nowrap ${
                  atlasLayer === 'electoral'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Lok Sabha (543)
              </button>
              <button
                type="button"
                onClick={() => setAtlasLayer('admin')}
                className={`px-3 py-1.5 rounded-xl font-label text-label-sm transition-all whitespace-nowrap ${
                  atlasLayer === 'admin'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                Assembly &amp; Dist
              </button>
            </div>
          </header>

          <div className="flex flex-col sm:flex-row items-center justify-around gap-5 py-2">
            <svg
              viewBox="0 20 400 420"
              className="w-64 h-68 sm:w-72 sm:h-76 text-light-primary dark:text-dark-primary select-none drop-shadow-sm shrink-0"
              role="img"
              aria-label="Interactive map of all Indian States and Union Territories"
            >
              {INDIA_SVG_PATHS.map((st) => {
                const isActive = (hoveredStateId ?? pinnedStateId) === st.id;
                const stateObj = stateById.get(st.id);
                const seats = stateObj?.lokSabhaSeats ?? 0;
                const fillOpacity = isActive
                  ? 0.78
                  : atlasLayer === 'electoral'
                  ? seats >= 35
                    ? 0.36
                    : seats >= 15
                    ? 0.24
                    : 0.14
                  : 0.22;
                return (
                  <path
                    key={st.id}
                    d={st.d}
                    fill={isActive ? 'var(--color-light-secondary)' : 'currentColor'}
                    fillOpacity={fillOpacity}
                    stroke="currentColor"
                    strokeOpacity={isActive ? 1 : 0.58}
                    strokeWidth={isActive ? 1.6 : 0.8}
                    className="cursor-pointer transition-all duration-150"
                    onMouseEnter={() => {
                      setHoveredStateId(st.id);
                      setPinnedStateId(st.id);
                    }}
                    onMouseLeave={() => setHoveredStateId(null)}
                    onClick={() =>
                      navigateToMapEntity({
                        stateId: st.id,
                        layer: atlasLayer === 'electoral' ? 'lok_sabha' : 'assembly',
                      })
                    }
                  >
                    <title>
                      {stateObj
                        ? `${stateObj.name} (${stateObj.lokSabhaSeats} LS · ${stateObj.assemblySeats ?? 0} AC · ${stateObj.districtsCount} Districts)`
                        : st.id.toUpperCase()}
                    </title>
                  </path>
                );
              })}

              {FEATURED_NODES.map((node) => (
                <g
                  key={node.id}
                  className="cursor-pointer"
                  onMouseEnter={() => setPinnedStateId(node.stateId)}
                  onClick={() =>
                    navigateToMapEntity({
                      stateId: node.stateId,
                      constituencyId: node.pcId,
                      constituencyName: node.pcName,
                      layer: 'lok_sabha',
                    })
                  }
                >
                  <title>{node.label}</title>
                  <circle
                    cx={node.coords[0]}
                    cy={node.coords[1]}
                    r={4.5}
                    className="fill-light-secondary dark:fill-dark-secondary stroke-white dark:stroke-dark-surface"
                    strokeWidth={1.5}
                  />
                </g>
              ))}
            </svg>

            <div className="flex flex-col gap-3 max-w-xs w-full">
              <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Featured Parliamentary Hubs
              </div>
              <div className="flex flex-col gap-1.5">
                {FEATURED_NODES.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onMouseEnter={() => setPinnedStateId(node.stateId)}
                    onClick={() =>
                      navigateToMapEntity({
                        stateId: node.stateId,
                        constituencyId: node.pcId,
                        constituencyName: node.pcName,
                        layer: 'lok_sabha',
                      })
                    }
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container text-left transition-colors"
                  >
                    <span className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                      {node.label}
                    </span>
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary shrink-0">
                      OSM →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-light-outline-variant/45 dark:border-dark-outline-variant/45 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span>OpenStreetMap Leaflet GIS · Polygon Highlighting</span>
            <span>36 States · 543 PCs · 4,182 ACs</span>
          </footer>
        </article>

        {/* Live State Spotlight Inspector (5 cols) */}
        <article className="lg:col-span-5 neu-card p-5 md:p-6 flex flex-col justify-between gap-5">
          {spotlightState ? (
            <>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
                    Live State Spotlight · {spotlightState.isoCode}
                  </span>
                  <select
                    aria-label="Select state to preview in spotlight"
                    value={spotlightState.id}
                    onChange={(e) => setPinnedStateId(e.target.value)}
                    className="neu-inset px-2.5 py-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface max-w-[170px]"
                  >
                    {states.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    {spotlightState.name}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                    {spotlightState.type === 'STATE' ? 'State' : 'Union Territory'} · Capital: {spotlightState.capital} · {spotlightState.region} India
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="neu-inset p-3.5">
                    <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Lok Sabha / Rajya Sabha
                    </div>
                    <div className="font-mono text-headline-sm text-light-primary dark:text-dark-primary tabular-nums mt-0.5">
                      {spotlightState.lokSabhaSeats} LS · {spotlightState.rajyaSabhaSeats} RS
                    </div>
                  </div>
                  <div className="neu-inset p-3.5">
                    <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Vidhan Sabha / Districts
                    </div>
                    <div className="font-mono text-headline-sm text-light-secondary dark:text-dark-secondary tabular-nums mt-0.5">
                      {spotlightState.assemblySeats ?? 'UT'} AC · {spotlightState.districtsCount} Dist
                    </div>
                  </div>
                  <div className="neu-inset p-3.5">
                    <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Population (2011)
                    </div>
                    <div className="font-mono text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
                      {(spotlightState.population2011 / 10000000).toFixed(2)} Cr
                    </div>
                  </div>
                  <div className="neu-inset p-3.5">
                    <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Literacy / Urban
                    </div>
                    <div className="font-mono text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
                      {spotlightState.literacyRate2011 ?? '—'}% · {spotlightState.urbanPercent2011 ?? '—'}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    navigateToMapEntity({
                      stateId: spotlightState.id,
                      layer: spotlightState.assemblySeats ? 'assembly' : 'lok_sabha',
                    })
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 text-center"
                >
                  Open {spotlightState.name} on OSM Map →
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDrilldownModal('states')}
                    className="neu-btn px-3 py-2 font-label text-label-sm text-light-primary dark:text-dark-primary text-center"
                  >
                    All States Graph
                  </button>
                  <button
                    type="button"
                    onClick={() => openElectionCommission('state-voter-data')}
                    className="neu-btn px-3 py-2 font-label text-label-sm text-light-secondary dark:text-dark-secondary text-center"
                  >
                    ECI Roll Data
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="py-16 text-center font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Loading Indian State telemetry...
            </div>
          )}
        </article>
      </section>

      {/* 4. Unified Live Democracy & Newsroom Briefing (Clean Tabbed Hub) */}
      {liveNewsroom && (
        <section aria-label="Live Democracy & Newsroom Briefing" className="neu-card p-5 md:p-6 flex flex-col gap-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm md:text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Live Democracy &amp; Newsroom Briefing
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Verified political dispatches, active &amp; upcoming polls, trending topics, and Parliament 2026 legislative business.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="neu-inset p-1 inline-flex items-center gap-1">
                {(
                  [
                    { id: 'news', label: 'Latest News' },
                    { id: 'polls', label: 'Live & Upcoming Polls' },
                    { id: 'parliament', label: 'Topics & Parliament' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setNewsroomTab(t.id)}
                    className={`px-3 py-1.5 rounded-xl font-label text-label-sm transition-all whitespace-nowrap shrink-0 ${
                      newsroomTab === t.id
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  openLiveDemocracy(
                    newsroomTab === 'polls'
                      ? 'live-results'
                      : newsroomTab === 'parliament'
                      ? 'parliament'
                      : 'news'
                  )
                }
                className="neu-btn px-3 py-2 font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
              >
                Open Full Hub →
              </button>
            </div>
          </div>

          {newsroomTab === 'news' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {liveNewsroom.latestNews[0] && (
                <a
                  href={liveNewsroom.latestNews[0].sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="lg:col-span-5 neu-inset p-4 flex flex-col justify-between gap-3 group hover:ring-1 hover:ring-light-primary/40 transition-all"
                >
                  <div className="flex flex-col gap-3">
                    <NewsThumbnail
                      imageUrl={liveNewsroom.latestNews[0].imageUrl}
                      sourceName={liveNewsroom.latestNews[0].sourceName}
                      category={liveNewsroom.latestNews[0].category}
                      attribution={liveNewsroom.latestNews[0].imageAttribution}
                      aspect="lead"
                    />
                    <div className="font-mono text-[11px] text-light-secondary dark:text-dark-secondary font-semibold">
                      Lead Story · {liveNewsroom.latestNews[0].sourceName} · {liveNewsroom.latestNews[0].relativeTime}
                    </div>
                    <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary">
                      {liveNewsroom.latestNews[0].title}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                      {liveNewsroom.latestNews[0].summary}
                    </p>
                  </div>
                  <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                    Read Original Dispatch ↗
                  </span>
                </a>
              )}

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {liveNewsroom.latestNews.slice(1, 5).map((item) => (
                  <a
                    key={item.id}
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="neu-inset p-3.5 flex flex-col justify-between gap-2.5 group hover:ring-1 hover:ring-light-primary/40 transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <NewsThumbnail
                        imageUrl={item.imageUrl}
                        sourceName={item.sourceName}
                        attribution={item.imageAttribution}
                        category={item.category}
                        aspect="compact"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-[10px] text-light-secondary dark:text-dark-secondary font-semibold truncate">
                          {item.sourceName} · {item.relativeTime}
                        </div>
                        <h4 className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary line-clamp-3 mt-1">
                          {item.title}
                        </h4>
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {newsroomTab === 'polls' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[...liveNewsroom.activeElections, ...liveNewsroom.upcomingElections].slice(0, 6).map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => navigateToElection(el.id)}
                  className="neu-inset p-4 text-left hover:ring-1 hover:ring-light-primary/40 transition-all flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="font-semibold text-light-primary dark:text-dark-primary">
                      {el.authorityShort} · {el.level}
                    </span>
                    <span className="text-light-secondary dark:text-dark-secondary font-semibold">
                      {el.status}
                    </span>
                  </div>
                  <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {el.shortTitle}
                  </div>
                  <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Seats: {el.totalSeats} · Won: {el.seatsDeclared} · Leading: {el.seatsLeadingCount}
                  </div>
                </button>
              ))}
            </div>
          )}

          {newsroomTab === 'parliament' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {liveNewsroom.trendingTopics.slice(0, 4).map((tp) => (
                  <button
                    key={tp.id}
                    type="button"
                    onClick={() => navigateToTopic(tp.id)}
                    className="neu-inset p-4 text-left hover:ring-1 hover:ring-light-primary/40 transition-all flex flex-col justify-between gap-1.5"
                  >
                    <div className="font-mono text-[11px] text-light-secondary dark:text-dark-secondary font-semibold tabular-nums">
                      {tp.category} · {tp.independentSourceCount} Sources
                    </div>
                    <div className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      {tp.title}
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                      {tp.neutralSummary}
                    </p>
                  </button>
                ))}
              </div>
              <div className="lg:col-span-5 neu-inset p-4 flex flex-col justify-between gap-3">
                {liveNewsroom.sessions[0] && (
                  <div>
                    <div className="font-mono text-[11px] text-light-primary dark:text-dark-primary font-semibold">
                      Parliament Watch · {liveNewsroom.sessions[0].status}
                    </div>
                    <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface mt-0.5">
                      {liveNewsroom.sessions[0].name}
                    </h3>
                    <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums mt-1">
                      {liveNewsroom.sessions[0].commencementDate} → {liveNewsroom.sessions[0].conclusionDate} ·{' '}
                      {liveNewsroom.sessions[0].plannedSittings ?? 'TBD'} Sittings
                    </div>
                  </div>
                )}
                <div className="flex flex-col gap-1.5">
                  {liveNewsroom.bills.slice(0, 3).map((b) => (
                    <div key={b.id} className="text-body-sm flex items-center justify-between gap-2 py-1 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40">
                      <span className="truncate font-medium">{b.title}</span>
                      <span className="font-mono text-[11px] text-light-secondary dark:text-dark-secondary shrink-0">
                        {b.status}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => openLiveDemocracy('parliament')}
                  className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline text-left"
                >
                  View All 2026 Bills &amp; Sessions →
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 5. Core Democracy Pillars (3 Concise Showcases) */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Explore Democracy by Pillar
          </h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Representatives · ECI &amp; SIR · Delimitation 2026 &amp; Local Tiers
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          <button
            type="button"
            onClick={() => setActiveModule('representatives')}
            className="neu-card-interactive overflow-hidden text-left flex flex-col justify-between group"
          >
            <div className="relative h-40 w-full overflow-hidden bg-slate-900">
              <img
                src="/src/assets/images/parliament_chamber_visual_1796465820109.jpg"
                alt="Parliamentary assembly chamber interior"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <span className="absolute bottom-3 left-4 font-mono text-mono-sm text-white/95 font-semibold">
                545 LS · 244 RS · 4,182 ACs
              </span>
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between gap-2">
              <div>
                <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  MPs &amp; State MLAs
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  Digital Sansad live portraits, debates, attendance &amp; synced State MLA rosters.
                </p>
              </div>
              <span className="font-label text-label-md text-light-primary dark:text-dark-primary mt-2">
                Inspect Representatives →
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openElectionCommission('overview')}
            className="neu-card-interactive overflow-hidden text-left flex flex-col justify-between group"
          >
            <div className="relative h-40 w-full overflow-hidden bg-slate-900">
              <img
                src="/src/assets/images/eci_ballot_visual_1796465820670.jpg"
                alt="Electronic voting ballot unit"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <span className="absolute bottom-3 left-4 font-mono text-mono-sm text-white/95 font-semibold">
                ECI Rolls · SIR 2025–2026
              </span>
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between gap-2">
              <div>
                <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Election Commission &amp; SIR
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  96.88 Cr electors, Form 6/7/8 portals &amp; Special Intensive Revision audits.
                </p>
              </div>
              <span className="font-label text-label-md text-light-secondary dark:text-dark-secondary mt-2">
                Open ECI Explorer →
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule('delimitation')}
            className="neu-card-interactive overflow-hidden text-left flex flex-col justify-between group"
          >
            <div className="relative h-40 w-full overflow-hidden bg-slate-900">
              <img
                src="/src/assets/images/rural_urban_india_1796465821500.jpg"
                alt="Rural farmland transitioning to urban municipal civic skyline in India"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <span className="absolute bottom-3 left-4 font-mono text-mono-sm text-white/95 font-semibold">
                Delimitation 2026 · PRI &amp; ULB
              </span>
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between gap-2">
              <div>
                <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Delimitation &amp; Local Tiers
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  Model 543 → 824 LS seat projections, 33% Women&apos;s Reservation &amp; LGD tiers.
                </p>
              </div>
              <span className="font-label text-label-md text-light-primary dark:text-dark-primary mt-2">
                Launch 2026 Simulator →
              </span>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
}
