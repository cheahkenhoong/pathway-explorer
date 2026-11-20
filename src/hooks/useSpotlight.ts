import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * What "Your Progress" dropdown rows (YourProgress.tsx) can point students at — each value names
 * one feature, not one specific DOM node, since several of these (entry requirements, check your
 * path) exist once per card and every matching instance should shine together.
 */
export type SpotlightTarget =
  | 'starting-point'
  | 'entry-requirements'
  | 'saved-pathways'
  | 'check-your-path'
  | 'analysis-report'
  | 'ready-to-apply';

/** Plain DOM CustomEvent, not shared state — matching scrollToCard.ts's own OPEN_*_EVENT pattern.
 * The targets are scattered, independently-mounted component instances (every card, every button)
 * with no single store connecting them, so a broadcast event every interested instance can listen
 * for on its own is simpler than threading a context through the whole tree. */
export const SPOTLIGHT_EVENT = 'pathway-explorer:spotlight';

/** Two blinks, not a single fade — per explicit user request, "not too fast": each on/off phase
 * is comfortably longer than .spotlight-shine's own 0.3s box-shadow transition, so the glow fully
 * settles before switching, instead of reading as a flicker. Exported so AskCounsellorMenu.tsx's
 * own "Ready To Apply" highlight (driven by forceOpenNonce, not this hook) blinks at the same
 * pace. */
export const SPOTLIGHT_BLINK_ON_MS = 450;
export const SPOTLIGHT_BLINK_OFF_MS = 350;

/** How long a freshly-mounted component still counts as "just triggered" (see useSpotlightShine's
 * initial-state check) — needed for 'analysis-report', whose target button doesn't exist in the
 * DOM yet at the moment triggerSpotlight() is called (YourProgress.tsx opens the Saved Pathways
 * modal in the same click; the button only mounts once that render commits, a tick later, by
 * which point a live event listener would already have missed the broadcast). */
const RECENT_TRIGGER_WINDOW_MS = 1200;

let lastTrigger: { target: SpotlightTarget; at: number } | null = null;

// "Ready To Apply" is claimed by whichever canvas leaf card's own AskCounsellorMenu instance sees
// the trigger FIRST — every leaf card renders one, but only one popover should actually open (see
// useReadyToApplyClaim). Module-level, not component state: exactly the same "first synchronous
// listener wins" trick works here because DOM CustomEvent listeners registered on `window` all run
// synchronously, in registration order, within one dispatch — no async race is possible.
let readyToApplyClaimToken = 0;
let readyToApplyClaimedToken = -1;

/** Briefly highlights every UI element registered for `target` with an animated shine (see
 * .spotlight-shine in index.css) — call from a "Your Progress" dropdown row to point the student
 * at where that feature actually lives. */
export function triggerSpotlight(target: SpotlightTarget): void {
  lastTrigger = { target, at: Date.now() };
  if (target === 'ready-to-apply') readyToApplyClaimToken += 1;
  window.dispatchEvent(new CustomEvent<SpotlightTarget>(SPOTLIGHT_EVENT, { detail: target }));
}

/**
 * Subscribes to triggerSpotlight() calls for `target` and returns whether THIS instance should
 * currently render its shine animation (see .spotlight-shine) — blinks on/off twice (see
 * SPOTLIGHT_BLINK_ON_MS/OFF_MS) then stays off, so callers don't need to manage timers of their
 * own. Pass `active=false` to skip subscribing entirely (e.g. NodeCard.tsx only wants this for the
 * root card, not every card).
 *
 * Also blinks on mount if `target` was triggered very recently (see RECENT_TRIGGER_WINDOW_MS) —
 * covers a target that doesn't exist in the DOM yet at the moment triggerSpotlight() fires (e.g.
 * 'analysis-report': the button only mounts once the caller's own click handler ALSO opens the
 * modal it lives in).
 */
export function useSpotlightShine(target: SpotlightTarget, active: boolean = true): boolean {
  const [shining, setShining] = useState(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const runBlink = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    setShining(true);
    timersRef.current = [
      setTimeout(() => setShining(false), SPOTLIGHT_BLINK_ON_MS),
      setTimeout(() => setShining(true), SPOTLIGHT_BLINK_ON_MS + SPOTLIGHT_BLINK_OFF_MS),
      setTimeout(() => setShining(false), SPOTLIGHT_BLINK_ON_MS * 2 + SPOTLIGHT_BLINK_OFF_MS),
    ];
  }, []);

  useEffect(() => {
    if (!active) return;
    const handleSpotlight = (event: Event) => {
      if ((event as CustomEvent<SpotlightTarget>).detail === target) runBlink();
    };
    window.addEventListener(SPOTLIGHT_EVENT, handleSpotlight);
    return () => window.removeEventListener(SPOTLIGHT_EVENT, handleSpotlight);
  }, [target, active, runBlink]);

  useEffect(() => {
    if (active && lastTrigger !== null && lastTrigger.target === target && Date.now() - lastTrigger.at < RECENT_TRIGGER_WINDOW_MS) {
      runBlink();
    }
    // Deliberately mount-only — this is a one-time "was I just triggered before I existed?"
    // check, not something that should re-run every time `active`/`target`/`runBlink` change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => timersRef.current.forEach(clearTimeout);
  }, []);

  return shining;
}

/**
 * Like useSpotlightShine, but for 'ready-to-apply' specifically, where every leaf card's own
 * "Check Your Path" popover matches yet only ONE should actually open. The first mounted, eligible
 * instance to see a given trigger claims it; every other instance mounted at the same time
 * (eligible or not) sees it's already claimed and stays closed. `eligible` must reflect whether
 * THIS instance actually renders a "Check Your Path" popover at all (GraphCanvas.tsx's
 * `!hasChildren && !isRoot`) — every PathwayBranch in the tree calls this hook (Rules of Hooks:
 * it must run unconditionally, before that component's own early return), but only leaf, non-root
 * nodes should ever be able to claim; otherwise a branch/root node with nothing to open could
 * claim the trigger first and silently swallow it, leaving every real leaf card's popover closed.
 * Returns a nonce (0 = never triggered, otherwise a value that changes on every claim) meant for
 * AskCounsellorMenu's `forceOpenNonce` prop — a NEW value each time is what tells it to (re)open,
 * even if the popover was already open from an earlier click.
 */
export function useReadyToApplyClaim(eligible: boolean): number {
  const [openNonce, setOpenNonce] = useState(0);

  useEffect(() => {
    if (!eligible) return;
    const handleSpotlight = (event: Event) => {
      if ((event as CustomEvent<SpotlightTarget>).detail !== 'ready-to-apply') return;
      if (readyToApplyClaimedToken === readyToApplyClaimToken) return;
      readyToApplyClaimedToken = readyToApplyClaimToken;
      setOpenNonce(readyToApplyClaimToken);
    };
    window.addEventListener(SPOTLIGHT_EVENT, handleSpotlight);
    return () => window.removeEventListener(SPOTLIGHT_EVENT, handleSpotlight);
  }, [eligible]);

  return openNonce;
}
