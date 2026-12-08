import { useEffect, useMemo, useState } from 'react';
import { AskAIButton } from '../../components/common/AskAIButton';
import { EChartBox } from '../../components/charts/EChartBox';
import { NewsThumbnail } from '../../components/news/NewsThumbnail';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type {
  CivicNewsItem,
  ElectionAuthority,
  ElectionCategory,
  ElectionEventRecord,
  HistoricalElectionArchiveRow,
  LiveDemocracyTab,
  NewsFeedCategory,
  ParliamentBillRecord,
  ParliamentarySessionRecord,
  PoliticalCalendarEvent,
  PoliticalReactionItem,
  PoliticalTimelineEvent,
  TrendingTopicRecord,
} from '../../types/domain';

const SUB_TABS: { id: LiveDemocracyTab; label: string; icon: string }[] = [
  { id: 'live-results', label: 'Live Election Results', icon: 'how_to_vote' },
  { id: 'calendar', label: 'Election Calendar', icon: 'calendar_month' },
  { id: 'history', label: 'Historical Archive', icon: 'history_edu' },
  { id: 'news', label: 'Political News', icon: 'newspaper' },
  { id: 'topics', label: 'Trending Topics', icon: 'trending_up' },
  { id: 'parliament', label: 'Parliament Tracker', icon: 'account_balance' },
  { id: 'reactions', label: 'Statements & Reactions', icon: 'forum' },
  { id: 'timeline', label: 'Political Timeline', icon: 'timeline' },
];

const ELECTION_LEVEL_FILTERS: { id: 'ALL' | ElectionCategory; label: string }[] = [
  { id: 'ALL', label: 'All Levels' },
  { id: 'NATIONAL', label: 'National' },
  { id: 'STATE', label: 'State Assemblies' },
  { id: 'UNION_TERRITORY', label: 'Union Territories' },
  { id: 'AUTONOMOUS_COUNCIL', label: 'Autonomous Councils' },
  { id: 'LOCAL_BODY', label: 'Municipal & Panchayat' },
];

function downloadCalendarIcs(ev: PoliticalCalendarEvent) {
  const start = ev.dateIso.replace(/-/g, '');
  const end = (ev.endDateIso ?? ev.dateIso).replace(/-/g, '');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JANATANTRA//Indian Democracy Explorer//EN',
    'BEGIN:VEVENT',
    `UID:${ev.id}@janatantra.in`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${ev.title}`,
    `DESCRIPTION:${ev.summary} (${ev.dateStatus}) - ${ev.authorityName}`,
    `LOCATION:${ev.stateName}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ev.id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function LiveDemocracyPage() {
  const {
    liveDemocracyTab,
    setLiveDemocracyTab,
    navigateToElection,
    navigateToTopic,
    navigateToMapEntity,
    openSansadMember,
    setActiveModule,
    openElectionCommission,
  } = useAppStore();

  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [activeElections, setActiveElections] = useState<ElectionEventRecord[]>([]);
  const [upcomingElections, setUpcomingElections] = useState<ElectionEventRecord[]>([]);
  const [recentElections, setRecentElections] = useState<ElectionEventRecord[]>([]);
  const [authorities, setAuthorities] = useState<ElectionAuthority[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<PoliticalCalendarEvent[]>([]);
  const [historyRows, setHistoryRows] = useState<HistoricalElectionArchiveRow[]>([]);
  const [latestNews, setLatestNews] = useState<CivicNewsItem[]>([]);
  const [topics, setTopics] = useState<TrendingTopicRecord[]>([]);
  const [sessions, setSessions] = useState<ParliamentarySessionRecord[]>([]);
  const [bills, setBills] = useState<ParliamentBillRecord[]>([]);
  const [reactions, setReactions] = useState<PoliticalReactionItem[]>([]);
  const [timeline, setTimeline] = useState<PoliticalTimelineEvent[]>([]);

  // Interactive Filters
  const [levelFilter, setLevelFilter] = useState<'ALL' | ElectionCategory>('ALL');
  const [autoPollEnabled, setAutoPollEnabled] = useState(true);
  const [calendarFilter, setCalendarFilter] = useState('ALL');
  const [historyLevelFilter, setHistoryLevelFilter] = useState('ALL');
  const [historyPartyFilter, setHistoryPartyFilter] = useState('');
  const [newsCategory, setNewsCategory] = useState<NewsFeedCategory>('all');
  const [billStatusFilter, setBillStatusFilter] = useState('ALL');
  const [billSearch, setBillSearch] = useState('');
  const [reactionStanceFilter, setReactionStanceFilter] = useState('ALL');
  const [timelineCatFilter, setTimelineCatFilter] = useState('ALL');

  const loadOverview = (quiet = false) => {
    if (!quiet) setLoading(true);
    Promise.all([
      api.getLiveDemocracyOverview(),
      api.getElectionCalendar(),
      api.getElectionHistory(),
    ])
      .then(([ov, cal, hist]) => {
        setLastUpdated(ov.data.lastUpdated);
        setActiveElections(ov.data.activeElections);
        setUpcomingElections(ov.data.upcomingElections);
        setRecentElections(ov.data.recentElections);
        setAuthorities(ov.data.authorities);
        setLatestNews(ov.data.latestNews);
        setTopics(ov.data.trendingTopics);
        setSessions(ov.data.sessions);
        setBills(ov.data.bills);
        setReactions(ov.data.reactions);
        setTimeline(ov.data.timeline);
        setCalendarEvents(cal.data);
        setHistoryRows(hist.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOverview(false);
  }, []);

  // Conditional polling ONLY when counting/live election updates exist
  useEffect(() => {
    if (!autoPollEnabled || activeElections.length === 0 || liveDemocracyTab !== 'live-results') return;
    const timer = setInterval(() => {
      api.getActiveElections(levelFilter).then((res) => {
        if (levelFilter === 'ALL') {
          setActiveElections(res.data);
          setLastUpdated(res.checkedAt);
        }
      }).catch(() => {});
    }, 60000);
    return () => clearInterval(timer);
  }, [autoPollEnabled, activeElections.length, liveDemocracyTab, levelFilter]);

  // Refetch category news when news tab category changes
  useEffect(() => {
    if (liveDemocracyTab !== 'news') return;
    api
      .getLatestNews({ category: newsCategory, limit: 15 })
      .then((res) => setLatestNews(res.data.items))
      .catch(() => {});
  }, [liveDemocracyTab, newsCategory]);

  // Refetch bills when parliament tab filters change
  useEffect(() => {
    if (liveDemocracyTab !== 'parliament') return;
    api
      .getParliamentBills({ status: billStatusFilter, q: billSearch || undefined })
      .then((res) => setBills(res.data.items))
      .catch(() => {});
  }, [liveDemocracyTab, billStatusFilter, billSearch]);

  const filteredActive = useMemo(
    () => (levelFilter === 'ALL' ? activeElections : activeElections.filter((e) => e.category === levelFilter)),
    [activeElections, levelFilter]
  );
  const filteredUpcoming = useMemo(
    () => (levelFilter === 'ALL' ? upcomingElections : upcomingElections.filter((e) => e.category === levelFilter)),
    [upcomingElections, levelFilter]
  );
  const filteredRecent = useMemo(
    () => (levelFilter === 'ALL' ? recentElections : recentElections.filter((e) => e.category === levelFilter)),
    [recentElections, levelFilter]
  );

  const filteredHistory = useMemo(() => {
    let rows = historyRows;
    if (historyLevelFilter !== 'ALL') rows = rows.filter((h) => h.level === historyLevelFilter);
    if (historyPartyFilter.trim()) {
      const q = historyPartyFilter.trim().toLowerCase();
      rows = rows.filter(
        (h) =>
          h.winningPartyCode.toLowerCase().includes(q) ||
          h.cycleLabel.toLowerCase().includes(q) ||
          h.stateName.toLowerCase().includes(q)
      );
    }
    return rows;
  }, [historyRows, historyLevelFilter, historyPartyFilter]);

  const lokSabhaHistoryChartOption = useMemo(() => {
    const lsRows = historyRows
      .filter((h) => h.level === 'LOK_SABHA')
      .sort((a, b) => a.year - b.year);
    if (lsRows.length === 0) return {};

    const getPartySeats = (row: HistoricalElectionArchiveRow, codes: string[]) => {
      const found = row.partyBreakdown.find((p) => codes.includes(p.partyCode));
      return found?.seats ?? 0;
    };

    return {
      tooltip: { trigger: 'axis' },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      grid: { left: 48, right: 48, top: 28, bottom: 52 },
      xAxis: {
        type: 'category',
        data: lsRows.map((r) => String(r.year)),
        axisLabel: { fontFamily: 'Space Mono, monospace', fontSize: 10 },
      },
      yAxis: [
        { type: 'value', name: 'Seats' },
        { type: 'value', name: 'Turnout %', min: 40, max: 80 },
      ],
      series: [
        {
          name: 'BJP / BJS',
          type: 'bar',
          barMaxWidth: 16,
          itemStyle: { color: '#D97706' },
          data: lsRows.map((r) => getPartySeats(r, ['BJP'])),
        },
        {
          name: 'INC',
          type: 'bar',
          barMaxWidth: 16,
          itemStyle: { color: '#0F4C5C' },
          data: lsRows.map((r) => getPartySeats(r, ['INC', 'INC(I)'])),
        },
        {
          name: 'Voter Turnout %',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          itemStyle: { color: '#A04100' },
          data: lsRows.map((r) => r.turnoutPercent ?? null),
        },
      ],
    };
  }, [historyRows]);

  const filteredCalendar = useMemo(
    () => (calendarFilter === 'ALL' ? calendarEvents : calendarEvents.filter((c) => c.eventType === calendarFilter)),
    [calendarEvents, calendarFilter]
  );

  const filteredReactions = useMemo(
    () =>
      reactionStanceFilter === 'ALL'
        ? reactions
        : reactions.filter((r) => r.stanceGroup === reactionStanceFilter),
    [reactions, reactionStanceFilter]
  );

  const filteredTimeline = useMemo(
    () => (timelineCatFilter === 'ALL' ? timeline : timeline.filter((t) => t.category === timelineCatFilter)),
    [timeline, timelineCatFilter]
  );

  const renderElectionCard = (el: ElectionEventRecord) => (
    <button
      key={el.id}
      type="button"
      onClick={() => navigateToElection(el.id)}
      className="neu-card-interactive p-4 text-left flex flex-col justify-between gap-3 w-full"
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
          <span className="font-semibold text-light-secondary dark:text-dark-secondary">
            {el.level} · {el.authorityShort}
          </span>
          <span className="text-light-primary dark:text-dark-primary font-semibold">
            {el.status}
          </span>
        </div>
        <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
          {el.name}
        </h3>
        <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          {el.stateName} · Seats: {el.totalSeats} · Majority: {el.majorityMark} · {el.countingDate}
        </div>

        {/* Party Proportional Bar */}
        {el.partyTallies.length > 0 && (
          <div className="mt-1.5 flex flex-col gap-1.5">
            <div className="h-2 w-full rounded-full overflow-hidden flex bg-light-surface-container dark:bg-dark-surface-container">
              {el.partyTallies.map((p) => {
                const count = p.seatsWon + p.seatsLeading;
                if (count === 0 || el.totalSeats === 0) return null;
                const pct = (count / el.totalSeats) * 100;
                return (
                  <div
                    key={p.partyCode}
                    style={{ width: `${pct}%`, backgroundColor: p.color }}
                    title={`${p.partyCode}: ${p.seatsWon} Won, ${p.seatsLeading} Leading`}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums">
              {el.partyTallies.slice(0, 4).map((p) => (
                <span key={p.partyCode} className="inline-flex items-center gap-1 text-light-on-surface dark:text-dark-on-surface">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                  <strong>{p.partyCode}</strong>
                  <span>
                    {p.seatsWon > 0 || p.seatsLeading > 0
                      ? `${p.seatsWon}${p.seatsLeading > 0 ? `+${p.seatsLeading}L` : ''}`
                      : `Prev ${p.previousSeats ?? 0}`}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-mono text-[11px]">
        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {el.verificationStatus} · Declared {el.seatsDeclared}/{el.totalSeats}
        </span>
        <span className="text-light-primary dark:text-dark-primary font-semibold">
          Inspect Breakdown →
        </span>
      </div>
    </button>
  );

  return (
    <div className="flex flex-col gap-6">
      {/* LIVE DEMOCRACY COMMAND HEADER */}
      <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
              LIVE DEMOCRACY · MULTI-LEVEL ELECTION, PARLIAMENT &amp; CIVIC INTELLIGENCE
            </div>
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Indian Political &amp; Electoral Situation Room
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-3xl">
              Real-time election counting separated strictly into Won vs Leading, official ECI &amp; State Election Commission trackers, 1951–2026 archives, PRS Parliament bills, and multi-perspective public discourse.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadOverview(true)}
              className="neu-btn px-3.5 py-2 font-label text-label-sm text-light-primary dark:text-dark-primary inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              <span>Refresh Intelligence</span>
            </button>
            <button
              type="button"
              onClick={() => openElectionCommission('sir-tracker')}
              className="neu-btn px-3.5 py-2 font-label text-label-sm text-light-secondary dark:text-dark-secondary whitespace-nowrap shrink-0"
            >
              ECI &amp; SIR Roll Tracker →
            </button>
            <AskAIButton
              label="Summarise Developments"
              prompt="Summarise active and upcoming Indian elections, top Parliament bills, and verified civic news developments from the Live Democracy situation room."
              context={{ activeModule: 'live-democracy' }}
            />
          </div>
        </div>

        {/* 8 Sub-Section Navigation Strip */}
        <div className="neu-inset p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {SUB_TABS.map((tab) => {
            const active = liveDemocracyTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLiveDemocracyTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-label text-label-sm transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="neu-card p-6 h-56 animate-pulse" />
          <div className="neu-card p-6 h-56 animate-pulse" />
        </div>
      ) : (
        <>
          {/* 1. LIVE ELECTION RESULTS */}
          {liveDemocracyTab === 'live-results' && (
            <div className="flex flex-col gap-6">
              {/* Filter Bar & Counting Refresh Notice */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="neu-inset p-1 inline-flex flex-wrap items-center gap-1">
                  {ELECTION_LEVEL_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLevelFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl font-label text-label-sm whitespace-nowrap shrink-0 ${
                        levelFilter === f.id
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {activeElections.length > 0 && (
                  <label className="neu-card-sm px-3 py-1.5 inline-flex items-center gap-2 font-mono text-[11px] text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoPollEnabled}
                      onChange={(e) => setAutoPollEnabled(e.target.checked)}
                    />
                    <span>Auto-refresh during active counting (60s) · {lastUpdated ? new Date(lastUpdated).toLocaleTimeString('en-IN') : 'Live'}</span>
                  </label>
                )}
              </div>

              {/* Ongoing / Counting Elections */}
              <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                      Active Counting &amp; Partially Declared Results ({filteredActive.length})
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      &ldquo;L&rdquo; denotes Leading trends during ongoing counting; Declared counts reflect Returning Officer certifications.
                    </p>
                  </div>
                </div>
                {filteredActive.length === 0 ? (
                  <div className="neu-inset p-4 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No active counting day under this tier filter. Check Recently Declared or Upcoming Cycles below.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {filteredActive.map(renderElectionCard)}
                  </div>
                )}
              </section>

              {/* Upcoming & Scheduled */}
              <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
                <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  Upcoming &amp; Scheduled Election Cycles ({filteredUpcoming.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredUpcoming.map(renderElectionCard)}
                </div>
              </section>

              {/* Recently Declared & Verified */}
              <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
                <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  Declared &amp; Final Certified Results ({filteredRecent.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredRecent.map(renderElectionCard)}
                </div>
              </section>

              {/* Authority Registry (ECI vs SECs vs UT vs Autonomous Councils) */}
              <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
                <div>
                  <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    Constitutional &amp; Statutory Election Authorities ({authorities.length})
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    ECI conducts Parliamentary &amp; State Assembly polls; State Election Commissions administer Municipal &amp; Panchayat polls under Articles 243K/243ZA.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {authorities.map((a) => (
                    <a
                      key={a.id}
                      href={a.resultsPortalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="neu-card-interactive p-3.5 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="font-mono text-[10px] uppercase text-light-primary dark:text-dark-primary font-semibold">
                          {a.category}
                        </div>
                        <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface mt-0.5">
                          {a.name}
                        </div>
                        <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1 line-clamp-2">
                          {a.jurisdiction}
                        </div>
                      </div>
                      <div className="font-mono text-[10px] text-light-secondary dark:text-dark-secondary font-semibold">
                        {a.apiOrFeedMode} · Portal ↗
                      </div>
                    </a>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* 2. ELECTION & POLITICAL CALENDAR */}
          {liveDemocracyTab === 'calendar' && (
            <section className="neu-card p-5 md:p-6 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    National, State, Local &amp; Parliamentary Calendar
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Explicitly distinguishes Confirmed official schedules from Tentative electoral windows. Export any event as an `.ics` reminder.
                  </p>
                </div>
                <select
                  value={calendarFilter}
                  onChange={(e) => setCalendarFilter(e.target.value)}
                  aria-label="Filter calendar by event type"
                  className="neu-inset px-3 py-2 text-body-sm text-light-on-surface dark:text-dark-on-surface bg-transparent"
                >
                  <option value="ALL">All Event Types</option>
                  <option value="Counting / Result Date">Counting / Result Date</option>
                  <option value="State Assembly Election">State Assembly Election</option>
                  <option value="Municipal / Panchayat Poll">Municipal / Panchayat Poll</option>
                  <option value="Parliament Session">Parliament Session</option>
                  <option value="Model Code / Nomination">SIR / Electoral Roll Milestone</option>
                  <option value="Constitutional Event">Constitutional Event</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredCalendar.map((ev) => (
                  <div key={ev.id} className="neu-inset p-4 flex flex-col justify-between gap-3">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-light-primary dark:text-dark-primary">
                          {ev.dateDisplay}
                        </span>
                        <span
                          className={
                            ev.dateStatus === 'Confirmed'
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : 'text-amber-700 dark:text-amber-400 font-semibold'
                          }
                        >
                          {ev.dateStatus}
                        </span>
                      </div>
                      <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {ev.title}
                      </h3>
                      <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {ev.eventType} · {ev.stateName} · {ev.authorityName}
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {ev.summary}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-mono text-[11px]">
                      <div className="flex items-center gap-3">
                        {ev.linkedElectionId && (
                          <button
                            type="button"
                            onClick={() => navigateToElection(ev.linkedElectionId!)}
                            className="text-light-primary dark:text-dark-primary font-semibold hover:underline"
                          >
                            Open Election →
                          </button>
                        )}
                        {ev.linkedModule && !ev.linkedElectionId && (
                          <button
                            type="button"
                            onClick={() => setActiveModule(ev.linkedModule!)}
                            className="text-light-primary dark:text-dark-primary font-semibold hover:underline"
                          >
                            Open Module →
                          </button>
                        )}
                        <a href={ev.sourceUrl} target="_blank" rel="noreferrer" className="text-light-secondary dark:text-dark-secondary hover:underline">
                          Source ↗
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadCalendarIcs(ev)}
                        className="neu-btn px-2.5 py-1 text-[11px] text-light-on-surface dark:text-dark-on-surface whitespace-nowrap shrink-0"
                      >
                        + Add .ICS
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 3. HISTORICAL ELECTION ARCHIVE (1951–2025) */}
          {liveDemocracyTab === 'history' && (
            <div className="flex flex-col gap-6">
              <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                      Lok Sabha (1951–2024), State, Council &amp; Municipal Election Archive
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      All 18 General Elections since 1951 plus State Assembly, Autonomous Hill Council, and Municipal election cycles with machine-readable coverage clarity.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="/api/v1/export/election-history-csv"
                      className="neu-btn px-3 py-1.5 font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
                    >
                      Export CSV
                    </a>
                    <a
                      href="/api/v1/export/election-history-xls"
                      className="neu-btn px-3 py-1.5 font-label text-label-sm text-light-secondary dark:text-dark-secondary whitespace-nowrap shrink-0"
                    >
                      Export Excel
                    </a>
                    <a
                      href="/api/v1/export/election-history-json"
                      className="neu-btn px-3 py-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap shrink-0"
                    >
                      JSON
                    </a>
                  </div>
                </div>

                <div className="neu-inset p-3">
                  <EChartBox
                    option={lokSabhaHistoryChartOption}
                    height={300}
                    ariaLabel="Historical Lok Sabha seat share and voter turnout from 1951 to 2024"
                  />
                </div>
              </section>

              <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={historyLevelFilter}
                    onChange={(e) => setHistoryLevelFilter(e.target.value)}
                    aria-label="Filter archive by election level"
                    className="neu-inset px-3 py-2 text-body-sm text-light-on-surface dark:text-dark-on-surface bg-transparent"
                  >
                    <option value="ALL">All Electoral Tiers</option>
                    <option value="LOK_SABHA">Lok Sabha (1951–2024)</option>
                    <option value="ASSEMBLY">State Assembly</option>
                    <option value="AUTONOMOUS_COUNCIL">Autonomous Councils</option>
                    <option value="LOCAL_BODY">Municipal &amp; Panchayat</option>
                  </select>
                  <div className="neu-inset flex items-center px-3 py-1.5 gap-2">
                    <span className="material-symbols-outlined text-[16px] text-light-outline dark:text-dark-outline">search</span>
                    <input
                      type="search"
                      value={historyPartyFilter}
                      onChange={(e) => setHistoryPartyFilter(e.target.value)}
                      placeholder="Filter year, state, party..."
                      className="bg-transparent text-body-sm w-44 focus:outline-none text-light-on-surface dark:text-dark-on-surface"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <th className="py-2.5 pr-3">Cycle &amp; Geography</th>
                        <th className="py-2.5 px-3 text-right">Seats</th>
                        <th className="py-2.5 px-3 text-right">Turnout</th>
                        <th className="py-2.5 px-3">Leading / Largest Party</th>
                        <th className="py-2.5 px-3">Coverage Status</th>
                        <th className="py-2.5 pl-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40 text-body-sm">
                      {filteredHistory.map((h) => (
                        <tr key={h.id} className="hover:bg-light-surface-container/60 dark:hover:bg-dark-surface-container/60">
                          <td className="py-3 pr-3">
                            <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                              {h.cycleLabel}
                            </div>
                            <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {h.stateName} · {h.highlights}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-light-on-surface dark:text-dark-on-surface">
                            {h.totalSeats}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-light-secondary dark:text-dark-secondary">
                            {h.turnoutPercent !== null ? `${h.turnoutPercent}%` : '—'}
                          </td>
                          <td className="py-3 px-3 font-mono text-[12px] text-light-on-surface dark:text-dark-on-surface tabular-nums">
                            {h.winningPartyCode} ({h.winningPartySeats}) vs {h.runnerUpPartyCode} ({h.runnerUpSeats})
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {h.machineReadableCoverage}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            {h.linkedElectionId ? (
                              <button
                                type="button"
                                onClick={() => navigateToElection(h.linkedElectionId!)}
                                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
                              >
                                Detail →
                              </button>
                            ) : (
                              <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                Archived
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* 4. POLITICAL NEWS WIRE (WITH LEAD STORY + THUMBNAILS) */}
          {liveDemocracyTab === 'news' && (
            <section className="neu-card p-5 md:p-6 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    Indian Political News &amp; Current Affairs Desk
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Live RSS dispatches from verified Indian publishers with original thumbnails and category separation.
                  </p>
                </div>

                <div className="neu-inset p-1 inline-flex flex-wrap gap-1">
                  {(['all', 'elections', 'parliament', 'eci-sir', 'state', 'judiciary', 'policy'] as NewsFeedCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewsCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl font-label text-label-sm capitalize whitespace-nowrap shrink-0 ${
                        newsCategory === cat
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {cat === 'eci-sir' ? 'ECI & SIR' : cat === 'all' ? 'All News' : cat}
                    </button>
                  ))}
                </div>
              </div>

              {latestNews[0] && (
                <a
                  href={latestNews[0].sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="neu-card-interactive p-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center group"
                >
                  <div className="lg:col-span-5">
                    <NewsThumbnail
                      imageUrl={latestNews[0].imageUrl}
                      sourceName={latestNews[0].sourceName}
                      category={latestNews[0].category}
                      attribution={latestNews[0].imageAttribution}
                      aspect="lead"
                    />
                  </div>
                  <div className="lg:col-span-7 flex flex-col gap-2">
                    <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
                      LEAD DISPATCH · {latestNews[0].sourceName.toUpperCase()} · {latestNews[0].relativeTime}
                    </div>
                    <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface group-hover:text-light-primary dark:group-hover:text-dark-primary">
                      {latestNews[0].title}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {latestNews[0].summary}
                    </p>
                    <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary font-semibold mt-1">
                      Read Full Report on {latestNews[0].publisherDomain || latestNews[0].sourceName} ↗
                    </div>
                  </div>
                </a>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {latestNews.slice(1).map((item) => (
                  <a
                    key={item.id}
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="neu-card-interactive p-3.5 flex flex-col justify-between gap-2.5 group"
                  >
                    <div className="flex flex-col gap-2">
                      <NewsThumbnail
                        imageUrl={item.imageUrl}
                        sourceName={item.sourceName}
                        category={item.category}
                        attribution={item.imageAttribution}
                        aspect="card"
                      />
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <span className="font-semibold text-light-primary dark:text-dark-primary truncate">
                          {item.sourceName}
                        </span>
                        <span className="shrink-0 tabular-nums">{item.relativeTime}</span>
                      </div>
                      <h3 className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface line-clamp-2 group-hover:text-light-primary dark:group-hover:text-dark-primary">
                        {item.title}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                        {item.summary}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-light-secondary dark:text-dark-secondary font-semibold">
                      Open Article ↗
                    </span>
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* 5. TRENDING POLITICAL TOPICS */}
          {liveDemocracyTab === 'topics' && (
            <section className="neu-card p-5 md:p-6 flex flex-col gap-5">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Clustered Trending Political Topics ({topics.length})
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Multi-source clusters ranked by reporting volume, source diversity, cross-state significance, and recency. Click any topic for neutral background, bills &amp; reactions.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {topics.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => navigateToTopic(t.id)}
                    className="neu-card-interactive p-5 text-left flex flex-col justify-between gap-3"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="text-light-secondary dark:text-dark-secondary font-semibold uppercase">
                          {t.category}
                        </span>
                        <span className="text-light-primary dark:text-dark-primary font-semibold tabular-nums">
                          Score {t.trendScore} · {t.independentSourceCount} Sources · {t.recencyLabel}
                        </span>
                      </div>
                      <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {t.title}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-3">
                        {t.neutralSummary}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-mono text-[11px]">
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {t.crossStateImportance}
                      </span>
                      <span className="text-light-primary dark:text-dark-primary font-semibold shrink-0">
                        Open Topic Explorer →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 6. PARLIAMENT TRACKER */}
          {liveDemocracyTab === 'parliament' && (
            <div className="flex flex-col gap-6">
              {/* Current & Upcoming Sessions */}
              <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                      Parliamentary Sessions &amp; Winter Session 2026 Schedule
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Lok Sabha &amp; Rajya Sabha legislative calendar synced with Digital Sansad &amp; PRS Legislative Research.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveModule('representatives')}
                      className="neu-btn px-3.5 py-2 font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
                    >
                      543 LS &amp; 245 RS MPs →
                    </button>
                    <a
                      href="/api/v1/export/bills-csv"
                      className="neu-btn px-3.5 py-2 font-label text-label-sm text-light-secondary dark:text-dark-secondary whitespace-nowrap shrink-0"
                    >
                      Export Bills CSV
                    </a>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sessions.map((s) => (
                    <div key={s.id} className="neu-inset p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-light-primary dark:text-dark-primary">
                          {s.commencementDate} → {s.conclusionDate}
                        </span>
                        <span className={s.status === 'Scheduled / Upcoming' ? 'text-amber-700 dark:text-amber-400 font-semibold' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}>
                          {s.status}
                        </span>
                      </div>
                      <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {s.name}
                      </h3>
                      <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {s.houses} · {s.plannedSittings ? `${s.plannedSittings} Planned Sittings` : 'Sittings Tentative'}
                      </div>
                      <ul className="list-disc pl-4 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant space-y-0.5">
                        {s.keyAgenda.map((ag, i) => (
                          <li key={i}>{ag}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>

              {/* Live Bill Lifecycle Tracker */}
              <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    Bill Lifecycle Tracker (PRS BillTrack Live Sync)
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="neu-inset flex items-center px-3 py-1.5 gap-2">
                      <span className="material-symbols-outlined text-[16px] text-light-outline dark:text-dark-outline">search</span>
                      <input
                        type="search"
                        value={billSearch}
                        onChange={(e) => setBillSearch(e.target.value)}
                        placeholder="Search 2026 bills..."
                        className="bg-transparent text-body-sm w-40 focus:outline-none text-light-on-surface dark:text-dark-on-surface"
                      />
                    </div>
                    <select
                      value={billStatusFilter}
                      onChange={(e) => setBillStatusFilter(e.target.value)}
                      aria-label="Filter bills by lifecycle status"
                      className="neu-inset px-3 py-1.5 text-body-sm text-light-on-surface dark:text-dark-on-surface bg-transparent"
                    >
                      <option value="ALL">All Lifecycle Stages</option>
                      <option value="Introduced">Introduced</option>
                      <option value="Referred to Committee">Referred to Committee</option>
                      <option value="Passed by Lok Sabha">Passed by Lok Sabha</option>
                      <option value="Passed by Both Houses">Passed by Both Houses</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {bills.map((b) => (
                    <div key={b.id} className="neu-inset p-4 flex flex-col justify-between gap-3">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="text-light-secondary dark:text-dark-secondary font-semibold">
                            {b.ministry}
                          </span>
                          <span className="text-light-primary dark:text-dark-primary font-semibold">
                            {b.status}
                          </span>
                        </div>
                        <h3 className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface">
                          {b.title}
                        </h3>
                        <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          LS: {b.lokSabhaStatus} · RS: {b.rajyaSabhaStatus}
                        </div>
                        <ul className="list-disc pl-4 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant space-y-0.5 mt-1">
                          {b.keyProvisions.slice(0, 2).map((kp, idx) => (
                            <li key={idx}>{kp}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-mono text-[11px]">
                        {b.relatedTopicId ? (
                          <button
                            type="button"
                            onClick={() => navigateToTopic(b.relatedTopicId!)}
                            className="text-light-primary dark:text-dark-primary hover:underline font-semibold"
                          >
                            Topic Context →
                          </button>
                        ) : (
                          <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{b.sourceName}</span>
                        )}
                        <a href={b.officialPdfOrPageUrl} target="_blank" rel="noreferrer" className="text-light-secondary dark:text-dark-secondary hover:underline font-semibold">
                          Official Bill Page ↗
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* 7. POLITICAL STATEMENTS & REACTIONS */}
          {liveDemocracyTab === 'reactions' && (
            <section className="neu-card p-5 md:p-6 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    Attributed Political Statements &amp; Multi-Party Perspectives
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Every entry is classified as Official Position, Parliamentary Record, or News Report of Reaction—never fabricated quotations.
                  </p>
                </div>
                <select
                  value={reactionStanceFilter}
                  onChange={(e) => setReactionStanceFilter(e.target.value)}
                  aria-label="Filter statements by stance group"
                  className="neu-inset px-3 py-2 text-body-sm text-light-on-surface dark:text-dark-on-surface bg-transparent"
                >
                  <option value="ALL">All Perspectives</option>
                  <option value="Government / Ruling">Government / Ruling</option>
                  <option value="Opposition">Opposition</option>
                  <option value="Regional Party">Regional Party</option>
                  <option value="Constitutional Institution">Constitutional Institution</option>
                  <option value="Independent Analysis">Independent Analysis</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredReactions.map((r) => (
                  <div key={r.id} className="neu-inset p-4 flex flex-col justify-between gap-3">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
                        <span className="font-semibold text-light-primary dark:text-dark-primary">
                          {r.statementType}
                        </span>
                        <span className="text-light-secondary dark:text-dark-secondary font-semibold">
                          {r.partyCode}
                        </span>
                      </div>
                      <div className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        {r.relatedMpsno ? (
                          <button
                            type="button"
                            onClick={() => openSansadMember(r.relatedMpsno!)}
                            className="hover:underline text-left text-light-primary dark:text-dark-primary"
                          >
                            {r.speakerName} →
                          </button>
                        ) : (
                          r.speakerName
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {r.designation} · {r.stanceGroup}
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface mt-1">
                        {r.summary}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={() => navigateToTopic(r.topicId)}
                        className="text-light-primary dark:text-dark-primary hover:underline font-semibold"
                      >
                        View Topic →
                      </button>
                      <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="text-light-secondary dark:text-dark-secondary hover:underline">
                        {r.sourceName} ↗
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 8. POLITICAL TIMELINE */}
          {liveDemocracyTab === 'timeline' && (
            <section className="neu-card p-5 md:p-6 flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    Chronological Political &amp; Constitutional Timeline
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Verified sequence across Elections, Parliament, Judiciary, and State developments.
                  </p>
                </div>
                <div className="neu-inset p-1 inline-flex flex-wrap gap-1">
                  {['ALL', 'Election', 'Parliament', 'Constitutional', 'Judiciary', 'State', 'National'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTimelineCatFilter(cat)}
                      className={`px-3 py-1.5 rounded-xl font-label text-label-sm whitespace-nowrap shrink-0 ${
                        timelineCatFilter === cat
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {cat === 'ALL' ? 'All Events' : cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {filteredTimeline.map((ev) => (
                  <div key={ev.id} className="neu-inset p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        <span className="font-semibold text-light-primary dark:text-dark-primary tabular-nums">
                          {ev.date}
                        </span>
                        <span>·</span>
                        <span className="text-light-secondary dark:text-dark-secondary font-semibold uppercase">
                          {ev.category}
                        </span>
                        <span>·</span>
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {ev.verificationBadge}
                        </span>
                      </div>
                      <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {ev.title}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {ev.summary}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 shrink-0 font-mono text-[11px]">
                      {ev.linkedElectionId && (
                        <button
                          type="button"
                          onClick={() => navigateToElection(ev.linkedElectionId!)}
                          className="neu-btn px-3 py-1.5 text-light-primary dark:text-dark-primary"
                        >
                          Election Detail →
                        </button>
                      )}
                      {ev.linkedTopicId && (
                        <button
                          type="button"
                          onClick={() => navigateToTopic(ev.linkedTopicId!)}
                          className="neu-btn px-3 py-1.5 text-light-secondary dark:text-dark-secondary"
                        >
                          Topic →
                        </button>
                      )}
                      {ev.stateId && (
                        <button
                          type="button"
                          onClick={() => navigateToMapEntity({ stateId: ev.stateId, layer: 'states' })}
                          className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline"
                        >
                          Map
                        </button>
                      )}
                      <a href={ev.sourceUrl} target="_blank" rel="noreferrer" className="text-light-primary dark:text-dark-primary hover:underline">
                        Source ↗
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
