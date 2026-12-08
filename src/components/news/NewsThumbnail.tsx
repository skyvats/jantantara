import { useState } from 'react';

interface NewsThumbnailProps {
  imageUrl?: string | null;
  sourceName: string;
  category?: string;
  attribution?: string | null;
  aspect?: 'lead' | 'card' | 'compact';
  className?: string;
}

const CATEGORY_VISUALS: Record<string, { icon: string; tone: string; label: string }> = {
  'eci-sir': {
    icon: 'how_to_vote',
    tone: 'from-light-primary/20 via-light-surface-container-high to-light-secondary/15 dark:from-dark-primary/25 dark:via-dark-surface-container-high dark:to-dark-secondary/20',
    label: 'Electoral Roll & ECI',
  },
  parliament: {
    icon: 'account_balance',
    tone: 'from-light-primary/25 via-light-surface-container-high to-emerald-600/15 dark:from-dark-primary/25 dark:via-dark-surface-container-high dark:to-emerald-500/20',
    label: 'Parliament of India',
  },
  elections: {
    icon: 'ballot',
    tone: 'from-amber-600/20 via-light-surface-container-high to-light-primary/15 dark:from-amber-500/20 dark:via-dark-surface-container-high dark:to-dark-primary/20',
    label: 'Election Dispatch',
  },
  judiciary: {
    icon: 'gavel',
    tone: 'from-slate-600/20 via-light-surface-container-high to-light-primary/20 dark:from-slate-500/25 dark:via-dark-surface-container-high dark:to-dark-primary/20',
    label: 'Constitutional Bench',
  },
  state: {
    icon: 'location_city',
    tone: 'from-teal-700/20 via-light-surface-container-high to-amber-600/15 dark:from-teal-500/20 dark:via-dark-surface-container-high dark:to-amber-500/15',
    label: 'State Legislature',
  },
  leaders: {
    icon: 'record_voice_over',
    tone: 'from-light-secondary/20 via-light-surface-container-high to-light-primary/15 dark:from-dark-secondary/20 dark:via-dark-surface-container-high dark:to-dark-primary/15',
    label: 'Public Discourse',
  },
  policy: {
    icon: 'policy',
    tone: 'from-emerald-700/20 via-light-surface-container-high to-light-primary/15 dark:from-emerald-500/20 dark:via-dark-surface-container-high dark:to-dark-primary/15',
    label: 'Union Governance',
  },
};

export function NewsThumbnail({
  imageUrl,
  sourceName,
  category = 'policy',
  attribution,
  aspect = 'card',
  className = '',
}: NewsThumbnailProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const visual = CATEGORY_VISUALS[category] ?? CATEGORY_VISUALS.policy;

  const sizeClass =
    aspect === 'lead'
      ? 'w-full h-56 md:h-72 rounded-2xl'
      : aspect === 'compact'
      ? 'w-24 h-20 rounded-xl shrink-0'
      : 'w-full h-40 rounded-xl';

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-light-surface-container dark:bg-dark-surface-container ${sizeClass} ${className}`}>
        <img
          src={imageUrl}
          alt={attribution || `${sourceName} article thumbnail`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        {aspect !== 'compact' && (
          <div className="absolute inset-x-0 bottom-0 px-2.5 py-1 bg-gradient-to-t from-black/70 via-black/30 to-transparent text-[10px] font-mono text-white/90 truncate">
            {attribution || sourceName}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${visual.tone} flex flex-col justify-between p-3 border border-light-outline-variant/30 dark:border-dark-outline-variant/30 ${sizeClass} ${className}`}
      aria-label={`${sourceName} editorial frame`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-dark-primary" aria-hidden="true">
          {visual.icon}
        </span>
        {aspect !== 'compact' && (
          <span className="font-mono text-[10px] uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
            {visual.label}
          </span>
        )}
      </div>
      {aspect !== 'compact' && (
        <div className="flex items-end justify-between gap-2">
          <span className="font-headline text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
            {sourceName}
          </span>
          <span className="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
            RSS Wire
          </span>
        </div>
      )}
    </div>
  );
}
