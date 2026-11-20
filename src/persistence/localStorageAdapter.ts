const STORAGE_PREFIX = 'pathway-explorer';
const SCHEMA_VERSION = 1;

interface Envelope<T> {
  schemaVersion: number;
  data: T;
}

/** Reads a versioned envelope from localStorage. Falls back silently if missing, stale, or corrupt. */
export function loadFromStorage<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}:${key}`);
    if (!raw) return fallback;
    const envelope = JSON.parse(raw) as Envelope<T>;
    if (envelope.schemaVersion !== SCHEMA_VERSION) return fallback;
    return envelope.data;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, data: T): void {
  if (typeof localStorage === 'undefined') return;
  const envelope: Envelope<T> = { schemaVersion: SCHEMA_VERSION, data };
  try {
    localStorage.setItem(`${STORAGE_PREFIX}:${key}`, JSON.stringify(envelope));
  } catch {
    // Storage unavailable or full — prototype-level persistence only, fail silently.
  }
}
