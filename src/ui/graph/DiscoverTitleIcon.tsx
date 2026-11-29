/**
 * The Discover More icon shown beside a pop-up's title, the same mark and colour as the button that opened it (desktop pill and
 * mobile tile): Uni, Course, Life = a building on yellow, Cost Summary = "$" on light red, Save & Compare = a table on blue.
 * Ask Counsellor has none (its panel has the counsellor's photo).
 */
export function DiscoverTitleIcon({ kind }: { kind: 'info' | 'cost' | 'compare' }) {
  return (
    <span className={`discover-title-icon discover-title-icon--${kind}`} aria-hidden="true">
      {kind === 'info' && (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9.5L12 4l9 5.5M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20.5h18" />
        </svg>
      )}
      {kind === 'cost' && <span className="discover-title-icon__dollar">$</span>}
      {kind === 'compare' && (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9.5h18M3 14.75h18M10 4v16" />
        </svg>
      )}
    </span>
  );
}
