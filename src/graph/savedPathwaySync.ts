import type { Pathway } from '../types/pathway';
import type { LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { SavedPathwaySnapshot } from '../types/savedPathway';
import type { GraphIndex } from './traversal';
import { buildSavedPathwaySnapshot } from './buildSavedPathwaySnapshot';
import { chainFromTop, pathwayLabelFor, pathwayTopIds } from './pathwayBranches';
import { findMatchingLiveLeaves } from './pathwayMatching';
import { getAncestorChain } from './summary';
import { computeEligibilityForNode } from '../hooks/useEligibility';

/** The top card of the pathway that `treeNodeId` sits on (the child of the starting card on its way up), or null for the
 * starting card itself. */
export function pathwayTopOf(pathway: Pathway, treeNodeId: string): string | null {
  const chain = getAncestorChain(pathway, treeNodeId);
  return chain.length > 1 ? chain[1].id : null;
}

/** A saved entry rebuilt from the pathway as it is right now, keeping what the student set on the entry itself (its id, when
 * it was saved, their rank, note and verified tick). The entry is named after the pathway's own name, so renaming the
 * pathway renames it. */
export function liveSnapshotFor(
  pathway: Pathway,
  index: GraphIndex,
  pathwayTopId: string,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
  workspace: 'student' | 'counsellor',
  keep?: SavedPathwaySnapshot,
): SavedPathwaySnapshot | null {
  const chain = chainFromTop(pathway, pathwayTopId);
  const leaf = chain[chain.length - 1];
  if (!leaf) return null;
  const eligibility = computeEligibilityForNode(pathway, leaf.id, resultsByLevel, aggregateResultsByLevel, index);
  const fresh = buildSavedPathwaySnapshot(
    pathway,
    index,
    leaf.id,
    resultsByLevel,
    aggregateResultsByLevel,
    workspace,
    pathwayLabelFor(pathway, pathwayTopId),
    eligibility,
    pathwayTopId,
  );
  if (!keep) return fresh;
  return {
    ...fresh,
    id: keep.id,
    savedAt: keep.savedAt,
    preferenceRank: keep.preferenceRank,
    comparisonNote: keep.comparisonNote,
    verified: keep.verified,
  };
}

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export interface SavedPathwaySyncResult {
  /** Entries whose figures changed (or that just became linked to a pathway), in their new form. */
  updates: SavedPathwaySnapshot[];
  /** Entries whose pathway has been deleted. */
  removeIds: string[];
  /** New entries for pathways that have none yet: every pathway is in Compare automatically, nobody has to save it. */
  additions: SavedPathwaySnapshot[];
}

/**
 * Brings the Compare entries that belong to `workspace` in step with that workspace's working pathways: each linked entry is rebuilt
 * from its pathway, one whose pathway no longer exists is removed, and EVERY pathway without an entry gets one (nothing is saved by
 * hand any more; deleting the pathway is what removes it from Compare). An older entry with no link yet is linked to the pathway on
 * the canvas that matches it exactly, if there is one; otherwise it is left as it was.
 */
export function computeSavedPathwaySync(
  snapshots: SavedPathwaySnapshot[],
  workspace: 'student' | 'counsellor',
  pathway: Pathway,
  index: GraphIndex,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
): SavedPathwaySyncResult {
  const updates: SavedPathwaySnapshot[] = [];
  const removeIds: string[] = [];
  const additions: SavedPathwaySnapshot[] = [];
  /** The pathways (by top card) that already have an entry, linked or matched. */
  const covered = new Set<string>();
  for (const snapshot of snapshots) {
    if (snapshot.workspace !== workspace) continue;
    let topId = snapshot.source?.pathwayTopId ?? null;
    if (topId) {
      const top = pathway.nodes[topId];
      if (!top || top.parentId !== pathway.rootId) {
        removeIds.push(snapshot.id);
        continue;
      }
    } else {
      const leaf = findMatchingLiveLeaves(pathway, index, snapshot)[0];
      topId = leaf ? pathwayTopOf(pathway, leaf) : null;
      if (!topId) continue;
    }
    covered.add(topId);
    const next = liveSnapshotFor(pathway, index, topId, resultsByLevel, aggregateResultsByLevel, workspace, snapshot);
    if (next && stable(next) !== stable(snapshot)) updates.push(next);
  }
  for (const topId of pathwayTopIds(pathway)) {
    if (covered.has(topId)) continue;
    const fresh = liveSnapshotFor(pathway, index, topId, resultsByLevel, aggregateResultsByLevel, workspace);
    if (fresh) additions.push(fresh);
  }
  return { updates, removeIds, additions };
}
