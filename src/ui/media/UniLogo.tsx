import type { ReactNode } from 'react';
import { uniLogoUrl } from '../../data/uniLogos';

interface UniLogoProps {
  /** University name exactly as in the data. Renders nothing when the logo pack has no emblem for it. */
  name: string | null | undefined;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Shown instead when the logo pack has no emblem for the university. */
  fallback?: ReactNode;
  /** In a list: keep the square's space (with a faint building) when there is no emblem, so the names stay lined up. */
  reserveSpace?: boolean;
}

/** A university's emblem in a small square, shown beside its name (so it is decorative for screen readers). */
export function UniLogo({ name, size = 'md', className, fallback = null, reserveSpace = false }: UniLogoProps) {
  const url = uniLogoUrl(name);
  if (!url) {
    if (!reserveSpace) return <>{fallback}</>;
    return (
      <span className={`uni-logo uni-logo--${size} uni-logo--empty${className ? ` ${className}` : ''}`} aria-hidden="true">
        🏛️
      </span>
    );
  }
  return (
    <span className={`uni-logo uni-logo--${size}${className ? ` ${className}` : ''}`} aria-hidden="true">
      <img src={url} alt="" loading="lazy" decoding="async" draggable={false} />
    </span>
  );
}
