import { useSyncExternalStore } from 'react';
import { loadFromStorage, saveToStorage } from '../persistence/localStorageAdapter';

const HIDDEN_KEY = 'creditTransferNoticeHidden';

export interface CreditTransferNotice {
  /** Display names, when known: the university the student is moving from and to. */
  from: string | null;
  to: string | null;
}

/** One small shared store: any action that creates a cross-university step asks for the notice, and the box rendered in App shows it. */
let current: CreditTransferNotice | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Asks for the notice, unless the student chose not to see it again. */
export function requestCreditTransferNotice(notice: CreditTransferNotice): void {
  if (loadFromStorage<boolean>(HIDDEN_KEY, false)) return;
  current = notice;
  emit();
}

export function dismissCreditTransferNotice(dontShowAgain: boolean): void {
  if (dontShowAgain) saveToStorage(HIDDEN_KEY, true);
  current = null;
  emit();
}

export function useCreditTransferNotice(): CreditTransferNotice | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
