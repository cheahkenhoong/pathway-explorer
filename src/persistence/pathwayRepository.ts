import type { Pathway } from '../types/pathway';
import { loadFromStorage, saveToStorage } from './localStorageAdapter';

const PATHWAYS_KEY = 'pathways';

/**
 * Scaffolded now, wired into the "My Pathways" UI in slice 1E (spec §13). Structured so a
 * later move to a real backend is a swap of these functions' implementation, not a reshape.
 */
export function listPathways(): Pathway[] {
  return loadFromStorage<Pathway[]>(PATHWAYS_KEY, []);
}

export function savePathway(pathway: Pathway): void {
  const pathways = listPathways().filter((p) => p.id !== pathway.id);
  pathways.push(pathway);
  saveToStorage(PATHWAYS_KEY, pathways);
}

export function deletePathway(pathwayId: string): void {
  saveToStorage(
    PATHWAYS_KEY,
    listPathways().filter((p) => p.id !== pathwayId),
  );
}
