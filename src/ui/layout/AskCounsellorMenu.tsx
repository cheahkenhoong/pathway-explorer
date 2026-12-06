import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ApplyPartnerBanner } from './ApplyPartnerBanner';
import { mockEmailPreviewUrl, whatsappLink } from '../../graph/counsellorContact';
import { SPOTLIGHT_BLINK_OFF_MS, SPOTLIGHT_BLINK_ON_MS } from '../../hooks/useSpotlight';
import { useAccountCreated } from '../../hooks/useWallGarden';
import { useClickOutside } from '../../hooks/useClickOutside';
import { setDemoView, showsNamedCounsellor, useDemoView } from '../../hooks/useDemoCounsellor';
import { ASSIGNED_COUNSELLOR, initialsOf } from '../../data/assignedCounsellor';
import { EmailIcon, WhatsAppIcon } from './ContactIcons';
import { FreeServicesModal } from '../promo/FreeServicesModal';

type AskCounsellorState = 'closed' | 'choose';

type AskCounsellorVariant = 'floating' | 'inline' | 'compact';

interface AskCounsellorMenuProps {
  variant: AskCounsellorVariant;
  /** Visible trigger content — an icon for the floating variant, a text label otherwise. (The floating
   * variant swaps in the named counsellor's photo once the student has one.) */
  label: string;
  /** Where the popover opens relative to the trigger, so it never spills off-screen. */
  panelPosition: 'above-left' | 'above-right' | 'below-left' | 'below-right';
  /** The message WhatsApp opens with, ready to send. */
  prefilledMessage: string;
  panelTitle?: string;
  /** Compact variant only — 'primary' styles the "Ready To Apply" button distinctly; 'positive'
   * is the same idea in the app's existing success/green color (var(--eligible)), used for
   * "Check Your Path" so it reads as a confirming, low-friction action rather than a generic ask. */
  tone?: 'default' | 'primary' | 'positive';
  triggerTitle?: string;
  /** Extra context shown as plain text under the "Chat with Counsellor" button —
   * e.g. "Check Your Path"'s explanation of what the counsellor will do. Omitted entirely when
   * not set, so every other caller's panel is unchanged. */
  panelNote?: string;
  /** Optional second quick-option in the choose panel, below "Chat with Counsellor": it opens a mock of the drafted email in a
   * new tab immediately (a "ready to apply" ping doesn't need a callback number collected first).
   * A mock rather than a real mailto: link so the reviewer sees the drafted message inside this
   * prototype's own browser instead of a hand-off to whatever mail app is (or isn't) installed —
   * see counsellorContact.ts's mockEmailPreviewUrl. Styled distinctly (solid accent color) to
   * stand out from the chat button. Omitted entirely when not set, so every other caller's
   * panel is unchanged. */
  readyToApply?: { subject: string; message: string };
  /** Alternative to `readyToApply` — when set, the "Ready To Apply" option calls this instead of
   * opening the mock email preview (used by GraphCanvas.tsx's live canvas card, which opens
   * ReadyToApplyModal.tsx's per-stage checklist so the click can actually be tracked toward the
   * "Your Progress" bar's Apply step; CompareTable.tsx's frozen saved-pathway columns keep using
   * plain `readyToApply` instead, since there's no live tree node there to write a submission back
   * onto). Takes precedence over `readyToApply` if somehow both are given. */
  onReadyToApplyClick?: () => void;
  /** Externally forces this popover open, e.g. from the "Your Progress" dropdown's "Ready To
   * Apply" row pointing the student at one canvas card (see GraphCanvas.tsx's
   * useReadyToApplyClaim) — a NEW value (any value > the previous one) re-opens the panel and
   * briefly shines its own "Ready To Apply" option, even if the panel was already open or had
   * been closed again since the last trigger. 0/undefined never opens anything, so every other
   * caller is unaffected. */
  forceOpenNonce?: number;
  /** Floating variant only: a photo for the button when the student has no named counsellor yet (the mobile version always shows
   * Kit's face there). Once a counsellor is assigned, their own photo is used as before. */
  photoUrl?: string;
}

/**
 * Shared "reach out to a counsellor" popover — a WhatsApp deep link, the "See Our Free Services" pop-up and (optionally) Ready To Apply.
 * Backend-free by design: the chat is completed by the student in WhatsApp, not sent by this app on their behalf.
 * Reused as a floating trigger (App.tsx), an inline library button, and a compact per-column
 * button pair (Compare Table) — see variant/panelPosition.
 */
export function AskCounsellorMenu({
  variant,
  label,
  panelPosition,
  prefilledMessage,
  panelTitle = 'Ask a Counsellor',
  tone = 'default',
  triggerTitle,
  panelNote,
  readyToApply,
  onReadyToApplyClick,
  forceOpenNonce,
  photoUrl,
}: AskCounsellorMenuProps) {
  const [state, setState] = useState<AskCounsellorState>('closed');
  const [highlightApply, setHighlightApply] = useState(false);
  const [freeServicesOpen, setFreeServicesOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  // Once registered the student is matched with a named counsellor: the panel introduces him and every
  // action (WhatsApp, email, ready-to-apply) goes to him personally instead of the general inbox.
  const registered = useAccountCreated();
  const demoView = useDemoView();
  const showPersonal = showsNamedCounsellor(demoView, registered);
  const personal = showPersonal ? ASSIGNED_COUNSELLOR : null;

  useEffect(() => {
    if (!forceOpenNonce) return;
    setState('choose');
    // Two blinks, not a single fade — matches useSpotlightShine's own pacing (see that constant's
    // doc comment) so every spotlighted target in the app blinks the same way.
    setHighlightApply(true);
    const timers = [
      setTimeout(() => setHighlightApply(false), SPOTLIGHT_BLINK_ON_MS),
      setTimeout(() => setHighlightApply(true), SPOTLIGHT_BLINK_ON_MS + SPOTLIGHT_BLINK_OFF_MS),
      setTimeout(() => setHighlightApply(false), SPOTLIGHT_BLINK_ON_MS * 2 + SPOTLIGHT_BLINK_OFF_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, [forceOpenNonce]);

  // A fresh blob: URL per readyToApply value — revoked on cleanup so a stale one never lingers
  // once this instance re-renders with a different pathway or unmounts entirely.
  const readyToApplyUrl = useMemo(
    () => (readyToApply ? mockEmailPreviewUrl(readyToApply.subject, readyToApply.message, personal?.email) : null),
    [readyToApply, personal],
  );
  useEffect(() => {
    return () => {
      if (readyToApplyUrl) URL.revokeObjectURL(readyToApplyUrl);
    };
  }, [readyToApplyUrl]);

  function close() {
    setState('closed');
  }

  // Tapping anywhere outside the box closes it. Not while the free-services pop-up is over it: that pop-up sits outside this element, and
  // closing it must land back on this box.
  useClickOutside(rootRef, state !== 'closed' && !freeServicesOpen, close);

  const triggerClassName = `ask-counsellor-menu__trigger ask-counsellor-menu__trigger--${variant}${
    variant === 'compact' && tone !== 'default' ? ` ask-counsellor-menu__trigger--compact-${tone}` : ''
  }`;

  return (
    <div ref={rootRef} className={`ask-counsellor-menu ask-counsellor-menu--${variant}`}>
      {state !== 'closed' && (
        <div className={`ask-counsellor-menu__panel ask-counsellor-menu__panel--${panelPosition}`}>
          <div className="ask-counsellor-menu__panel-header">
            <span>{personal ? 'Your Counsellor' : panelTitle}</span>
            <button
              type="button"
              className="ask-counsellor-menu__switch"
              onClick={() => setDemoView(showPersonal ? 'general' : 'counsellor')}
              title="Demo only: preview this box before and after registering"
            >
              {showPersonal ? 'Switch back' : 'Switch'}
            </button>
            <button type="button" className="ask-counsellor-menu__close" onClick={close} aria-label="Close">
              ✕
            </button>
          </div>
          {personal && state === 'choose' && (
            <div className="ask-counsellor-menu__counsellor">
              <span className="ask-counsellor-menu__avatar" aria-hidden="true">
                {personal.photoUrl ? <img src={personal.photoUrl} alt="" /> : initialsOf(personal.name)}
              </span>
              <span className="ask-counsellor-menu__counsellor-details">
                <a className="ask-counsellor-menu__counsellor-name" href={personal.profileUrl} target="_blank" rel="noopener noreferrer">
                  {personal.name}
                </a>
                <a className="ask-counsellor-menu__contact" href={whatsappLink('', personal.whatsappNumber)} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon size={15} />
                  <span>{personal.phoneDisplay}</span>
                </a>
                <a className="ask-counsellor-menu__contact" href={`mailto:${personal.email}`}>
                  <EmailIcon size={15} />
                  <span>{personal.email}</span>
                </a>
              </span>
            </div>
          )}
          {state === 'choose' && (
            <>
              <button
                type="button"
                className="ask-counsellor-menu__free"
                onClick={() => setFreeServicesOpen(true)}
              >
                See Our Free Services
              </button>
              <a
                className="ask-counsellor-menu__option ask-counsellor-menu__option--chat"
                href={whatsappLink(prefilledMessage, personal?.whatsappNumber)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setState('closed')}
              >
                <WhatsAppIcon size={18} tone="white" />
                {/* Once the student has a named counsellor, the button names them; until then it is the general inbox. */}
                {personal ? `Chat with ${personal.name}` : 'Chat with Counsellor'}
              </a>
              {panelNote && <p className="ask-counsellor-menu__panel-note">{panelNote}</p>}
              {onReadyToApplyClick ? (
                <button
                  type="button"
                  className={`ask-counsellor-menu__option ask-counsellor-menu__option--apply${highlightApply ? ' spotlight-shine' : ''}`}
                  onClick={() => {
                    setState('closed');
                    onReadyToApplyClick();
                  }}
                >
                  <span className="ask-counsellor-menu__target" aria-hidden="true">🎯</span>
                  Ready To Apply
                </button>
              ) : (
                readyToApplyUrl && (
                  <a
                    className={`ask-counsellor-menu__option ask-counsellor-menu__option--apply${highlightApply ? ' spotlight-shine' : ''}`}
                    href={readyToApplyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setState('closed')}
                  >
                    <span className="ask-counsellor-menu__target" aria-hidden="true">🎯</span>
                    Ready To Apply
                  </a>
                )
              )}
              {(onReadyToApplyClick || readyToApplyUrl) && <ApplyPartnerBanner />}
            </>
          )}
        </div>
      )}

      <button
        type="button"
        className={triggerClassName}
        onClick={() => setState((prev) => (prev === 'closed' ? 'choose' : 'closed'))}
        title={personal && variant === 'floating' ? `Your counsellor: ${personal.name}` : triggerTitle}
      >
        {personal && variant === 'compact' && personal.photoUrl && (
          // Once the student has a named counsellor, their face sits on the button's corner like the star on My Student Life.
          <span className="ask-counsellor-menu__face" aria-hidden="true">
            <img src={personal.photoUrl} alt="" />
          </span>
        )}
        {personal && variant === 'floating' && personal.photoUrl ? (
          <img className="ask-counsellor-menu__trigger-photo" src={personal.photoUrl} alt={personal.name} />
        ) : variant === 'floating' && photoUrl ? (
          <img className="ask-counsellor-menu__trigger-photo" src={photoUrl} alt="Ask a counsellor" />
        ) : (
          label
        )}
      </button>
      {/* "See Our Free Services" opens the how-it-works pop-up over this box (which stays open, so closing the pop-up lands back on it); in the page body, so no card or panel clips it. */}
      {freeServicesOpen && createPortal(<FreeServicesModal onClose={() => setFreeServicesOpen(false)} />, document.body)}
    </div>
  );
}
