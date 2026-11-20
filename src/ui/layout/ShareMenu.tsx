import { useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';

/**
 * A prototype-only "share" affordance — per explicit user request, this is a mock interface, not
 * real sharing. No platform here actually receives anything; clicking one just shows a brief
 * "Shared ... (mock)" confirmation, the same honest-placeholder spirit as this app's other
 * simulated features (e.g. the "(simulated)" subject rankings, "Example student story" on UGC
 * stories). Colors are each platform's own real brand color (fair use, not a logo asset);
 * icons are plain glyphs standing in for a real logo, same convention as CostAnalysisButton's
 * university badges.
 */
interface SharePlatform {
  id: string;
  label: string;
  icon: string;
  color: string;
}

const SHARE_PLATFORMS: SharePlatform[] = [
  { id: 'whatsapp', label: 'WhatsApp', icon: '💬', color: '#25D366' },
  { id: 'telegram', label: 'Telegram', icon: '➤', color: '#229ED9' },
  { id: 'facebook', label: 'Facebook', icon: 'f', color: '#1877F2' },
  { id: 'instagram', label: 'Instagram', icon: '📷', color: '#C2185B' },
  { id: 'tiktok', label: 'TikTok', icon: '♪', color: '#111111' },
  { id: 'rednote', label: 'Red Note', icon: '📕', color: '#FE2C55' },
];

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <line x1="8.6" y1="10.6" x2="15.4" y2="6.4" />
      <line x1="8.6" y1="13.4" x2="15.4" y2="17.6" />
    </svg>
  );
}

export type ShareMenuVariant = 'floating' | 'corner' | 'inline';

interface ShareMenuProps {
  /** What's being shared, dropped into the mock confirmation text — e.g. "pathway", "canvas",
   * "comparison table", "student life story". */
  shareLabel: string;
  /** Controls the trigger's look + where it's meant to sit: 'floating' (bottom-left canvas
   * toolbar bubble), 'corner' (a leaf card's top-right icon stack), 'inline' (next to a modal/
   * screen title). */
  variant: ShareMenuVariant;
  /** 'corner' variant only — how many icons already sit above this one in the card's corner
   * stack (Save + Programme Info), same convention as NodeCard.tsx's flagStackLevel. */
  stackLevel?: number;
  triggerTitle?: string;
  /** Extra class(es) on the outer wrapper — e.g. 'share-menu--table' / 'share-menu--pathway' to give an
   * 'inline' trigger its own round, red-edged look for a particular spot. */
  className?: string;
}

export function ShareMenu({ shareLabel, variant, stackLevel = 0, triggerTitle = 'Share', className }: ShareMenuProps) {
  const [open, setOpen] = useState(false);
  const [sharedTo, setSharedTo] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const close = () => {
    setOpen(false);
    setSharedTo(null);
  };
  useClickOutside(containerRef, open, close);

  const handleShare = (platform: SharePlatform) => {
    setSharedTo(platform.label);
    setTimeout(close, 1400);
  };

  // Positioning (fixed for the floating toolbar, absolute for a card's corner stack) lives on
  // this OUTER wrapper — matching how CollapseAllPathwaysButton/SavePathwayButton position
  // themselves directly — so the trigger button itself stays a plain, unpositioned visual circle
  // and the dropdown panel can anchor off this same box.
  const wrapperClassName = [
    'share-menu',
    `share-menu--${variant}`,
    variant === 'corner' && stackLevel > 0 ? `share-menu--corner-stacked-${stackLevel}` : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={wrapperClassName} ref={containerRef}>
      <button
        type="button"
        className={`share-menu__trigger share-menu__trigger--${variant}`}
        onClick={() => setOpen((v) => !v)}
        title={triggerTitle}
        aria-label={triggerTitle}
      >
        <ShareIcon />
      </button>
      {open && (
        <div className={`share-menu__panel share-menu__panel--${variant}`}>
          {sharedTo ? (
            <p className="share-menu__confirm">
              Shared your {shareLabel} to {sharedTo}! <span className="share-menu__confirm-mock">(mock)</span>
            </p>
          ) : (
            <>
              <p className="share-menu__panel-title">Share your {shareLabel}</p>
              <div className="share-menu__grid">
                {SHARE_PLATFORMS.map((platform) => (
                  <button key={platform.id} type="button" className="share-menu__platform" onClick={() => handleShare(platform)}>
                    <span className="share-menu__platform-icon" style={{ background: platform.color }} aria-hidden="true">
                      {platform.icon}
                    </span>
                    <span className="share-menu__platform-label">{platform.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
