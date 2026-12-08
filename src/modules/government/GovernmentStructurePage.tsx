import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type { ParliamentBillRecord, ParliamentarySessionRecord, StateUnit } from '../../types/domain';

export function GovernmentStructurePage() {
  const { navigateToMapEntity, setActiveModule, setDrilldownModal, openLiveDemocracy } = useAppStore();
  const [states, setStates] = useState<StateUnit[]>([]);
  const [sessions, setSessions] = useState<ParliamentarySessionRecord[]>([]);
  const [bills, setBills] = useState<ParliamentBillRecord[]>([]);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'STATE' | 'UNION_TERRITORY'>('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'lokSabhaSeats' | 'assemblySeats'>('lokSabhaSeats');

  useEffect(() => {
    api
      .getStates()
      .then((res) => setStates(res.data))
      .catch(() => setStates([]));
    api
      .getParliamentSessions()
      .then((res) => setSessions(res.data))
      .catch(() => setSessions([]));
    api
      .getParliamentBills()
      .then((res) => setBills(res.data.items.slice(0, 4)))
      .catch(() => setBills([]));
  }, []);

  const filtered = states
    .filter((s) => (typeFilter === 'ALL' ? true : s.type === typeFilter))
    .sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'assemblySeats') return (b.assemblySeats ?? -1) - (a.assemblySeats ?? -1);
      return b.lokSabhaSeats - a.lokSabhaSeats;
    });

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5 md:p-6 flex flex-col gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Constitutional &amp; Government Structure
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Union Executive, Bicameral Parliament, State Legislatures, and Union Territory governance arrangements across India.
          </p>
        </div>

        {/* Union Constitutional Organs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <div className="p-4 bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md flex flex-col gap-2">
            <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
              PART V · UNION EXECUTIVE
            </div>
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              President, Vice President &amp; Union Cabinet
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Executive power of the Union vests in the President, exercised on the aid and advice of the Council of Ministers headed by the Prime Minister.
            </p>
            <button
              type="button"
              onClick={() => setActiveModule('representatives')}
              className="mt-auto text-left font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
            >
              Inspect Executive &amp; 545 MPs →
            </button>
          </div>

          <div className="p-4 bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md flex flex-col gap-2">
            <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
              ARTICLE 79 · PARLIAMENT
            </div>
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Lok Sabha (543) &amp; Rajya Sabha (245)
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              543 directly elected Parliamentary Constituencies across 28 States &amp; 8 UTs, paired with 233 indirectly elected + 12 nominated Rajya Sabha seats.
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setDrilldownModal('lok-sabha')}
                className="text-left font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
              >
                Drill 543 LS →
              </button>
              <button
                type="button"
                onClick={() => setDrilldownModal('rajya-sabha')}
                className="text-left font-label text-label-md text-light-secondary dark:text-dark-secondary hover:underline"
              >
                Drill 245 RS →
              </button>
              <button
                type="button"
                onClick={() => navigateToMapEntity({ layer: 'lok_sabha' })}
                className="text-left font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline"
              >
                OSM Map →
              </button>
            </div>
          </div>

          <div className="p-4 bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-sm flex flex-col gap-2">
            <div className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
              ENTITY SEPARATION MODEL
            </div>
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Person ≠ Office ≠ Term ≠ Geography
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Historical office-holders and multi-term memberships are preserved without overwriting past records when elections or reshuffles occur.
            </p>
            <button
              type="button"
              onClick={() => setActiveModule('local-governance')}
              className="mt-auto text-left font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
            >
              View PRI &amp; ULB Tiers →
            </button>
          </div>
        </div>
      </section>

      {/* Live Parliament Sessions & Active Bills Bridge */}
      <section className="neu-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
              PARLIAMENT WATCH · DIGITAL SANSAD &amp; PRS BILLTRACK
            </div>
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface mt-0.5">
              2026 Parliamentary Sessions &amp; Active Legislative Business
            </h2>
          </div>
          <button
            type="button"
            onClick={() => openLiveDemocracy('parliament')}
            className="px-3.5 py-2 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap shrink-0 hover:opacity-90"
          >
            Open Full Parliament Tracker →
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 flex flex-col gap-2.5">
            {sessions.slice(0, 2).map((sess) => (
              <div
                key={sess.id}
                className="p-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                  <span className="font-semibold text-light-primary dark:text-dark-primary">
                    {sess.status}
                  </span>
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {sess.commencementDate} → {sess.conclusionDate}
                  </span>
                </div>
                <div className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  {sess.name}
                </div>
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {sess.houses} · {sess.plannedSittings ?? 'TBD'} Sittings · {sess.keyAgenda.slice(0, 2).join(' · ')}
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {bills.map((bill) => (
              <button
                key={bill.id}
                type="button"
                onClick={() => openLiveDemocracy('parliament')}
                className="text-left p-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary flex flex-col justify-between gap-1.5 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-light-secondary dark:text-dark-secondary">
                  <span>{bill.houseIntroduced}</span>
                  <span>{bill.status}</span>
                </div>
                <div className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface line-clamp-2">
                  {bill.title}
                </div>
                <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {bill.ministry} · {bill.introductionDate}
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Complete 28 States & 8 UTs Master Table */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              States &amp; Union Territories Legislative Matrix
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Click any State or UT row to inspect it on the Political &amp; Administrative GIS Map.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded p-0.5">
              {(
                [
                  { id: 'ALL', label: 'All (36)' },
                  { id: 'STATE', label: 'States (28)' },
                  { id: 'UNION_TERRITORY', label: 'UTs (8)' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTypeFilter(t.id)}
                  className={`px-2.5 py-1 rounded-sm font-label text-label-sm ${
                    typeFilter === t.id
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Sort states by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'name' | 'lokSabhaSeats' | 'assemblySeats')}
              className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded px-2.5 py-1.5 font-body text-body-sm"
            >
              <option value="lokSabhaSeats">Sort: Lok Sabha Seats</option>
              <option value="assemblySeats">Sort: Assembly Seats</option>
              <option value="name">Sort: Alphabetical</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto border border-light-outline-variant dark:border-dark-outline-variant rounded-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <th className="px-3.5 py-2.5">LGD / ISO</th>
                <th className="px-3.5 py-2.5">State / Union Territory</th>
                <th className="px-3.5 py-2.5">Type</th>
                <th className="px-3.5 py-2.5">Capital</th>
                <th className="px-3.5 py-2.5 text-right">Lok Sabha</th>
                <th className="px-3.5 py-2.5 text-right">Rajya Sabha</th>
                <th className="px-3.5 py-2.5 text-right">Vidhan Sabha</th>
                <th className="px-3.5 py-2.5 text-right">Districts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
              {filtered.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => navigateToMapEntity({ stateId: s.id, layer: 'states' })}
                  className="cursor-pointer hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
                >
                  <td className="px-3.5 py-2.5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                    {s.lgdCode} · {s.isoCode}
                  </td>
                  <td className="px-3.5 py-2.5 font-medium text-light-primary dark:text-dark-primary whitespace-nowrap">
                    {s.name}
                  </td>
                  <td className="px-3.5 py-2.5 text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                    {s.type === 'STATE' ? 'State' : 'Union Territory'}
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">{s.capital}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{s.lokSabhaSeats}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{s.rajyaSabhaSeats}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                    {s.assemblySeats !== null ? s.assemblySeats : 'No Legislature'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{s.districtsCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
