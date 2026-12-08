import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { AskAIButton } from '../../components/common/AskAIButton';
import { EChartBox } from '../../components/charts/EChartBox';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type {
  DelimitationScenario,
  DelimitationStateRow,
  GeoFeatureCollection,
} from '../../types/domain';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function DelimitationPage() {
  const { theme } = useAppStore();

  const [scenarios, setScenarios] = useState<DelimitationScenario[]>([]);
  const [selectedId, setSelectedId] = useState<DelimitationScenario['id']>('illustrative-2026-bill');
  const [customTotalSeats, setCustomTotalSeats] = useState<number>(824);
  const [activeScenario, setActiveScenario] = useState<DelimitationScenario | null>(null);
  const [rows, setRows] = useState<DelimitationStateRow[]>([]);
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [chamberView, setChamberView] = useState<'lok-sabha' | 'assemblies'>('lok-sabha');
  const [show2027Col, setShow2027Col] = useState<boolean>(true);
  const [assemblyTotals, setAssemblyTotals] = useState<{
    currentAssemblyTotal: number;
    proposedAssemblyTotal: number;
    womenReservedTotal: number;
  } | null>(null);
  const [geoStates, setGeoStates] = useState<GeoFeatureCollection | null>(null);

  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);

  useEffect(() => {
    api.getDelimitationScenarios().then((res) => setScenarios(res.data)).catch(() => setScenarios([]));
    api.getDelimitationAssemblies().then((res) => setAssemblyTotals(res.totals)).catch(() => {});
    api.getGeoBoundaries('states').then(setGeoStates).catch(() => {});
  }, []);

  useEffect(() => {
    api
      .getDelimitationComparison(
        selectedId,
        selectedId === 'census-2011-proportional' ? customTotalSeats : undefined
      )
      .then((res) => {
        setActiveScenario(res.data.scenario);
        setRows(res.data.rows);
      })
      .catch(() => setRows([]));
  }, [selectedId, customTotalSeats]);

  const filteredRows = useMemo(
    () => (regionFilter === 'ALL' ? rows : rows.filter((r) => r.region === regionFilter)),
    [rows, regionFilter]
  );

  // Initialize embedded State Impact Highlight Map (no invented PC polygons!)
  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;
    const map = L.map(mapDivRef.current, {
      center: [22.8, 79.2],
      zoom: 4,
      minZoom: 4,
      maxZoom: 8,
    });
    mapRef.current = map;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    return () => {
      map.remove();
      mapRef.current = null;
      geoLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geoStates || rows.length === 0) return;

    if (geoLayerRef.current) {
      map.removeLayer(geoLayerRef.current);
    }

    const rowMap = new Map(rows.map((r) => [r.stateId, r]));
    const layer = L.geoJSON(geoStates as unknown as GeoJSON.GeoJsonObject, {
      style: (feature) => {
        const id = (feature?.properties as { id: string })?.id;
        const r = rowMap.get(id);
        const inc = r?.absoluteIncrease ?? 0;
        const fill =
          selectedId === 'census-2011-proportional'
            ? (r?.shareDeltaPoints ?? 0) >= 0.3
              ? '#059669'
              : (r?.shareDeltaPoints ?? 0) <= -0.3
              ? '#EA580C'
              : '#0284C7'
            : inc >= 20
            ? '#0F4C5C'
            : inc >= 8
            ? '#0284C7'
            : inc >= 2
            ? '#38BDF8'
            : '#7DD3FC';
        return {
          color: theme === 'dark' ? '#1E293B' : '#FFFFFF',
          weight: 1.2,
          fillColor: fill,
          fillOpacity: 0.62,
        };
      },
      onEachFeature: (feature, lyr) => {
        const props = feature.properties as { id: string; name: string };
        const r = rowMap.get(props.id);
        const summary = r
          ? chamberView === 'assemblies' && r.currentAssemblySeats !== null
            ? `Assembly: ${r.currentAssemblySeats} → ${r.proposedAssemblySeats} (${r.womenReservedAssembly33} Women 33%)`
            : `LS: ${r.currentSeats} → ${r.proposedSeats} (+${r.absoluteIncrease}) · 33% Women: ${r.womenReservedLokSabha33}`
          : 'No change';
        lyr.bindTooltip(
          `<div style="font-family: Instrument Sans, sans-serif; font-size: 12px;">
            <strong>${escapeHtml(props.name)}</strong><br/>
            <span style="font-family: Space Mono, monospace; font-size: 11px;">${escapeHtml(summary)}</span>
          </div>`,
          { sticky: true }
        );
      },
    });
    layer.addTo(map);
    geoLayerRef.current = layer;
  }, [geoStates, rows, selectedId, chamberView, theme]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        current: acc.current + r.currentSeats,
        proposed: acc.proposed + r.proposedSeats,
        women33: acc.women33 + r.womenReservedLokSabha33,
        projected2027: acc.projected2027 + (r.projected2027ProportionalSeats ?? 0),
      }),
      { current: 0, proposed: 0, women33: 0, projected2027: 0 }
    );
  }, [rows]);

  const comparisonChartOption = useMemo(() => {
    const top12 = filteredRows
      .filter((r) => (chamberView === 'assemblies' ? r.currentAssemblySeats !== null : true))
      .slice(0, 12);
    return {
      tooltip: { trigger: 'axis' },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      grid: { left: 48, right: 20, top: 24, bottom: 60 },
      xAxis: {
        type: 'category',
        data: top12.map((r) => r.stateName),
        axisLabel: { rotate: 22, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: chamberView === 'assemblies' ? 'Assembly Seats' : 'Lok Sabha Seats',
      },
      series: [
        {
          name: chamberView === 'assemblies' ? 'Current Assembly' : 'Current (543)',
          type: 'bar',
          itemStyle: { color: '#64748B', borderRadius: [2, 2, 0, 0] },
          data: top12.map((r) => (chamberView === 'assemblies' ? r.currentAssemblySeats : r.currentSeats)),
        },
        {
          name: chamberView === 'assemblies' ? '2026 Bill (+50%)' : activeScenario?.shortLabel ?? 'Bill 2026',
          type: 'bar',
          itemStyle: { color: '#0284C7', borderRadius: [2, 2, 0, 0] },
          data: top12.map((r) => (chamberView === 'assemblies' ? r.proposedAssemblySeats : r.proposedSeats)),
        },
        {
          name: '33% Women Reserved',
          type: 'bar',
          itemStyle: { color: '#A04100', borderRadius: [2, 2, 0, 0] },
          data: top12.map((r) =>
            chamberView === 'assemblies' ? r.womenReservedAssembly33 : r.womenReservedLokSabha33
          ),
        },
      ],
    };
  }, [filteredRows, activeScenario, chamberView]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Scenario Switcher */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary border border-light-secondary/40 px-2 py-0.5 rounded">
                {activeScenario?.legislativeStatus ?? 'DELIMITATION ENGINE'}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {activeScenario?.sourceDate}
              </span>
            </div>
            <h1 className="font-display font-bold text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Delimitation (Second) Bill, 2026 &amp; Seat Apportionment
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
              {activeScenario?.methodologyNote}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <a
              href="/api/v1/export/delimitation-csv"
              download="janatantra-delimitation-2026.csv"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-primary dark:text-dark-primary hover:border-light-primary dark:hover:border-dark-primary"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span>CSV</span>
            </a>
            <a
              href="/api/v1/export/delimitation-xls"
              download="janatantra-delimitation-2026.xls"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[16px]">table_view</span>
              <span>Excel (.xls)</span>
            </a>
            <AskAIButton
              label="Explain this scenario"
              prompt={`Explain the ${activeScenario?.name ?? selectedId} delimitation scenario, state-wise seat changes, population per MP disparities, and 33% women reservation allocations.`}
              context={{ activeModule: 'delimitation' }}
              tab="research"
            />
          </div>
        </div>

        {/* Bill 2026 Headline KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">LOK SABHA EXPANSION</div>
            <div className="font-mono text-title-md font-bold tabular-nums text-light-primary dark:text-dark-primary mt-0.5">
              {totals.current} → {totals.proposed}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">33% WOMEN (LOK SABHA)</div>
            <div className="font-mono text-title-md font-bold tabular-nums text-light-secondary dark:text-dark-secondary mt-0.5">
              {totals.women33} Seats
            </div>
          </div>
          <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">STATE ASSEMBLIES (+50%)</div>
            <div className="font-mono text-title-md font-bold tabular-nums mt-0.5">
              {assemblyTotals ? `${assemblyTotals.currentAssemblyTotal} → ${assemblyTotals.proposedAssemblyTotal}` : '4,126 → 6,204'}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">33% WOMEN (ASSEMBLIES)</div>
            <div className="font-mono text-title-md font-bold tabular-nums mt-0.5">
              {assemblyTotals?.womenReservedTotal.toLocaleString('en-IN') ?? '2,048'} Seats
            </div>
          </div>
          <div className="p-3 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">2027 POP COUNTERFACTUAL</div>
            <div className="font-mono text-title-md font-bold tabular-nums mt-0.5">
              {totals.projected2027} Seats
            </div>
          </div>
        </div>

        {/* Scenario Selector Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {scenarios.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedId(s.id)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                selectedId === s.id
                  ? 'bg-light-primary/8 dark:bg-dark-primary/12 border-light-primary dark:border-dark-primary'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary'
              }`}
            >
              <div className="font-mono text-[11px] text-light-secondary dark:text-dark-secondary font-semibold">
                {s.legislativeStatus}
              </div>
              <div className="font-headline text-title-md mt-1">{s.name}</div>
              <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary mt-1.5">
                {s.id === 'census-2011-proportional' ? `${customTotalSeats} Target Seats` : `${s.totalSeats} Total Seats`}
              </div>
            </button>
          ))}
        </div>

        {selectedId === 'census-2011-proportional' && (
          <div className="p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-label text-label-md">
                Configure Hypothetical Proportional Seat Ceiling (Hamilton Apportionment)
              </div>
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Adjust total seats between 543 and 850 to compare inter-state proportional shifts vs. the 2026 Bill&apos;s uniform +50% expansion.
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={543}
                max={850}
                step={1}
                value={customTotalSeats}
                onChange={(e) => setCustomTotalSeats(Number(e.target.value))}
                aria-label="Total Parliament seats for simulation"
                className="w-44 accent-light-primary dark:accent-dark-primary"
              />
              <span className="font-mono text-title-md text-light-primary dark:text-dark-primary tabular-nums w-12 text-right">
                {customTotalSeats}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Chamber Chart + State-Level Highlight Map */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-0.5 gap-0.5">
              <button
                type="button"
                onClick={() => setChamberView('lok-sabha')}
                className={`px-3 py-1.5 rounded-md font-label text-label-sm ${
                  chamberView === 'lok-sabha'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                Lok Sabha (543 → 824)
              </button>
              <button
                type="button"
                onClick={() => setChamberView('assemblies')}
                className={`px-3 py-1.5 rounded-md font-label text-label-sm ${
                  chamberView === 'assemblies'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                State Assemblies (+50%)
              </button>
            </div>
            <select
              aria-label="Filter region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-lg px-2.5 py-1.5 font-body text-body-sm"
            >
              <option value="ALL">All Regions</option>
              <option value="North">North</option>
              <option value="South">South</option>
              <option value="East">East</option>
              <option value="West">West</option>
              <option value="Central">Central</option>
              <option value="Northeast">Northeast</option>
            </select>
          </div>
          <EChartBox
            option={comparisonChartOption}
            height={330}
            ariaLabel="Delimitation seat allocation comparison bar chart"
          />
        </div>

        <div className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container flex items-center justify-between">
            <span className="font-mono text-mono-sm">STATE SEAT EXPANSION MAP (OSM)</span>
            <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              NO INVENTED PC POLYGONS
            </span>
          </div>
          <div className="h-[360px] w-full relative">
            <div ref={mapDivRef} className="w-full h-full z-0" />
          </div>
        </div>
      </section>

      {/* Full 36 State/UT Calculation Matrix */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-headline-sm">
            State-wise Apportionment &amp; Women&apos;s Reservation Matrix ({filteredRows.length} Units)
          </h2>
          <label className="inline-flex items-center gap-2 font-label text-label-sm cursor-pointer">
            <input
              type="checkbox"
              checked={show2027Col}
              onChange={(e) => setShow2027Col(e.target.checked)}
            />
            <span>Show MoHFW 2027 Population Counterfactual (821)</span>
          </label>
        </div>

        <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <th className="px-3 py-2.5">State / UT</th>
                <th className="px-3 py-2.5 text-right">Current LS</th>
                <th className="px-3 py-2.5 text-right">Scenario LS</th>
                <th className="px-3 py-2.5 text-right">33% Women (LS)</th>
                <th className="px-3 py-2.5 text-right">Current VS</th>
                <th className="px-3 py-2.5 text-right">2026 VS (+50%)</th>
                <th className="px-3 py-2.5 text-right">33% Women (VS)</th>
                <th className="px-3 py-2.5 text-right">Share Delta</th>
                {show2027Col && <th className="px-3 py-2.5 text-right">2027 Pop (821)</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
              {filteredRows.map((r) => (
                <tr key={r.stateId}>
                  <td className="px-3 py-2 font-medium whitespace-nowrap">{r.stateName}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">{r.currentSeats}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-light-primary dark:text-dark-primary">
                    {r.proposedSeats} (+{r.absoluteIncrease})
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-light-secondary dark:text-dark-secondary">
                    {r.womenReservedLokSabha33}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {r.currentAssemblySeats ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    {r.proposedAssemblySeats ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {r.womenReservedAssembly33 ?? '—'}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-mono tabular-nums ${
                      r.shareDeltaPoints > 0
                        ? 'text-success dark:text-dark-primary'
                        : r.shareDeltaPoints < 0
                        ? 'text-warning dark:text-dark-secondary'
                        : ''
                    }`}
                  >
                    {r.shareDeltaPoints > 0 ? `+${r.shareDeltaPoints}` : r.shareDeltaPoints} pp
                  </td>
                  {show2027Col && (
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {r.projected2027ProportionalSeats ?? '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
