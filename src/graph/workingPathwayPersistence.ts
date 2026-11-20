import { loadFromStorage, saveToStorage } from '../persistence/localStorageAdapter';
import type { Pathway } from '../types/pathway';
import { migrateLegacyCounsellorLabels, splitIntoLinearPathways } from './pathwayBranches';
import { newId } from './store';

/** Local redefinition rather than a shared import — matches this codebase's own convention (see
 * AppShell.tsx's own independent `Workspace` union). */
type PathwayWorkspace = 'student' | 'counsellor';

function storageKey(workspace: PathwayWorkspace): string {
  return `workingPathway:${workspace}`;
}

/** The working pathway tree persisted for this browser, per workspace — null when nothing has
 * been built yet. Deliberately backed by localStorage rather than sessionStorage, unlike the
 * walled-garden simulation's own account/click-count state (see useWallGarden.ts): a student's
 * in-progress canvas should survive closing the browser entirely, not just a reload, and should
 * never be silently wiped just because the simulated "account" reset for the next demo — the
 * only things that should ever clear it are the student's own remove/trash actions. */
export function loadWorkingPathway(workspace: PathwayWorkspace): Pathway | null {
  const saved = loadFromStorage<Pathway | null>(storageKey(workspace), null);
  // A canvas saved before pathways became straight chains may fork mid-way: split it so nothing is lost.
  return saved ? migrateLegacyCounsellorLabels(splitIntoLinearPathways(saved, newId)) : null;
}

export function saveWorkingPathway(workspace: PathwayWorkspace, pathway: Pathway): void {
  saveToStorage(storageKey(workspace), pathway);
}
