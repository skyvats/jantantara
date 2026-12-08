import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import { NewsThumbnail } from './NewsThumbnail';
import type {
  CivicNewsItem,
  NewsFeedCategory,
  OfficialSocialChannel,
} from '../../types/domain';

interface CivicPulseFeedProps {
  initialCategory?: NewsFeedCategory;
  stateId?: string;
  leaderName?: string;
  constituencyId?: string;
  compact?: boolean;
  title?: string;
  subtitle?: string;
}

const CATEGORY_TABS: { id: NewsFeedCategory; label: string; icon: string }[] = [
  { id: 'all', label: 'All Wire', icon: 'bolt' },
  { id: 'elections', label: 'Elections', icon: 'ballot' },
  { id: 'parliament', label: 'Parliament', icon: 'account_balance' },
  { id: 'eci-sir', label: 'ECI & SIR Roll', icon: 'verified_user' },
  { id: 'state', label: 'States', icon: 'location_on' },
  { id: 'judiciary', label: 'Judiciary', icon: 'gavel' },
  { id: 'leaders', label: 'Leaders', icon: 'record_voice_over' },
  { id: 'policy', label: 'Policy', icon: 'policy' },
];

export function CivicPulseFeed({
  initialCategory = 'all',
  stateId,
  leaderName,
  constituencyId,
  compact = false,
  title = 'Live Civic, ECI & Leader Pulse',
  subtitle = 'Live publisher dispatches with verified thumbnails across Election Commission, SIR, Parliament & sitting representatives.',
}: CivicPulseFeedProps) {
  const { setActiveModule, setEcSubView, openLiveDemocracy } = useAppStore();
  const [category, setCategory] = useState<NewsFeedCategory>(initialCategory);
  const [customQuery, setCustomQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [items, setItems] = useState<CivicNewsItem[]>([]);
  const [socials, setSocials] = useState<OfficialSocialChannel[]>([]);
  const [sourceTag, setSourceTag] = useState<'live-rss' | 'cached-rss' | 'unavailable'>('live-rss');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const request = leaderName
      ? api.getRepresentativeNews(leaderName, stateId && stateId !== 'ALL' ? stateId : undefined)
      : constituencyId
      ? api.getConstituencyNews(constituencyId, stateId && stateId !== 'ALL' ? stateId : undefined)
      : api.getLatestNews({
          category,
          stateId: stateId && stateId !== 'ALL' ? stateId : undefined,
          q: submittedQuery || undefined,
          limit: compact ? 6 : 9,
        });

    request
      .then((res) => {
        if (cancelled) return;
        setItems(res.data.items);
        setSocials(res.data.socials);
        setSourceTag(res.data.source);
      })
      .catch(() => {
        if (!cancelled) {
          setItems([]);
          setSourceTag('unavailable');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category, stateId, leaderName, constituencyId, submittedQuery, compact]);

  return (
    <section className="neu-card p-5 md:p-6 flex flex-col gap-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
            <span>{sourceTag === 'live-rss' ? 'Live Publisher & RSS Wire · India' : 'Civic News Wire'}</span>
            {leaderName && <span>· {leaderName}</span>}
          </div>
          <h2 className="font-headline text-headline-sm md:text-headline-md text-light-on-surface dark:text-dark-on-surface mt-0.5">
            {title}
          </h2>
          {!compact && (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {subtitle}
            </p>
          )}
        </div>

        {/* Interactive Query */}
        {!leaderName && !constituencyId && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmittedQuery(customQuery.trim());
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="neu-inset flex items-center px-3 py-1.5 gap-2">
              <span className="material-symbols-outlined text-[16px] text-light-outline dark:text-dark-outline" aria-hidden="true">
                search
              </span>
              <input
                type="search"
                value={customQuery}
                onChange={(e) => {
                  setCustomQuery(e.target.value);
                  if (!e.target.value.trim()) setSubmittedQuery('');
                }}
                placeholder="Topic, MP name, SIR..."
                aria-label="Filter civic news feed"
                className="bg-transparent text-body-sm w-36 sm:w-44 focus:outline-none text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline"
              />
            </div>
            <button
              type="submit"
              className="neu-btn px-3 py-1.5 font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
            >
              Fetch Feed
            </button>
          </form>
        )}
      </div>

      {/* Category Filter Buttons (interactive tabs) */}
      {!leaderName && !constituencyId && !compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="neu-inset p-1 inline-flex flex-wrap items-center gap-1">
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id && !submittedQuery;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSubmittedQuery('');
                    setCustomQuery('');
                    setCategory(tab.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-label text-label-sm transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => openLiveDemocracy('news')}
              className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
            >
              Live Democracy Newsroom →
            </button>
            <button
              type="button"
              onClick={() => {
                setEcSubView('sir-tracker');
                setActiveModule('election-commission');
              }}
              className="font-label text-label-md text-light-secondary dark:text-dark-secondary hover:underline whitespace-nowrap"
            >
              SIR &amp; ECI Tracker →
            </button>
          </div>
        </div>
      )}

      {/* Official X & Instagram Verified Handles Strip */}
      {!compact && socials.length > 0 && (
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
            OFFICIAL CHANNELS:
          </span>
          {socials.map((ch) => (
            <div key={ch.id} className="neu-card-sm px-3 py-2 flex items-center gap-3 shrink-0">
              <div className="min-w-0">
                <div className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                  {ch.entityName}
                </div>
                <div className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                  {ch.xHandle || ch.role}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {ch.xUrl && (
                  <a
                    href={ch.xUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${ch.entityName} on X`}
                    className="px-2 py-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container font-mono text-[11px] font-semibold text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary whitespace-nowrap"
                  >
                    𝕏 Post ↗
                  </a>
                )}
                {ch.instagramUrl && (
                  <a
                    href={ch.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${ch.entityName} on Instagram`}
                    className="px-2 py-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container font-mono text-[11px] font-semibold text-light-secondary dark:text-dark-secondary hover:underline whitespace-nowrap"
                  >
                    IG ↗
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Highlights Grid with Thumbnails */}
      {loading ? (
        <div className={`grid gap-4 ${compact ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}`}>
          {Array.from({ length: compact ? 4 : 6 }).map((_, i) => (
            <div key={i} className="neu-inset p-4 h-48 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="neu-inset p-5 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          No live news dispatches matched this filter right now. Try switching topic tabs or opening the official channels above.
        </div>
      ) : (
        <div className={`grid gap-4 ${compact ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}`}>
          {items.map((item) => (
            <a
              key={item.id}
              href={item.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className={`neu-card-interactive p-3.5 flex ${compact ? 'flex-row items-center gap-3' : 'flex-col justify-between gap-3'} group`}
            >
              {compact ? (
                <>
                  <NewsThumbnail
                    imageUrl={item.imageUrl}
                    sourceName={item.sourceName}
                    category={item.category}
                    attribution={item.imageAttribution}
                    aspect="compact"
                  />
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span className="truncate font-semibold text-light-primary dark:text-dark-primary">
                        {item.sourceName}
                      </span>
                      <span className="shrink-0 tabular-nums">{item.relativeTime}</span>
                    </div>
                    <h3 className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface line-clamp-2 group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                      {item.title}
                    </h3>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-col gap-2.5">
                    <NewsThumbnail
                      imageUrl={item.imageUrl}
                      sourceName={item.sourceName}
                      category={item.category}
                      attribution={item.imageAttribution}
                      aspect="card"
                    />
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span className="truncate font-semibold text-light-primary dark:text-dark-primary">
                        {item.articleType || 'News Report'} · {item.sourceName}
                      </span>
                      <span className="shrink-0 tabular-nums">{item.relativeTime}</span>
                    </div>
                    <h3 className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface line-clamp-2 group-hover:text-light-primary dark:group-hover:text-dark-primary transition-colors">
                      {item.title}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                      {item.summary}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span className="truncate">{item.queryTag}</span>
                    <span className="text-light-secondary dark:text-dark-secondary font-semibold shrink-0">
                      Read Dispatch ↗
                    </span>
                  </div>
                </>
              )}
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
