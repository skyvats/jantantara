import { useEffect, useState } from 'react';
import { AskAIButton } from '../../components/common/AskAIButton';
import { OfficialPhoto } from '../../components/common/OfficialPhoto';
import { CivicPulseFeed } from '../../components/news/CivicPulseFeed';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type {
  AssemblyConstituencyRecord,
  DelimitationStateRow,
  SansadMemberSummary,
  SirAssemblyRecord,
  StateMlaSourceRegistry,
  StateUnit,
} from '../../types/domain';

function statusTone(status: AssemblyConstituencyRecord['mla']['status']) {
  switch (status) {
    case 'Sitting':
      return 'bg-success/10 text-success border-success/30 dark:bg-dark-primary/15 dark:text-dark-primary dark:border-dark-primary/30';
    case 'Elected via By-Election':
      return 'bg-light-primary/10 text-light-primary border-light-primary/30 dark:bg-dark-primary/15 dark:text-dark-primary';
    case 'Party Changed':
    case 'Resigned':
    case 'Disqualified':
    case 'Deceased':
    case 'Vacant':
      return 'bg-warning/10 text-warning border-warning/30 dark:bg-dark-secondary/15 dark:text-dark-secondary';
    default:
      return 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant';
  }
}

export function AssemblyDetailPage() {
  const {
    selectedAssemblyId,
    setActiveModule,
    navigateToMapEntity,
    navigateToAssembly,
    openElectionCommission,
    setSelectedSansadMpsno,
  } = useAppStore();

  const acId = selectedAssemblyId || 'ac-in-jh-036';

  const [detail, setDetail] = useState<{
    assembly: AssemblyConstituencyRecord;
    state: StateUnit | null;
    sourceRegistry: StateMlaSourceRegistry | null;
    sirRecord: SirAssemblyRecord | null;
    delimitation: DelimitationStateRow | null;
    lokSabhaMp?: SansadMemberSummary | null;
  } | null>(null);
  const [stateSiblings, setStateSiblings] = useState<AssemblyConstituencyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [ruralExpanded, setRuralExpanded] = useState(true);
  const [urbanExpanded, setUrbanExpanded] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getAssemblyDetail(acId)
      .then((res) => {
        setDetail(res.data);
        api
          .getAssemblies({ stateId: res.data.assembly.stateId, size: 100 })
          .then((list) => setStateSiblings(list.data))
          .catch(() => setStateSiblings([]));
      })
      .catch(() => setDetail(null))
      .finally(() => setLoading(false));
  }, [acId]);

  if (loading) {
    return (
      <div className="p-8 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low text-center font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Loading Assembly Constituency record ({acId})...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="p-8 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low text-center flex flex-col items-center gap-3">
        <p className="font-body text-body-md">Assembly Constituency record not found ({acId}).</p>
        <button
          type="button"
          onClick={() => setActiveModule('representatives')}
          className="px-4 py-2 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
        >
          Back to Representatives Directory
        </button>
      </div>
    );
  }

  const { assembly: ac, sourceRegistry, sirRecord, delimitation, lokSabhaMp } = detail;
  const valOrNA = (v: string | number | null | undefined, fmt?: (x: number) => string) => {
    if (v === null || v === undefined || v === '') return 'Not Available';
    if (typeof v === 'number') return fmt ? fmt(v) : v.toLocaleString('en-IN');
    return v;
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Constituency Context Bar + Quick AC Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {ac.stateName} · {ac.districtName} District · AC-{ac.acNo}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stateSiblings.length > 0 && (
            <select
              aria-label="Switch Assembly Constituency in State"
              value={ac.id}
              onChange={(e) => navigateToAssembly(e.target.value, ac.stateId)}
              className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-1.5 font-body text-body-sm max-w-[230px]"
            >
              {stateSiblings.map((sib) => (
                <option key={sib.id} value={sib.id}>
                  AC-{sib.acNo} {sib.name} {sib.mla.name ? `(${sib.mla.partyCode})` : ''}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() =>
              navigateToMapEntity({
                stateId: ac.stateId,
                constituencyId: ac.id,
                constituencyName: ac.name,
                layer: 'assembly',
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-90"
          >
            <span className="material-symbols-outlined text-[16px]">map</span>
            <span>Highlight Assembly on OSM Map</span>
          </button>
          <AskAIButton
            label="Explain this constituency"
            prompt={`Explain ${ac.name} (${ac.stateName}) Assembly Constituency: sitting MLA, parent Lok Sabha MP, Census baseline, SIR roll stats, and local bodies.`}
            context={{
              activeModule: 'assembly-detail',
              assemblyId: ac.id,
              constituencyName: ac.name,
              stateId: ac.stateId,
            }}
          />
        </div>
      </div>

      {/* Assembly Hero Header + Current MLA Profile Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 neu-card p-5 md:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm">
              <span className="px-2 py-0.5 rounded bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-semibold">
                AC-{String(ac.acNo).padStart(3, '0')} · {ac.category}
              </span>
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {ac.stateName} · {ac.districtName} District
              </span>
            </div>
            <h1 className="font-display font-bold text-headline-lg md:text-[30px] text-light-on-surface dark:text-dark-on-surface mt-1.5">
              {ac.name} Assembly Constituency
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
              Part of <strong>{ac.lokSabhaPcName || 'Parliamentary Constituency Not Mapped'}</strong>
              {ac.lokSabhaPcNo ? ` (PC-${ac.lokSabhaPcNo})` : ''} · Delimitation Order 2008
            </p>
          </div>

          {lokSabhaMp && (
            <button
              type="button"
              onClick={() => setSelectedSansadMpsno(lokSabhaMp.mpsno)}
              className="neu-card-interactive p-3.5 flex items-center justify-between gap-3 text-left border-l-4 border-l-light-primary dark:border-l-dark-primary"
            >
              <div className="flex items-center gap-3 min-w-0">
                <OfficialPhoto
                  src={lokSabhaMp.imageUrl}
                  alt={lokSabhaMp.mpFirstLastName}
                  name={lokSabhaMp.mpFirstLastName}
                  sizeClass="w-11 h-12"
                  roundedClass="rounded-lg"
                />
                <div className="min-w-0">
                  <div className="font-mono text-[10px] text-light-primary dark:text-dark-primary font-semibold">
                    PARENT LOK SABHA SITTING MP · {lokSabhaMp.constName}
                  </div>
                  <div className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                    {lokSabhaMp.mpFirstLastName}
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {lokSabhaMp.partyFname} ({lokSabhaMp.partySname}) · Attendance &amp; Debates
                  </div>
                </div>
              </div>
              <span className="font-label text-label-sm text-light-primary dark:text-dark-primary shrink-0">
                MP Profile ↗
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50">
            <div>
              <div className="font-mono text-title-md text-light-primary dark:text-dark-primary tabular-nums">
                {valOrNA(ac.areaSqKm, (v) => `${v.toLocaleString('en-IN')} km²`)}
              </div>
              <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Polygon Area
              </div>
            </div>
            <div>
              <div className="font-mono text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {valOrNA(ac.demographics.populationTotal)}
              </div>
              <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Pop (Census Est.)
              </div>
            </div>
            <div>
              <div className="font-mono text-title-md text-light-secondary dark:text-dark-secondary tabular-nums">
                {valOrNA(ac.electoralRoll.totalElectors)}
              </div>
              <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Registered Electors
              </div>
            </div>
            <div>
              <div className="font-mono text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {valOrNA(ac.electoralRoll.pollingStationsCount)}
              </div>
              <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Polling Booths
              </div>
            </div>
          </div>
        </div>

        {/* Current MLA Verification Card */}
        <div className="lg:col-span-5 neu-card p-5 md:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <OfficialPhoto
                src={ac.mla.photoUrl}
                alt={ac.mla.name ? `${ac.mla.name} MLA` : `${ac.name} MLA`}
                name={ac.mla.name ?? ac.name}
                attribution={ac.mla.sourceName}
                sizeClass="w-16 h-20"
                roundedClass="rounded-lg"
              />
              <div className="min-w-0">
                <span className={`inline-block px-2 py-0.5 rounded border font-mono text-[11px] font-semibold ${statusTone(ac.mla.status)}`}>
                  {ac.mla.status}
                </span>
                <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface mt-1">
                  {ac.mla.name ?? 'MLA Roster Verification Pending'}
                </h2>
                <div className="font-body text-body-sm text-light-primary dark:text-dark-primary font-medium">
                  {ac.mla.partyName ? `${ac.mla.partyName} (${ac.mla.partyCode})` : 'Party Not Available'}
                </div>
                <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  Election Year: {ac.mla.electionYear ?? 'Official Portal'} · Verified: {ac.mla.lastVerified}
                </div>
              </div>
            </div>
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container rounded-lg p-3 border border-light-outline-variant dark:border-dark-outline-variant">
            {ac.mla.statusNote}
          </p>

          <div className="grid grid-cols-3 gap-2 text-center bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container rounded-lg p-2.5 border border-light-outline-variant dark:border-dark-outline-variant">
            <div>
              <div className="font-mono text-title-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                {valOrNA(ac.mla.votesReceived)}
              </div>
              <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Winning Votes
              </div>
            </div>
            <div>
              <div className="font-mono text-title-sm tabular-nums text-light-secondary dark:text-dark-secondary">
                {valOrNA(ac.mla.winningMargin)}
              </div>
              <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Margin
              </div>
            </div>
            <div>
              <div className="font-mono text-title-sm tabular-nums text-light-primary dark:text-dark-primary">
                {ac.mla.voteSharePercent !== null ? `${ac.mla.voteSharePercent}%` : 'Not Available'}
              </div>
              <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Vote Share
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm">
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Contact: {ac.mla.contactEmail || ac.mla.contactPhone || 'Official Portal Only'}
            </span>
            {ac.mla.officialProfileUrl && (
              <a
                href={ac.mla.officialProfileUrl}
                target="_blank"
                rel="noreferrer"
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
              >
                Official MLA / ECI Portal ↗
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Census Demographics + Electoral Roll & SIR Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="neu-card p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                CENSUS {ac.demographics.censusYear} DEMOGRAPHIC BASELINE
              </div>
              <h2 className="font-headline text-headline-sm">Constituency Population &amp; Social Profile</h2>
            </div>
            <span className="px-2 py-0.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px]">
              {ac.demographics.calculationMethod}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-body-sm">
            {[
              ['Total Population', valOrNA(ac.demographics.populationTotal)],
              ['Male / Female', ac.demographics.populationMale ? `${ac.demographics.populationMale.toLocaleString('en-IN')} / ${ac.demographics.populationFemale?.toLocaleString('en-IN')}` : 'Not Available'],
              ['Density (/km²)', valOrNA(ac.demographics.densityPerSqKm)],
              ['Literacy Rate', ac.demographics.literacyRatePct !== null ? `${ac.demographics.literacyRatePct}%` : 'Not Available'],
              ['Sex Ratio', valOrNA(ac.demographics.sexRatio)],
              ['SC / ST Share', ac.demographics.scPopulationPct !== null ? `${ac.demographics.scPopulationPct}% / ${ac.demographics.stPopulationPct}%` : 'Not Available'],
              ['Rural / Urban', ac.demographics.ruralPct !== null ? `${ac.demographics.ruralPct}% / ${ac.demographics.urbanPct}%` : 'Not Available'],
            ].map(([label, value]) => (
              <div
                key={label}
                className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {label}
                </div>
                <div className="font-mono text-title-sm tabular-nums mt-0.5">{value}</div>
              </div>
            ))}
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {ac.demographics.note}
          </p>
        </div>

        {/* Electoral Roll & SIR */}
        <div className="neu-card p-5 flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                ELECTION COMMISSION · ELECTORAL ROLL &amp; DELIMITATION
              </div>
              <h2 className="font-headline text-headline-sm">Voter Roll, Booths &amp; 2026 Seat Context</h2>
            </div>
            <button
              type="button"
              onClick={() => openElectionCommission(sirRecord ? 'sir-tracker' : 'assembly-voter-data')}
              className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
            >
              Open ECI Roll Module →
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Registered Electors
              </div>
              <div className="font-mono text-title-sm tabular-nums mt-0.5">
                {valOrNA(ac.electoralRoll.totalElectors)}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Male / Female Roll
              </div>
              <div className="font-mono text-mono-sm tabular-nums mt-1">
                {ac.electoralRoll.maleElectors
                  ? `${Math.round(ac.electoralRoll.maleElectors / 1000)}k / ${Math.round((ac.electoralRoll.femaleElectors ?? 0) / 1000)}k`
                  : 'Not Available'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Last Turnout
              </div>
              <div className="font-mono text-title-sm tabular-nums mt-0.5 text-light-primary dark:text-dark-primary">
                {ac.electoralRoll.turnoutPercent !== null ? `${ac.electoralRoll.turnoutPercent}%` : 'Not Available'}
              </div>
            </div>
          </div>

          {sirRecord && (
            <div className="p-3.5 rounded-lg bg-light-primary/5 dark:bg-dark-primary/10 border border-light-primary/25 dark:border-dark-primary/25">
              <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary font-semibold">
                SPECIAL INTENSIVE REVISION (SIR) TRACKING — {sirRecord.acName.toUpperCase()}
              </div>
              <div className="grid grid-cols-4 gap-2 mt-2 font-mono text-mono-sm tabular-nums">
                <div>
                  <div className="text-title-sm">{valOrNA(sirRecord.preSirElectors)}</div>
                  <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Pre-SIR</div>
                </div>
                <div>
                  <div className="text-title-sm text-warning dark:text-dark-secondary">
                    {sirRecord.draftOmissions !== null ? `-${sirRecord.draftOmissions.toLocaleString('en-IN')}` : 'N/A'}
                  </div>
                  <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Omissions</div>
                </div>
                <div>
                  <div className="text-title-sm text-success dark:text-dark-primary">
                    {sirRecord.claimsRestored !== null ? `+${sirRecord.claimsRestored.toLocaleString('en-IN')}` : 'N/A'}
                  </div>
                  <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Form 6 Added</div>
                </div>
                <div>
                  <div className="text-title-sm font-semibold">{valOrNA(sirRecord.finalElectors)}</div>
                  <div className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Final ({sirRecord.netChangePercent !== null ? `${sirRecord.netChangePercent}%` : 'N/A'})
                  </div>
                </div>
              </div>
            </div>
          )}

          {delimitation && (
            <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2 text-body-sm">
              <span>
                <strong>2026 Delimitation Bill ({ac.stateName}):</strong>{' '}
                {delimitation.currentAssemblySeats ?? 'N/A'} →{' '}
                <strong className="text-light-secondary dark:text-dark-secondary">
                  {delimitation.proposedAssemblySeats ?? 'N/A'} Assembly seats
                </strong>{' '}
                (+50%, {delimitation.womenReservedAssembly33 ?? 'N/A'} reserved for women)
              </span>
              <button
                type="button"
                onClick={() => setActiveModule('delimitation')}
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
              >
                Explore 2026 Bill →
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Expandable Rural & Urban Local Body Hierarchies (LGD) */}
      <section className="neu-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
              LOCAL GOVERNMENT DIRECTORY (LGD) · M:N ADMINISTRATIVE MAPPING
            </div>
            <h2 className="font-headline text-headline-sm">
              Rural (PRI) &amp; Urban (ULB) Bodies Linked to {ac.name}
            </h2>
          </div>
          {sourceRegistry && (
            <div className="flex flex-wrap gap-2">
              <a
                href={sourceRegistry.assemblyPortalUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-primary dark:text-dark-primary hover:border-light-primary dark:hover:border-dark-primary"
              >
                {sourceRegistry.assemblyPortalName} ↗
              </a>
              <a
                href={sourceRegistry.ceoPortalUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-secondary dark:text-dark-secondary hover:border-light-secondary dark:hover:border-dark-secondary"
              >
                State CEO Portal ↗
              </a>
            </div>
          )}
        </div>

        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {ac.localBodies.methodologyNote}
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Rural Hierarchy */}
          <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setRuralExpanded((v) => !v)}
              className="w-full px-4 py-3 bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container flex items-center justify-between text-left"
            >
              <span className="font-headline text-title-sm">
                Rural Governance Tree ({ac.localBodies.ruralHierarchy.length} Tiers)
              </span>
              <span className="material-symbols-outlined text-[18px]">
                {ruralExpanded ? 'expand_less' : 'expand_more'}
              </span>
            </button>
            {ruralExpanded && (
              <div className="p-3 divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {ac.localBodies.ruralHierarchy.map((node, idx) => (
                  <div key={`${node.lgdCode}-${idx}`} className="py-2.5 flex items-center justify-between gap-3 text-body-sm">
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {node.level} · {node.lgdCode}
                      </div>
                      <div className="font-medium">{node.name}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[11px] shrink-0 ${
                        node.overlapType === 'Complete'
                          ? 'bg-success/10 text-success dark:bg-dark-primary/15 dark:text-dark-primary'
                          : 'bg-warning/10 text-warning dark:bg-dark-secondary/15 dark:text-dark-secondary'
                      }`}
                    >
                      {node.overlapType}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Urban Hierarchy */}
          <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setUrbanExpanded((v) => !v)}
              className="w-full px-4 py-3 bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container flex items-center justify-between text-left"
            >
              <span className="font-headline text-title-sm">
                Urban Local Bodies &amp; Wards ({ac.localBodies.urbanHierarchy.length} Units)
              </span>
              <span className="material-symbols-outlined text-[18px]">
                {urbanExpanded ? 'expand_less' : 'expand_more'}
              </span>
            </button>
            {urbanExpanded && (
              <div className="p-3 divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {ac.localBodies.urbanHierarchy.map((node, idx) => (
                  <div key={`${node.lgdCode}-${idx}`} className="py-2.5 flex items-center justify-between gap-3 text-body-sm">
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {node.level} · {node.lgdCode}
                        {node.wardsCount ? ` · ${node.wardsCount} Wards` : ''}
                      </div>
                      <div className="font-medium">{node.name}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[11px] shrink-0 ${
                        node.overlapType === 'Complete'
                          ? 'bg-success/10 text-success dark:bg-dark-primary/15 dark:text-dark-primary'
                          : 'bg-warning/10 text-warning dark:bg-dark-secondary/15 dark:text-dark-secondary'
                      }`}
                    >
                      {node.overlapType}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Live Constituency, MLA & State Pulse */}
      <CivicPulseFeed
        compact
        stateId={ac.stateId}
        constituencyId={ac.id}
        leaderName={ac.mla.name && ac.mla.name !== 'Not Available' ? `${ac.mla.name} ${ac.name}` : undefined}
        title={`Live Dispatches: ${ac.name} & ${ac.mla.name || ac.stateName}`}
      />
    </div>
  );
}
