import { useEffect, useMemo, useState } from 'react';
import { AskAIButton } from '../../components/common/AskAIButton';
import { EChartBox } from '../../components/charts/EChartBox';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type { ConstituencyElectionResult, ElectionSummary } from '../../types/domain';

export function ElectionsPage() {
  const { navigateToMapEntity, navigateToElection, openLiveDemocracy } = useAppStore();
  const [elections, setElections] = useState<ElectionSummary[]>([]);
  const [constituencyResults, setConstituencyResults] = useState<ConstituencyElectionResult[]>([]);
  const [selectedElectionId, setSelectedElectionId] = useState<string>('ls-2024');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'LOK_SABHA' | 'ASSEMBLY'>('ALL');

  useEffect(() => {
    api
      .getElections(typeFilter)
      .then((res) => {
        setElections(res.data);
        setConstituencyResults(res.constituencyResults);
        if (res.data.length > 0 && !res.data.some((e) => e.id === selectedElectionId)) {
          setSelectedElectionId(res.data[0].id);
        }
      })
      .catch(() => setElections([]));
  }, [typeFilter, selectedElectionId]);

  const activeElection =
    elections.find((e) => e.id === selectedElectionId) ?? elections[0] ?? null;

  const seatShareOption = useMemo(() => {
    if (!activeElection) return {};
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 48, right: 24, top: 28, bottom: 48 },
      xAxis: {
        type: 'category',
        data: activeElection.partyBreakdown.map((p) => p.partyCode),
        axisLabel: { fontFamily: 'Space Mono, monospace', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: 'Seats Won',
        nameTextStyle: { fontSize: 11 },
      },
      series: [
        {
          name: 'Seats',
          type: 'bar',
          barMaxWidth: 42,
          data: activeElection.partyBreakdown.map((p) => ({
            value: p.seats,
            itemStyle: { color: p.color, borderRadius: [2, 2, 0, 0] },
          })),
        },
      ],
    };
  }, [activeElection]);

  const historicalSwingOption = useMemo(() => {
    const lsElections = elections
      .filter((e) => e.type === 'LOK_SABHA')
      .sort((a, b) => a.year - b.year);
    if (lsElections.length === 0) return {};

    const getSeats = (el: ElectionSummary, code: string) =>
      el.partyBreakdown.find((p) => p.partyCode === code)?.seats ?? 0;

    return {
      tooltip: { trigger: 'axis' },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      grid: { left: 48, right: 24, top: 24, bottom: 48 },
      xAxis: {
        type: 'category',
        data: lsElections.map((e) => String(e.year)),
        axisLabel: { fontFamily: 'Space Mono, monospace' },
      },
      yAxis: { type: 'value', name: 'Lok Sabha Seats' },
      series: [
        {
          name: 'BJP',
          type: 'line',
          smooth: false,
          symbolSize: 8,
          itemStyle: { color: '#D97706' },
          data: lsElections.map((e) => getSeats(e, 'BJP')),
        },
        {
          name: 'INC',
          type: 'line',
          smooth: false,
          symbolSize: 8,
          itemStyle: { color: '#0F4C5C' },
          data: lsElections.map((e) => getSeats(e, 'INC')),
        },
        {
          name: 'AITC',
          type: 'line',
          smooth: false,
          symbolSize: 8,
          itemStyle: { color: '#1B6B4A' },
          data: lsElections.map((e) => getSeats(e, 'AITC')),
        },
      ],
    };
  }, [elections]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Election Selector */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Elections &amp; Historical Swings
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Lok Sabha and State Vidhan Sabha results with seat shares, vote share percentages, voter turnout, margins, and NOTA counts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <AskAIButton
              label="Analyse this election"
              prompt={`Analyse ${activeElection ? `${activeElection.year} ${activeElection.stateName}` : '2024 Lok Sabha'} seat shares, vote shares, turnout, and historical swings.`}
              context={{
                activeModule: 'elections',
                electionId: activeElection?.id ?? selectedElectionId,
                stateId: activeElection?.stateId ?? null,
              }}
            />
            <div className="inline-flex bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded p-0.5 shrink-0">
            {(
              [
                { id: 'ALL', label: 'All Elections' },
                { id: 'LOK_SABHA', label: 'Lok Sabha' },
                { id: 'ASSEMBLY', label: 'Vidhan Sabha' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-3 py-1.5 rounded-sm font-label text-label-sm ${
                  typeFilter === t.id
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {t.label}
              </button>
            ))}
            </div>
          </div>
        </div>

        {/* Election Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
          {elections.map((el) => (
            <button
              key={el.id}
              type="button"
              onClick={() => setSelectedElectionId(el.id)}
              className={`px-3 py-2 rounded-sm border text-left transition-colors ${
                activeElection?.id === el.id
                  ? 'bg-light-surface-variant dark:bg-dark-surface-variant border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              <div className="font-label text-label-md">
                {el.year} · {el.type === 'LOK_SABHA' ? 'Lok Sabha' : el.stateName}
              </div>
              <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {el.totalSeats} Seats · Turnout {el.turnoutPercent ?? 'N/A'}%
              </div>
            </button>
          ))}
        </div>

        {/* Live Democracy & Full Archive Bridge */}
        <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="font-semibold text-light-secondary dark:text-dark-secondary">
              MULTI-TIER LIVE &amp; HISTORICAL TRACKERS:
            </span>
            <span>National · State · UT · Autonomous Council · ULB</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openLiveDemocracy('live-results')}
              className="px-3 py-1.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap shrink-0 hover:opacity-90"
            >
              Live Election Results →
            </button>
            <button
              type="button"
              onClick={() => openLiveDemocracy('history')}
              className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0 hover:border-light-primary"
            >
              1951–2026 Full Archive →
            </button>
            <button
              type="button"
              onClick={() => openLiveDemocracy('calendar')}
              className="px-3 py-1.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap shrink-0 hover:border-light-primary"
            >
              Upcoming Calendar →
            </button>
            {(activeElection?.id === 'ls-2024' ||
              activeElection?.id === 'vs-jh-2024' ||
              activeElection?.id === 'vs-br-2025') && (
              <button
                type="button"
                onClick={() => navigateToElection(activeElection.id)}
                className="px-3 py-1.5 rounded-lg bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm whitespace-nowrap shrink-0 hover:opacity-90"
              >
                Deep Tracker ({activeElection.year}) →
              </button>
            )}
          </div>
        </div>
      </section>

      {activeElection && (
        <>
          {/* Summary Strip */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded">
              <div className="font-mono text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
                {activeElection.totalSeats}
              </div>
              <div className="font-label text-label-md mt-1">Total Seats</div>
            </div>
            <div className="p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded">
              <div className="font-mono text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
                {activeElection.turnoutPercent !== null ? `${activeElection.turnoutPercent}%` : 'Not Available'}
              </div>
              <div className="font-label text-label-md mt-1">Voter Turnout</div>
            </div>
            <div className="p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded">
              <div className="font-mono text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
                {activeElection.notaPercent !== null ? `${activeElection.notaPercent}%` : 'Not Available'}
              </div>
              <div className="font-label text-label-md mt-1">NOTA Share</div>
            </div>
            <div className="p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded">
              <div className="font-mono text-headline-md text-light-secondary dark:text-dark-secondary">
                {activeElection.winningPartyCode}
              </div>
              <div className="font-label text-label-md mt-1">Largest Party</div>
            </div>
          </section>

          {/* ECharts Analytics Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-headline text-headline-sm">
                  {activeElection.year} Seat Distribution — {activeElection.stateName}
                </h2>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {activeElection.dataStatus}
                </span>
              </div>
              <EChartBox
                option={seatShareOption}
                height={290}
                ariaLabel="Party seat distribution bar chart"
              />
            </div>

            <div className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-headline text-headline-sm">
                  Lok Sabha Seat Swing (2014–2024)
                </h2>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  ECI ARCHIVE
                </span>
              </div>
              <EChartBox
                option={historicalSwingOption}
                height={290}
                ariaLabel="Historical Lok Sabha party seat comparison line chart"
              />
            </div>
          </section>

          {/* Party Breakdown Table */}
          <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5 flex flex-col gap-3">
            <h2 className="font-headline text-headline-sm">
              Party-wise Performance ({activeElection.year})
            </h2>
            <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <th className="px-3.5 py-2.5">Code</th>
                    <th className="px-3.5 py-2.5">Political Party</th>
                    <th className="px-3.5 py-2.5 text-right">Seats Won</th>
                    <th className="px-3.5 py-2.5 text-right">Seat Share %</th>
                    <th className="px-3.5 py-2.5 text-right">Vote Share %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                  {activeElection.partyBreakdown.map((p) => (
                    <tr key={p.partyCode}>
                      <td className="px-3.5 py-2.5 font-mono text-mono-sm font-semibold">{p.partyCode}</td>
                      <td className="px-3.5 py-2.5">{p.partyName}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{p.seats}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                        {((p.seats / activeElection.totalSeats) * 100).toFixed(1)}%
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                        {p.voteSharePercent !== null ? `${p.voteSharePercent}%` : 'Not Available'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Featured Constituency Results */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm">
            2024 Featured Constituency Tallies (Turnout, Margin &amp; NOTA)
          </h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            CLICK TO INSPECT ON MAP
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {constituencyResults.map((cr) => {
            const winner = cr.candidates[0];
            return (
              <button
                key={cr.constituencyId}
                type="button"
                onClick={() =>
                  navigateToMapEntity({
                    constituencyId: cr.constituencyId,
                    layer: 'lok_sabha',
                  })
                }
                className="text-left p-4 rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex flex-col justify-between gap-2 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {cr.constituencyName}
                  </span>
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                    {winner.partyCode}
                  </span>
                </div>
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {cr.stateName} · Winner: {winner.candidateName} ({winner.voteSharePercent}%)
                </div>
                <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>Margin: {cr.margin?.toLocaleString('en-IN')}</span>
                  <span>NOTA: {cr.notaVotes?.toLocaleString('en-IN')}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
