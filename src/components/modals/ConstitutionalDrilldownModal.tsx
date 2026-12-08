import { useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type {
  AssemblyConstituencyRecord,
  CivicNewsItem,
  DelimitationStateRow,
  DistrictUnit,
  RajyaSabhaMemberSummary,
  SansadMemberSummary,
  SansadPartySummary,
  SirStateRecord,
  StateElectoralStatistics,
  StateMlaSourceRegistry,
  StateUnit,
} from '../../types/domain';
import { OfficialPhoto } from '../common/OfficialPhoto';

interface StateRelationsPayload {
  state: StateUnit;
  districts: DistrictUnit[];
  lokSabhaMps: SansadMemberSummary[];
  rajyaSabhaMps: RajyaSabhaMemberSummary[];
  assemblies: AssemblyConstituencyRecord[];
  verifiedMlaCount: number;
  electoralStats: StateElectoralStatistics | null;
  sirRecord: SirStateRecord | null;
  delimitation: DelimitationStateRow | null;
  sourceRegistry: StateMlaSourceRegistry | null;
  news: CivicNewsItem[];
}

export function ConstitutionalDrilldownModal() {
  const {
    drilldownModal,
    setDrilldownModal,
    navigateToMapEntity,
    navigateToAssembly,
    setActiveModule,
    selectedSansadMpsno,
    selectedRajyaSabhaMpsno,
    setSelectedSansadMpsno,
    setSelectedRajyaSabhaMpsno,
    openElectionCommission,
  } = useAppStore();

  const [states, setStates] = useState<StateUnit[]>([]);
  const [delimitationRows, setDelimitationRows] = useState<DelimitationStateRow[]>([]);
  const [parties, setParties] = useState<SansadPartySummary[]>([]);
  const [members, setMembers] = useState<SansadMemberSummary[]>([]);
  const [rsMembers, setRsMembers] = useState<RajyaSabhaMemberSummary[]>([]);
  const [mlaSources, setMlaSources] = useState<StateMlaSourceRegistry[]>([]);
  const [loading, setLoading] = useState(false);

  const [lokSabhaTab, setLokSabhaTab] = useState<'states' | 'parties' | 'members' | 'delimitation'>('states');
  const [rsTab, setRsTab] = useState<'quotas' | 'members'>('quotas');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'STATE' | 'UNION_TERRITORY'>('ALL');
  const [partyFilter, setPartyFilter] = useState<string>('ALL');

  // Deep State Relational Drilldown inside modal
  const [inspectedStateId, setInspectedStateId] = useState<string | null>(null);
  const [stateBundle, setStateBundle] = useState<StateRelationsPayload | null>(null);
  const [bundleLoading, setBundleLoading] = useState(false);
  const [bundleTab, setBundleTab] = useState<'ls' | 'rs' | 'mla' | 'news'>('ls');

  useEffect(() => {
    if (!drilldownModal) {
      setInspectedStateId(null);
      setStateBundle(null);
      return;
    }
    setLoading(true);
    setInspectedStateId(null);
    setStateBundle(null);
    setQuery('');
    setTypeFilter('ALL');
    setPartyFilter('ALL');

    const loaders: Promise<unknown>[] = [
      api.getStates().then((r) => setStates(r.data)).catch(() => setStates([])),
    ];

    if (drilldownModal === 'lok-sabha') {
      setLokSabhaTab('states');
      loaders.push(
        api
          .getDelimitationComparison('illustrative-2026-bill')
          .then((r) => setDelimitationRows(r.data.rows))
          .catch(() => setDelimitationRows([])),
        api
          .getSansadParties()
          .then((r) => setParties(r.data))
          .catch(() => setParties([])),
        api
          .getSansadMembers({ size: 600 })
          .then((r) => setMembers(r.data))
          .catch(() => setMembers([]))
      );
    } else if (drilldownModal === 'rajya-sabha') {
      setRsTab('quotas');
      loaders.push(
        api
          .getRajyaSabhaMembers({ size: 260 })
          .then((r) => setRsMembers(r.data))
          .catch(() => setRsMembers([]))
      );
    } else if (drilldownModal === 'assembly') {
      loaders.push(
        api.getMlaSources().then((r) => setMlaSources(r.data)).catch(() => setMlaSources([])),
        api
          .getDelimitationComparison('illustrative-2026-bill')
          .then((r) => setDelimitationRows(r.data.rows))
          .catch(() => setDelimitationRows([]))
      );
    }

    Promise.all(loaders).finally(() => setLoading(false));
  }, [drilldownModal]);

  useEffect(() => {
    if (!drilldownModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedSansadMpsno || selectedRajyaSabhaMpsno) return;
      if (inspectedStateId) {
        setInspectedStateId(null);
      } else {
        setDrilldownModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drilldownModal, inspectedStateId, selectedSansadMpsno, selectedRajyaSabhaMpsno, setDrilldownModal]);

  const openStateDrilldown = (stateId: string, preferredTab: 'ls' | 'rs' | 'mla' | 'news' = 'ls') => {
    setInspectedStateId(stateId);
    setBundleTab(preferredTab);
    setBundleLoading(true);
    api
      .getStateRelations(stateId)
      .then((res) => setStateBundle(res.data))
      .catch(() => setStateBundle(null))
      .finally(() => setBundleLoading(false));
  };

  const filteredStates = useMemo(() => {
    const term = query.trim().toLowerCase();
    return states
      .filter((s) => (typeFilter === 'ALL' ? true : s.type === typeFilter))
      .filter(
        (s) =>
          !term ||
          s.name.toLowerCase().includes(term) ||
          s.capital.toLowerCase().includes(term) ||
          s.isoCode.toLowerCase().includes(term)
      );
  }, [states, typeFilter, query]);

  const filteredMembers = useMemo(() => {
    const term = query.trim().toLowerCase();
    return members.filter((m) => {
      if (partyFilter !== 'ALL' && m.partySname !== partyFilter) return false;
      if (!term) return true;
      return (
        m.mpFirstLastName.toLowerCase().includes(term) ||
        m.constName.toLowerCase().includes(term) ||
        m.stateName.toLowerCase().includes(term) ||
        m.partySname.toLowerCase().includes(term)
      );
    });
  }, [members, partyFilter, query]);

  const filteredRsMembers = useMemo(() => {
    const term = query.trim().toLowerCase();
    return rsMembers.filter(
      (m) =>
        !term ||
        m.name.toLowerCase().includes(term) ||
        m.state.toLowerCase().includes(term) ||
        m.party.toLowerCase().includes(term) ||
        m.partyCode.toLowerCase().includes(term)
    );
  }, [rsMembers, query]);

  const filteredDelimitation = useMemo(() => {
    const term = query.trim().toLowerCase();
    return delimitationRows.filter(
      (r) => !term || r.stateName.toLowerCase().includes(term) || r.region.toLowerCase().includes(term)
    );
  }, [delimitationRows, query]);

  if (!drilldownModal) return null;

  const totalAssemblySeats = states.reduce((sum, s) => sum + (s.assemblySeats ?? 0), 0);
  const legislaturesCount = states.filter((s) => s.assemblySeats !== null).length;
  const totalRajyaElected = states.reduce((sum, s) => sum + s.rajyaSabhaSeats, 0);

  const sourceMap = new Map(mlaSources.map((s) => [s.stateId, s]));
  const delimMap = new Map(delimitationRows.map((d) => [d.stateId, d]));

  const meta = {
    'lok-sabha': {
      eyebrow: 'ARTICLE 81 · HOUSE OF THE PEOPLE',
      title: '543 Lok Sabha Parliamentary Constituencies',
      subtitle:
        'Click any State, Party, or MP to inspect cross-linked Assemblies, Delimitation Bill 2026 (543 → 824), and live news.',
    },
    'rajya-sabha': {
      eyebrow: 'ARTICLE 80 · COUNCIL OF STATES',
      title: '245 Rajya Sabha Seats & Sitting Members',
      subtitle: `${totalRajyaElected} State/UT seats + 12 Nominated members. Click any State or MP to inspect live Digital Sansad profiles.`,
    },
    assembly: {
      eyebrow: 'ARTICLE 170 · VIDHAN SABHA',
      title: `${totalAssemblySeats.toLocaleString('en-IN')} State & UT Assembly Seats`,
      subtitle: `Distributed across ${legislaturesCount} Legislatures with dynamic live-synced MLA rosters, +50% 2026 Bill & ECI sources.`,
    },
    states: {
      eyebrow: 'FIRST SCHEDULE · RELATIONAL CIVIC GRAPH',
      title: '28 States & 8 Union Territories',
      subtitle: 'Click any State/UT to inspect its complete linked Lok Sabha, Rajya Sabha, Vidhan Sabha, ECI SIR & News bundle.',
    },
  }[drilldownModal];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={() => setDrilldownModal(null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drilldown-modal-title"
        className="neu-modal max-w-5xl w-full max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
              {inspectedStateId && (
                <button
                  type="button"
                  onClick={() => setInspectedStateId(null)}
                  className="neu-btn inline-flex items-center gap-1 px-2.5 py-1 text-light-primary dark:text-dark-primary"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_back</span>
                  <span>
                    Back to {drilldownModal === 'lok-sabha' ? 'Lok Sabha' : drilldownModal === 'rajya-sabha' ? 'Rajya Sabha' : drilldownModal === 'assembly' ? 'Assemblies' : 'All States'}
                  </span>
                </button>
              )}
              <span>
                {inspectedStateId && stateBundle
                  ? `${meta.title.split(' ')[0]} / ${stateBundle.state.name}`
                  : meta.eyebrow}
              </span>
            </div>
            <h2
              id="drilldown-modal-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mt-1"
            >
              {inspectedStateId && stateBundle
                ? `${stateBundle.state.name} (${stateBundle.state.isoCode})`
                : meta.title}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {inspectedStateId && stateBundle
                ? `Capital: ${stateBundle.state.capital} · ${stateBundle.lokSabhaMps.length} LS MPs · ${stateBundle.rajyaSabhaMps.length} RS MPs · ${stateBundle.assemblies.length} Assembly Segments (${stateBundle.verifiedMlaCount} live/verified MLAs)`
                : meta.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDrilldownModal(null)}
            className="neu-btn p-2 shrink-0"
            aria-label="Close drill-down dialog"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Sub-navigation + Search Toolbar (Hidden when inspecting a single state) */}
        {!inspectedStateId && (
          <div className="px-5 py-3 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex flex-wrap items-center justify-between gap-3">
            {drilldownModal === 'lok-sabha' ? (
              <div className="neu-inset inline-flex flex-wrap items-center p-1 gap-1">
                {(
                  [
                    { id: 'states', label: 'State-wise Seats (543)' },
                    { id: 'parties', label: `Party Tally (${parties.length})` },
                    { id: 'members', label: `18th LS MPs (${members.length})` },
                    { id: 'delimitation', label: 'Delimitation 2026 (824)' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLokSabhaTab(tab.id)}
                    className={`px-3 py-1.5 rounded-xl font-label text-label-sm transition-all whitespace-nowrap ${
                      lokSabhaTab === tab.id
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            ) : drilldownModal === 'rajya-sabha' ? (
              <div className="neu-inset inline-flex items-center p-1 gap-1">
                {(
                  [
                    { id: 'quotas', label: 'State Seat Quotas (245)' },
                    { id: 'members', label: `Sitting RS MPs (${rsMembers.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRsTab(tab.id)}
                    className={`px-3 py-1.5 rounded-xl font-label text-label-sm transition-all whitespace-nowrap ${
                      rsTab === tab.id
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="neu-inset inline-flex items-center p-1 gap-1">
                {(
                  [
                    { id: 'ALL', label: 'All (36)' },
                    { id: 'STATE', label: 'States (28)' },
                    { id: 'UNION_TERRITORY', label: 'UTs (8)' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTypeFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl font-label text-label-sm transition-all whitespace-nowrap ${
                      typeFilter === f.id
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {drilldownModal === 'lok-sabha' && lokSabhaTab === 'members' && (
                <select
                  aria-label="Filter MPs by party"
                  value={partyFilter}
                  onChange={(e) => setPartyFilter(e.target.value)}
                  className="neu-inset px-3 py-1.5 font-body text-body-sm"
                >
                  <option value="ALL">All Parties ({members.length})</option>
                  {parties.map((p) => (
                    <option key={p.partySname} value={p.partySname}>
                      {p.partySname} — {p.partyFname} ({p.count})
                    </option>
                  ))}
                </select>
              )}

              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  (drilldownModal === 'lok-sabha' && lokSabhaTab === 'members') ||
                  (drilldownModal === 'rajya-sabha' && rsTab === 'members')
                    ? 'Search MP, state, party...'
                    : 'Filter state, capital, code...'
                }
                className="neu-inset px-3 py-1.5 font-body text-body-sm w-56"
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {inspectedStateId ? (
            bundleLoading || !stateBundle ? (
              <div className="py-12 text-center font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Loading unified relational Civic Graph for state...
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {/* Connected State KPI Strip */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div className="neu-inset p-3">
                    <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">LOK SABHA SEATS</div>
                    <div className="font-mono text-headline-sm text-light-primary dark:text-dark-primary tabular-nums mt-0.5">
                      {stateBundle.state.lokSabhaSeats} → {stateBundle.delimitation?.proposedSeats ?? '—'}
                    </div>
                  </div>
                  <div className="neu-inset p-3">
                    <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">ASSEMBLY / LIVE MLAs</div>
                    <div className="font-mono text-headline-sm text-light-secondary dark:text-dark-secondary tabular-nums mt-0.5">
                      {stateBundle.state.assemblySeats ?? 'None'} ({stateBundle.verifiedMlaCount} synced)
                    </div>
                  </div>
                  <div className="neu-inset p-3">
                    <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">ELECTORS / TURNOUT</div>
                    <div className="font-mono text-headline-sm tabular-nums mt-0.5">
                      {stateBundle.electoralStats
                        ? `${(stateBundle.electoralStats.totalElectors / 10000000).toFixed(2)} Cr`
                        : 'N/A'}
                      {stateBundle.electoralStats?.turnoutPercent
                        ? ` · ${stateBundle.electoralStats.turnoutPercent}%`
                        : ''}
                    </div>
                  </div>
                  <div className="neu-inset p-3">
                    <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">SIR STATUS</div>
                    <div className="font-body text-body-sm font-semibold mt-0.5 truncate">
                      {stateBundle.sirRecord?.status ?? 'Pending ECI Schedule'}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        const targetStateId = stateBundle.state.id;
                        setDrilldownModal(null);
                        navigateToMapEntity({
                          stateId: targetStateId,
                          layer: drilldownModal === 'assembly' ? 'assembly' : 'lok_sabha',
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm text-center"
                    >
                      Open on OSM Map →
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDrilldownModal(null);
                        openElectionCommission('sir-tracker');
                      }}
                      className="neu-btn px-3 py-1 font-label text-label-sm text-light-secondary dark:text-dark-secondary text-center"
                    >
                      Inspect ECI &amp; SIR →
                    </button>
                  </div>
                </div>

                {/* Bundle Subtabs */}
                <div className="neu-inset p-1 inline-flex flex-wrap items-center gap-1 self-start">
                  {(
                    [
                      { id: 'ls', label: `Lok Sabha MPs (${stateBundle.lokSabhaMps.length})` },
                      { id: 'mla', label: `Assembly MLAs (${stateBundle.assemblies.length})` },
                      { id: 'rs', label: `Rajya Sabha MPs (${stateBundle.rajyaSabhaMps.length})` },
                      { id: 'news', label: `State News (${stateBundle.news.length})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBundleTab(t.id)}
                      className={`px-3 py-1.5 rounded-xl font-label text-label-sm transition-all ${
                        bundleTab === t.id
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Bundle Tab Content */}
                {bundleTab === 'ls' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {stateBundle.lokSabhaMps.map((m) => (
                      <button
                        key={m.mpsno}
                        type="button"
                        onClick={() => setSelectedSansadMpsno(m.mpsno)}
                        className="neu-card-interactive p-3 text-left flex items-center gap-3"
                      >
                        <OfficialPhoto
                          src={m.imageUrl}
                          alt={m.mpFirstLastName}
                          name={m.mpFirstLastName}
                          sizeClass="w-10 h-12"
                          roundedClass="rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-[11px] text-light-primary dark:text-dark-primary font-semibold">
                            {m.partySname} · #{m.mpsno}
                          </div>
                          <div className="font-headline text-title-sm truncate">{m.mpFirstLastName}</div>
                          <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {m.constName}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {bundleTab === 'mla' && (
                  stateBundle.assemblies.length === 0 ? (
                    <div className="neu-inset p-5 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      This Union Territory does not have an elected Legislative Assembly.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {stateBundle.assemblies.slice(0, 120).map((ac) => (
                        <button
                          key={ac.id}
                          type="button"
                          onClick={() => {
                            setDrilldownModal(null);
                            navigateToAssembly(ac.id, ac.stateId);
                          }}
                          className="neu-card-interactive p-3 text-left flex flex-col justify-between gap-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                            <span className="text-light-secondary dark:text-dark-secondary font-semibold">
                              AC-{ac.acNo} · {ac.category}
                            </span>
                            <span className="text-light-primary dark:text-dark-primary">
                              {ac.mla.partyCode || 'Portal'}
                            </span>
                          </div>
                          <div className="font-headline text-title-sm truncate">{ac.name}</div>
                          <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            MLA: {ac.mla.name || 'Portal Directory Linked'}
                          </div>
                          <div className="font-mono text-[10px] text-light-outline dark:text-dark-outline truncate">
                            PC: {ac.lokSabhaPcName} · {ac.districtName}
                          </div>
                        </button>
                      ))}
                    </div>
                  )
                )}

                {bundleTab === 'rs' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {stateBundle.rajyaSabhaMps.length === 0 ? (
                      <div className="col-span-full neu-inset p-5 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        No Rajya Sabha quota seats for this Union Territory.
                      </div>
                    ) : (
                      stateBundle.rajyaSabhaMps.map((m) => (
                        <button
                          key={m.mpsno}
                          type="button"
                          onClick={() => setSelectedRajyaSabhaMpsno(m.mpsno)}
                          className="neu-card-interactive p-3 text-left flex items-center gap-3"
                        >
                          <OfficialPhoto
                            src={m.photoUrl}
                            alt={m.name}
                            name={m.name}
                            sizeClass="w-10 h-12"
                            roundedClass="rounded-lg"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-mono text-[11px] text-light-primary dark:text-dark-primary font-semibold">
                              {m.partyCode} · RS #{m.mpsno}
                            </div>
                            <div className="font-headline text-title-sm truncate">{m.name}</div>
                            <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              {m.expirationDate || 'Sitting'}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}

                {bundleTab === 'news' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {stateBundle.news.map((n) => (
                      <a
                        key={n.id}
                        href={n.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="neu-card-interactive p-3.5 flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-light-primary dark:text-dark-primary">
                          <span>{n.sourceName}</span>
                          <span>{n.relativeTime}</span>
                        </div>
                        <div className="font-headline text-title-sm line-clamp-2">{n.title}</div>
                        <span className="font-mono text-[11px] text-light-secondary dark:text-dark-secondary">
                          Open Dispatch ↗
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )
          ) : loading ? (
            <div className="py-12 text-center font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Loading constitutional dataset...
            </div>
          ) : drilldownModal === 'lok-sabha' && lokSabhaTab === 'parties' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {parties.map((p) => (
                <button
                  key={p.partySname}
                  type="button"
                  onClick={() => {
                    setPartyFilter(p.partySname);
                    setLokSabhaTab('members');
                  }}
                  className="neu-card-interactive text-left p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-label-md text-light-primary dark:text-dark-primary">
                      {p.partySname}
                    </div>
                    <div className="font-body text-body-sm truncate">{p.partyFname}</div>
                  </div>
                  <div className="font-mono text-headline-sm text-light-secondary dark:text-dark-secondary tabular-nums shrink-0">
                    {p.count}
                  </div>
                </button>
              ))}
            </div>
          ) : drilldownModal === 'lok-sabha' && lokSabhaTab === 'members' ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Showing {Math.min(filteredMembers.length, 100)} of {filteredMembers.length} Digital Sansad 18th LS MPs
                  {partyFilter !== 'ALL' ? ` (${partyFilter})` : ''}
                </div>
                {partyFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPartyFilter('ALL');
                      setLokSabhaTab('parties');
                    }}
                    className="neu-btn inline-flex items-center gap-1 px-2.5 py-1 font-label text-label-sm text-light-primary dark:text-dark-primary"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_back</span>
                    <span>Back to Party Tally</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredMembers.slice(0, 100).map((m) => (
                  <button
                    key={m.mpsno}
                    type="button"
                    onClick={() => setSelectedSansadMpsno(m.mpsno)}
                    className="neu-card-interactive text-left p-3 flex items-center gap-3"
                  >
                    <OfficialPhoto
                      src={m.imageUrl}
                      alt={m.mpFirstLastName}
                      name={m.mpFirstLastName}
                      sizeClass="w-10 h-12"
                      roundedClass="rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[11px] text-light-primary dark:text-dark-primary font-semibold">
                        {m.partySname} · #{m.mpsno}
                      </div>
                      <div className="font-headline text-title-sm truncate">{m.mpFirstLastName}</div>
                      <div className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {m.constName} · {m.stateName}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : drilldownModal === 'lok-sabha' && lokSabhaTab === 'delimitation' ? (
            <div className="flex flex-col gap-3">
              <div className="neu-inset p-3.5 border-l-4 border-l-warning flex flex-wrap items-center justify-between gap-2">
                <span className="font-body text-body-sm">
                  <strong>Delimitation (Second) Bill, 2026:</strong> Expands every State&apos;s Lok Sabha allocation by 50% rounded up (543 → 824 seats) with 33% Women&apos;s Reservation.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDrilldownModal(null);
                    setActiveModule('delimitation');
                  }}
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
                >
                  Open Full Delimitation Engine →
                </button>
              </div>
              <div className="neu-inset overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <th className="px-3.5 py-2.5">State / UT</th>
                      <th className="px-3.5 py-2.5 text-right">Current (543)</th>
                      <th className="px-3.5 py-2.5 text-right">Bill 2026 (824)</th>
                      <th className="px-3.5 py-2.5 text-right">33% Women</th>
                      <th className="px-3.5 py-2.5 text-right">Assembly (+50%)</th>
                      <th className="px-3.5 py-2.5 text-right">Pop / Current MP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40 font-body text-body-sm">
                    {filteredDelimitation.map((r) => (
                      <tr
                        key={r.stateId}
                        onClick={() => openStateDrilldown(r.stateId, 'ls')}
                        className="cursor-pointer hover:bg-light-surface-container-low/50 dark:hover:bg-dark-surface-container/50"
                      >
                        <td className="px-3.5 py-2.5 font-medium text-light-primary dark:text-dark-primary">
                          {r.stateName}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{r.currentSeats}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold">
                          {r.proposedSeats} (+{r.absoluteIncrease})
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-light-secondary dark:text-dark-secondary">
                          {r.womenReservedLokSabha33}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          {r.currentAssemblySeats !== null
                            ? `${r.currentAssemblySeats} → ${r.proposedAssemblySeats}`
                            : 'No Legislature'}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          {(r.popPerCurrentRep / 100000).toFixed(1)}L
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : drilldownModal === 'rajya-sabha' && rsTab === 'members' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredRsMembers.slice(0, 120).map((m) => (
                <button
                  key={m.mpsno}
                  type="button"
                  onClick={() => setSelectedRajyaSabhaMpsno(m.mpsno)}
                  className="neu-card-interactive text-left p-3 flex items-center gap-3"
                >
                  <OfficialPhoto
                    src={m.photoUrl}
                    alt={m.name}
                    name={m.name}
                    sizeClass="w-10 h-12"
                    roundedClass="rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[11px] text-light-primary dark:text-dark-primary font-semibold">
                      {m.partyCode} · RS #{m.mpsno}
                    </div>
                    <div className="font-headline text-title-sm truncate">{m.name}</div>
                    <div className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {m.state} · {m.expirationDate || 'Sitting'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {drilldownModal === 'rajya-sabha' && (
                <div className="neu-inset p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-label text-label-md">
                      Constitutional Composition: {totalRajyaElected} State/UT Elected + 12 Nominated = 245 Total
                    </div>
                    <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Click any State below to drill into its RS MPs, or open &ldquo;Sitting RS MPs&rdquo; tab above.
                    </div>
                  </div>
                  <span className="font-mono text-title-md text-light-secondary dark:text-dark-secondary tabular-nums">
                    +12 NOMINATED
                  </span>
                </div>
              )}

              <div className="neu-inset overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <th className="px-3.5 py-2.5">State / UT (Click to Drilldown)</th>
                      <th className="px-3.5 py-2.5">Type &amp; Capital</th>
                      <th className="px-3.5 py-2.5 text-right">Lok Sabha</th>
                      <th className="px-3.5 py-2.5 text-right">Rajya Sabha</th>
                      <th className="px-3.5 py-2.5 text-right">Vidhan Sabha</th>
                      {drilldownModal === 'assembly' && (
                        <>
                          <th className="px-3.5 py-2.5 text-right">2026 Bill (+50%)</th>
                          <th className="px-3.5 py-2.5">Live Status / Portal</th>
                        </>
                      )}
                      <th className="px-3.5 py-2.5 text-right">Relational View</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40 font-body text-body-sm">
                    {[...filteredStates]
                      .sort((a, b) => {
                        if (drilldownModal === 'rajya-sabha') return b.rajyaSabhaSeats - a.rajyaSabhaSeats;
                        if (drilldownModal === 'assembly') return (b.assemblySeats ?? -1) - (a.assemblySeats ?? -1);
                        return b.lokSabhaSeats - a.lokSabhaSeats;
                      })
                      .map((s) => {
                        const src = sourceMap.get(s.id);
                        const del = delimMap.get(s.id);
                        return (
                          <tr
                            key={s.id}
                            onClick={() =>
                              openStateDrilldown(
                                s.id,
                                drilldownModal === 'assembly' ? 'mla' : drilldownModal === 'rajya-sabha' ? 'rs' : 'ls'
                              )
                            }
                            className="cursor-pointer hover:bg-light-surface-container-low/50 dark:hover:bg-dark-surface-container/50"
                          >
                            <td className="px-3.5 py-2.5">
                              <div className="font-medium text-light-primary dark:text-dark-primary">
                                {s.name}
                              </div>
                              <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {s.lgdCode} · {s.isoCode}
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {s.type === 'STATE' ? 'State' : 'UT'} · {s.capital}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{s.lokSabhaSeats}</td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{s.rajyaSabhaSeats}</td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold">
                              {s.assemblySeats !== null ? s.assemblySeats : 'No Legislature'}
                            </td>
                            {drilldownModal === 'assembly' && (
                              <>
                                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-light-secondary dark:text-dark-secondary">
                                  {del?.proposedAssemblySeats ?? '—'}
                                </td>
                                <td className="px-3.5 py-2.5 font-mono text-[11px]" onClick={(e) => e.stopPropagation()}>
                                  {src ? (
                                    <a
                                      href={src.assemblyPortalUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-light-primary dark:text-dark-primary hover:underline"
                                    >
                                      {src.verifiedSampleCount > 0
                                        ? `${src.verifiedSampleCount}/${s.assemblySeats ?? 0} synced`
                                        : 'Portal ↗'}
                                    </a>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                              </>
                            )}
                            <td className="px-3.5 py-2.5 text-right font-label text-label-sm text-light-secondary dark:text-dark-secondary whitespace-nowrap">
                              Inspect Graph →
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

