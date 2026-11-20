/**
 * Pure helpers for the "pathways under the starting qualification" model: each direct child of the root is
 * the top of one pathway, and every pathway is a single straight chain (no node below the root ever forks).
 * Which pathway is on show is `Pathway.activePathwayChildId`; a pathway's name is its top node's `label`
 * (default "Pathway N" by position). Kept free of React and the reducer so migration and copying are testable.
 */
import type { Pathway, PathwayTreeNode } from '../types/pathway';

export function defaultPathwayLabel(position: number): string {
  return `Pathway ${position}`;
}

/** Whether a counsellor added this pathway for the student. */
export function isCounsellorPathway(pathway: Pathway, topId: string): boolean {
  return pathway.nodes[topId]?.fromCounsellor === true;
}

/** The top node ids of every pathway, in display order: the student's own first, then the ones a counsellor added. */
export function pathwayTopIds(pathway: Pathway): string[] {
  const ids = pathway.nodes[pathway.rootId]?.childrenIds ?? [];
  return [...ids.filter((id) => !isCounsellorPathway(pathway, id)), ...ids.filter((id) => isCounsellorPathway(pathway, id))];
}

/** How many of the student's own pathways there are (what "Pathway N" counts). */
export function ownPathwayCount(pathway: Pathway): number {
  return pathwayTopIds(pathway).filter((id) => !isCounsellorPathway(pathway, id)).length;
}

/**
 * The pathway currently on show: the stored selection when it still exists, the first pathway when none has
 * been chosen (older saves), or null while the student is starting a new pathway (stored null) or has none.
 */
export function activePathwayChildId(pathway: Pathway): string | null {
  const tops = pathwayTopIds(pathway);
  if (tops.length === 0) return null;
  if (pathway.activePathwayChildId === null) return null;
  if (pathway.activePathwayChildId && tops.includes(pathway.activePathwayChildId)) return pathway.activePathwayChildId;
  return tops[0];
}

/** A pathway's name: "Pathway N (by counsellor)" for a counsellor's (numbered among those only, not renamable), else the
 * student's own name for it, else "Pathway N" counted among the student's own pathways. */
export function pathwayLabelFor(pathway: Pathway, topId: string): string {
  const tops = pathwayTopIds(pathway);
  if (isCounsellorPathway(pathway, topId)) {
    const position = tops.filter((id) => isCounsellorPathway(pathway, id)).indexOf(topId) + 1;
    return `${defaultPathwayLabel(position)} (by counsellor)`;
  }
  const custom = pathway.nodes[topId]?.label?.trim();
  if (custom) return custom;
  return defaultPathwayLabel(tops.filter((id) => !isCounsellorPathway(pathway, id)).indexOf(topId) + 1);
}

/** The pathway's nodes from its top node down, following the single child at each step. */
export function chainFromTop(pathway: Pathway, topId: string): PathwayTreeNode[] {
  const chain: PathwayTreeNode[] = [];
  let current: PathwayTreeNode | undefined = pathway.nodes[topId];
  while (current) {
    chain.push(current);
    current = current.childrenIds.length > 0 ? pathway.nodes[current.childrenIds[0]] : undefined;
  }
  return chain;
}

/** Whether `treeNodeId` is the root or sits on the pathway that is on show. */
export function isOnActivePathway(pathway: Pathway, treeNodeId: string): boolean {
  if (treeNodeId === pathway.rootId) return true;
  const active = activePathwayChildId(pathway);
  return active !== null && chainFromTop(pathway, active).some((n) => n.id === treeNodeId);
}

/**
 * A copy of `node` under a new id and parent. A copy starts unverified and un-applied (those are decisions about
 * the original), and a synthesized transfer node gets the synthetic graph node/edge ids derived from its own id.
 */
export function cloneNode(node: PathwayTreeNode, id: string, parentId: string): PathwayTreeNode {
  const clone: PathwayTreeNode = {
    ...node,
    id,
    parentId,
    childrenIds: [],
    verified: false,
    appliedForApplication: false,
    // A copy is a new pathway: its results are confirmed afresh.
    resultsConfirmed: false,
    specialScholarshipSelections: Object.fromEntries(Object.entries(node.specialScholarshipSelections ?? {}).map(([k, v]) => [k, { ...v }])),
    transfer: node.transfer ? { ...node.transfer } : null,
    label: undefined,
    // A copy is the student's own pathway, whoever made the original.
    fromCounsellor: undefined,
  };
  if (node.transfer) {
    clone.graphNodeId = `synth-node-${id}`;
    clone.edgeId = `synth-edge-${id}`;
  }
  return clone;
}

/**
 * Splits a tree that forks mid-way (saved before pathways became straight chains) into one pathway per
 * root-to-leaf path, so nothing is lost. The first path keeps the original nodes; later paths get copies of any
 * shared stages. Returns the same object when the tree is already straight chains.
 */
export function splitIntoLinearPathways(pathway: Pathway, makeId: (prefix: string) => string): Pathway {
  const root = pathway.nodes[pathway.rootId];
  if (!root) return pathway;
  const forks = Object.values(pathway.nodes).some((n) => n.parentId !== null && n.childrenIds.length > 1);
  if (!forks) return pathway;

  const leafPaths = (id: string): string[][] => {
    const node = pathway.nodes[id];
    if (!node) return [];
    if (node.childrenIds.length === 0) return [[id]];
    return node.childrenIds.flatMap((childId) => leafPaths(childId).map((path) => [id, ...path]));
  };

  const nodes: Record<string, PathwayTreeNode> = {};
  const used = new Set<string>();
  const topIds: string[] = [];
  const remap = new Map<string, string>();
  for (const topId of root.childrenIds) {
    for (const path of leafPaths(topId)) {
      let parentId = pathway.rootId;
      path.forEach((origId) => {
        const orig = pathway.nodes[origId];
        let id = origId;
        let node: PathwayTreeNode;
        if (used.has(origId)) {
          id = makeId('ptn');
          node = cloneNode(orig, id, parentId);
          if (parentId !== pathway.rootId) node.label = undefined;
        } else {
          used.add(origId);
          node = { ...orig, parentId, childrenIds: [] };
        }
        nodes[id] = node;
        if (parentId === pathway.rootId) topIds.push(id);
        else nodes[parentId] = { ...nodes[parentId], childrenIds: [id] };
        if (!remap.has(origId)) remap.set(origId, id);
        parentId = id;
      });
    }
  }
  nodes[pathway.rootId] = { ...root, childrenIds: topIds };
  const active = pathway.activePathwayChildId;
  return { ...pathway, nodes, activePathwayChildId: active ? (remap.get(active) ?? undefined) : active };
}

const LEGACY_COUNSELLOR_LABEL = /^Pathway \d+ \(by counsellor\)$/;

/**
 * Counsellor pathways were first stored with their name typed into `label`. This turns such a pathway into a proper
 * counsellor pathway (flagged, with the name worked out from its place in the list instead). Returns the same object when
 * there is nothing to change.
 */
export function migrateLegacyCounsellorLabels(pathway: Pathway): Pathway {
  const root = pathway.nodes[pathway.rootId];
  if (!root) return pathway;
  const legacy = root.childrenIds.filter((id) => {
    const node = pathway.nodes[id];
    return node && !node.fromCounsellor && LEGACY_COUNSELLOR_LABEL.test(node.label ?? '');
  });
  if (legacy.length === 0) return pathway;
  const nodes = { ...pathway.nodes };
  for (const id of legacy) nodes[id] = { ...nodes[id], fromCounsellor: true, label: undefined };
  return { ...pathway, nodes };
}
