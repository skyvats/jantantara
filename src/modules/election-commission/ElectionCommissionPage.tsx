import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { EChartBox } from '../../components/charts/EChartBox';
import { CivicPulseFeed } from '../../components/news/CivicPulseFeed';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type {
  DataImportRun,
  ElectionCommissionSubView,
  GeoFeatureCollection,
  SirAssemblyRecord,
  SirDistrictRecord,
  SirStateRecord,
  StateElectoralStatistics,
  StateMlaSourceRegistry,
} from '../../types/domain';

const SUB_VIEWS: { id: ElectionCommissionSubView; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: 'verified_user' },
  { id: 'electoral-statistics', label: 'Electoral Statistics', icon: 'bar_chart' },
  { id: 'state-voter-data', label: 'State Voter Map & Data', icon: 'map' },
  { id: 'lok-sabha-voter-data', label: 'Lok Sabha Rolls', icon: 'how_to_vote' },
  { id: 'assembly-voter-data', label: 'Assembly Rolls', icon: 'list_alt' },
  { id: 'sir-tracker', label: 'SIR Roll Tracker', icon: 'fact_check' },
  { id: 'additions-deletions', label: 'Additions & Deletions', icon: 'sync_alt' },
  { id: 'roll-history', label: 'Roll History', icon: 'history' },
  { id: 'voter-registration', label: 'Voter Registration', icon: 'person_add' },
  { id: 'official-resources', label: 'Official Resources', icon: 'link' },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function ElectionCommissionPage() {
  const {
    theme,
    ecSubView,
    setEcSubView,
    navigateToAssembly,
    navigateToMapEntity,
  } = useAppStore();

  const [overview, setOverview] = useState<{
    referenceCycle: string;
    statesCount: number;
    totalRegisteredElectors: number;
    maleElectors: number;
    femaleElectors: number;
    thirdGenderElectors: number;
    totalVotesCast: number;
    nationalTurnoutPercent: number;
    totalPollingBooths: number;
    sirPhase1Count: number;
    sirPhase2Count: number;
    sirActiveCount: number;
    officialRegistrationPortal: string;
    stateStatistics: StateElectoralStatistics[];
  } | null>(null);

  const [sirOverview, setSirOverview] = useState<{
    formulaBanner: string;
    phase1States: number;
    phase2States: number;
    publishedStatesCount: number;
    aggregatePreSirPublished: number;
    aggregateFinalPublished: number;
    aggregateNetDeltaPublished: number;
    aggregateNetPercentPublished: number | null;
    states: SirStateRecord[];
    importLogs: DataImportRun[];
  } | null>(null);

  const [sirDistricts, setSirDistricts] = useState<SirDistrictRecord[]>([]);
  const [sirAssemblies, setSirAssemblies] = useState<SirAssemblyRecord[]>([]);
  const [sirLevel, setSirLevel] = useState<'states' | 'districts' | 'assemblies'>('states');
  const [sirStateFilter, setSirStateFilter] = useState('ALL');
  const [sirImportOpen, setSirImportOpen] = useState(false);
  const [sirImportText, setSirImportText] = useState(
    'in-jh,26240000,25610000,630000,310000,25920000,CEO Jharkhand Draft SIR Summary'
  );
  const [sirImportStatus, setSirImportStatus] = useState<string | null>(null);

  const [constStateFilter, setConstStateFilter] = useState('in-jh');
  const [lsConstStats, setLsConstStats] = useState<
    Array<{
      id: string;
      code: string;
      name: string;
      stateId: string;
      stateName: string;
      totalElectors: number | null;
      turnoutPercent: number | null;
      category?: string;
    }>
  >([]);
  const [acConstStats, setAcConstStats] = useState<
    Array<{
      id: string;
      code: string;
      name: string;
      stateId: string;
      stateName: string;
      districtName?: string;
      totalElectors: number | null;
      maleElectors?: number | null;
      femaleElectors?: number | null;
      pollingBooths?: number | null;
      turnoutPercent: number | null;
      category?: string;
    }>
  >([]);
  const [mlaSources, setMlaSources] = useState<StateMlaSourceRegistry[]>([]);
  const [stateQuery, setStateQuery] = useState('');
  const [ecMapMetric, setEcMapMetric] = useState<'totalElectors' | 'turnoutPercent'>('turnoutPercent');
  const [geoStates, setGeoStates] = useState<GeoFeatureCollection | null>(null);

  const ecMapRef = useRef<HTMLDivElement | null>(null);
  const ecMapInstanceRef = useRef<L.Map | null>(null);
  const ecGeoLayerRef = useRef<L.GeoJSON | null>(null);

  const loadCoreData = () => {
    api.getElectionCommissionOverview().then((r) => setOverview(r.data)).catch(() => {});
    api.getSirOverview().then((r) => setSirOverview(r.data)).catch(() => {});
  };

  useEffect(() => {
    loadCoreData();
    api.getMlaSources().then((r) => setMlaSources(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (ecSubView === 'lok-sabha-voter-data') {
      api
        .getElectionCommissionConstituencies('LOK_SABHA', constStateFilter)
        .then((r) => setLsConstStats(r.data))
        .catch(() => setLsConstStats([]));
    } else if (ecSubView === 'assembly-voter-data') {
      api
        .getElectionCommissionConstituencies('ASSEMBLY', constStateFilter)
        .then((r) => setAcConstStats(r.data))
        .catch(() => setAcConstStats([]));
    } else if (ecSubView === 'sir-tracker') {
      api.getSirDistricts(sirStateFilter).then((r) => setSirDistricts(r.data)).catch(() => {});
      api.getSirAssemblies(sirStateFilter).then((r) => setSirAssemblies(r.data)).catch(() => {});
    } else if (ecSubView === 'state-voter-data' && !geoStates) {
      api.getGeoBoundaries('states').then(setGeoStates).catch(() => {});
    }
  }, [ecSubView, constStateFilter, sirStateFilter, geoStates]);

  // Initialize Leaflet Choropleth Map inside State Voter Data sub-view
  useEffect(() => {
    if (ecSubView !== 'state-voter-data') {
      if (ecMapInstanceRef.current) {
        ecMapInstanceRef.current.remove();
        ecMapInstanceRef.current = null;
        ecGeoLayerRef.current = null;
      }
      return;
    }
    if (!ecMapRef.current || ecMapInstanceRef.current) return;

    const map = L.map(ecMapRef.current, {
      center: [22.8, 79.2],
      zoom: 5,
      minZoom: 4,
      maxZoom: 10,
    });
    ecMapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    return () => {
      map.remove();
      ecMapInstanceRef.current = null;
      ecGeoLayerRef.current = null;
    };
  }, [ecSubView]);

  useEffect(() => {
    const map = ecMapInstanceRef.current;
    if (ecSubView !== 'state-voter-data' || !map || !geoStates || !overview) return;

    if (ecGeoLayerRef.current) {
      map.removeLayer(ecGeoLayerRef.current);
    }

    const statsMap = new Map(overview.stateStatistics.map((s) => [s.stateId, s]));

    const layer = L.geoJSON(geoStates as unknown as GeoJSON.GeoJsonObject, {
      style: (feature) => {
        const st = statsMap.get((feature?.properties as { id: string })?.id);
        let fill = theme === 'dark' ? '#38BDF8' : '#0284C7';
        if (ecMapMetric === 'turnoutPercent') {
          const t = st?.turnoutPercent ?? 0;
          fill = t >= 78 ? '#059669' : t >= 68 ? '#10B981' : t >= 60 ? '#0284C7' : '#EA580C';
        } else {
          const e = st?.totalElectors ?? 0;
          fill = e >= 60000000 ? '#0F4C5C' : e >= 30000000 ? '#0284C7' : e >= 10000000 ? '#38BDF8' : '#7DD3FC';
        }
        return {
          color: theme === 'dark' ? '#1E293B' : '#FFFFFF',
          weight: 1.2,
          fillColor: fill,
          fillOpacity: 0.58,
        };
      },
      onEachFeature: (feature, lyr) => {
        const props = feature.properties as { id: string; name: string };
        const st = statsMap.get(props.id);
        const electorsTxt = st ? `${(st.totalElectors / 10000000).toFixed(2)} Cr` : 'N/A';
        const turnoutTxt = st?.turnoutPercent !== null && st?.turnoutPercent !== undefined ? `${st.turnoutPercent}%` : 'N/A';
        lyr.bindTooltip(
          `<div style="font-family: Instrument Sans, sans-serif; font-size: 12px;">
            <strong>${escapeHtml(props.name)}</strong><br/>
            <span style="font-family: Space Mono, monospace; font-size: 11px;">Electors: ${escapeHtml(electorsTxt)} · Turnout: ${escapeHtml(turnoutTxt)}</span>
          </div>`,
          { sticky: true }
        );
      },
    });
    layer.addTo(map);
    ecGeoLayerRef.current = layer;
  }, [ecSubView, geoStates, overview, ecMapMetric, theme]);

  const filteredStates = useMemo(() => {
    if (!overview) return [];
    const term = stateQuery.trim().toLowerCase();
    return overview.stateStatistics.filter(
      (s) => !term || s.stateName.toLowerCase().includes(term) || s.stateId.toLowerCase().includes(term)
    );
  }, [overview, stateQuery]);

  const genderOption = useMemo(() => {
    if (!overview) return {};
    return {
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      series: [
        {
          name: 'Registered Electors',
          type: 'pie',
          radius: ['48%', '72%'],
          center: ['50%', '44%'],
          label: { show: false },
          data: [
            { value: overview.maleElectors, name: 'Male Electors', itemStyle: { color: '#0F4C5C' } },
            { value: overview.femaleElectors, name: 'Female Electors', itemStyle: { color: '#A04100' } },
            { value: overview.thirdGenderElectors, name: 'Third Gender', itemStyle: { color: '#059669' } },
          ],
        },
      ],
    };
  }, [overview]);

  const sirChartOption = useMemo(() => {
    if (!sirOverview) return {};
    const published = sirOverview.states.filter((s) => s.preSirElectors !== null && s.finalElectors !== null);
    return {
      tooltip: { trigger: 'axis' },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      grid: { left: 56, right: 20, top: 20, bottom: 56 },
      xAxis: {
        type: 'category',
        data: published.map((s) => s.stateName),
        axisLabel: { rotate: 15, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: 'Crore Electors',
        axisLabel: { formatter: (v: number) => `${(v / 10000000).toFixed(1)}Cr` },
      },
      series: [
        {
          name: 'Pre-SIR Roll',
          type: 'bar',
          itemStyle: { color: '#64748B', borderRadius: [3, 3, 0, 0] },
          data: published.map((s) => s.preSirElectors),
        },
        {
          name: 'Draft Roll',
          type: 'bar',
          itemStyle: { color: '#EA580C', borderRadius: [3, 3, 0, 0] },
          data: published.map((s) => s.draftElectors),
        },
        {
          name: 'Final Published Roll',
          type: 'bar',
          itemStyle: { color: '#0284C7', borderRadius: [3, 3, 0, 0] },
          data: published.map((s) => s.finalElectors),
        },
      ],
    };
  }, [sirOverview]);

  const topTurnoutChartOption = useMemo(() => {
    if (!overview) return {};
    const top12 = [...overview.stateStatistics]
      .filter((s) => s.turnoutPercent !== null)
      .sort((a, b) => (b.turnoutPercent ?? 0) - (a.turnoutPercent ?? 0))
      .slice(0, 12);
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 48, right: 20, top: 20, bottom: 56 },
      xAxis: {
        type: 'category',
        data: top12.map((s) => s.stateName),
        axisLabel: { rotate: 22, fontSize: 11 },
      },
      yAxis: { type: 'value', name: 'Turnout %', max: 100 },
      series: [
        {
          name: '2024 Voter Turnout %',
          type: 'bar',
          itemStyle: { color: '#0F4C5C', borderRadius: [3, 3, 0, 0] },
          data: top12.map((s) => s.turnoutPercent),
        },
      ],
    };
  }, [overview]);

  const handleSirManualImport = async () => {
    try {
      setSirImportStatus('Validating and importing CSV/JSON rows...');
      const lines = sirImportText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const rows = lines.map((line) => {
        const [stateId, pre, draft, omissions, additions, finalVal, sourceName] = line
          .split(',')
          .map((x) => x.trim());
        const num = (v: string | undefined) => (v && !Number.isNaN(Number(v)) ? Number(v) : null);
        return {
          stateId,
          preSirElectors: num(pre),
          draftElectors: num(draft),
          draftOmissions: num(omissions),
          claimsForm6Additions: num(additions),
          finalElectors: num(finalVal),
          sourceName: sourceName || 'Verified ECI Import',
        };
      });
      const res = await api.importSirBatch(rows);
      setSirImportStatus(
        `Imported: ${res.data.updated} updated, ${res.data.rejected} rejected (${res.data.log.validationNote})`
      );
      loadCoreData();
    } catch (err) {
      setSirImportStatus(err instanceof Error ? err.message : 'Failed to import SIR data');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Sub-View Navigation */}
      <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
              ELECTION COMMISSION OF INDIA · {overview?.referenceCycle ?? 'GENERAL ELECTION 2024 & SIR 2025–2026'}
            </div>
            <h1 className="font-display font-bold text-headline-lg text-light-on-surface dark:text-dark-on-surface mt-0.5">
              Electoral Roll, Voter Statistics &amp; SIR Revision Tracker
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Strict separation between Registered Electors (Roll) and Votes Cast (Turnout), state-to-booth aggregate analytics, and Special Intensive Revision (SIR) Phase I &amp; II tracking.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href="/api/v1/export/ec-states-xls"
              download="janatantra-eci-state-statistics.xls"
              className="neu-btn inline-flex items-center gap-1.5 px-3 py-2 font-label text-label-sm text-light-primary dark:text-dark-primary"
            >
              <span className="material-symbols-outlined text-[16px]">table_view</span>
              <span>Excel (.xls)</span>
            </a>
            <a
              href="/api/v1/export/sir-csv"
              download="janatantra-sir-revision-tracker.csv"
              className="neu-btn inline-flex items-center gap-1.5 px-3 py-2 font-label text-label-sm text-light-secondary dark:text-dark-secondary"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span>SIR CSV</span>
            </a>
          </div>
        </div>

        {/* 10 Sub-view Tabs */}
        <div className="neu-inset p-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {SUB_VIEWS.map((sv) => {
            const active = ecSubView === sv.id;
            return (
              <button
                key={sv.id}
                type="button"
                onClick={() => setEcSubView(sv.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-label text-label-sm transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  {sv.icon}
                </span>
                <span>{sv.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 1. OVERVIEW */}
      {ecSubView === 'overview' && overview && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="neu-card-sm p-4">
              <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">REGISTERED ELECTORS (ROLL)</div>
              <div className="font-display font-bold text-headline-md text-light-primary dark:text-dark-primary tabular-nums mt-1">
                {(overview.totalRegisteredElectors / 10000000).toFixed(2)} Cr
              </div>
              <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 tabular-nums">
                {overview.totalRegisteredElectors.toLocaleString('en-IN')}
              </div>
            </div>
            <div className="neu-card-sm p-4">
              <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">VOTES CAST (2024 GE)</div>
              <div className="font-display font-bold text-headline-md text-light-secondary dark:text-dark-secondary tabular-nums mt-1">
                {(overview.totalVotesCast / 10000000).toFixed(2)} Cr
              </div>
              <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                Strict Roll vs Turnout split
              </div>
            </div>
            <div className="neu-card-sm p-4">
              <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">NATIONAL TURNOUT</div>
              <div className="font-display font-bold text-headline-md text-success dark:text-dark-primary tabular-nums mt-1">
                {overview.nationalTurnoutPercent}%
              </div>
              <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">ECI Report No. 12</div>
            </div>
            <div className="neu-card-sm p-4">
              <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">POLLING BOOTHS</div>
              <div className="font-display font-bold text-headline-md tabular-nums mt-1">
                {(overview.totalPollingBooths / 100000).toFixed(2)} L
              </div>
              <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                {overview.totalPollingBooths.toLocaleString('en-IN')} stations
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEcSubView('sir-tracker')}
              className="neu-card-interactive text-left p-4 border-l-4 border-l-light-primary dark:border-l-dark-primary"
            >
              <div className="font-mono text-[11px] text-light-primary dark:text-dark-primary font-semibold">
                SIR PHASE I &amp; II STATES
              </div>
              <div className="font-display font-bold text-headline-md text-light-primary dark:text-dark-primary tabular-nums mt-1">
                {overview.sirActiveCount} Active
              </div>
              <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                {overview.sirPhase1Count} Phase I · {overview.sirPhase2Count} Phase II →
              </div>
            </button>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 neu-card p-5">
              <h2 className="font-headline text-headline-sm mb-2">Elector Gender Composition (ECI Statement 9)</h2>
              <EChartBox option={genderOption} height={270} ariaLabel="Gender composition of Indian electors" />
            </div>
            <div className="lg:col-span-7 neu-card p-5">
              <h2 className="font-headline text-headline-sm mb-2">Top States &amp; UTs by 2024 Turnout %</h2>
              <EChartBox option={topTurnoutChartOption} height={270} ariaLabel="Top turnout states bar chart" />
            </div>
          </section>

          <CivicPulseFeed
            initialCategory="eci-sir"
            compact
            title="Live ECI & Special Intensive Revision (SIR) Wire"
          />
        </>
      )}

      {/* 2. ELECTORAL STATISTICS */}
      {ecSubView === 'electoral-statistics' && overview && (
        <section className="flex flex-col gap-5">
          <div className="p-4 rounded-xl bg-light-primary/5 dark:bg-dark-primary/10 border border-light-primary/30 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary font-semibold">
                METHODOLOGY RULE · REGISTERED ELECTORS ≠ VOTES CAST
              </div>
              <p className="font-body text-body-sm mt-1">
                Registered Electors ({overview.totalRegisteredElectors.toLocaleString('en-IN')}) come from ECI Electoral Roll Statement 9. Votes Cast ({overview.totalVotesCast.toLocaleString('en-IN')}) come from ECI Poll Outcome Report No. 12. Neither metric is substituted for the other.
              </p>
            </div>
            <div className="flex gap-2">
              <a
                href="/api/v1/export/ec-states-csv"
                download="janatantra-eci-states.csv"
                className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
              >
                Download CSV
              </a>
              <a
                href="/api/v1/export/ec-states-xls"
                download="janatantra-eci-states.xls"
                className="px-3 py-1.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
              >
                Download Excel (.xls)
              </a>
            </div>
          </div>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <th className="px-3.5 py-2.5">State / UT</th>
                    <th className="px-3.5 py-2.5 text-right">Male Electors</th>
                    <th className="px-3.5 py-2.5 text-right">Female Electors</th>
                    <th className="px-3.5 py-2.5 text-right">Third Gender</th>
                    <th className="px-3.5 py-2.5 text-right">Total Registered</th>
                    <th className="px-3.5 py-2.5 text-right">Votes Cast</th>
                    <th className="px-3.5 py-2.5 text-right">Turnout %</th>
                    <th className="px-3.5 py-2.5 text-right">Booths</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                  {overview.stateStatistics.map((s) => (
                    <tr key={s.stateId}>
                      <td className="px-3.5 py-2.5 font-medium">{s.stateName}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                        {s.maleElectors?.toLocaleString('en-IN') ?? 'Not Available'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                        {s.femaleElectors?.toLocaleString('en-IN') ?? 'Not Available'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                        {s.thirdGenderElectors?.toLocaleString('en-IN') ?? 'Not Available'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold">
                        {s.totalElectors.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                        {s.votesCast?.toLocaleString('en-IN') ?? 'Not Available'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-light-primary dark:text-dark-primary">
                        {s.turnoutPercent !== null ? `${s.turnoutPercent}%` : 'Not Available'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                        {s.pollingBooths?.toLocaleString('en-IN') ?? 'Not Available'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* 3. STATE VOTER MAP & DATA */}
      {ecSubView === 'state-voter-data' && overview && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-6 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2 bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container">
              <span className="font-mono text-mono-sm">STATE CHOROPLETH · OPENSTREETMAP</span>
              <select
                aria-label="Choropleth metric"
                value={ecMapMetric}
                onChange={(e) => setEcMapMetric(e.target.value as 'totalElectors' | 'turnoutPercent')}
                className="bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant rounded px-2 py-1 text-body-sm"
              >
                <option value="turnoutPercent">Voter Turnout % (2024)</option>
                <option value="totalElectors">Registered Electors</option>
              </select>
            </div>
            <div className="h-[480px] w-full relative">
              <div ref={ecMapRef} className="w-full h-full z-0" />
            </div>
          </div>

          <div className="lg:col-span-6 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-sm">36 States &amp; UTs Voter Registry</h2>
              <input
                type="search"
                value={stateQuery}
                onChange={(e) => setStateQuery(e.target.value)}
                placeholder="Filter state..."
                className="bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-1.5 text-body-sm w-44"
              />
            </div>
            <div className="max-h-[460px] overflow-y-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
                    <th className="px-3 py-2">State / UT</th>
                    <th className="px-3 py-2 text-right">Registered</th>
                    <th className="px-3 py-2 text-right">Turnout</th>
                    <th className="px-3 py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant text-body-sm">
                  {filteredStates.map((s) => (
                    <tr key={s.stateId}>
                      <td className="px-3 py-2 font-medium">{s.stateName}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">
                        {(s.totalElectors / 10000000).toFixed(2)} Cr
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-light-primary dark:text-dark-primary">
                        {s.turnoutPercent ? `${s.turnoutPercent}%` : 'N/A'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {s.dataStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* 4. LOK SABHA VOTER DATA */}
      {ecSubView === 'lok-sabha-voter-data' && overview && (
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm">Lok Sabha Constituency Electoral Roll Data</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Showing {lsConstStats.length} Parliamentary Constituencies filtered by state.
              </p>
            </div>
            <select
              aria-label="Filter LS PCs by state"
              value={constStateFilter}
              onChange={(e) => setConstStateFilter(e.target.value)}
              className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-1.5 text-body-sm"
            >
              <option value="ALL">All States &amp; UTs (543)</option>
              {overview.stateStatistics.map((s) => (
                <option key={s.stateId} value={s.stateId}>
                  {s.stateName}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-lg max-h-[540px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
                  <th className="px-3.5 py-2.5">Code</th>
                  <th className="px-3.5 py-2.5">Parliamentary Constituency</th>
                  <th className="px-3.5 py-2.5">State / UT</th>
                  <th className="px-3.5 py-2.5 text-right">Category</th>
                  <th className="px-3.5 py-2.5 text-right">Electors</th>
                  <th className="px-3.5 py-2.5 text-right">Turnout</th>
                  <th className="px-3.5 py-2.5 text-right">Map</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant text-body-sm">
                {lsConstStats.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3.5 py-2 font-mono text-mono-sm">{c.code}</td>
                    <td className="px-3.5 py-2 font-medium">{c.name}</td>
                    <td className="px-3.5 py-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">{c.stateName}</td>
                    <td className="px-3.5 py-2 text-right font-mono">{c.category ?? 'GEN'}</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                      {c.totalElectors ? c.totalElectors.toLocaleString('en-IN') : 'Not Available'}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                      {c.turnoutPercent ? `${c.turnoutPercent}%` : 'Not Available'}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          navigateToMapEntity({
                            stateId: c.stateId,
                            constituencyName: c.name,
                            layer: 'lok_sabha',
                          })
                        }
                        className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                      >
                        Map →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 5. ASSEMBLY VOTER DATA */}
      {ecSubView === 'assembly-voter-data' && overview && (
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm">Assembly Constituency Electoral Rolls</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Showing {acConstStats.length} Assembly Constituencies. Click any row to open its full Assembly Page.
              </p>
            </div>
            <select
              aria-label="Filter Assembly Constituencies by State"
              value={constStateFilter}
              onChange={(e) => setConstStateFilter(e.target.value)}
              className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-1.5 text-body-sm"
            >
              {overview.stateStatistics.map((s) => (
                <option key={s.stateId} value={s.stateId}>
                  {s.stateName}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-lg max-h-[540px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
                  <th className="px-3.5 py-2.5">Code</th>
                  <th className="px-3.5 py-2.5">Assembly Constituency</th>
                  <th className="px-3.5 py-2.5">District</th>
                  <th className="px-3.5 py-2.5 text-right">Electors</th>
                  <th className="px-3.5 py-2.5 text-right">Booths</th>
                  <th className="px-3.5 py-2.5 text-right">Turnout</th>
                  <th className="px-3.5 py-2.5 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant text-body-sm">
                {acConstStats.map((ac) => (
                  <tr key={ac.id}>
                    <td className="px-3.5 py-2 font-mono text-mono-sm">{ac.code}</td>
                    <td className="px-3.5 py-2 font-medium">{ac.name}</td>
                    <td className="px-3.5 py-2 text-light-on-surface-variant dark:text-dark-on-surface-variant">{ac.districtName}</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                      {ac.totalElectors ? ac.totalElectors.toLocaleString('en-IN') : 'Not Available'}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                      {ac.pollingBooths ?? 'Not Available'}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                      {ac.turnoutPercent ? `${ac.turnoutPercent}%` : 'Not Available'}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => navigateToAssembly(ac.id, ac.stateId)}
                        className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                      >
                        AC Page →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 6. SIR TRACKER */}
      {ecSubView === 'sir-tracker' && sirOverview && (
        <section className="flex flex-col gap-5">
          {/* Formula Banner + Manual Import Action */}
          <div className="p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-primary/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary font-semibold">
                SPECIAL INTENSIVE REVISION (SIR) · PHASE I (BIHAR) &amp; PHASE II (12 STATES/UTs)
              </div>
              <div className="font-headline text-title-md mt-0.5">{sirOverview.formulaBanner}</div>
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                Aggregate published states: {(sirOverview.aggregatePreSirPublished / 10000000).toFixed(2)} Cr Pre-SIR →{' '}
                {(sirOverview.aggregateFinalPublished / 10000000).toFixed(2)} Cr Final (
                {sirOverview.aggregateNetPercentPublished !== null ? `${sirOverview.aggregateNetPercentPublished}%` : 'N/A'}). Zero individual voter PII is stored.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSirImportOpen((v) => !v)}
              className="px-3.5 py-2 rounded-lg bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm"
            >
              {sirImportOpen ? 'Close Import Drawer' : 'Import Verified SIR CSV/JSON'}
            </button>
          </div>

          {sirImportOpen && (
            <div className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
              <div className="font-label text-label-md">
                Manual Verified ECI / CEO SIR Batch Import (Format: stateId,preSir,draft,omissions,claimsForm6,final,sourceName)
              </div>
              <textarea
                rows={3}
                value={sirImportText}
                onChange={(e) => setSirImportText(e.target.value)}
                className="w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-3 font-mono text-mono-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                  {sirImportStatus ?? 'Validated against State Registry; updates audit log.'}
                </span>
                <button
                  type="button"
                  onClick={handleSirManualImport}
                  className="px-4 py-1.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
                >
                  Validate &amp; Apply Batch
                </button>
              </div>
            </div>
          )}

          {/* Published SIR Comparison Chart */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5">
            <h2 className="font-headline text-headline-sm mb-2">
              Published SIR Progression (Pre-SIR Roll vs Draft vs Final Roll)
            </h2>
            <EChartBox option={sirChartOption} height={290} ariaLabel="SIR roll progression comparison chart" />
          </div>

          {/* Drilldown Switcher: State -> District -> Assembly/Booth */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-0.5 gap-0.5">
                {(
                  [
                    { id: 'states', label: `State Tracker (${sirOverview.states.length})` },
                    { id: 'districts', label: `District Aggregates (${sirDistricts.length})` },
                    { id: 'assemblies', label: `Assembly & Booth Aggregates (${sirAssemblies.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSirLevel(t.id)}
                    className={`px-3 py-1.5 rounded-md font-label text-label-sm ${
                      sirLevel === t.id
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {sirLevel !== 'states' && (
                <select
                  aria-label="Filter SIR state"
                  value={sirStateFilter}
                  onChange={(e) => setSirStateFilter(e.target.value)}
                  className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 text-body-sm"
                >
                  <option value="ALL">All Published States</option>
                  {sirOverview.states.map((s) => (
                    <option key={s.stateId} value={s.stateId}>
                      {s.stateName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {sirLevel === 'states' ? (
              <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
                      <th className="px-3.5 py-2.5">State / UT</th>
                      <th className="px-3.5 py-2.5">Phase &amp; Status</th>
                      <th className="px-3.5 py-2.5 text-right">Pre-SIR Roll</th>
                      <th className="px-3.5 py-2.5 text-right">Draft Roll</th>
                      <th className="px-3.5 py-2.5 text-right">Draft Omissions</th>
                      <th className="px-3.5 py-2.5 text-right">Claims / Form 6</th>
                      <th className="px-3.5 py-2.5 text-right">Final Roll</th>
                      <th className="px-3.5 py-2.5 text-right">Net Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant text-body-sm">
                    {sirOverview.states.map((s) => (
                      <tr key={s.stateId}>
                        <td className="px-3.5 py-2.5 font-medium">
                          <div>{s.stateName}</div>
                          <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{s.referenceDate}</div>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px]">
                          <div>{s.phase}</div>
                          <div className="text-light-primary dark:text-dark-primary">{s.status}</div>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          {s.preSirElectors?.toLocaleString('en-IN') ?? 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          {s.draftElectors?.toLocaleString('en-IN') ?? 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-warning dark:text-dark-secondary">
                          {s.draftOmissions !== null ? `-${s.draftOmissions.toLocaleString('en-IN')}` : 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-success dark:text-dark-primary">
                          {s.claimsForm6Additions !== null ? `+${s.claimsForm6Additions.toLocaleString('en-IN')}` : 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold">
                          {s.finalElectors?.toLocaleString('en-IN') ?? 'Pending'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          {s.netChangePercent !== null ? `${s.netChangePercent}%` : 'Pending'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : sirLevel === 'districts' ? (
              <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
                      <th className="px-3.5 py-2.5">District</th>
                      <th className="px-3.5 py-2.5">State</th>
                      <th className="px-3.5 py-2.5 text-right">Pre-SIR</th>
                      <th className="px-3.5 py-2.5 text-right">Omissions</th>
                      <th className="px-3.5 py-2.5 text-right">Restored / Added</th>
                      <th className="px-3.5 py-2.5 text-right">Final Roll</th>
                      <th className="px-3.5 py-2.5 text-right">Booths</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant text-body-sm">
                    {sirDistricts.map((d) => (
                      <tr key={d.id}>
                        <td className="px-3.5 py-2.5 font-medium">{d.districtName}</td>
                        <td className="px-3.5 py-2.5">{d.stateName}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          {d.preSirElectors?.toLocaleString('en-IN') ?? 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-warning">
                          {d.draftOmissions !== null ? `-${d.draftOmissions.toLocaleString('en-IN')}` : 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-success">
                          {d.claimsAdditions !== null ? `+${d.claimsAdditions.toLocaleString('en-IN')}` : 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold">
                          {d.finalElectors?.toLocaleString('en-IN') ?? 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          {d.boothCount?.toLocaleString('en-IN') ?? 'Not Available'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
                      <th className="px-3.5 py-2.5">Assembly Constituency</th>
                      <th className="px-3.5 py-2.5">District · State</th>
                      <th className="px-3.5 py-2.5 text-right">Pre-SIR</th>
                      <th className="px-3.5 py-2.5 text-right">Omissions</th>
                      <th className="px-3.5 py-2.5 text-right">Claims Restored</th>
                      <th className="px-3.5 py-2.5 text-right">Final Roll</th>
                      <th className="px-3.5 py-2.5 text-right">Booths</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant text-body-sm">
                    {sirAssemblies.map((a) => (
                      <tr key={a.id}>
                        <td className="px-3.5 py-2.5 font-medium">
                          <button
                            type="button"
                            onClick={() => navigateToAssembly(a.acId, a.stateId)}
                            className="text-light-primary dark:text-dark-primary hover:underline"
                          >
                            AC-{a.acNo} {a.acName}
                          </button>
                        </td>
                        <td className="px-3.5 py-2.5">
                          {a.districtName} · {a.stateName}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          {a.preSirElectors?.toLocaleString('en-IN') ?? 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-warning">
                          {a.draftOmissions !== null ? `-${a.draftOmissions.toLocaleString('en-IN')}` : 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-success">
                          {a.claimsRestored !== null ? `+${a.claimsRestored.toLocaleString('en-IN')}` : 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold">
                          {a.finalElectors?.toLocaleString('en-IN') ?? 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{a.pollingBoothsCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* ASDD Category Transparency Panel */}
            <div className="neu-inset p-4">
              <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
                ASDD CATEGORY TRANSPARENCY (ABSENT / SHIFTED / DECEASED / DUPLICATE)
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                ECI State CEO bulletins publish total Draft Omissions before publishing ASDD sub-category splits in some states. Unpublished sub-splits remain explicitly marked &ldquo;Not Available&rdquo; rather than zero:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
                {sirOverview.states.slice(0, 6).map((s) => (
                  <div
                    key={s.stateId}
                    className="neu-card-sm p-3 text-body-sm"
                  >
                    <div className="font-headline text-title-sm">{s.stateName}</div>
                    <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1 space-y-0.5 tabular-nums">
                      <div>Deceased: {s.deletionCategories.deceased?.toLocaleString('en-IN') ?? 'Not Available'}</div>
                      <div>Shifted: {s.deletionCategories.shifted?.toLocaleString('en-IN') ?? 'Not Available'}</div>
                      <div>Duplicate: {s.deletionCategories.duplicate?.toLocaleString('en-IN') ?? 'Not Available'}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <CivicPulseFeed
            initialCategory="eci-sir"
            compact
            title="Live Special Intensive Revision (SIR) & CEO Bulletins"
          />
        </section>
      )}

      {/* 7. ADDITIONS & DELETIONS */}
      {ecSubView === 'additions-deletions' && sirOverview && (
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm">
            Draft Omissions vs Form 6 Additions &amp; Restoration Rates
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sirOverview.states
              .filter((s) => s.draftOmissions !== null)
              .map((s) => (
                <div
                  key={s.stateId}
                  className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-title-md">{s.stateName}</span>
                    <span className="font-mono text-[11px] text-light-primary dark:text-dark-primary">{s.status}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-mono-sm tabular-nums">
                    <div>
                      <div className="text-warning dark:text-dark-secondary">
                        -{s.draftOmissions?.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Draft Omissions</div>
                    </div>
                    <div>
                      <div className="text-success dark:text-dark-primary">
                        {s.claimsForm6Additions !== null
                          ? `+${s.claimsForm6Additions.toLocaleString('en-IN')}`
                          : 'Pending'}
                      </div>
                      <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Form 6 / Claims</div>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm flex justify-between tabular-nums">
                    <span>Restoration Ratio:</span>
                    <span className="font-semibold">
                      {s.restorationRatePercent !== null ? `${s.restorationRatePercent}%` : 'Pending Final Roll'}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* 8. ROLL HISTORY */}
      {ecSubView === 'roll-history' && (
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm">Indian Electoral Roll &amp; Revision Milestones</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { year: '1951–1952', title: 'First Universal Adult Franchise Roll', desc: '17.32 Crore electors enrolled for India’s inaugural General Election under Article 326.' },
              { year: '1988 (61st Amend.)', title: 'Voting Age Lowered 21 → 18 Years', desc: 'Added ~3.5 Crore youth electors nationwide ahead of the 1989 parliamentary roll.' },
              { year: '2008', title: 'Delimitation Order Boundaries Implemented', desc: 'Redrew 543 Lok Sabha and 4,120+ Assembly constituency footprints based on Census 2001.' },
              { year: '2024', title: '18th Lok Sabha General Election Roll', desc: '96.88 Crore registered electors across 10.52 Lakh polling booths; 64.64 Crore votes cast (66.72%).' },
              { year: 'Jun–Sep 2025', title: 'SIR Phase I — Bihar Special Intensive Revision', desc: 'Door-to-door BL0 enumeration and draft/final claim cycle culminating in 7.42 Crore Final Roll.' },
              { year: '2025–2026', title: 'SIR Phase II — 12 States & UTs', desc: 'Multi-state roll purification covering UP, WB, TN, Kerala, MP, Rajasthan, Gujarat, Chhattisgarh, Goa & UTs.' },
            ].map((m) => (
              <div
                key={m.year}
                className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
                  {m.year}
                </div>
                <div className="font-headline text-title-md mt-0.5">{m.title}</div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">{m.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 9. VOTER REGISTRATION */}
      {ecSubView === 'voter-registration' && (
        <section className="flex flex-col gap-5">
          <div className="p-5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-primary/40 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary font-semibold">
                OFFICIAL ECI VOTER SERVICE PORTAL
              </div>
              <h2 className="font-headline text-headline-md mt-0.5">
                Enroll, Verify Your Name, Correct EPIC Details, or File SIR Claims
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                All statutory filings (Forms 6, 6A, 7, 8) occur exclusively on ECI&apos;s official Voters&apos; Service Portal.
              </p>
            </div>
            <a
              href="https://voters.eci.gov.in/"
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md whitespace-nowrap"
            >
              Open voters.eci.gov.in ↗
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { form: 'Form 6', title: 'New Voter Enrollment', desc: 'First-time registration at age 18+ or re-enrollment after draft roll omission during SIR.' },
              { form: 'Form 6A', title: 'Overseas (NRI) Voter', desc: 'Registration for Indian citizens residing abroad who have not acquired foreign citizenship.' },
              { form: 'Form 7', title: 'Objection / Deletion', desc: 'Request deletion of deceased, shifted, or duplicate roll entries within the constituency.' },
              { form: 'Form 8', title: 'Correction / Shifting', desc: 'Update name, address, EPIC photo, or transfer constituency inside/outside district.' },
            ].map((f) => (
              <div
                key={f.form}
                className="p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-2"
              >
                <div>
                  <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
                    {f.form}
                  </span>
                  <h3 className="font-headline text-title-md mt-1">{f.title}</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">{f.desc}</p>
                </div>
                <a
                  href="https://voters.eci.gov.in/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline pt-2"
                >
                  File {f.form} on ECI ↗
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 10. OFFICIAL RESOURCES & SIR IMPORT AUDIT LOG */}
      {ecSubView === 'official-resources' && (
        <section className="flex flex-col gap-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: 'Election Commission of India', url: 'https://www.eci.gov.in/', desc: 'Official notifications, press notes, electoral statistics, and legal manuals.' },
              { title: 'ECI Constituency Results Portal', url: 'https://results.eci.gov.in/', desc: 'Parliamentary & Assembly candidate tallies, by-elections, and margin tables.' },
              { title: 'Voters Service Portal (Forms 6–8)', url: 'https://voters.eci.gov.in/', desc: 'Search your name in electoral roll, download e-EPIC, and track BLO verification.' },
            ].map((r) => (
              <a
                key={r.url}
                href={r.url}
                target="_blank"
                rel="noreferrer"
                className="p-4 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex flex-col gap-1.5"
              >
                <div className="font-headline text-title-md text-light-primary dark:text-dark-primary">{r.title} ↗</div>
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{r.desc}</div>
              </a>
            ))}
          </div>

          {sirOverview && sirOverview.importLogs.length > 0 && (
            <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5">
              <h2 className="font-headline text-headline-sm mb-3">SIR Ingestion &amp; Audit Log</h2>
              <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
                      <th className="px-3.5 py-2.5">Source</th>
                      <th className="px-3.5 py-2.5">Format</th>
                      <th className="px-3.5 py-2.5 text-right">Updated / Rejected</th>
                      <th className="px-3.5 py-2.5">Validation Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant text-body-sm">
                    {sirOverview.importLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-3.5 py-2.5 font-medium">{log.sourceName}</td>
                        <td className="px-3.5 py-2.5 font-mono text-mono-sm">{log.format}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          {log.recordsUpdated} / {log.recordsRejected}
                        </td>
                        <td className="px-3.5 py-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant">{log.validationNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5">
            <h2 className="font-headline text-headline-sm mb-3">
              State Chief Electoral Officer (CEO) Directories ({mlaSources.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {mlaSources.map((s) => (
                <a
                  key={s.stateId}
                  href={s.ceoPortalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex items-center justify-between gap-2 text-body-sm"
                >
                  <span className="font-medium truncate">{s.stateName}</span>
                  <span className="font-mono text-[11px] text-light-primary dark:text-dark-primary shrink-0">CEO ↗</span>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
