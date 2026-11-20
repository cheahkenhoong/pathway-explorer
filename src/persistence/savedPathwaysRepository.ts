import type { SavedPathwaySnapshot } from '../types/savedPathway';
import { loadFromStorage, saveToStorage } from './localStorageAdapter';

const SAVED_PATHWAYS_KEY = 'savedPathwaySnapshots';

export function listSavedPathways(): SavedPathwaySnapshot[] {
  return loadFromStorage<SavedPathwaySnapshot[]>(SAVED_PATHWAYS_KEY, []);
}

/** Updates an existing snapshot in place (preserving its position — see reorderSavedPathways for
 * the one function that's actually meant to change ordering) or appends a genuinely new one. */
export function saveSavedPathway(snapshot: SavedPathwaySnapshot): void {
  const snapshots = listSavedPathways();
  const existingIndex = snapshots.findIndex((s) => s.id === snapshot.id);
  if (existingIndex === -1) snapshots.push(snapshot);
  else snapshots[existingIndex] = snapshot;
  saveToStorage(SAVED_PATHWAYS_KEY, snapshots);
}

export function deleteSavedPathway(id: string): void {
  saveToStorage(
    SAVED_PATHWAYS_KEY,
    listSavedPathways().filter((s) => s.id !== id),
  );
}

/** Persists a full reordering — orderedIds must be a permutation of the current snapshot ids (see
 * useSavedPathways.ts's moveSnapshot, the only caller). Any id from the current list that's
 * missing from orderedIds is dropped defensively rather than silently duplicated/lost track of,
 * though in practice moveSnapshot always passes every id. */
export function reorderSavedPathways(orderedIds: string[]): void {
  const byId = new Map(listSavedPathways().map((s) => [s.id, s]));
  const reordered = orderedIds.map((id) => byId.get(id)).filter((s): s is SavedPathwaySnapshot => s !== undefined);
  saveToStorage(SAVED_PATHWAYS_KEY, reordered);
}
