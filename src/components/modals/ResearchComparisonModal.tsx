import { useEffect, useMemo, useState } from 'react';
import { EChartBox } from '../charts/EChartBox';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type {
  AssemblyConstituencyRecord,
  DelimitationStateRow,
  ElectionEventRecord,
  ElectionSummary,
  HistoricalElectionArchiveRow,
  ParliamentBillRecord,
  StateElectoralStatistics,
  StateUnit,
  TrendingTopicRecord,
} from '../../types/domain';

export function ResearchComparisonModal() {
  const { researchCompareOpen, setResearchCompareOpen, navigateToElection, navigateToTopic } =
    useAppStore();

  const [tab, setTab] = useState<
    'states' | 'assemblies' | 'cycles' | 'candidates' | 'issues' | 'representation'
  >('states');
  const [states, setStates] = useState<StateUnit[]>([]);
  const [ecStates, setEcStates] = useState<StateElectoralStatistics[]>([]);
  const [delimRows, setDelimRows] = useState<DelimitationStateRow[]>([]);
  const [assemblies, setAssemblies] = useState<AssemblyConstituencyRecord[]>([]);
  const [elections, setElections] = useState<ElectionSummary[]>([]);
  const [historyRows, setHistoryRows] = useState<HistoricalElectionArchiveRow[]>([]);
  const [trackedEvents, setTrackedEvents] = useState<ElectionEventRecord[]>([]);
  const [selectedTrackedId, setSelectedTrackedId] = useState<string>('ls-2024');
  const [topics, setTopics] = useState<TrendingTopicRecord[]>([]);
  const [bills, setBills] = useState<ParliamentBillRecord[]>([]);
  const [historyLevel, setHistoryLevel] = useState<string>('ALL');

  const [stateA, setStateA] = useState('in-jh');
  const [stateB, setStateB] = useState('in-tn');
  const [acA, setAcA] = useState('ac-in-jh-036');
  const [acB, setAcB] = useState('ac-in-tn-024');

  useEffect(() => {
    if (!researchCompareOpen) return;
    api.getStates().then((r) => setStates(r.data)).catch(() => {});
    api.getElectionCommissionStates().then((r) => setEcStates(r.data)).catch(() => {});
    api
      .getDelimitationComparison('illustrative-2026-bill')
      .then((r) => setDelimRows(r.data.rows))
      .catch(() => {});
    api
      .getAssemblies({ verifiedOnly: true, size: 100 })
      .then((r) => setAssemblies(r.data))
      .catch(() => {});
    api
      .getElections('LOK_SABHA')
      .then((r) => setElections(r.data))
      .catch(() => {});
    api
      .getElectionHistory()
      .then((r) => setHistoryRows(r.data))
      .catch(() => {});
    Promise.all([api.getActiveElections('ALL'), api.getRecentElectionResults('ALL')])
      .then(([act, rec]) => {
        const merged = [...act.data, ...rec.data];
        const unique = Array.from(new Map(merged.map((m) => [m.id, m])).values());
        setTrackedEvents(unique);
        if (unique.length > 0 && !unique.some((u) => u.id === selectedTrackedId)) {
          setSelectedTrackedId(unique[0].id);
        }
      })
      .catch(() => {});
    api
      .getTrendingTopics('ALL')
      .then((r) => setTopics(r.data))
      .catch(() => {});
    api
      .getParliamentBills()
      .then((r) => setBills(r.data.items))
      .catch(() => {});
  }, [researchCompareOpen, selectedTrackedId]);

  const unitA = useMemo(() => states.find((s) => s.id === stateA) ?? null, [states, stateA]);
  const unitB = useMemo(() => states.find((s) => s.id === stateB) ?? null, [states, stateB]);
  const ecA = useMemo(() => ecStates.find((s) => s.stateId === stateA) ?? null, [ecStates, stateA]);
  const ecB = useMemo(() => ecStates.find((s) => s.stateId === stateB) ?? null, [ecStates, stateB]);
  const delA = useMemo(() => delimRows.find((d) => d.stateId === stateA) ?? null, [delimRows, stateA]);
  const delB = useMemo(() => delimRows.find((d) => d.stateId === stateB) ?? null, [delimRows, stateB]);

  const assemblyA = useMemo(() => assemblies.find((a) => a.id === acA) ?? null, [assemblies, acA]);
  const assemblyB = useMemo(() => assemblies.find((a) => a.id === acB) ?? null, [assemblies, acB]);

  const representationOption = useMemo(() => {
    const topStates = [...states]
      .filter((s) => s.lokSabhaSeats >= 10)
      .sort((a, b) => b.population2011 / b.lokSabhaSeats - a.population2011 / a.lokSabhaSeats)
      .slice(0, 12);
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 56, right: 20, top: 20, bottom: 56 },
      xAxis: {
        type: 'category',
        data: topStates.map((s) => s.isoCode),
        axisLabel: { fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: 'Lakhs / LS MP',
      },
      series: [
        {
          name: 'Population per Lok Sabha MP (Lakhs)',
          type: 'bar',
          itemStyle: { color: '#0F4C5C', borderRadius: [3, 3, 0, 0] },
          data: topStates.map((s) => Number((s.population2011 / s.lokSabhaSeats / 100000).toFixed(1))),
        },
      ],
    };
  }, [states]);

  if (!researchCompareOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 print:static print:bg-white print:p-0"
      onClick={() => setResearchCompareOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="JANATANTRA Multi-Geography Research Comparison Studio"
        className="neu-modal max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden print:max-h-none print:border-0 print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
              RESEARCH COMPARISON STUDIO · MULTI-GEOGRAPHY &amp; REPRESENTATION EQUITY
            </div>
            <h2 className="font-headline text-headline-md mt-0.5">
              Side-by-Side Civic &amp; Electoral Comparison
            </h2>
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[16px]">print</span>
              <span>Print / PDF Report</span>
            </button>
            <button
              type="button"
              onClick={() => setResearchCompareOpen(false)}
              className="neu-btn p-2 text-light-on-surface dark:text-dark-on-surface"
              aria-label="Close comparison studio"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 py-2.5 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-1.5 overflow-x-auto no-print">
          {(
            [
              { id: 'states', label: 'Compare States (2)' },
              { id: 'assemblies', label: 'Compare Assemblies (2)' },
              { id: 'cycles', label: 'Election Comparison (1951–2026)' },
              { id: 'candidates', label: 'Candidate & Party Tracker' },
              { id: 'issues', label: 'Issues & Official vs News' },
              { id: 'representation', label: 'Representation Analytics' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg font-label text-label-sm whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {tab === 'states' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 no-print">
                <select
                  aria-label="Select first state"
                  value={stateA}
                  onChange={(e) => setStateA(e.target.value)}
                  className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-2 text-body-sm"
                >
                  {states.map((s) => (
                    <option key={s.id} value={s.id}>
                      State A: {s.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Select second state"
                  value={stateB}
                  onChange={(e) => setStateB(e.target.value)}
                  className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-2 text-body-sm"
                >
                  {states.map((s) => (
                    <option key={s.id} value={s.id}>
                      State B: {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {unitA && unitB && (
                <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
                        <th className="px-4 py-2.5">Indicator</th>
                        <th className="px-4 py-2.5 text-right">{unitA.name}</th>
                        <th className="px-4 py-2.5 text-right">{unitB.name}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                      <tr>
                        <td className="px-4 py-2.5">Population (Census 2011)</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{unitA.population2011.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{unitB.population2011.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">Lok Sabha Seats (Current → 2026 Bill)</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{unitA.lokSabhaSeats} → {delA?.proposedSeats ?? '—'}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{unitB.lokSabhaSeats} → {delB?.proposedSeats ?? '—'}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">Assembly Seats (Current → 2026 Bill)</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{unitA.assemblySeats ?? '—'} → {delA?.proposedAssemblySeats ?? '—'}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{unitB.assemblySeats ?? '—'} → {delB?.proposedAssemblySeats ?? '—'}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">33% Women Reserved (LS / VS)</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{delA?.womenReservedLokSabha33 ?? '—'} / {delA?.womenReservedAssembly33 ?? '—'}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{delB?.womenReservedLokSabha33 ?? '—'} / {delB?.womenReservedAssembly33 ?? '—'}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">Population per Lok Sabha MP</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {Math.round(unitA.population2011 / unitA.lokSabhaSeats).toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {Math.round(unitB.population2011 / unitB.lokSabhaSeats).toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">Registered Electors (ECI Roll)</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{ecA?.totalElectors.toLocaleString('en-IN') ?? 'Not Available'}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{ecB?.totalElectors.toLocaleString('en-IN') ?? 'Not Available'}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">2024 General Election Turnout</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{ecA?.turnoutPercent ? `${ecA.turnoutPercent}%` : 'Not Available'}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{ecB?.turnoutPercent ? `${ecB.turnoutPercent}%` : 'Not Available'}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">Literacy Rate / Urban % (2011)</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{unitA.literacyRate2011 ?? 'N/A'}% / {unitA.urbanPercent2011 ?? 'N/A'}%</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{unitB.literacyRate2011 ?? 'N/A'}% / {unitB.urbanPercent2011 ?? 'N/A'}%</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {tab === 'assemblies' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 no-print">
                <select
                  aria-label="Select first assembly"
                  value={acA}
                  onChange={(e) => setAcA(e.target.value)}
                  className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-2 text-body-sm"
                >
                  {assemblies.map((a) => (
                    <option key={a.id} value={a.id}>
                      AC A: {a.name} ({a.stateName})
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Select second assembly"
                  value={acB}
                  onChange={(e) => setAcB(e.target.value)}
                  className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-2 text-body-sm"
                >
                  {assemblies.map((a) => (
                    <option key={a.id} value={a.id}>
                      AC B: {a.name} ({a.stateName})
                    </option>
                  ))}
                </select>
              </div>
              {assemblyA && assemblyB && (
                <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
                        <th className="px-4 py-2.5">Assembly Indicator</th>
                        <th className="px-4 py-2.5 text-right">{assemblyA.name}</th>
                        <th className="px-4 py-2.5 text-right">{assemblyB.name}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                      <tr>
                        <td className="px-4 py-2.5">State &amp; District</td>
                        <td className="px-4 py-2.5 text-right">{assemblyA.districtName}, {assemblyA.stateName}</td>
                        <td className="px-4 py-2.5 text-right">{assemblyB.districtName}, {assemblyB.stateName}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">Current MLA (Party)</td>
                        <td className="px-4 py-2.5 text-right font-medium">{assemblyA.mla.name} ({assemblyA.mla.partyCode})</td>
                        <td className="px-4 py-2.5 text-right font-medium">{assemblyB.mla.name} ({assemblyB.mla.partyCode})</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">Winning Margin (Election Year)</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{assemblyA.mla.winningMargin?.toLocaleString('en-IN') ?? 'N/A'} ({assemblyA.mla.electionYear})</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{assemblyB.mla.winningMargin?.toLocaleString('en-IN') ?? 'N/A'} ({assemblyB.mla.electionYear})</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">Registered Electors / Polling Booths</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{assemblyA.electoralRoll.totalElectors?.toLocaleString('en-IN') ?? 'N/A'} / {assemblyA.electoralRoll.pollingStationsCount ?? 'N/A'}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{assemblyB.electoralRoll.totalElectors?.toLocaleString('en-IN') ?? 'N/A'} / {assemblyB.electoralRoll.pollingStationsCount ?? 'N/A'}</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5">Area (km²) &amp; Census Est. Pop</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{assemblyA.areaSqKm ?? 'N/A'} km² · {assemblyA.demographics.populationTotal?.toLocaleString('en-IN') ?? 'N/A'}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{assemblyB.areaSqKm ?? 'N/A'} km² · {assemblyB.demographics.populationTotal?.toLocaleString('en-IN') ?? 'N/A'}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {tab === 'cycles' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {elections.map((el) => (
                  <div
                    key={el.id}
                    className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2"
                  >
                    <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
                      {el.year} GENERAL ELECTION
                    </div>
                    <div className="font-headline text-title-md">
                      Turnout: {el.turnoutPercent ?? 'N/A'}% · Winner: {el.winningPartyCode}
                    </div>
                    <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant mt-1">
                      {el.partyBreakdown.slice(0, 5).map((p) => (
                        <div key={p.partyCode} className="py-1.5 flex justify-between text-body-sm font-mono tabular-nums">
                          <span>{p.partyCode}</span>
                          <span>{p.seats} seats ({p.voteSharePercent ?? '—'}%)</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <h3 className="font-headline text-title-md">
                  Multi-Cycle &amp; Multi-Tier Historical Archive (1951–2026)
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(['ALL', 'LOK_SABHA', 'ASSEMBLY', 'AUTONOMOUS_COUNCIL', 'LOCAL_BODY'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setHistoryLevel(lvl)}
                      className={`px-2.5 py-1 rounded-md font-label text-label-sm whitespace-nowrap shrink-0 ${
                        historyLevel === lvl
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'border border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      {lvl.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm">
                      <th className="px-3.5 py-2.5">Cycle</th>
                      <th className="px-3.5 py-2.5">Level · Jurisdiction</th>
                      <th className="px-3.5 py-2.5 text-right">Seats</th>
                      <th className="px-3.5 py-2.5 text-right">Turnout</th>
                      <th className="px-3.5 py-2.5 text-right">Winner / Runner-Up</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                    {historyRows
                      .filter((r) => historyLevel === 'ALL' || r.level === historyLevel)
                      .slice(0, 14)
                      .map((row) => (
                        <tr key={row.id}>
                          <td className="px-3.5 py-2 font-mono tabular-nums font-semibold">
                            {row.year} · {row.cycleLabel}
                          </td>
                          <td className="px-3.5 py-2">
                            {row.level.replace('_', ' ')} · {row.stateName}
                          </td>
                          <td className="px-3.5 py-2 text-right font-mono tabular-nums">{row.totalSeats}</td>
                          <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                            {row.turnoutPercent !== null ? `${row.turnoutPercent}%` : '—'}
                          </td>
                          <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                            {row.winningPartyCode} ({row.winningPartySeats}) vs {row.runnerUpPartyCode} ({row.runnerUpSeats})
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'candidates' && (() => {
            const activeEv = trackedEvents.find((e) => e.id === selectedTrackedId) ?? trackedEvents[0] ?? null;
            return (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2 no-print">
                  <select
                    aria-label="Select election for candidate and party breakdown"
                    value={activeEv?.id ?? ''}
                    onChange={(e) => setSelectedTrackedId(e.target.value)}
                    className="bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-3 py-2 text-body-sm"
                  >
                    {trackedEvents.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.shortTitle} ({ev.level} · {ev.status})
                      </option>
                    ))}
                  </select>
                  {activeEv && (
                    <button
                      type="button"
                      onClick={() => {
                        setResearchCompareOpen(false);
                        navigateToElection(activeEv.id);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap shrink-0"
                    >
                      Open Full Election Detail →
                    </button>
                  )}
                </div>

                {activeEv && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
                      <div className="px-4 py-2.5 bg-light-surface-container-low dark:bg-dark-surface-container font-label text-label-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
                        PARTY PERFORMANCE TRACKER (WON VS LEADING)
                      </div>
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            <th className="px-3.5 py-2">Party</th>
                            <th className="px-3.5 py-2 text-right">Won</th>
                            <th className="px-3.5 py-2 text-right">Leading</th>
                            <th className="px-3.5 py-2 text-right">Vote %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                          {activeEv.partyTallies.map((pt) => (
                            <tr key={pt.partyCode}>
                              <td className="px-3.5 py-2 font-medium">
                                <span
                                  className="inline-block w-2.5 h-2.5 rounded-xs mr-2 align-middle"
                                  style={{ backgroundColor: pt.color }}
                                />
                                {pt.partyCode} · {pt.partyName}
                              </td>
                              <td className="px-3.5 py-2 text-right font-mono tabular-nums font-semibold">
                                {pt.seatsWon}
                              </td>
                              <td className="px-3.5 py-2 text-right font-mono tabular-nums text-light-secondary dark:text-dark-secondary">
                                {pt.seatsLeading}
                              </td>
                              <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                                {pt.voteSharePercent !== null ? `${pt.voteSharePercent}%` : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
                      <div className="px-4 py-2.5 bg-light-surface-container-low dark:bg-dark-surface-container font-label text-label-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
                        CANDIDATE &amp; CONSTITUENCY RESULTS
                      </div>
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            <th className="px-3.5 py-2">Seat</th>
                            <th className="px-3.5 py-2">Candidate · Party</th>
                            <th className="px-3.5 py-2 text-right">Margin / Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                          {activeEv.constituencyResults.slice(0, 10).map((cr) => (
                            <tr key={cr.constituencyId}>
                              <td className="px-3.5 py-2 font-medium">{cr.constituencyName}</td>
                              <td className="px-3.5 py-2">
                                {cr.winningOrLeadingCandidate} ({cr.partyCode})
                              </td>
                              <td className="px-3.5 py-2 text-right font-mono tabular-nums text-[12px]">
                                {cr.winningMargin !== null
                                  ? `${cr.winningMargin.toLocaleString('en-IN')} · ${cr.resultState}`
                                  : cr.resultState}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {tab === 'issues' && (
            <div className="flex flex-col gap-4">
              <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-light-surface-container-low dark:bg-dark-surface-container font-label text-label-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
                  OFFICIAL SOURCE VS NEWS REPORT VERIFICATION MATRIX
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <th className="px-4 py-2">Political Issue / Cluster</th>
                      <th className="px-4 py-2">Official Record / Authority</th>
                      <th className="px-4 py-2">Government vs Opposition Positions</th>
                      <th className="px-4 py-2 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                    {topics.map((tp) => (
                      <tr key={tp.id}>
                        <td className="px-4 py-2.5 align-top">
                          <div className="font-headline text-title-sm">{tp.title}</div>
                          <div className="font-mono text-[11px] text-light-secondary dark:text-dark-secondary">
                            {tp.category} · {tp.independentSourceCount} Sources
                          </div>
                        </td>
                        <td className="px-4 py-2.5 align-top text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {tp.officialAnnouncements[0]
                            ? `${tp.officialAnnouncements[0].authority}: ${tp.officialAnnouncements[0].title}`
                            : tp.neutralSummary}
                        </td>
                        <td className="px-4 py-2.5 align-top text-[12px]">
                          <div>
                            <strong>Govt:</strong> {tp.governmentPosition}
                          </div>
                          <div className="mt-1">
                            <strong>Opp:</strong> {tp.oppositionPosition}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 align-top text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setResearchCompareOpen(false);
                              navigateToTopic(tp.id);
                            }}
                            className="font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap hover:underline"
                          >
                            Topic Dossier →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-light-surface-container-low dark:bg-dark-surface-container font-label text-label-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
                  PARLIAMENTARY LEGISLATIVE TRACKER (2026 BILLS)
                </div>
                <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {bills.slice(0, 6).map((b) => (
                    <div key={b.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-body-sm">
                      <div>
                        <span className="font-medium">{b.title}</span>
                        <span className="ml-2 font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {b.houseIntroduced} · {b.ministry}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-light-primary dark:text-dark-primary">
                        {b.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'representation' && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">18TH LOK SABHA WOMEN MPs</div>
                  <div className="font-headline text-headline-sm text-light-primary dark:text-dark-primary mt-1 tabular-nums">
                    74 / 543 (13.6%)
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                    33% Women&apos;s Reservation targets 181 (543) or 273 (824 Bill)
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">RESERVED CONSTITUENCIES (LS)</div>
                  <div className="font-headline text-headline-sm mt-1 tabular-nums">
                    84 SC · 47 ST (24.1%)
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                    Constitutional Article 330 Delimitation Order 2008
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">REPRESENTATION DISPARITY</div>
                  <div className="font-headline text-headline-sm text-light-secondary dark:text-dark-secondary mt-1 tabular-nums">
                    6.3L – 29.8L / MP
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                    Across large vs smaller states under the 1971 freeze
                  </div>
                </div>
              </div>
              <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4">
                <h3 className="font-headline text-title-md mb-2">
                  Population per Lok Sabha MP Across Major States (Census 2011 Baseline)
                </h3>
                <EChartBox option={representationOption} height={260} ariaLabel="Population per Lok Sabha MP chart" />
              </div>
            </div>
          )}

          {/* Unified Export Bar */}
          <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-2 no-print">
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              EXPORT RESEARCH DATASETS:
            </span>
            <div className="flex flex-wrap gap-2 font-label text-label-sm">
              <a href="/api/v1/export/election-history-csv" download="janatantra-election-history.csv" className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary">
                History CSV
              </a>
              <a href="/api/v1/export/election-history-xls" download="janatantra-election-history.xls" className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary">
                History Excel (.xls)
              </a>
              <a href="/api/v1/export/election-history-json" download="janatantra-election-history.json" className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary">
                History JSON
              </a>
              <a href="/api/v1/export/bills-csv" download="janatantra-parliament-bills.csv" className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary">
                2026 Bills CSV
              </a>
              <a href="/api/v1/export/states-xls" download="janatantra-states.xls" className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary">
                States Excel (.xls)
              </a>
              <a href="/api/v1/export/ec-states-xls" download="janatantra-eci-states.xls" className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary">
                ECI Roll Excel (.xls)
              </a>
              <a href="/api/v1/export/sir-xls" download="janatantra-sir-tracker.xls" className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary">
                SIR Excel (.xls)
              </a>
              <a href="/api/v1/export/states-geojson" download="janatantra-states.geojson" className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary">
                States GeoJSON
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
