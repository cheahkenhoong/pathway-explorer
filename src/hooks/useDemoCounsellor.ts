import { useSyncExternalStore } from 'react';
import { loadFromSessionStorage, saveToSessionStorage } from '../persistence/sessionStorageAdapter';

/**
 * DEMO ONLY: a manual switch for the Ask Counsellor boxes. 'auto' follows the student's real state (the
 * named counsellor appears once they have registered); 'counsellor' forces the named-counsellor view and
 * 'general' forces the pre-registration view, so both can be shown without registering or un-registering.
 * Shared across every box and kept for the browser tab's session.
 */
export type DemoCounsellorView = 'auto' | 'counsellor' | 'general';

const KEY = 'demoCounsellorView';
const VALID: readonly DemoCounsellorView[] = ['auto', 'counsellor', 'general'];

function loadView(): DemoCounsellorView {
  const stored = loadFromSessionStorage<string>(KEY, 'auto');
  return (VALID as readonly string[]).includes(stored) ? (stored as DemoCounsellorView) : 'auto';
}

let view: DemoCounsellorView = loadView();
const listeners = new Set<() => void>();

export function getDemoView(): DemoCounsellorView {
  return view;
}

export function setDemoView(next: DemoCounsellorView): void {
  if (next === view) return;
  view = next;
  saveToSessionStorage(KEY, next);
  listeners.forEach((l) => l());
}

/** Whether the named counsellor should show, given whether the student has really registered. */
export function showsNamedCounsellor(demoView: DemoCounsellorView, registered: boolean): boolean {
  if (demoView === 'counsellor') return true;
  if (demoView === 'general') return false;
  return registered;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDemoView(): DemoCounsellorView {
  return useSyncExternalStore(subscribe, getDemoView, () => 'auto' as DemoCounsellorView);
}
