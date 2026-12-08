import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type { CivicNewsItem, SansadMemberDetail } from '../../types/domain';
import { AskAIButton } from '../common/AskAIButton';
import { OfficialPhoto } from '../common/OfficialPhoto';
import { NewsThumbnail } from '../news/NewsThumbnail';

type SansadTab = 'profile' | 'otherDetails' | 'attendance' | 'dashboard' | 'debates';

const TABS: { id: SansadTab; label: string; icon: string }[] = [
  { id: 'profile', label: 'Profile', icon: 'badge' },
  { id: 'otherDetails', label: 'Other Details', icon: 'person_book' },
  { id: 'attendance', label: 'Attendance', icon: 'event_available' },
  { id: 'dashboard', label: 'Dashboard', icon: 'analytics' },
  { id: 'debates', label: 'Debates', icon: 'forum' },
];

export function SansadMemberModal() {
  const {
    selectedSansadMpsno,
    setSelectedSansadMpsno,
    navigateToMapEntity,
    setActiveModule,
  } = useAppStore();

  const [detail, setDetail] = useState<SansadMemberDetail | null>(null);
  const [leaderNews, setLeaderNews] = useState<CivicNewsItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SansadTab>('profile');

  useEffect(() => {
    if (!selectedSansadMpsno) {
      setDetail(null);
      setLeaderNews([]);
      return;
    }
    setLoading(true);
    setError(null);
    setActiveTab('profile');

    api
      .getSansadMemberDetail(selectedSansadMpsno)
      .then((res) => {
        setDetail(res.data);
        api
          .getRepresentativeNews(res.data.profile.fullName)
          .then((n) => setLeaderNews(n.data.items.slice(0, 4)))
          .catch(() => setLeaderNews([]));
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load Digital Sansad record');
        setDetail(null);
      })
      .finally(() => setLoading(false));
  }, [selectedSansadMpsno]);

  useEffect(() => {
    if (!selectedSansadMpsno) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedSansadMpsno(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSansadMpsno, setSelectedSansadMpsno]);

  if (!selectedSansadMpsno) return null;

  const valOrNA = (v: string | null | undefined) => (v && v.trim() ? v : 'Not Available');

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={() => setSelectedSansadMpsno(null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sansad-mp-modal-title"
        className="neu-modal max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-5 py-4 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <OfficialPhoto
              src={detail?.profile.photoUrl}
              alt={detail?.profile.fullName ?? `MP #${selectedSansadMpsno}`}
              name={detail?.profile.fullName ?? `MP ${selectedSansadMpsno}`}
              attribution={detail?.profile.photoAttribution}
              sizeClass="w-16 h-20"
              roundedClass="rounded-md"
            />

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm">
                <span className="text-light-secondary dark:text-dark-secondary font-semibold">
                  DIGITAL SANSAD · 18TH LOK SABHA
                </span>
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  MP #{selectedSansadMpsno}
                </span>
                {detail?.profile.categoryCode && (
                  <span className="px-1.5 py-0.5 rounded-sm bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary">
                    {detail.profile.categoryCode}
                  </span>
                )}
              </div>
              <h2
                id="sansad-mp-modal-title"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate mt-0.5"
              >
                {detail ? `${detail.profile.initial ? `${detail.profile.initial} ` : ''}${detail.profile.fullName}` : 'Loading Member Profile...'}
              </h2>
              {detail && (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {detail.profile.constituency} ({detail.profile.stateName}) · {detail.profile.partyFname} ({detail.profile.partySname})
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {detail && (
              <AskAIButton
                label="Research MP"
                prompt={`Compile a verified profile of ${detail.profile.fullName} (${detail.profile.constituency}, ${detail.profile.stateName}, ${detail.profile.partySname}) including delimitation context and recent civic news.`}
                context={{
                  activeModule: 'representatives',
                  sansadMpsno: detail.profile.mpsno,
                  constituencyName: detail.profile.constituency,
                }}
              />
            )}
            <button
              type="button"
              onClick={() => setSelectedSansadMpsno(null)}
              className="neu-btn p-2 text-light-on-surface dark:text-dark-on-surface shrink-0"
              aria-label="Close MP profile dialog"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>

        {/* 5-Tab Bar */}
        <div
          role="tablist"
          aria-label="Digital Sansad Member Detail Sections"
          className="px-5 py-2.5 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-1.5 overflow-x-auto bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest dark:bg-dark-surface-container-low"
        >
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-label text-label-sm transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {t.icon}
                </span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="py-12 text-center font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Fetching live Digital Sansad record (MP #{selectedSansadMpsno})...
            </div>
          ) : error || !detail ? (
            <div className="p-6 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-center">
              <p className="font-body text-body-md text-light-error dark:text-dark-error">
                {error || 'Record not found'}
              </p>
            </div>
          ) : activeTab === 'profile' ? (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    CONSTITUENCY &amp; PARTY
                  </div>
                  <div className="mt-2 flex flex-col gap-1.5 text-body-sm">
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Constituency: </span>
                      <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                        {detail.profile.constituency}
                      </span>
                    </div>
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">State / UT: </span>
                      <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
                        {detail.profile.stateName} ({detail.profile.stateCode})
                      </span>
                    </div>
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Party: </span>
                      <span className="font-semibold text-light-primary dark:text-dark-primary">
                        {detail.profile.partyFname} ({detail.profile.partySname})
                      </span>
                    </div>
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Terms Served: </span>
                      <span>{valOrNA(detail.profile.loksabhaExpr)}</span>
                    </div>
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Ministerial Role: </span>
                      <span>{valOrNA(detail.profile.councilMinSts)}</span>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    CONTACT &amp; PERSONAL BASELINE
                  </div>
                  <div className="mt-2 flex flex-col gap-1.5 text-body-sm">
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Official Email: </span>
                      <span className="font-mono text-mono-sm break-all">
                        {detail.profile.email.length > 0 ? detail.profile.email.join(', ') : 'Not Available'}
                      </span>
                    </div>
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Delhi Phone: </span>
                      <span className="font-mono text-mono-sm tabular-nums">{valOrNA(detail.profile.delhiPhone)}</span>
                    </div>
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Constituency Phone: </span>
                      <span className="font-mono text-mono-sm tabular-nums">{valOrNA(detail.profile.personalPhone)}</span>
                    </div>
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Date of Birth: </span>
                      <span className="font-mono text-mono-sm tabular-nums">{valOrNA(detail.profile.dateOfBirth)}</span>
                    </div>
                    <div>
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Marital Status: </span>
                      <span>{valOrNA(detail.profile.maritalStatus)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    PRESENT / DELHI ADDRESS
                  </div>
                  <p className="mt-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                    {valOrNA(detail.profile.presentAddress)}
                    {detail.profile.presentPin ? ` · PIN ${detail.profile.presentPin}` : ''}
                  </p>
                </div>
                <div className="p-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    PERMANENT / CONSTITUENCY ADDRESS
                  </div>
                  <p className="mt-1.5 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                    {valOrNA(detail.profile.permanentAddress)}
                    {detail.profile.permanentPin ? ` · PIN ${detail.profile.permanentPin}` : ''}
                  </p>
                </div>
              </div>

              {/* Social Handles & Live News Dispatches */}
              <div className="neu-card-sm p-3.5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                    OFFICIAL SOCIAL CHANNELS &amp; LIVE LEADER NEWS
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    {detail.profile.socials.twitter && (
                      <a
                        href={detail.profile.socials.twitter}
                        target="_blank"
                        rel="noreferrer"
                        className="neu-btn px-2.5 py-1 text-light-on-surface dark:text-dark-on-surface hover:text-light-primary"
                      >
                        𝕏 Profile ↗
                      </a>
                    )}
                    {detail.profile.socials.instagram && (
                      <a
                        href={detail.profile.socials.instagram}
                        target="_blank"
                        rel="noreferrer"
                        className="neu-btn px-2.5 py-1 text-light-secondary dark:text-dark-secondary"
                      >
                        Instagram ↗
                      </a>
                    )}
                    {detail.profile.socials.facebook && (
                      <a
                        href={detail.profile.socials.facebook}
                        target="_blank"
                        rel="noreferrer"
                        className="neu-btn px-2.5 py-1 text-light-primary dark:text-dark-primary"
                      >
                        Facebook ↗
                      </a>
                    )}
                    {!detail.profile.socials.twitter &&
                      !detail.profile.socials.instagram &&
                      !detail.profile.socials.facebook && (
                        <span className="text-light-outline dark:text-dark-outline">
                          Social handles not published on Digital Sansad
                        </span>
                      )}
                  </div>
                </div>

                {leaderNews.length > 0 && (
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
                          <div className="font-body text-body-sm font-medium text-light-on-surface dark:text-dark-on-surface line-clamp-2">
                            {news.title}
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSansadMpsno(null);
                    navigateToMapEntity({
                      constituencyName: detail.profile.constituency,
                      layer: 'lok_sabha',
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm font-label text-label-md hover:opacity-90"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    map
                  </span>
                  <span>Locate {detail.profile.constituency} on OSM Map</span>
                </button>
                <a
                  href={detail.profile.sansadPortalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="neu-btn inline-flex items-center gap-1.5 px-3.5 py-2 font-label text-label-md text-light-primary dark:text-dark-primary"
                >
                  Open Digital Sansad Biography ↗
                </a>
              </div>
            </div>
          ) : activeTab === 'otherDetails' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-body-sm">
              {[
                { label: 'Qualification', value: detail.otherDetails.qualificationName },
                { label: 'Educational Institutions', value: detail.otherDetails.education },
                { label: 'Primary Profession', value: detail.otherDetails.mainProfession },
                { label: 'Other Profession', value: detail.otherDetails.otherProfession },
                { label: 'Birthplace', value: detail.otherDetails.birthPlace },
                { label: 'Parents', value: [detail.otherDetails.fatherName, detail.otherDetails.motherName].filter(Boolean).join(' / ') || null },
                { label: 'Spouse & Children', value: [detail.otherDetails.spouseName, detail.otherDetails.sons ? `Sons: ${detail.otherDetails.sons}` : null, detail.otherDetails.daughters ? `Daughters: ${detail.otherDetails.daughters}` : null].filter(Boolean).join(' · ') || null },
                { label: 'Books & Literary Works', value: [detail.otherDetails.booksPublished, detail.otherDetails.literary].filter(Boolean).join(' · ') || null },
                { label: 'Social & Cultural Activities', value: detail.otherDetails.socialActivities },
                { label: 'Special Interests & Hobbies', value: [detail.otherDetails.interests, detail.otherDetails.hobbies].filter(Boolean).join(' · ') || null },
                { label: 'Sports & Clubs', value: detail.otherDetails.sports },
                { label: 'Countries Visited', value: detail.otherDetails.countriesVisited },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-3 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.label.toUpperCase()}
                  </div>
                  <div className="mt-1 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                    {valOrNA(item.value)}
                  </div>
                </div>
              ))}
            </div>
          ) : activeTab === 'attendance' ? (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    HOUSE SESSION STATUS
                  </div>
                  <div className="font-headline text-headline-sm text-success dark:text-dark-primary mt-1">
                    {detail.attendance.sittingStatus}
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    PARLIAMENTARY HOUSE
                  </div>
                  <div className="font-mono text-headline-sm text-light-on-surface dark:text-dark-on-surface mt-1 tabular-nums">
                    {detail.attendance.loksabha}th Lok Sabha
                  </div>
                </div>
                <div className="p-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    TERMS RECORDED
                  </div>
                  <div className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface mt-1">
                    {valOrNA(detail.attendance.termsServed)}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
                <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Official Parliamentary Attendance Register
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {detail.attendance.note}
                </p>
                <a
                  href={detail.attendance.officialAttendanceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90"
                >
                  Verify Session Attendance on Digital Sansad ↗
                </a>
              </div>
            </div>
          ) : activeTab === 'dashboard' ? (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    REPRESENTATION PROFILE
                  </div>
                  <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface mt-1">
                    {detail.dashboard.constituency} · {detail.dashboard.stateName}
                  </div>
                  <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                    {detail.dashboard.partyName} ({detail.dashboard.partyCode}) · {detail.dashboard.ministerialStatus}
                  </div>
                </div>

                <div className="p-4 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                  <div className="font-label text-label-sm text-light-secondary dark:text-dark-secondary">
                    DELIMITATION CONTEXT ({detail.dashboard.stateName.toUpperCase()})
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <div>
                      <div className="font-mono text-headline-sm text-light-primary dark:text-dark-primary tabular-nums">
                        {detail.dashboard.delimitationContext.stateCurrentSeats ?? 'N/A'}
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Current Seats
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-headline-sm text-light-secondary dark:text-dark-secondary tabular-nums">
                        {detail.dashboard.delimitationContext.stateProposedSeats ?? 'N/A'}
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Bill 2026 (824)
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {detail.dashboard.delimitationContext.statePopPerRep
                          ? `${(detail.dashboard.delimitationContext.statePopPerRep / 100000).toFixed(1)}L`
                          : 'N/A'}
                      </div>
                      <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Pop / Seat
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-3">
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xl">
                  {detail.dashboard.delimitationContext.note}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSansadMpsno(null);
                    setActiveModule('delimitation');
                  }}
                  className="px-3.5 py-2 rounded-md bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-md hover:opacity-90 whitespace-nowrap"
                >
                  Open Delimitation Simulator →
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3">
                <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Lok Sabha Debates &amp; Parliamentary Questions Archive
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {detail.debates.note}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={detail.debates.officialDebatesUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90"
                  >
                    Search Speeches &amp; Debates ↗
                  </a>
                  <a
                    href={detail.debates.officialQuestionsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-primary dark:text-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                  >
                    Search Starred / Unstarred Questions ↗
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
