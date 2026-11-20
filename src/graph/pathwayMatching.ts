import type { Pathway } from '../types/pathway';
import type { SavedPathwaySnapshot } from '../types/savedPathway';
import type { GraphIndex } from './traversal';
import { getAncestorChain } from './summary';
import { resolvedCourseNameFor } from './buildSavedPathwaySnapshot';

/**
 * "Same pathway details" (per explicit user request — verifying on the canvas should show up as
 * verified in Saved Pathways, and vice versa, for the SAME pathway) means the same root-to-leaf
 * route: every stage's graph node, chosen university, and chosen course, in order. Deliberately
 * NOT identity-based (no treeNodeId/snapshot id involved) — a saved snapshot is a frozen copy with
 * no live link back to the branch it came from (see SavedPathwaySnapshot's own doc comment), so
 * "the same pathway" can only ever mean "resolves to the same details", not "is the same object".
 */
interface StageIdentity {
  graphNodeId: string;
  universityName: string | null;
  courseName: string | null;
}

function liveChainIdentity(pathway: Pathway, index: GraphIndex, treeNodeId: string): StageIdentity[] {
  return getAncestorChain(pathway, treeNodeId).map((treeNode) => {
    const graphNode = index.graph.nodes[treeNode.graphNodeId];
    const universityName = treeNode.customInstitutionName
      ? treeNode.customInstitutionName
      : treeNode.selectedInstitutionId
        ? (index.graph.nodes[treeNode.selectedInstitutionId]?.name ?? null)
        : null;
    return {
      graphNodeId: treeNode.graphNodeId,
      universityName,
      courseName: resolvedCourseNameFor(treeNode, graphNode, index),
    };
  });
}

function snapshotIdentity(snapshot: SavedPathwaySnapshot): StageIdentity[] {
  return snapshot.stages.map((s) => ({ graphNodeId: s.graphNodeId, universityName: s.universityName, courseName: s.courseName }));
}

function sameIdentity(a: StageIdentity[], b: StageIdentity[]): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (stage, i) => stage.graphNodeId === b[i].graphNodeId && stage.universityName === b[i].universityName && stage.courseName === b[i].courseName,
  );
}

/** Every saved snapshot whose route/university/course exactly matches the live chain ending at
 * `treeNodeId` — called from GraphCanvas.tsx's own "Verified" checkbox so ticking it on the canvas
 * also ticks every saved copy of that same pathway. */
export function findMatchingSnapshots(
  pathway: Pathway,
  index: GraphIndex,
  treeNodeId: string,
  snapshots: SavedPathwaySnapshot[],
): SavedPathwaySnapshot[] {
  const identity = liveChainIdentity(pathway, index, treeNodeId);
  return snapshots.filter((s) => sameIdentity(identity, snapshotIdentity(s)));
}

/** Every LEAF, non-root tree node (the only nodes that ever render their own "Check Your Path"
 * checkbox — see GraphCanvas.tsx's `!hasChildren && !isRoot` gate) whose chain matches `snapshot`
 * exactly — called from the saved-pathway-verified broadcast listener (see
 * SAVED_PATHWAY_VERIFIED_EVENT) so ticking Verified in Saved Pathways/Compare Pathways also ticks
 * the matching branch on the canvas, in whichever workspace it lives. */
export function findMatchingLiveLeaves(pathway: Pathway, index: GraphIndex, snapshot: SavedPathwaySnapshot): string[] {
  const identity = snapshotIdentity(snapshot);
  const matches: string[] = [];
  for (const node of Object.values(pathway.nodes)) {
    if (node.childrenIds.length > 0 || node.parentId === null) continue;
    if (sameIdentity(liveChainIdentity(pathway, index, node.id), identity)) matches.push(node.id);
  }
  return matches;
}

/** Broadcast when a saved snapshot's Verified checkbox changes (SavedPathwaysLibrary.tsx,
 * CompareTable.tsx) — plain DOM CustomEvent, not shared state, matching this codebase's
 * scrollToCard.ts/useSpotlight.ts pattern: the listener (App.tsx's PathwayExplorer, one instance
 * per workspace, both always mounted) needs to reach into whichever workspace's live tree the
 * snapshot was saved from, which isn't otherwise reachable from where the saved-pathway UI lives. */
export const SAVED_PATHWAY_VERIFIED_EVENT = 'pathway-explorer:saved-pathway-verified';

export interface SavedPathwayVerifiedDetail {
  workspace: 'student' | 'counsellor';
  verified: boolean;
  snapshot: SavedPathwaySnapshot;
}

export function broadcastSavedPathwayVerified(snapshot: SavedPathwaySnapshot, verified: boolean): void {
  const detail: SavedPathwayVerifiedDetail = { workspace: snapshot.workspace, verified, snapshot };
  window.dispatchEvent(new CustomEvent<SavedPathwayVerifiedDetail>(SAVED_PATHWAY_VERIFIED_EVENT, { detail }));
}
