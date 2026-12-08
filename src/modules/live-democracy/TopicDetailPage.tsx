import { useEffect, useState } from 'react';
import { NewsThumbnail } from '../../components/news/NewsThumbnail';
import { api } from '../../services/api';
import { useAppStore } from '../../store/useAppStore';
import type { ParliamentBillRecord, TrendingTopicRecord } from '../../types/domain';

export function TopicDetailPage() {
  const {
    selectedTopicId,
    navigateToElection,
    navigateToMapEntity,
    openLiveDemocracy,
    openSansadMember,
  } = useAppStore();

  const topicId = selectedTopicId || 'topic-winter-session-2026';
  const [topic, setTopic] = useState<TrendingTopicRecord | null>(null);
  const [relatedBills, setRelatedBills] = useState<ParliamentBillRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getTopicDetail(topicId)
      .then((res) => {
        if (cancelled) return;
        setTopic(res.data.topic);
        setRelatedBills(res.data.relatedBills);
      })
      .catch(() => {
        if (!cancelled) setTopic(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [topicId]);

  if (loading) {
    return (
      <div className="flex flex-col gap-5">
        <div className="neu-card p-6 h-44 animate-pulse" />
        <div className="neu-card p-6 h-64 animate-pulse" />
      </div>
    );
  }

  if (!topic) {
    return (
      <div className="neu-card p-8 text-center flex flex-col items-center gap-3">
        <span className="material-symbols-outlined text-[32px] text-light-secondary dark:text-dark-secondary">
          topic
        </span>
        <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
          Topic cluster unavailable
        </h2>
        <button
          type="button"
          onClick={() => openLiveDemocracy('topics')}
          className="neu-btn px-4 py-2 font-label text-label-md text-light-primary dark:text-dark-primary"
        >
          Browse All Trending Topics
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Neutral Topic Header & Why It Matters */}
      <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-light-secondary dark:text-dark-secondary font-semibold">
            <span>{topic.category.toUpperCase()}</span>
            <span>·</span>
            <span className="tabular-nums">Trend Score {topic.trendScore}/100</span>
            <span>·</span>
            <span className="tabular-nums">{topic.independentSourceCount} Sources</span>
            <span>·</span>
            <span>{topic.recencyLabel}</span>
          </div>
          <button
            type="button"
            onClick={() => openLiveDemocracy('topics')}
            className="neu-btn px-3.5 py-1.5 font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0"
          >
            All Trending Topics →
          </button>
        </div>

        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
          {topic.title}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-4xl">
          {topic.neutralSummary}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="neu-inset p-4">
            <div className="font-mono text-[11px] uppercase text-light-primary dark:text-dark-primary font-semibold mb-1">
              Why It Matters
            </div>
            <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              {topic.whyItMatters}
            </p>
          </div>
          <div className="neu-inset p-4">
            <div className="font-mono text-[11px] uppercase text-light-secondary dark:text-dark-secondary font-semibold mb-1">
              Geographic &amp; Federal Scope
            </div>
            <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface mb-2">
              {topic.crossStateImportance}
            </p>
            <div className="flex flex-wrap gap-2">
              {topic.relatedStateIds.map((stId) => (
                <button
                  key={stId}
                  type="button"
                  onClick={() => navigateToMapEntity({ stateId: stId, layer: 'states' })}
                  className="font-mono text-[11px] text-light-primary dark:text-dark-primary hover:underline uppercase"
                >
                  {stId.replace('in-', '').toUpperCase()} Map ↗
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Balanced Perspectives: Official vs Opposition */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="neu-card p-5 flex flex-col gap-2">
          <div className="font-mono text-[11px] uppercase text-emerald-700 dark:text-emerald-400 font-semibold">
            Union / Official Authority Position
          </div>
          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
            {topic.governmentPosition}
          </p>
        </div>
        <div className="neu-card p-5 flex flex-col gap-2">
          <div className="font-mono text-[11px] uppercase text-light-secondary dark:text-dark-secondary font-semibold">
            Opposition &amp; State Perspectives
          </div>
          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
            {topic.oppositionPosition}
          </p>
        </div>
      </section>

      {/* Official Announcements & Related Bills */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 neu-card p-5 flex flex-col gap-3">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Official Notifications &amp; Bulletins
          </h2>
          {topic.officialAnnouncements.map((ann, idx) => (
            <a
              key={idx}
              href={ann.url}
              target="_blank"
              rel="noreferrer"
              className="neu-card-interactive p-3.5 flex items-start justify-between gap-3"
            >
              <div>
                <div className="font-mono text-[11px] text-light-primary dark:text-dark-primary font-semibold">
                  {ann.authority} · {ann.date}
                </div>
                <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface mt-0.5">
                  {ann.title}
                </div>
              </div>
              <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary shrink-0">↗</span>
            </a>
          ))}

          {relatedBills.length > 0 && (
            <>
              <h3 className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface mt-2">
                Linked Parliamentary Bills (PRS Track)
              </h3>
              {relatedBills.map((bill) => (
                <a
                  key={bill.id}
                  href={bill.officialPdfOrPageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="neu-inset p-3 flex items-center justify-between gap-3 hover:opacity-90"
                >
                  <div>
                    <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      {bill.title}
                    </div>
                    <div className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {bill.ministry} · {bill.status}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-light-primary dark:text-dark-primary shrink-0">PRS ↗</span>
                </a>
              ))}
            </>
          )}
        </section>

        {/* Timeline & Historical Context */}
        <section className="lg:col-span-6 neu-card p-5 flex flex-col gap-3">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Chronological Timeline &amp; Historical Precedent
          </h2>
          <div className="flex flex-col gap-2.5">
            {topic.timeline.map((ev, idx) => (
              <div key={idx} className="neu-inset p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] text-light-primary dark:text-dark-primary font-semibold tabular-nums">
                    {ev.date} · {ev.type}
                  </div>
                  <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    {ev.headline}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {topic.historicalContext.length > 0 && (
            <div className="mt-2 flex flex-col gap-2">
              <div className="font-mono text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant font-semibold">
                Historical Context
              </div>
              {topic.historicalContext.map((h, i) => (
                <div key={i} className="neu-card-sm p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      {h.year}: {h.title}
                    </div>
                    <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {h.detail}
                    </div>
                  </div>
                  {h.linkedElectionId && (
                    <button
                      type="button"
                      onClick={() => navigateToElection(h.linkedElectionId!)}
                      className="font-mono text-[11px] text-light-primary dark:text-dark-primary hover:underline shrink-0"
                    >
                      Inspect →
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Attributed Reactions */}
      {topic.reactions.length > 0 && (
        <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              Attributed Statements &amp; Party Reactions
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Every position is explicitly classified as Official Position, Parliamentary Record, or News Report of Reaction.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {topic.reactions.map((r) => (
              <div key={r.id} className="neu-inset p-4 flex flex-col justify-between gap-3">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
                    <span className="text-light-primary dark:text-dark-primary font-semibold">
                      {r.statementType}
                    </span>
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
                <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>{r.publishedAt}</span>
                  <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="text-light-secondary dark:text-dark-secondary hover:underline">
                    {r.sourceName} ↗
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Clustered Live News Articles with Thumbnails */}
      <section className="neu-card p-5 md:p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Related Dispatches Across Verified News Desks ({topic.articles.length})
          </h2>
          <div className="flex flex-wrap gap-3 font-mono text-[11px]">
            {topic.sources.map((s, i) => (
              <a key={i} href={s.url} target="_blank" rel="noreferrer" className="text-light-primary dark:text-dark-primary hover:underline">
                {s.name} ↗
              </a>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {topic.articles.map((art) => (
            <a
              key={art.id}
              href={art.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="neu-card-interactive p-3.5 flex flex-col justify-between gap-2.5 group"
            >
              <div className="flex flex-col gap-2">
                <NewsThumbnail
                  imageUrl={art.imageUrl}
                  sourceName={art.sourceName}
                  category={art.category}
                  attribution={art.imageAttribution}
                  aspect="card"
                />
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="font-semibold text-light-primary dark:text-dark-primary truncate">
                    {art.sourceName}
                  </span>
                  <span className="shrink-0 tabular-nums">{art.relativeTime}</span>
                </div>
                <h3 className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface line-clamp-2 group-hover:text-light-primary dark:group-hover:text-dark-primary">
                  {art.title}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                  {art.summary}
                </p>
              </div>
              <div className="font-mono text-[10px] text-light-secondary dark:text-dark-secondary font-semibold">
                Read Original Dispatch ↗
              </div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
