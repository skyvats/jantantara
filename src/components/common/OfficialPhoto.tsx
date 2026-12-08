import { useState } from 'react';

interface OfficialPhotoProps {
  src: string | null | undefined;
  alt: string;
  name: string;
  attribution?: string | null;
  sizeClass?: string;
  roundedClass?: string;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^(Shri|Smt\.?|Dr\.?|Prof\.?|Adv\.?|Km\.?)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'MP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function OfficialPhoto({
  src,
  alt,
  name,
  attribution,
  sizeClass = 'w-14 h-16',
  roundedClass = 'rounded-md',
}: OfficialPhotoProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const initials = getInitials(name);

  if (!src || failed) {
    return (
      <div
        title={attribution ? `Photo source: ${attribution} (Portrait unavailable)` : `${name} — Official portrait unavailable`}
        aria-label={alt}
        className={`${sizeClass} ${roundedClass} relative overflow-hidden shrink-0 bg-gradient-to-br from-light-primary/15 via-light-surface-container to-light-secondary/15 dark:from-dark-primary/20 dark:via-dark-surface-container dark:to-dark-secondary/15 border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center justify-center select-none`}
      >
        <span className="font-display font-semibold text-sm tracking-tight text-light-primary dark:text-dark-primary">
          {initials}
        </span>
        <span className="font-mono text-[9px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-75">
          Official
        </span>
      </div>
    );
  }

  return (
    <div
      title={attribution ? `Official photo · ${attribution}` : alt}
      className={`${sizeClass} ${roundedClass} relative overflow-hidden shrink-0 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant`}
    >
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-light-surface-container-high dark:bg-dark-surface-container-high animate-pulse"
        />
      )}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover object-top transition-opacity duration-200 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
