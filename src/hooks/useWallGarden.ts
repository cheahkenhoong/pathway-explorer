import { createContext, createElement, useCallback, useContext, useMemo, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { loadFromSessionStorage, saveToSessionStorage } from '../persistence/sessionStorageAdapter';

const CLICK_COUNT_KEY = 'wallGardenClickCount';
const ACCOUNT_CREATED_KEY = 'wallGardenAccountCreated';

/** Marks a subtree whose clicks shouldn't count toward the ambient budget and shouldn't ever pop
 * the gate open mid-interaction — e.g. the Recommended Pathways shortlist, where confirming a
 * selection legitimately takes a dozen-plus individual checkbox clicks in one sitting. Without
 * this, the gate re-opening on every click once the budget is spent (see registerClick's doc
 * comment) lands squarely on top of whichever checkbox the student was mid-flow on, reading as a
 * broken checkbox rather than the intended "you've hit the limit" nag. */
export const WALL_GARDEN_EXEMPT_ATTR = 'data-wall-garden-exempt';

/** Ambient click budget before the registration wall interrupts on its own — separate from
 * Save, which is always gated regardless of this count (see requireAccount). */
export const WALL_GARDEN_CLICK_THRESHOLD = 50;

/** Which trigger opened the prompt — drives the modal's headline (see RegistrationGateModal).
 * 'counsellor' covers both counsellor-facing gates (viewing the counsellor's recommended
 * pathway, submitting a note to the counsellor) since they share the same "counsellor can't
 * interact until you register" framing. 'studentLife' gates the "My Student Life" story viewer. 'apply' gates submitting an application from Ready To Apply. */
export type WallGardenPromptReason = 'save' | 'clickLimit' | 'counsellor' | 'studentLife' | 'apply';

interface WallGardenContextValue {
  promptOpen: boolean;
  promptReason: WallGardenPromptReason | null;
  accountCreated: boolean;
  /** Call on every click within the explorer surface — counts toward the ambient 50-click budget.
   * Once the budget is spent, EVERY further click re-opens the prompt (never re-arms itself) —
   * the deliberate effect the user asked for: a student who closes it via X and tries to keep
   * going immediately sees it again, making the limit unmistakable. Clicks inside a subtree
   * carrying WALL_GARDEN_EXEMPT_ATTR are ignored entirely (see its doc comment). */
  registerClick: (event: MouseEvent) => void;
  /** Gate for an always-walled action (Save, viewing the counsellor's recommended pathway,
   * submitting a note to the counsellor). Returns true when it's fine to proceed; otherwise opens
   * the prompt (with the given reason driving its headline — defaults to 'save') and returns
   * false so the caller bails out. */
  requireAccount: (reason?: WallGardenPromptReason) => boolean;
  /** "Reset" button — re-arms the wall (zeroes the click count) without granting an account. */
  reset: () => void;
  /** Starts the whole gate over, as if the browser tab were new: zeroes the click count AND removes the account, so the
   * 50-click limit, Save, My Student Life and the counsellor switch are all gated again. Used when the student clears
   * everything and goes back to Start Here. */
  restart: () => void;
  /** Registration form's "Submit" — simulates registering; removes every gate for the rest of the
   * browser tab's session (see sessionStorageAdapter's doc comment for why session-scoped). */
  createAccount: () => void;
  /** "Override" button — an admin shortcut that removes every gate immediately, without going
   * through the registration form. Same effect and same session-scoped lifetime as createAccount
   * (see RegistrationGateModal's Override button). */
  override: () => void;
  /** The prompt's own X — always available. Dismisses without resetting the click count or
   * granting an account, so closing it never itself unlocks anything: if the budget's already
   * spent, the very next click re-opens it (see registerClick); if it isn't, the student can just
   * keep browsing (they still can't Save until they register, but nothing else is blocked). */
  closePrompt: () => void;
}

const WallGardenContext = createContext<WallGardenContextValue | null>(null);

/**
 * Simulates a walled-garden signup prompt (spec: student-facing nag after enough free
 * exploration, or on the always-premium Save action) — mounted once at the App root, above both
 * workspaces, so the click budget and "account" state are shared across the whole session, not
 * per-workspace.
 */
export function WallGardenProvider({ children }: { children: ReactNode }) {
  // Only the setter is used (via registerClick's functional update below) — the count itself is
  // never read reactively (see the `value` useMemo's own doc comment for why that matters).
  const [, setClickCount] = useState<number>(() => loadFromSessionStorage(CLICK_COUNT_KEY, 0));
  const [accountCreated, setAccountCreated] = useState<boolean>(() => loadFromSessionStorage(ACCOUNT_CREATED_KEY, false));
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptReason, setPromptReason] = useState<WallGardenPromptReason | null>(null);

  const registerClick = useCallback((event: MouseEvent) => {
    if (accountCreated) return;
    if (event.target instanceof Element && event.target.closest(`[${WALL_GARDEN_EXEMPT_ATTR}]`)) return;
    setClickCount((prev) => {
      const next = prev + 1;
      saveToSessionStorage(CLICK_COUNT_KEY, next);
      if (next >= WALL_GARDEN_CLICK_THRESHOLD) {
        setPromptReason('clickLimit');
        setPromptOpen(true);
      }
      return next;
    });
  }, [accountCreated]);

  const requireAccount = useCallback(
    (reason: WallGardenPromptReason = 'save'): boolean => {
      if (accountCreated) return true;
      setPromptReason(reason);
      setPromptOpen(true);
      return false;
    },
    [accountCreated],
  );

  const reset = useCallback(() => {
    setClickCount(0);
    saveToSessionStorage(CLICK_COUNT_KEY, 0);
    setPromptOpen(false);
  }, []);

  const restart = useCallback(() => {
    setClickCount(0);
    saveToSessionStorage(CLICK_COUNT_KEY, 0);
    setAccountCreated(false);
    saveToSessionStorage(ACCOUNT_CREATED_KEY, false);
    setPromptOpen(false);
    setPromptReason(null);
  }, []);

  const unlockGates = useCallback(() => {
    setAccountCreated(true);
    saveToSessionStorage(ACCOUNT_CREATED_KEY, true);
    setPromptOpen(false);
  }, []);

  const createAccount = useCallback(() => {
    unlockGates();
  }, [unlockGates]);

  const override = useCallback(() => {
    unlockGates();
  }, [unlockGates]);

  const closePrompt = useCallback(() => {
    setPromptOpen(false);
  }, []);

  // clickCount is deliberately NOT part of this value — nothing in the app renders it (it's pure
  // internal bookkeeping for registerClick's own threshold check below). Including it here used to
  // mean every single click anywhere re-rendered every consumer of this context — App.tsx among
  // them, cascading into a full app-tree re-render on every click. That cascade could lose the
  // race against a controlled input's own click-triggered state update (confirmed: the PTPTN
  // panel's radio buttons would silently fail to check while this race was live, every time,
  // fixed by removing the unnecessary reactivity here rather than patching each affected input).
  const value = useMemo(
    () => ({
      promptOpen,
      promptReason,
      accountCreated,
      registerClick,
      requireAccount,
      reset,
      restart,
      createAccount,
      override,
      closePrompt,
    }),
    [promptOpen, promptReason, accountCreated, registerClick, requireAccount, reset, restart, createAccount, override, closePrompt],
  );
  return createElement(WallGardenContext.Provider, { value }, children);
}

/** Whether the student has registered, without requiring the provider (false outside it). */
export function useAccountCreated(): boolean {
  return useContext(WallGardenContext)?.accountCreated ?? false;
}

export function useWallGarden(): WallGardenContextValue {
  const ctx = useContext(WallGardenContext);
  if (!ctx) throw new Error('useWallGarden must be used within a WallGardenProvider');
  return ctx;
}
