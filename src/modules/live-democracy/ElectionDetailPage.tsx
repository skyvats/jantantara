import { useEffect, useMemo, useState } from 'react';
import { AskAIButton } from '../../components/common/AskAIButton';
import { EChartBox } from '../../components/charts/EChartBox';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type {
  ElectionAuthority,
  ElectionConstituencyResultRow,
  ElectionEventRecord,
} from '../../types/domain';

const RESULT_STATE_FILTERS = [
  'ALL',
  'Officially Declared',
  'Won',
  'Leading (Counting)',
  'Pending Counting',
] as const;

export function ElectionDetailPage() {
  const {
    selectedElectionId,
    navigateToAssembly,
    navigateToMapEntity,
    openLiveDemocracy,
  } = useAppStore();

  const electionId = selectedElectionId || 'ls-2024';
  const [election, setElection] = useState<ElectionEventRecord | null>(null);
  const [authority, setAuthority] = useState<ElectionAuthority | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [seatQuery, setSeatQuery] = useState('');
  const [partyFilter, setPartyFilter] = useState('ALL');
  const [resultFilter, setResultFilter] = useState<(typeof RESULT_STATE_FILTERS)[number]>('ALL');
  const [inspectedSeat, setInspectedSeat] = useState<ElectionConstituencyResultRow | null>(null);

  const fetchDetail = (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);

    api
      .getElectionDetail(electionId)
      .then((res) => {
        setElection(res.data.election);
        setAuthority(res.data.authority);
        if (res.data.election.constituencyResults.length > 0) {
          setInspectedSeat((prev) =>
            prev && res.data.election.constituencyResults.some((c) => c.constituencyId === prev.constituencyId)
              ? prev
              : res.data.election.constituencyResults[0]
          );
        } else {
          setInspectedSeat(null);
        }
      })
      .catch(() => setElection(null))
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  };

  useEffect(() => {
    fetchDetail(false);
  }, [electionId]);

  const isCountingActive =
    election?.status === 'Counting in progress' ||
    election?.status === 'Results partially declared' ||
    election?.status === 'Trends available';

  useEffect(() => {
    if (!isCountingActive) return;
    const id = setInterval(() => fetchDetail(true), 60000);
    return () => clearInterval(id);
  }, [isCountingActive, electionId]);

  const partyChartOption = useMemo(() => {
    if (!election || election.partyTallies.length === 0) return {};
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      grid: { left: 48, right: 20, top: 24, bottom: 52 },
      xAxis: {
        type: 'category',
        data: election.partyTallies.map((p) => p.partyCode),
        axisLabel: { fontFamily: 'Space Mono, monospace', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: 'Seats',
      },
      series: [
        {
          name: 'Seats Won (Declared)',
          type: 'bar',
          stack: 'tally',
          barMaxWidth: 38,
          data: election.partyTallies.map((p) => ({
            value: p.seatsWon,
            itemStyle: { color: p.color, borderRadius: p.seatsLeading === 0 ? [3, 3, 0, 0] : [0, 0, 0, 0] },
          })),
        },
        {
          name: 'Seats Leading (Counting)',
          type: 'bar',
          stack: 'tally',
          barMaxWidth: 38,
          data: election.partyTallies.map((p) => ({
            value: p.seatsLeading,
            itemStyle: {
              color: p.color,
              opacity: 0.45,
              borderColor: p.color,
              borderWidth: 1,
              borderRadius: [3, 3, 0, 0],
            },
          })),
        },
      ],
    };
  }, [election]);

  const filteredSeats = useMemo(() => {
    if (!election) return [];
    let rows = election.constituencyResults;
    if (partyFilter !== 'ALL') {
      rows = rows.filter((r) => r.partyCode === partyFilter);
    }
    if (resultFilter !== 'ALL') {
      rows = rows.filter((r) => r.resultState === resultFilter);
    }
    if (seatQuery.trim()) {
      const q = seatQuery.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.constituencyName.toLowerCase().includes(q) ||
          r.winningOrLeadingCandidate.toLowerCase().includes(q) ||
          r.districtOrRegion.toLowerCase().includes(q) ||
          r.partyCode.toLowerCase().includes(q)
      );
    }
    return rows;
  }, [election, partyFilter, resultFilter, seatQuery]);

  if (loading) {
    return (
      <div className="flex flex-col gap-5">
        <div className="neu-card p-6 h-40 animate-pulse" />
        <div className="neu-card p-6 h-64 animate-pulse" />
      </div>
    );
  }

  if (!election) {
    return (
      <div className="neu-card p-8 text-center flex flex-col items-center gap-3">
        <span className="material-symbols-outlined text-[32px] text-light-secondary dark:text-dark-secondary">
          ballot
        </span>
        <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
          Election record could not be loaded
        </h2>
        <button
          type="button"
          onClick={() => openLiveDemocracy('live-results')}
          className="neu-btn px-4 py-2 font-label text-label-md text-light-primary dark:text-dark-primary"
        >
          Return to Live Democracy
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* SECTION 1: OVERVIEW HEADER */}
      <section className="neu-card p-5 md:p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
              <span>{election.level.toUpperCase()}</span>
              <span>·</span>
              <span>{election.verificationStatus.toUpperCase()}</span>
              <span>·</span>
              <span>{election.authorityShort}</span>
            </div>
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
              {election.name}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-3xl">
              {election.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isCountingActive && (
              <button
                type="button"
                onClick={() => fetchDetail(true)}
                className="neu-btn px-3.5 py-2 font-label text-label-sm text-light-secondary dark:text-dark-secondary inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  refresh
                </span>
                <span>{refreshing ? 'Checking...' : 'Check Latest Tally'}</span>
              </button>
            )}
            <a
              href={election.authorityUrl}
              target="_blank"
              rel="noreferrer"
              className="neu-btn px-3.5 py-2 font-label text-label-sm text-light-primary dark:text-dark-primary inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>Official {election.authorityShort} Portal</span>
              <span aria-hidden="true">↗</span>
            </a>
            {election.stateId && (
              <button
                type="button"
                onClick={() => navigateToMapEntity({ stateId: election.stateId, layer: 'states' })}
                className="neu-btn px-3.5 py-2 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap shrink-0"
              >
                Open State on Map →
              </button>
            )}
            <AskAIButton
              label="Analyse this election"
              prompt={`Analyse ${election.name}: party tallies, declared vs leading status, close margins, and key seat takeaways.`}
              context={{
                activeModule: 'election-detail',
                electionId: election.id,
                stateId: election.stateId,
              }}
            />
          </div>
        </div>

        {/* Status & Freshness Notice */}
        <div className="neu-inset px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-body-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Status: <strong className="text-light-primary dark:text-dark-primary">{election.status}</strong>
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Freshness: {election.dataFreshness}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Polling: {election.pollingDate} · Counting: {election.countingDate}
            </span>
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            Updated: {new Date(election.lastUpdated).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
          </span>
        </div>

        {/* KPI Grid (explicitly separating Declared vs Leading vs Pending) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="neu-card-sm p-3.5">
            <div className="font-mono text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Total Seats / Wards
            </div>
            <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
              {election.totalSeats.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="neu-card-sm p-3.5">
            <div className="font-mono text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Majority Mark
            </div>
            <div className="font-headline text-headline-md text-light-primary dark:text-dark-primary tabular-nums mt-0.5">
              {election.majorityMark.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="neu-card-sm p-3.5">
            <div className="font-mono text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Officially Declared
            </div>
            <div className="font-headline text-headline-md text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
              {election.seatsDeclared.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="neu-card-sm p-3.5">
            <div className="font-mono text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Leading (Counting)
            </div>
            <div className="font-headline text-headline-md text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">
              {election.seatsLeadingCount.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="neu-card-sm p-3.5">
            <div className="font-mono text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Pending Results
            </div>
            <div className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
              {election.seatsPending.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="neu-card-sm p-3.5">
            <div className="font-mono text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Voter Turnout
            </div>
            <div className="font-headline text-headline-md text-light-secondary dark:text-dark-secondary tabular-nums mt-0.5">
              {election.turnoutPercent !== null ? `${election.turnoutPercent}%` : 'Awaited'}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: PARTY-WISE RESULTS */}
      <section className="neu-card p-5 md:p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-sm md:text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Party-Wise Standings
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Won seats (officially declared by Returning Officer) and Leading seats (round-by-round counting) are reported separately.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Authority: {authority?.name ?? election.authorityName}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 neu-inset p-3">
            {election.partyTallies.length > 0 ? (
              <EChartBox option={partyChartOption} height={270} ariaLabel="Party-wise won and leading seats chart" />
            ) : (
              <div className="h-56 flex items-center justify-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Party-wise tallies pending polling notification.
              </div>
            )}
          </div>

          <div className="lg:col-span-7 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <th className="py-2.5 pr-3">Party</th>
                  <th className="py-2.5 px-3 text-right">Won</th>
                  <th className="py-2.5 px-3 text-right">Leading</th>
                  <th className="py-2.5 px-3 text-right">Vote Share</th>
                  <th className="py-2.5 pl-3 text-right">Prev. Cycle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40 text-body-sm">
                {election.partyTallies.map((p) => {
                  const totalCurrent = p.seatsWon + p.seatsLeading;
                  const delta =
                    typeof p.previousSeats === 'number' ? totalCurrent - p.previousSeats : null;
                  return (
                    <tr key={p.partyCode} className="hover:bg-light-surface-container/60 dark:hover:bg-dark-surface-container/60">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: p.color }}
                            aria-hidden="true"
                          />
                          <div>
                            <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                              {p.partyCode} · {p.partyName}
                            </div>
                            {p.symbolName && (
                              <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                Symbol: {p.symbolName}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {p.seatsWon}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {p.seatsLeading > 0 ? p.seatsLeading : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {p.voteSharePercent !== null ? `${p.voteSharePercent}%` : 'Awaited'}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {typeof p.previousSeats === 'number' ? (
                          <span>
                            {p.previousSeats}{' '}
                            {delta !== null && delta !== 0 && (
                              <span
                                className={
                                  delta > 0
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-rose-700 dark:text-rose-400'
                                }
                              >
                                ({delta > 0 ? `+${delta}` : delta})
                              </span>
                            )}
                          </span>
                        ) : (
                          'N/A'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* SECTION 4 & 3: INTERACTIVE PARTY-COLOR RESULT MAP + CONSTITUENCY TABLE */}
      {election.constituencyResults.length > 0 && (
        <section className="neu-card p-5 md:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm md:text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Election Result Map &amp; Constituency / Ward Breakdown
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Click any seat tile on the party-colored map grid or filter the constituency ledger below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              {election.partyTallies.slice(0, 5).map((p) => (
                <span key={p.partyCode} className="inline-flex items-center gap-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: p.color }} />
                  <span>{p.partyCode}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Interactive Spatial Grid Map + Seat Inspector */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="neu-inset p-4">
                <div className="font-mono text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant mb-3">
                  Interactive Constituency Tile Map ({election.constituencyResults.length} Featured Segments)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {election.constituencyResults.map((seat) => {
                    const selected = inspectedSeat?.constituencyId === seat.constituencyId;
                    const isLeading = seat.resultState === 'Leading (Counting)';
                    const isPending = seat.resultState === 'Pending Counting';
                    return (
                      <button
                        key={seat.constituencyId}
                        type="button"
                        onClick={() => setInspectedSeat(seat)}
                        className={`text-left p-2.5 rounded-xl border transition-all ${
                          selected
                            ? 'ring-2 ring-light-primary dark:ring-dark-primary border-transparent shadow-md'
                            : 'border-light-outline-variant/40 dark:border-dark-outline-variant/40 hover:opacity-95'
                        }`}
                        style={{
                          backgroundColor: isPending
                            ? 'rgba(100,116,139,0.14)'
                            : `${seat.partyColor}${isLeading ? '24' : '30'}`,
                        }}
                      >
                        <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                          <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                            {seat.partyCode}
                          </span>
                          <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {seat.seatNo ? `#${seat.seatNo}` : seat.category}
                          </span>
                        </div>
                        <div className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface truncate mt-0.5">
                          {seat.constituencyName}
                        </div>
                        <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {isLeading ? 'Leading' : isPending ? 'Pending' : 'Declared'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {inspectedSeat && (
                <div className="neu-card-sm p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary font-semibold">
                      {inspectedSeat.resultState.toUpperCase()}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {inspectedSeat.districtOrRegion}
                    </span>
                  </div>
                  <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {inspectedSeat.constituencyName} ({inspectedSeat.category})
                  </h3>
                  <div className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                    Candidate: <strong>{inspectedSeat.winningOrLeadingCandidate}</strong> · {inspectedSeat.partyName}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Votes</div>
                      <div className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                        {inspectedSeat.votesSecured ? inspectedSeat.votesSecured.toLocaleString('en-IN') : 'Awaited'}
                      </div>
                    </div>
                    <div>
                      <div className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Margin</div>
                      <div className="font-semibold text-light-secondary dark:text-dark-secondary">
                        {inspectedSeat.winningMargin ? `+${inspectedSeat.winningMargin.toLocaleString('en-IN')}` : 'Awaited'}
                      </div>
                    </div>
                    <div>
                      <div className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Share</div>
                      <div className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                        {inspectedSeat.voteSharePercent ? `${inspectedSeat.voteSharePercent}%` : '—'}
                      </div>
                    </div>
                  </div>
                  {inspectedSeat.linkedAssemblyId && (
                    <button
                      type="button"
                      onClick={() => navigateToAssembly(inspectedSeat.linkedAssemblyId!, inspectedSeat.linkedStateId ?? null)}
                      className="mt-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline text-left"
                    >
                      Inspect Full Assembly Profile &amp; Demographics →
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Searchable Constituency / Ward Table */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="neu-inset flex items-center px-3 py-1.5 gap-2 flex-1 min-w-[180px]">
                  <span className="material-symbols-outlined text-[16px] text-light-outline dark:text-dark-outline">search</span>
                  <input
                    type="search"
                    value={seatQuery}
                    onChange={(e) => setSeatQuery(e.target.value)}
                    placeholder="Filter constituency, candidate, district..."
                    className="bg-transparent text-body-sm w-full focus:outline-none text-light-on-surface dark:text-dark-on-surface"
                  />
                </div>
                <select
                  value={partyFilter}
                  onChange={(e) => setPartyFilter(e.target.value)}
                  aria-label="Filter seats by party"
                  className="neu-inset px-3 py-1.5 text-body-sm text-light-on-surface dark:text-dark-on-surface bg-transparent"
                >
                  <option value="ALL">All Parties</option>
                  {election.partyTallies.map((p) => (
                    <option key={p.partyCode} value={p.partyCode}>
                      {p.partyCode}
                    </option>
                  ))}
                </select>
                <select
                  value={resultFilter}
                  onChange={(e) => setResultFilter(e.target.value as (typeof RESULT_STATE_FILTERS)[number])}
                  aria-label="Filter seats by result state"
                  className="neu-inset px-3 py-1.5 text-body-sm text-light-on-surface dark:text-dark-on-surface bg-transparent"
                >
                  {RESULT_STATE_FILTERS.map((st) => (
                    <option key={st} value={st}>
                      {st === 'ALL' ? 'All States' : st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <th className="py-2 pr-2">Seat / Ward</th>
                      <th className="py-2 px-2">Candidate</th>
                      <th className="py-2 px-2">Party</th>
                      <th className="py-2 px-2 text-right">Margin</th>
                      <th className="py-2 pl-2 text-right">Result Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40 text-body-sm">
                    {filteredSeats.map((row) => (
                      <tr
                        key={row.constituencyId}
                        onClick={() => setInspectedSeat(row)}
                        className="cursor-pointer hover:bg-light-surface-container/60 dark:hover:bg-dark-surface-container/60"
                      >
                        <td className="py-2.5 pr-2">
                          <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                            {row.constituencyName}
                          </div>
                          <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {row.districtOrRegion} · {row.category}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-light-on-surface dark:text-dark-on-surface">
                          {row.winningOrLeadingCandidate}
                        </td>
                        <td className="py-2.5 px-2 font-mono font-semibold" style={{ color: row.partyColor }}>
                          {row.partyCode}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                          {row.winningMargin ? row.winningMargin.toLocaleString('en-IN') : '—'}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {row.resultState}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 5 & 6: RESULTS TIMELINE + OFFICIAL VS DERIVED ANALYSIS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 neu-card p-5 md:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Election Process &amp; Results Timeline
          </h2>
          <div className="flex flex-col gap-3">
            {election.timeline.map((step) => (
              <div key={step.id} className="neu-inset p-3.5 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="font-semibold text-light-primary dark:text-dark-primary">{step.dateLabel}</span>
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{step.status}</span>
                </div>
                <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  {step.stage}
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {step.note}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 neu-card p-5 md:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Election Analysis: Official vs Derived Separation
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="neu-inset p-4 flex flex-col gap-2.5">
              <div className="font-mono text-[11px] uppercase text-emerald-700 dark:text-emerald-400 font-semibold">
                Officially Published Metrics
              </div>
              {election.analysis.officialMetrics.map((m, i) => (
                <div key={i} className="border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 pb-2 last:border-0 last:pb-0">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {m.label}
                  </div>
                  <div className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {m.value}
                  </div>
                  <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Source: {m.source}
                  </div>
                </div>
              ))}
            </div>

            <div className="neu-inset p-4 flex flex-col gap-2.5">
              <div className="font-mono text-[11px] uppercase text-light-secondary dark:text-dark-secondary font-semibold">
                Derived Analytical Calculations
              </div>
              {election.analysis.derivedMetrics.length > 0 ? (
                election.analysis.derivedMetrics.map((d, i) => (
                  <div key={i} className="border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 pb-2 last:border-0 last:pb-0">
                    <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {d.label}
                    </div>
                    <div className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {d.value}
                    </div>
                    <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Method: {d.methodology}
                    </div>
                  </div>
                ))
              ) : (
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Derived swings will be computed automatically once official counting closes.
                </div>
              )}
            </div>
          </div>

          <div className="neu-card-sm p-3.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <strong className="text-light-on-surface dark:text-dark-on-surface">Cycle Comparison:</strong>{' '}
            {election.analysis.previousComparisonNote}
          </div>
        </section>
      </div>
    </div>
  );
}
