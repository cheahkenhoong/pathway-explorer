import { useSyncExternalStore } from 'react';

/**
 * Desktop or mobile version of the app. `auto` follows the screen width (a phone-width window opens the mobile version),
 * and the switch in the top bar sets an explicit choice that overrides it and is remembered. The resolved view is written
 * on <html data-view="mobile|desktop">, which is what mobile.css keys off; components that render differently (not just
 * look different) read it with useIsMobileView(). A small shared store rather than a context, so any component can read it
 * without a provider (the same pattern as hooks/useCreditTransferNotice.ts).
 */
export type ViewPreference = 'auto' | 'desktop' | 'mobile';
export type View = 'desktop' | 'mobile';

const STORAGE_KEY = 'viewMode';
/** At or below this width a window counts as a phone. */
export const NARROW_QUERY = '(max-width: 700px)';

/** The view to show for a stored preference and the current window width. */
export function resolveView(preference: ViewPreference, isNarrow: boolean): View {
  if (preference === 'auto') return isNarrow ? 'mobile' : 'desktop';
  return preference;
}

/** A stored value read back as a preference; anything unrecognised means `auto`. */
export function parsePreference(raw: string | null): ViewPreference {
  return raw === 'desktop' || raw === 'mobile' ? raw : 'auto';
}

let preference: ViewPreference = 'auto';
let narrow = false;
let started = false;
const listeners = new Set<() => void>();

const hasWindow = typeof window !== 'undefined';

function readStored(): ViewPreference {
  try {
    return parsePreference(localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'auto';
  }
}

function currentView(): View {
  return resolveView(preference, narrow);
}

function publish(): void {
  if (hasWindow) document.documentElement.dataset.view = currentView();
  listeners.forEach((l) => l());
}

/** Reads the stored choice, watches the window width and sets <html data-view>. Call once, before the first render. */
export function initViewMode(): void {
  if (started || !hasWindow) return;
  started = true;
  preference = readStored();
  const query = window.matchMedia(NARROW_QUERY);
  narrow = query.matches;
  query.addEventListener('change', (e) => {
    narrow = e.matches;
    publish();
  });
  publish();
}

export function setViewPreference(next: ViewPreference): void {
  preference = next;
  try {
    if (next === 'auto') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Storage unavailable (private browsing): the switch still works for this visit.
  }
  publish();
}

/** The switch in the top bar: always an explicit choice, the opposite of what is showing now. */
export function toggleView(): void {
  setViewPreference(currentView() === 'mobile' ? 'desktop' : 'mobile');
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The view on show: 'mobile' or 'desktop'. */
export function useView(): View {
  return useSyncExternalStore(subscribe, currentView, () => 'desktop' as const);
}

export function useIsMobileView(): boolean {
  return useView() === 'mobile';
}
