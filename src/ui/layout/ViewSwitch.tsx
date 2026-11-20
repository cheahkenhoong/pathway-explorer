import { toggleView, useView } from '../../hooks/useViewMode';

const PHONE = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="7" y="2.5" width="10" height="19" rx="2.2" />
    <path d="M11 18.5h2" />
  </svg>
);

const MONITOR = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </svg>
);

/**
 * The Desktop / Mobile switch in the top bar. It shows the version you would switch TO: a phone icon (and "Mobile") while on
 * desktop, a monitor icon (and "Desktop") while on mobile. `pill` carries the word, `icon` is a round icon-only button for the
 * compact mobile app bar.
 */
export function ViewSwitch({ variant }: { variant: 'pill' | 'icon' }) {
  const view = useView();
  const toMobile = view === 'desktop';
  const label = toMobile ? 'Switch to the mobile version' : 'Switch to the desktop version';
  return (
    <button type="button" className={`view-switch view-switch--${variant}`} onClick={toggleView} title={label} aria-label={label}>
      {toMobile ? PHONE : MONITOR}
      {variant === 'pill' && <span>{toMobile ? 'Mobile' : 'Desktop'}</span>}
    </button>
  );
}
