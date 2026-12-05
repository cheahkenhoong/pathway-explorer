import { createContext, createElement, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { SavedPathwaySnapshot } from '../types/savedPathway';
import { deleteSavedPathway, listSavedPathways, reorderSavedPathways, saveSavedPathway } from '../persistence/savedPathwaysRepository';

interface SavedPathwaysContextValue {
  snapshots: SavedPathwaySnapshot[];
  addSnapshot: (snapshot: SavedPathwaySnapshot) => void;
  removeSnapshot: (id: string) => void;
  /** The student's own preference rank for one saved pathway (see SavedPathwaySnapshot.
   * preferenceRank) — only ever called from CompareTable.tsx. */
  setPreferenceRank: (id: string, rank: number | null) => void;
  /** A free-text annotation the student can leave on one saved pathway from Compare Pathways
   * (see SavedPathwaySnapshot.comparisonNote) — persists across unchecking/re-checking that
   * pathway, and independently of which pathways happen to be selected right now. */
  setNote: (id: string, note: string) => void;
  /** Whether a counsellor has confirmed a saved pathway is workable (see SavedPathwaySnapshot.
   * verified) — set from the "Verified" checkbox next to "Check Your Path" in both
   * CompareTable.tsx and SavedPathwaysLibrary.tsx. */
  setVerified: (id: string, verified: boolean) => void;
  /** Applies what graph/savedPathwaySync.ts worked out: rebuilt entries replace the old ones in place (keeping their order),
   * entries whose pathway was deleted go, and a new entry is added for every pathway that had none. */
  applySync: (updates: SavedPathwaySnapshot[], removeIds: string[], additions?: SavedPathwaySnapshot[]) => void;
  /** Whether the Saved Pathways library modal is open — lives here (not as local state in
   * AppShell.tsx) so any button deep inside App.tsx's children (e.g. Compare Paths, Your Progress) can open it while AppShell.tsx
   * still owns rendering the modal itself. */
  libraryOpen: boolean;
  setLibraryOpen: (open: boolean) => void;
  /** Moves `draggedId` to sit where `targetId` currently is in the ONE shared ordering every
   * saved pathway lives in — both CompareTable.tsx (drag a column left/right) and
   * SavedPathwaysLibrary.tsx (drag a row up/down) call this same function, so a reorder from
   * either place is immediately reflected in the other (both just render `snapshots` in this
   * shared order — Compare Pathways happens to only show a filtered subset of it). No-op if
   * either id is missing or they're already adjacent-equal. */
  moveSnapshot: (draggedId: string, targetId: string) => void;
  /** Which saved pathways are currently ticked for comparison — lives here (not as local state in
   * SavedPathwaysLibrary.tsx) specifically so it survives that modal closing and reopening; per
   * explicit user request, this should only ever reset on a full page reload, never just from
   * closing a panel. */
  selectedIds: string[];
  toggleSelected: (id: string) => void;
}

const SavedPathwaysContext = createContext<SavedPathwaysContextValue | null>(null);

/**
 * One shared library of saved pathway snapshots, mounted once above both the student and
 * counsellor workspaces (see App.tsx) — deliberately not scoped per-workspace, so either side can
 * save into and compare from the same list (confirmed with the user).
 */
export function SavedPathwaysProvider({ children }: { children: ReactNode }) {
  const [snapshots, setSnapshots] = useState<SavedPathwaySnapshot[]>(() => listSavedPathways());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [libraryOpen, setLibraryOpen] = useState(false);

  const addSnapshot = useCallback((snapshot: SavedPathwaySnapshot) => {
    setSnapshots((prev) => {
      const next = [...prev, snapshot];
      saveSavedPathway(snapshot);
      return next;
    });
  }, []);

  const removeSnapshot = useCallback((id: string) => {
    setSnapshots((prev) => prev.filter((s) => s.id !== id));
    deleteSavedPathway(id);
    setSelectedIds((prev) => prev.filter((i) => i !== id));
  }, []);

  const setPreferenceRank = useCallback((id: string, rank: number | null) => {
    setSnapshots((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, preferenceRank: rank } : s));
      const updated = next.find((s) => s.id === id);
      if (updated) saveSavedPathway(updated);
      return next;
    });
  }, []);

  /** Deliberately does NOT clear on unselect — see SavedPathwaySnapshot.comparisonNote's own doc
   * comment. A student's annotation should still be there if they re-tick this pathway later. */
  const setNote = useCallback((id: string, note: string) => {
    setSnapshots((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, comparisonNote: note } : s));
      const updated = next.find((s) => s.id === id);
      if (updated) saveSavedPathway(updated);
      return next;
    });
  }, []);

  const setVerified = useCallback((id: string, verified: boolean) => {
    setSnapshots((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, verified } : s));
      const updated = next.find((s) => s.id === id);
      if (updated) saveSavedPathway(updated);
      return next;
    });
  }, []);

  const applySync = useCallback((updates: SavedPathwaySnapshot[], removeIds: string[], additions: SavedPathwaySnapshot[] = []) => {
    if (updates.length === 0 && removeIds.length === 0 && additions.length === 0) return;
    const updatesById = new Map(updates.map((u) => [u.id, u]));
    const removed = new Set(removeIds);
    setSnapshots((prev) => {
      const base = prev.filter((s) => !removed.has(s.id)).map((s) => updatesById.get(s.id) ?? s);
      // Never add a second entry for a pathway that already has one (the sync can run twice for the same state, e.g. on first load).
      const key = (s: SavedPathwaySnapshot) => `${s.workspace}|${s.source?.pathwayTopId ?? ''}`;
      const have = new Set(base.filter((s) => s.source).map(key));
      const fresh = additions.filter((s) => !have.has(key(s)));
      for (const added of fresh) saveSavedPathway(added);
      return [...base, ...fresh];
    });
    for (const update of updates) saveSavedPathway(update);
    for (const id of removeIds) deleteSavedPathway(id);
    setSelectedIds((prev) => prev.filter((id) => !removed.has(id)));
  }, []);

  const toggleSelected = useCallback((id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  }, []);

  const moveSnapshot = useCallback((draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    setSnapshots((prev) => {
      const draggedIndex = prev.findIndex((s) => s.id === draggedId);
      const targetIndex = prev.findIndex((s) => s.id === targetId);
      if (draggedIndex === -1 || targetIndex === -1) return prev;
      const next = [...prev];
      const [dragged] = next.splice(draggedIndex, 1);
      next.splice(targetIndex, 0, dragged);
      reorderSavedPathways(next.map((s) => s.id));
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      snapshots,
      addSnapshot,
      removeSnapshot,
      setPreferenceRank,
      setNote,
      setVerified,
      applySync,
      libraryOpen,
      setLibraryOpen,
      moveSnapshot,
      selectedIds,
      toggleSelected,
    }),
    [snapshots, addSnapshot, removeSnapshot, setPreferenceRank, setNote, setVerified, applySync, libraryOpen, moveSnapshot, selectedIds, toggleSelected],
  );
  return createElement(SavedPathwaysContext.Provider, { value }, children);
}

export function useSavedPathways(): SavedPathwaysContextValue {
  const ctx = useContext(SavedPathwaysContext);
  if (!ctx) throw new Error('useSavedPathways must be used within a SavedPathwaysProvider');
  return ctx;
}
