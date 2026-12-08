import { useEffect, useMemo, useState } from 'react';
import { AskAIButton } from '../../components/common/AskAIButton';
import { EChartBox } from '../../components/charts/EChartBox';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type { CensusObservation, StateUnit } from '../../types/domain';

export function DemographicsPage() {
  const { navigateToMapEntity } = useAppStore();
  const [observations, setObservations] = useState<CensusObservation[]>([]);
  const [states, setStates] = useState<StateUnit[]>([]);
  const [region, setRegion] = useState('ALL');
  const [indicator, setIndicator] = useState<'literacyRate2011' | 'urbanPercent2011' | 'sexRatio2011'>('literacyRate2011');

  useEffect(() => {
    api
      .getDemographics(region)
      .then((res) => {
        setObservations(res.nationalObservations);
        setStates(res.stateMetrics);
      })
      .catch(() => setStates([]));
  }, [region]);

  const chartOption = useMemo(() => {
    const top15 = [...states]
      .sort((a, b) => (b[indicator] ?? 0) - (a[indicator] ?? 0))
      .slice(0, 15);
    const labelMap = {
      literacyRate2011: 'Literacy Rate (%)',
      urbanPercent2011: 'Urban Population Share (%)',
      sexRatio2011: 'Sex Ratio (Females per 1,000 Males)',
    };
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 48, right: 20, top: 28, bottom: 72 },
      xAxis: {
        type: 'category',
        data: top15.map((s) => s.isoCode.replace('IN-', '')),
        axisLabel: { fontFamily: 'Space Mono, monospace', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: labelMap[indicator],
        nameTextStyle: { fontSize: 11 },
      },
      series: [
        {
          name: labelMap[indicator],
          type: 'bar',
          barMaxWidth: 34,
          itemStyle: { color: '#0F4C5C', borderRadius: [2, 2, 0, 0] },
          data: top15.map((s) => s[indicator] ?? 0),
        },
      ],
    };
  }, [states, indicator]);

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Census 2011 &amp; Demographic Observatory
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Flexible demographic observation model carrying explicit source, reference year, and calculation methodology tags.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by region"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded px-2.5 py-1.5 font-body text-body-sm"
            >
              <option value="ALL">All Regions</option>
              <option value="North">North</option>
              <option value="South">South</option>
              <option value="East">East</option>
              <option value="West">West</option>
              <option value="Central">Central</option>
              <option value="Northeast">Northeast</option>
              <option value="Islands">Islands</option>
            </select>
            <select
              aria-label="Select Census indicator"
              value={indicator}
              onChange={(e) =>
                setIndicator(
                  e.target.value as 'literacyRate2011' | 'urbanPercent2011' | 'sexRatio2011'
                )
              }
              className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded px-2.5 py-1.5 font-body text-body-sm"
            >
              <option value="literacyRate2011">Literacy Rate (%)</option>
              <option value="urbanPercent2011">Urban Share (%)</option>
              <option value="sexRatio2011">Sex Ratio (/1,000)</option>
            </select>
            <AskAIButton
              label="Explain this data"
              prompt={`Explain Census 2011 demographic indicators (${indicator}) across ${region === 'ALL' ? 'all Indian regions' : region} and compare top vs bottom states.`}
              context={{ activeModule: 'demographics' }}
            />
          </div>
        </div>

        {/* Observation Cards (Official vs Estimate vs Not Available) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          {observations.slice(0, 9).map((obs) => (
            <div
              key={obs.id}
              className="p-3.5 rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-mono-sm">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {obs.indicatorCode}
                </span>
                <span
                  className={
                    obs.status === 'Official'
                      ? 'text-success dark:text-dark-primary'
                      : obs.status === 'Estimate'
                      ? 'text-warning dark:text-dark-secondary'
                      : 'text-light-error dark:text-dark-error'
                  }
                >
                  {obs.status}
                </span>
              </div>
              <div className="font-mono text-headline-md text-light-primary dark:text-dark-primary tabular-nums">
                {obs.value !== null
                  ? `${obs.value.toLocaleString('en-IN')}${obs.unit === '%' ? '%' : ''}`
                  : 'Not Available'}
              </div>
              <div>
                <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  {obs.indicatorLabel}
                </div>
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Method: {obs.calculationMethod}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Chart */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-headline text-headline-sm">
            Top 15 States &amp; UTs by Selected Census 2011 Indicator
          </h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            CENSUS OF INDIA 2011
          </span>
        </div>
        <EChartBox
          option={chartOption}
          height={280}
          ariaLabel="Census 2011 state comparison bar chart"
        />
      </section>

      {/* State Census Table */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5 flex flex-col gap-3">
        <h2 className="font-headline text-headline-sm">
          State &amp; UT Census 2011 Observations ({states.length})
        </h2>
        <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <th className="px-3.5 py-2.5">State / UT</th>
                <th className="px-3.5 py-2.5 text-right">Population (2011)</th>
                <th className="px-3.5 py-2.5 text-right">Literacy %</th>
                <th className="px-3.5 py-2.5 text-right">Sex Ratio</th>
                <th className="px-3.5 py-2.5 text-right">Urban %</th>
                <th className="px-3.5 py-2.5 text-right">SC %</th>
                <th className="px-3.5 py-2.5 text-right">ST %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
              {states.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => navigateToMapEntity({ stateId: s.id, layer: 'states' })}
                  className="cursor-pointer hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                >
                  <td className="px-3.5 py-2.5 font-medium text-light-primary dark:text-dark-primary whitespace-nowrap">
                    {s.name}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                    {s.population2011.toLocaleString('en-IN')}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                    {s.literacyRate2011 !== null ? `${s.literacyRate2011}%` : 'Not Available'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                    {s.sexRatio2011 ?? 'Not Available'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                    {s.urbanPercent2011 !== null ? `${s.urbanPercent2011}%` : 'Not Available'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                    {s.scPercent2011 !== null ? `${s.scPercent2011}%` : 'Not Available'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                    {s.stPercent2011 !== null ? `${s.stPercent2011}%` : 'Not Available'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
