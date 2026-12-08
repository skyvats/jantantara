import { useEffect, useMemo, useState } from 'react';
import { AskAIButton } from '../../components/common/AskAIButton';
import { OfficialPhoto } from '../../components/common/OfficialPhoto';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type {
  AssemblyConstituencyRecord,
  RajyaSabhaMemberSummary,
  RepresentativeProfile,
  SansadMemberSummary,
  SansadPartySummary,
  StateMlaSourceRegistry,
  StateUnit,
} from '../../types/domain';

type RepViewMode =
  | 'sansad-ls18'
  | 'rajya-sabha'
  | 'assemblies'
  | 'mla-sources'
  | 'constitutional';

export function RepresentativesPage() {
  const {
    navigateToMapEntity,
    navigateToAssembly,
    setSelectedSansadMpsno,
    setSelectedRajyaSabhaMpsno,
  } = useAppStore();

  const [viewMode, setViewMode] = useState<RepViewMode>('sansad-ls18');

  // Shared metadata
  const [states, setStates] = useState<StateUnit[]>([]);

  // Lok Sabha 18th state
  const [lsMembers, setLsMembers] = useState<SansadMemberSummary[]>([]);
  const [lsTotal, setLsTotal] = useState(0);
  const [lsSource, setLsSource] = useState('');
  const [lsParties, setLsParties] = useState<SansadPartySummary[]>([]);
  const [lsPartyFilter, setLsPartyFilter] = useState('ALL');
  const [lsStateFilter, setLsStateFilter] = useState('ALL');
  const [lsQuery, setLsQuery] = useState('');
  const [lsPage, setLsPage] = useState(1);
  const [loadingLs, setLoadingLs] = useState(true);

  // Rajya Sabha state
  const [rsMembers, setRsMembers] = useState<RajyaSabhaMemberSummary[]>([]);
  const [rsTotal, setRsTotal] = useState(0);
  const [rsSource, setRsSource] = useState('');
  const [rsParties, setRsParties] = useState<SansadPartySummary[]>([]);
  const [rsPartyFilter, setRsPartyFilter] = useState('ALL');
  const [rsStateFilter, setRsStateFilter] = useState('ALL');
  const [rsQuery, setRsQuery] = useState('');
  const [rsPage, setRsPage] = useState(1);
  const [loadingRs, setLoadingRs] = useState(false);

  // Assembly Constituencies & MLAs
  const [assemblies, setAssemblies] = useState<AssemblyConstituencyRecord[]>([]);
  const [acTotal, setAcTotal] = useState(0);
  const [acVerifiedCount, setAcVerifiedCount] = useState(0);
  const [acStateFilter, setAcStateFilter] = useState('in-jh');
  const [acCategoryFilter, setAcCategoryFilter] = useState('ALL');
  const [acVerifiedOnly, setAcVerifiedOnly] = useState(false);
  const [acQuery, setAcQuery] = useState('');
  const [acPage, setAcPage] = useState(1);
  const [loadingAc, setLoadingAc] = useState(false);

  // State MLA Source Registry (31 Legislatures)
  const [mlaSources, setMlaSources] = useState<StateMlaSourceRegistry[]>([]);
  const [loadingSources, setLoadingSources] = useState(false);

  // Constitutional Offices state
  const [reps, setReps] = useState<RepresentativeProfile[]>([]);
  const [loadingReps, setLoadingReps] = useState(false);
  const [chamber, setChamber] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [repQuery, setRepQuery] = useState('');
  const [selectedRep, setSelectedRep] = useState<RepresentativeProfile | null>(null);

  useEffect(() => {
    api.getSansadParties().then((r) => setLsParties(r.data)).catch(() => setLsParties([]));
    api.getRajyaSabhaParties().then((r) => setRsParties(r.data)).catch(() => setRsParties([]));
    api.getStates().then((r) => setStates(r.data)).catch(() => setStates([]));
  }, []);

  useEffect(() => {
    if (viewMode !== 'sansad-ls18') return;
    setLoadingLs(true);
    api
      .getSansadMembers({
        party: lsPartyFilter,
        state: lsStateFilter,
        q: lsQuery,
        page: lsPage,
        size: 36,
      })
      .then((res) => {
        setLsMembers(res.data);
        setLsTotal(res.total);
        setLsSource(res.source);
      })
      .catch(() => {
        setLsMembers([]);
        setLsTotal(0);
      })
      .finally(() => setLoadingLs(false));
  }, [viewMode, lsPartyFilter, lsStateFilter, lsQuery, lsPage]);

  useEffect(() => {
    if (viewMode !== 'rajya-sabha') return;
    setLoadingRs(true);
    api
      .getRajyaSabhaMembers({
        party: rsPartyFilter,
        state: rsStateFilter,
        q: rsQuery,
        page: rsPage,
        size: 36,
      })
      .then((res) => {
        setRsMembers(res.data);
        setRsTotal(res.total);
        setRsSource(res.source);
      })
      .catch(() => {
        setRsMembers([]);
        setRsTotal(0);
      })
      .finally(() => setLoadingRs(false));
  }, [viewMode, rsPartyFilter, rsStateFilter, rsQuery, rsPage]);

  useEffect(() => {
    if (viewMode !== 'assemblies') return;
    setLoadingAc(true);
    api
      .getAssemblies({
        stateId: acStateFilter,
        category: acCategoryFilter,
        verifiedOnly: acVerifiedOnly,
        q: acQuery,
        page: acPage,
        size: 36,
      })
      .then((res) => {
        setAssemblies(res.data);
        setAcTotal(res.total);
        setAcVerifiedCount(res.verifiedCount);
      })
      .catch(() => {
        setAssemblies([]);
        setAcTotal(0);
      })
      .finally(() => setLoadingAc(false));
  }, [viewMode, acStateFilter, acCategoryFilter, acVerifiedOnly, acQuery, acPage]);

  useEffect(() => {
    if (viewMode !== 'mla-sources') return;
    setLoadingSources(true);
    api
      .getMlaSources()
      .then((res) => setMlaSources(res.data))
      .catch(() => setMlaSources([]))
      .finally(() => setLoadingSources(false));
  }, [viewMode]);

  useEffect(() => {
    if (viewMode !== 'constitutional') return;
    setLoadingReps(true);
    api
      .getRepresentatives({ chamber, status, q: repQuery })
      .then((res) => setReps(res.data))
      .catch(() => setReps([]))
      .finally(() => setLoadingReps(false));
  }, [viewMode, chamber, status, repQuery]);

  const lsTotalPages = useMemo(() => Math.max(1, Math.ceil(lsTotal / 36)), [lsTotal]);
  const rsTotalPages = useMemo(() => Math.max(1, Math.ceil(rsTotal / 36)), [rsTotal]);
  const acTotalPages = useMemo(() => Math.max(1, Math.ceil(acTotal / 36)), [acTotal]);

  const legislatureStates = useMemo(
    () => states.filter((s) => s.assemblySeats !== null && s.assemblySeats > 0),
    [states]
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Chamber Switcher */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
              {viewMode === 'sansad-ls18'
                ? `DIGITAL SANSAD LOK SABHA · ${lsSource ? lsSource.toUpperCase() : 'LIVE'}`
                : viewMode === 'rajya-sabha'
                ? `DIGITAL SANSAD RAJYA SABHA · ${rsSource ? rsSource.toUpperCase() : 'LIVE'}`
                : viewMode === 'assemblies'
                ? `VIDHAN SABHA DIRECTORY · ${acVerifiedCount} VERIFIED SITTING MLAs + 4,182 CONSTITUENCIES`
                : viewMode === 'mla-sources'
                ? '31 STATE & UT LEGISLATIVE ASSEMBLY INTEGRATION REGISTRY'
                : 'DECOUPLED CONSTITUTIONAL OFFICE REGISTRY'}
            </div>
            <h1 className="font-display font-bold text-headline-lg text-light-on-surface dark:text-dark-on-surface mt-0.5">
              {viewMode === 'sansad-ls18'
                ? '18th Lok Sabha Members (Official Portraits & Profiles)'
                : viewMode === 'rajya-sabha'
                ? 'Rajya Sabha Members (Council of States)'
                : viewMode === 'assemblies'
                ? 'Assembly Constituencies & Current MLAs'
                : viewMode === 'mla-sources'
                ? 'State-wise Official MLA Data Portals'
                : 'Union & State Constitutional Offices'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {viewMode === 'assemblies'
                ? 'Browse all 4,182 Assembly Constituencies with verified sitting MLA records, by-election / resignation / vacancy tracking, Census baselines, and LGD hierarchies.'
                : 'Official sansad.in portraits are fetched via JANATANTRA media proxy with source attribution and graceful monogram fallback.'}
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-1 gap-1">
            {(
              [
                { id: 'sansad-ls18', label: 'Lok Sabha (545)' },
                { id: 'rajya-sabha', label: 'Rajya Sabha (244)' },
                { id: 'assemblies', label: 'Assembly & MLAs (4,182)' },
                { id: 'mla-sources', label: '31 MLA Portals' },
                { id: 'constitutional', label: 'Constitutional Offices' },
              ] as { id: RepViewMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`px-3 py-1.5 rounded-md font-label text-label-sm transition-colors whitespace-nowrap ${
                  viewMode === tab.id
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <AskAIButton
            label="Research Representatives"
            prompt={`Summarise party and state composition in ${viewMode === 'rajya-sabha' ? 'Rajya Sabha' : viewMode === 'assemblies' ? 'State Legislative Assemblies' : '18th Lok Sabha'} using verified Digital Sansad and state MLA records.`}
            context={{ activeModule: 'representatives' }}
          />
        </div>

        {/* Sub-filters per active tab */}
        {viewMode === 'sansad-ls18' && (
          <div className="flex flex-col gap-3 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setLsPartyFilter('ALL');
                  setLsPage(1);
                }}
                className={`px-2.5 py-1 rounded font-mono text-mono-sm border transition-colors ${
                  lsPartyFilter === 'ALL'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                All Parties
              </button>
              {lsParties.slice(0, 9).map((p) => (
                <button
                  key={p.partySname}
                  type="button"
                  onClick={() => {
                    setLsPartyFilter(p.partySname);
                    setLsPage(1);
                  }}
                  className={`px-2.5 py-1 rounded font-mono text-mono-sm border transition-colors ${
                    lsPartyFilter === p.partySname
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary'
                  }`}
                >
                  {p.partySname} ({p.count})
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter Lok Sabha MPs by party"
                  value={lsPartyFilter}
                  onChange={(e) => {
                    setLsPartyFilter(e.target.value);
                    setLsPage(1);
                  }}
                  className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm max-w-[260px]"
                >
                  <option value="ALL">All Political Parties ({lsParties.length})</option>
                  {lsParties.map((p) => (
                    <option key={p.partySname} value={p.partySname}>
                      {p.partySname} — {p.partyFname} ({p.count})
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter Lok Sabha MPs by state or UT"
                  value={lsStateFilter}
                  onChange={(e) => {
                    setLsStateFilter(e.target.value);
                    setLsPage(1);
                  }}
                  className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm"
                >
                  <option value="ALL">All States &amp; UTs</option>
                  {states.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="search"
                  value={lsQuery}
                  onChange={(e) => {
                    setLsQuery(e.target.value);
                    setLsPage(1);
                  }}
                  placeholder="Search MP, constituency, state..."
                  className="bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-1.5 font-body text-body-sm w-64"
                />
                <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                  {lsTotal} MPs
                </span>
              </div>
            </div>
          </div>
        )}

        {viewMode === 'rajya-sabha' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter Rajya Sabha MPs by party"
                value={rsPartyFilter}
                onChange={(e) => {
                  setRsPartyFilter(e.target.value);
                  setRsPage(1);
                }}
                className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm max-w-[260px]"
              >
                <option value="ALL">All Parties ({rsParties.length})</option>
                {rsParties.map((p) => (
                  <option key={p.partySname} value={p.partySname}>
                    {p.partySname} — {p.partyFname} ({p.count})
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter Rajya Sabha MPs by state"
                value={rsStateFilter}
                onChange={(e) => {
                  setRsStateFilter(e.target.value);
                  setRsPage(1);
                }}
                className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm"
              >
                <option value="ALL">All States &amp; Nominated</option>
                {states.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="search"
                value={rsQuery}
                onChange={(e) => {
                  setRsQuery(e.target.value);
                  setRsPage(1);
                }}
                placeholder="Search RS MP, state, party..."
                className="bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-1.5 font-body text-body-sm w-64"
              />
              <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                {rsTotal} MPs
              </span>
            </div>
          </div>
        )}

        {viewMode === 'assemblies' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter Assembly Constituencies by State"
                value={acStateFilter}
                onChange={(e) => {
                  setAcStateFilter(e.target.value);
                  setAcPage(1);
                }}
                className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm"
              >
                <option value="ALL">All States &amp; UTs (4,182 ACs)</option>
                {legislatureStates.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.assemblySeats} ACs)
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter Assembly category"
                value={acCategoryFilter}
                onChange={(e) => {
                  setAcCategoryFilter(e.target.value);
                  setAcPage(1);
                }}
                className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm"
              >
                <option value="ALL">All Categories</option>
                <option value="GEN">GEN</option>
                <option value="SC">SC Reserved</option>
                <option value="ST">ST Reserved</option>
              </select>

              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container font-label text-label-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={acVerifiedOnly}
                  onChange={(e) => {
                    setAcVerifiedOnly(e.target.checked);
                    setAcPage(1);
                  }}
                />
                <span>Verified MLAs Only ({acVerifiedCount})</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="search"
                value={acQuery}
                onChange={(e) => {
                  setAcQuery(e.target.value);
                  setAcPage(1);
                }}
                placeholder="Search AC, MLA, district, PC..."
                className="bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-1.5 font-body text-body-sm w-64"
              />
              <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                {acTotal} ACs
              </span>
            </div>
          </div>
        )}

        {viewMode === 'constitutional' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'Union Executive', 'Lok Sabha', 'State Executive'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setChamber(c)}
                  className={`px-3 py-1.5 rounded-md font-label text-label-sm border transition-colors ${
                    chamber === c
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  {c === 'ALL' ? 'All Chambers' : c}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by membership status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm"
              >
                <option value="ALL">Incumbent &amp; Historical</option>
                <option value="Incumbent">Incumbent Only</option>
                <option value="Historical">Historical Archive</option>
              </select>
              <input
                type="search"
                value={repQuery}
                onChange={(e) => setRepQuery(e.target.value)}
                placeholder="Filter name, constituency, state..."
                className="bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-1.5 font-body text-body-sm w-56"
              />
            </div>
          </div>
        )}
      </section>

      {/* Main Content Area per Tab */}
      {viewMode === 'sansad-ls18' ? (
        loadingLs ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-44 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container animate-pulse"
              />
            ))}
          </div>
        ) : lsMembers.length === 0 ? (
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-8 text-center">
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No 18th Lok Sabha Members matched your filters.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {lsMembers.map((mp) => (
                <article
                  key={mp.mpsno}
                  className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-light-primary dark:hover:border-dark-primary transition-colors"
                >
                  <div className="flex items-start gap-3.5">
                    <OfficialPhoto
                      src={mp.imageUrl}
                      alt={mp.mpFirstLastName}
                      name={mp.mpFirstLastName}
                      attribution={mp.photoAttribution}
                      sizeClass="w-14 h-16"
                      roundedClass="rounded-lg"
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 font-mono text-mono-sm">
                        <span className="text-light-primary dark:text-dark-primary font-semibold truncate">
                          {mp.partySname}
                        </span>
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">MP #{mp.mpsno}</span>
                      </div>
                      <h2 className="font-headline text-headline-sm truncate">
                        {mp.initial ? `${mp.initial} ` : ''}
                        {mp.mpFirstLastName}
                      </h2>
                      <div className="font-body text-body-sm truncate">
                        {mp.constName} ({mp.categoryCode || 'GEN'}) · {mp.stateName}
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {mp.partyFname}
                      </div>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {mp.noOfTerms ? `${mp.noOfTerms} Term(s)` : '18th LS'} · {mp.qualification || 'MP'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedSansadMpsno(mp.mpsno)}
                      className="font-label text-label-md text-light-secondary dark:text-dark-secondary hover:underline whitespace-nowrap"
                    >
                      5-Tab Details →
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {lsTotalPages > 1 && (
              <div className="flex items-center justify-between gap-3 pt-2">
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Page {lsPage} of {lsTotalPages} · {lsTotal} MPs
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={lsPage <= 1}
                    onClick={() => setLsPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={lsPage >= lsTotalPages}
                    onClick={() => setLsPage((p) => Math.min(lsTotalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )
      ) : viewMode === 'rajya-sabha' ? (
        loadingRs ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-44 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rsMembers.map((mp) => (
                <article
                  key={mp.mpsno}
                  className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-light-primary dark:hover:border-dark-primary transition-colors"
                >
                  <div className="flex items-start gap-3.5">
                    <OfficialPhoto
                      src={mp.photoUrl}
                      alt={mp.name}
                      name={mp.name}
                      attribution={mp.originalPhotoUrl ? `Digital Sansad RS · ${mp.originalPhotoUrl}` : 'Digital Sansad RS'}
                      sizeClass="w-14 h-16"
                      roundedClass="rounded-lg"
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 font-mono text-mono-sm">
                        <span className="text-light-primary dark:text-dark-primary font-semibold truncate">
                          {mp.partyCode}
                        </span>
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">RS #{mp.mpsno}</span>
                      </div>
                      <h2 className="font-headline text-headline-sm truncate">
                        {mp.initial ? `${mp.initial} ` : ''}
                        {mp.name}
                      </h2>
                      <div className="font-body text-body-sm truncate">
                        {mp.state} · {mp.currentMinister ? 'Union Minister' : 'Sitting MP'}
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {mp.party}
                      </div>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      Retires: {mp.expirationDate || 'Not Available'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedRajyaSabhaMpsno(mp.mpsno)}
                      className="font-label text-label-md text-light-secondary dark:text-dark-secondary hover:underline whitespace-nowrap"
                    >
                      Inspect Profile →
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {rsTotalPages > 1 && (
              <div className="flex items-center justify-between gap-3 pt-2">
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Page {rsPage} of {rsTotalPages} · {rsTotal} RS MPs
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={rsPage <= 1}
                    onClick={() => setRsPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={rsPage >= rsTotalPages}
                    onClick={() => setRsPage((p) => Math.min(rsTotalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )
      ) : viewMode === 'assemblies' ? (
        loadingAc ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-44 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {assemblies.map((ac) => (
                <article
                  key={ac.id}
                  className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col justify-between gap-3.5 hover:border-light-primary dark:hover:border-dark-primary transition-colors"
                >
                  <div className="flex items-start gap-3.5">
                    <OfficialPhoto
                      src={ac.mla.photoUrl}
                      alt={ac.mla.name ? `${ac.mla.name} MLA` : ac.name}
                      name={ac.mla.name ?? ac.name}
                      attribution={ac.mla.sourceName}
                      sizeClass="w-12 h-14"
                      roundedClass="rounded-lg"
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="text-light-primary dark:text-dark-primary font-semibold">
                          AC-{ac.acNo} · {ac.category}
                        </span>
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">{ac.mla.status}</span>
                      </div>
                      <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {ac.name}
                      </h2>
                      <div className="font-body text-body-sm font-medium text-light-secondary dark:text-dark-secondary truncate">
                        {ac.mla.name ? `${ac.mla.name} (${ac.mla.partyCode})` : 'MLA Roster Verification Pending'}
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {ac.districtName} Dist · {ac.stateName}
                      </div>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                      {ac.mla.winningMargin
                        ? `Margin: ${ac.mla.winningMargin.toLocaleString('en-IN')} (${ac.mla.electionYear})`
                        : `PC: ${ac.lokSabhaPcName || 'Mapped'}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateToAssembly(ac.id, ac.stateId)}
                      className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
                    >
                      Assembly Page →
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {acTotalPages > 1 && (
              <div className="flex items-center justify-between gap-3 pt-2">
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Page {acPage} of {acTotalPages} · {acTotal.toLocaleString('en-IN')} ACs
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={acPage <= 1}
                    onClick={() => setAcPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={acPage >= acTotalPages}
                    onClick={() => setAcPage((p) => Math.min(acTotalPages, p + 1))}
                    className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )
      ) : viewMode === 'mla-sources' ? (
        loadingSources ? (
          <div className="p-8 text-center font-mono text-mono-md">Loading 31 State Legislature sources...</div>
        ) : (
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <th className="px-4 py-3">State / UT</th>
                    <th className="px-4 py-3 text-right">Seats</th>
                    <th className="px-4 py-3 text-right">Verified Sample</th>
                    <th className="px-4 py-3">Integration Status</th>
                    <th className="px-4 py-3">Official Legislature &amp; CEO Portals</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                  {mlaSources.map((src) => (
                    <tr key={src.stateId}>
                      <td className="px-4 py-3 font-medium">
                        <div>{src.stateName}</div>
                        <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">{src.assemblyPortalName}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{src.assemblySeats}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-light-primary dark:text-dark-primary">
                        {src.verifiedSampleCount}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">{src.dataAvailability}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2 font-label text-label-sm">
                          <a href={src.assemblyPortalUrl} target="_blank" rel="noreferrer" className="text-light-primary dark:text-dark-primary hover:underline">
                            Assembly ↗
                          </a>
                          <a href={src.ceoPortalUrl} target="_blank" rel="noreferrer" className="text-light-secondary dark:text-dark-secondary hover:underline">
                            CEO ↗
                          </a>
                          <a href={src.prsTrackerUrl} target="_blank" rel="noreferrer" className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline">
                            PRS ↗
                          </a>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setAcStateFilter(src.stateId);
                            setAcPage(1);
                            setViewMode('assemblies');
                          }}
                          className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
                        >
                          View ACs →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : loadingReps ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-44 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reps.map((rep) => (
            <article
              key={`${rep.personId}-${rep.officeId}`}
              className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>{rep.chamber} · {rep.partyCode}</span>
                  <span className={rep.status === 'Incumbent' ? 'text-success dark:text-dark-primary' : 'text-warning'}>
                    {rep.status}
                  </span>
                </div>
                <h2 className="font-headline text-headline-sm">{rep.fullName}</h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{rep.officeTitle}</p>
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  {rep.constituencyName ? `${rep.constituencyName} · ` : ''}
                  {rep.stateName}
                </div>
              </div>
              <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-light-outline dark:text-dark-outline tabular-nums">
                  Term: {rep.termStart} → {rep.termEnd ?? 'Present'}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedRep(rep)}
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
                >
                  Inspect Record →
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Constitutional Representative Detail Modal */}
      {selectedRep && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedRep(null)}
        >
          <div
            className="neu-modal max-w-lg w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex items-start justify-between gap-3">
              <div>
                <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                  PERSON {selectedRep.personId} · OFFICE {selectedRep.officeId}
                </div>
                <h2 className="font-headline text-headline-md mt-0.5">{selectedRep.fullName}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRep(null)}
                className="neu-btn p-2 text-light-on-surface dark:text-dark-on-surface"
                aria-label="Close representative record"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-5 flex flex-col gap-3 text-body-sm">
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Office Held</span>
                <span className="col-span-2 font-medium">{selectedRep.officeTitle}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Political Party</span>
                <span className="col-span-2 font-medium">{selectedRep.partyName} ({selectedRep.partyCode})</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Constituency / State</span>
                <span className="col-span-2">
                  {selectedRep.constituencyName ?? 'Not Applicable'} · {selectedRep.stateName}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5 border-b border-light-outline-variant dark:border-dark-outline-variant">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Official Address</span>
                <span className="col-span-2">{selectedRep.officeAddress ?? 'Not Available'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-1.5">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Source &amp; Verified</span>
                <span className="col-span-2 font-mono text-mono-sm">
                  {selectedRep.sourceName} ({selectedRep.lastVerified})
                </span>
              </div>
              <div className="pt-3 flex flex-wrap items-center justify-between gap-2">
                {selectedRep.constituencyId && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRep(null);
                      navigateToMapEntity({
                        stateId: selectedRep.stateId,
                        constituencyId: selectedRep.constituencyId,
                        constituencyName: selectedRep.constituencyName,
                        layer: 'lok_sabha',
                      });
                    }}
                    className="px-3.5 py-2 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
                  >
                    Locate Constituency on Map
                  </button>
                )}
                {selectedRep.officialProfileUrl && (
                  <a
                    href={selectedRep.officialProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-primary dark:text-dark-primary"
                  >
                    Official Portal ↗
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
