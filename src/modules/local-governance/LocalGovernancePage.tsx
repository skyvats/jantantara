import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import type { LocalBodyRecord, LocalGovernanceTier } from '../../types/domain';

export function LocalGovernancePage() {
  const [ruralTiers, setRuralTiers] = useState<LocalGovernanceTier[]>([]);
  const [urbanTiers, setUrbanTiers] = useState<LocalGovernanceTier[]>([]);
  const [records, setRecords] = useState<LocalBodyRecord[]>([]);
  const [activeTrack, setActiveTrack] = useState<'ALL' | 'RURAL_PRI' | 'URBAN_ULB'>('ALL');

  useEffect(() => {
    api
      .getLocalBodies({ category: activeTrack })
      .then((res) => {
        setRuralTiers(res.ruralTiers);
        setUrbanTiers(res.urbanTiers);
        setRecords(res.records);
      })
      .catch(() => setRecords([]));
  }, [activeTrack]);

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Local Governance — Rural (PRI) &amp; Urban (ULB)
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Separate Rural Panchayati Raj (73rd Amendment) and Urban Local Body (74th Amendment) hierarchies with distinct elected and administrative roles.
            </p>
          </div>

          <div className="inline-flex bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded p-0.5 shrink-0">
            {(
              [
                { id: 'ALL', label: 'Both Systems' },
                { id: 'RURAL_PRI', label: 'Rural (PRI)' },
                { id: 'URBAN_ULB', label: 'Urban (ULB)' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTrack(t.id)}
                className={`px-3 py-1.5 rounded-sm font-label text-label-sm ${
                  activeTrack === t.id
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Dual Hierarchies */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {activeTrack !== 'URBAN_ULB' && (
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5 flex flex-col gap-3">
            <header className="flex items-center justify-between pb-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div>
                <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                  73RD AMENDMENT · RURAL TRACK
                </span>
                <h2 className="font-headline text-headline-sm">
                  Panchayati Raj Institutions (PRI)
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                5 LEVELS
              </span>
            </header>

            <div className="flex flex-col gap-2.5">
              {ruralTiers.map((tier) => (
                <div
                  key={tier.level}
                  className="p-3 rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                      0{tier.level}. {tier.tierName}
                    </span>
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                      {tier.countInSampleState ? `~${tier.countInSampleState.toLocaleString('en-IN')} units` : 'Not Available'}
                    </span>
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    State Terminology: {tier.stateSpecificTerms}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5 mt-1 border-t border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm">
                    <div>
                      <span className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">ELECTED: </span>
                      <span>{tier.electedOffice}</span>
                    </div>
                    <div>
                      <span className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">ADMIN: </span>
                      <span>{tier.administrativeOfficial}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </article>
        )}

        {activeTrack !== 'RURAL_PRI' && (
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5 flex flex-col gap-3">
            <header className="flex items-center justify-between pb-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div>
                <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                  74TH AMENDMENT · URBAN TRACK
                </span>
                <h2 className="font-headline text-headline-sm">
                  Urban Local Bodies (ULB)
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                4 LEVELS
              </span>
            </header>

            <div className="flex flex-col gap-2.5">
              {urbanTiers.map((tier) => (
                <div
                  key={tier.level}
                  className="p-3 rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                      0{tier.level}. {tier.tierName}
                    </span>
                    <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                      {tier.countInSampleState ? `~${tier.countInSampleState.toLocaleString('en-IN')} units` : 'Not Available'}
                    </span>
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    State Terminology: {tier.stateSpecificTerms}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5 mt-1 border-t border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm">
                    <div>
                      <span className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">ELECTED: </span>
                      <span>{tier.electedOffice}</span>
                    </div>
                    <div>
                      <span className="font-mono text-mono-sm text-light-outline dark:text-dark-outline">ADMIN: </span>
                      <span>{tier.administrativeOfficial}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </article>
        )}
      </section>

      {/* LGD Master Records Table */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm">
            Featured LGD Local Body Records ({records.length})
          </h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            LOCAL GOVERNMENT DIRECTORY (LGD)
          </span>
        </div>

        <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <th className="px-3.5 py-2.5">LGD Code</th>
                <th className="px-3.5 py-2.5">Local Body Name</th>
                <th className="px-3.5 py-2.5">Category &amp; Type</th>
                <th className="px-3.5 py-2.5">State / District</th>
                <th className="px-3.5 py-2.5 text-right">Wards / GPs</th>
                <th className="px-3.5 py-2.5 text-right">Population (2011)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="px-3.5 py-2.5 font-mono text-mono-sm whitespace-nowrap">{r.lgdCode}</td>
                  <td className="px-3.5 py-2.5 font-medium">{r.name}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    {r.category === 'URBAN_ULB' ? 'Urban' : 'Rural'} · {r.bodyType}
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    {r.stateName} ({r.districtName})
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                    {r.wardsOrGpCount ?? 'Not Available'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                    {r.population2011 ? r.population2011.toLocaleString('en-IN') : 'Not Available'}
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
