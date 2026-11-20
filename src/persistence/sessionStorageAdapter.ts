const STORAGE_PREFIX = 'pathway-explorer';
const SCHEMA_VERSION = 1;

interface Envelope<T> {
  schemaVersion: number;
  data: T;
}

/**
 * Same versioned-envelope pattern as persistence/localStorageAdapter.ts, but backed by
 * sessionStorage — for state that should survive a page reload within one browser tab but
 * disappear once that tab closes (e.g. the walled-garden simulation's click count/account-created
 * flag, which is meant to "reset" only when the whole preview session is closed and reopened).
 */
export function loadFromSessionStorage<T>(key: string, fallback: T): T {
  if (typeof sessionStorage === 'undefined') return fallback;
  try {
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}:${key}`);
    if (!raw) return fallback;
    const envelope = JSON.parse(raw) as Envelope<T>;
    if (envelope.schemaVersion !== SCHEMA_VERSION) return fallback;
    return envelope.data;
  } catch {
    return fallback;
  }
}

export function saveToSessionStorage<T>(key: string, data: T): void {
  if (typeof sessionStorage === 'undefined') return;
  const envelope: Envelope<T> = { schemaVersion: SCHEMA_VERSION, data };
  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}:${key}`, JSON.stringify(envelope));
  } catch {
    // Storage unavailable or full — prototype-level persistence only, fail silently.
  }
}
