import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type { CivicNewsItem, RajyaSabhaMemberDetail } from '../../types/domain';
import { OfficialPhoto } from '../common/OfficialPhoto';
import { NewsThumbnail } from '../news/NewsThumbnail';

export function RajyaSabhaModal() {
  const {
    selectedRajyaSabhaMpsno,
    setSelectedRajyaSabhaMpsno,
    navigateToMapEntity,
  } = useAppStore();

  const [detail, setDetail] = useState<RajyaSabhaMemberDetail | null>(null);
  const [leaderNews, setLeaderNews] = useState<CivicNewsItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'profile' | 'positions' | 'parliament'>('profile');

  useEffect(() => {
    if (!selectedRajyaSabhaMpsno) {
      setDetail(null);
      setLeaderNews([]);
      return;
    }
    setLoading(true);
    setError(null);
    setTab('profile');
    api
      .getRajyaSabhaMemberDetail(selectedRajyaSabhaMpsno)
      .then((res) => {
        setDetail(res.data);
        api
          .getRepresentativeNews(res.data.summary.name)
          .then((n) => setLeaderNews(n.data.items.slice(0, 4)))
          .catch(() => setLeaderNews([]));
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load Rajya Sabha member profile');
        setDetail(null);
      })
      .finally(() => setLoading(false));
  }, [selectedRajyaSabhaMpsno]);

  useEffect(() => {
    if (!selectedRajyaSabhaMpsno) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedRajyaSabhaMpsno(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedRajyaSabhaMpsno, setSelectedRajyaSabhaMpsno]);

  if (!selectedRajyaSabhaMpsno) return null;

  const valOrNA = (v: string | null | undefined) => (v && v.trim() ? v : 'Not Available');
  const s = detail?.summary;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={() => setSelectedRajyaSabhaMpsno(null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rs-mp-modal-title"
        className="neu-modal max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <OfficialPhoto
              src={s?.photoUrl}
              alt={s?.name ?? `RS MP #${selectedRajyaSabhaMpsno}`}
              name={s?.name ?? `RS ${selectedRajyaSabhaMpsno}`}
              attribution={s?.originalPhotoUrl ? `Digital Sansad Rajya Sabha · ${s.originalPhotoUrl}` : 'Digital Sansad Rajya Sabha'}
              sizeClass="w-16 h-20"
              roundedClass="rounded-lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm">
                <span className="text-light-secondary dark:text-dark-secondary font-semibold">
                  DIGITAL SANSAD · RAJYA SABHA
                </span>
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  MP #{selectedRajyaSabhaMpsno}
                </span>
                {s?.currentMinister && (
                  <span className="px-1.5 py-0.5 rounded bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-semibold">
                    Union Minister
                  </span>
                )}
              </div>
              <h2
                id="rs-mp-modal-title"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate mt-0.5"
              >
                {s ? `${s.initial ? `${s.initial} ` : ''}${s.name}` : 'Loading Rajya Sabha Record...'}
              </h2>
              {s && (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {s.state} · {s.party} ({s.partyCode})
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedRajyaSabhaMpsno(null)}
            className="neu-btn p-2 text-light-on-surface dark:text-dark-on-surface shrink-0"
            aria-label="Close Rajya Sabha MP dialog"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'profile', label: 'Profile & Tenure', icon: 'badge' },
              { id: 'positions', label: `Positions Held (${detail?.positionsHeld.length ?? 0})`, icon: 'account_tree' },
              { id: 'parliament', label: 'Debates & Questions', icon: 'forum' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-label text-label-sm transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {t.icon}
              </span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="py-12 text-center font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Fetching Rajya Sabha member record (MP #{selectedRajyaSabhaMpsno})...
            </div>
          ) : error || !detail || !s ? (
            <div className="p-6 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-center">
              <p className="font-body text-body-md text-light-error dark:text-dark-error">
                {error || 'Record not found'}
              </p>
            </div>
          ) : tab === 'profile' ? (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5 text-body-sm">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    REPRESENTATION &amp; TERM
                  </div>
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">State / Quota: </span>
                    <span className="font-semibold">{s.state}</span>
                  </div>
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Political Party: </span>
                    <span className="font-semibold text-light-primary dark:text-dark-primary">
                      {s.party} ({s.partyCode})
                    </span>
                  </div>
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Current Term: </span>
                    <span className="font-mono text-mono-sm tabular-nums">{valOrNA(s.term)}</span>
                  </div>
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Term Expiration: </span>
                    <span className="font-mono text-mono-sm tabular-nums">{valOrNA(s.expirationDate)}</span>
                  </div>
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Total RS Terms: </span>
                    <span className="font-mono text-mono-sm tabular-nums">{s.termCount ?? 'Not Available'}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5 text-body-sm">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    OFFICIAL CONTACT &amp; ATTRIBUTION
                  </div>
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Official Email: </span>
                    <span className="font-mono text-mono-sm break-all">{valOrNA(s.email)}</span>
                  </div>
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Delhi Phone: </span>
                    <span className="font-mono text-mono-sm tabular-nums">{valOrNA(s.localPhone)}</span>
                  </div>
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">State Phone: </span>
                    <span className="font-mono text-mono-sm tabular-nums">{valOrNA(s.permanentPhone)}</span>
                  </div>
                  <div>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Date of Birth / Age: </span>
                    <span className="font-mono text-mono-sm tabular-nums">
                      {valOrNA(s.dob)} {s.age ? `(${s.age} yrs)` : ''}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-light-outline dark:text-dark-outline truncate" title={s.originalPhotoUrl ?? ''}>
                    Photo Source: {s.originalPhotoUrl ?? 'Not Available'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    DELHI OFFICIAL RESIDENCE
                  </div>
                  <p className="mt-1 font-body text-body-sm">{valOrNA(s.localAddress)}</p>
                </div>
                <div className="p-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    PERMANENT STATE ADDRESS
                  </div>
                  <p className="mt-1 font-body text-body-sm">{valOrNA(s.permanentAddress)}</p>
                </div>
              </div>

              {leaderNews.length > 0 && (
                <div className="neu-card-sm p-3.5 flex flex-col gap-2.5">
                  <div className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                    LIVE NEWS &amp; PUBLIC DISPATCHES
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {leaderNews.map((news) => (
                      <a
                        key={news.id}
                        href={news.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="neu-inset p-2.5 flex items-start gap-2.5 hover:ring-1 hover:ring-light-primary/40 transition-all"
                      >
                        <NewsThumbnail
                          imageUrl={news.imageUrl}
                          sourceName={news.sourceName}
                          attribution={news.imageAttribution}
                          category={news.category}
                          aspect="compact"
                          className="!w-20 !h-14 !rounded-md"
                        />
                        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            <span className="truncate font-semibold text-light-primary dark:text-dark-primary">
                              {news.sourceName}
                            </span>
                            <span className="shrink-0 tabular-nums">{news.relativeTime}</span>
                          </div>
                          <div className="font-body text-body-sm font-medium line-clamp-2">
                            {news.title}
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                {s.state && s.state !== 'Nominated' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRajyaSabhaMpsno(null);
                      navigateToMapEntity({ layer: 'states' });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
                  >
                    <span className="material-symbols-outlined text-[16px]">map</span>
                    <span>View States on Map</span>
                  </button>
                )}
                <a
                  href={s.officialProfileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="neu-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-label text-label-md text-light-primary dark:text-dark-primary"
                >
                  Open Digital Sansad RS Biography ↗
                </a>
              </div>
            </div>
          ) : tab === 'positions' ? (
            detail.positionsHeld.length === 0 ? (
              <div className="p-6 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Committee &amp; Parliamentary Positions table is published directly on Digital Sansad&apos;s biography page for this member.
              </div>
            ) : (
              <div className="border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <th className="px-3.5 py-2.5 w-44">Period</th>
                      <th className="px-3.5 py-2.5">Committee / Constitutional Position</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                    {detail.positionsHeld.map((p, idx) => (
                      <tr key={`${p.period}-${idx}`}>
                        <td className="px-3.5 py-2.5 font-mono text-mono-sm text-light-primary dark:text-dark-primary align-top">
                          {p.period || 'Not Available'}
                        </td>
                        <td className="px-3.5 py-2.5">{p.position}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <div className="p-4 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
              <div className="font-label text-label-md">Official Rajya Sabha Parliamentary Proceedings</div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Direct session-level debate transcripts, Special Mentions, and Starred/Unstarred Questions are indexed on Digital Sansad.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={detail.officialDebatesUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
                >
                  Search RS Debates ↗
                </a>
                <a
                  href={detail.officialQuestionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-primary dark:text-dark-primary"
                >
                  Search RS Questions ↗
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
