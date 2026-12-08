import type { AICitation } from '../types/ai';

function getSafeHref(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

const SOURCE_TYPE_LABEL: Record<AICitation['sourceType'], string> = {
  official: 'Verified Official',
  historical: 'Historical Record',
  news: 'Verified News Wire',
  estimate: 'Statistical Estimate',
  analysis: 'Analytical Computation',
};

export function SourceCitation({ citations }: { citations: AICitation[] }) {
  if (!citations || citations.length === 0) {
    return (
      <div className="neu-inset px-3.5 py-2.5 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        No external source citations were attached to this response.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="font-mono text-mono-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Grounded Citations ({citations.length})
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {citations.map((cit, idx) => {
          const safeHref = getSafeHref(cit.url);
          return (
            <div
              key={`${cit.title}-${idx}`}
              className="neu-inset px-3.5 py-2.5 flex flex-col justify-between gap-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface leading-snug">
                  {cit.title}
                </div>
                {safeHref && (
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Source</span>
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      open_in_new
                    </span>
                  </a>
                )}
              </div>
              <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex flex-wrap items-center gap-1.5">
                <span>{cit.publisher}</span>
                <span aria-hidden="true">·</span>
                <span>{SOURCE_TYPE_LABEL[cit.sourceType] ?? cit.sourceType}</span>
                {cit.publishedAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{cit.publishedAt.slice(0, 10)}</span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
