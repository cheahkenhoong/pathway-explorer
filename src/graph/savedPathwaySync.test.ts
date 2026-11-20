import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from './store';
import { buildIndex } from './traversal';
import { graph } from '../data/seed';
import { chainFromTop, pathwayTopIds } from './pathwayBranches';
import { computeSavedPathwaySync, liveSnapshotFor, pathwayTopOf } from './savedPathwaySync';
import { buildSavedPathwaySnapshot } from './buildSavedPathwaySnapshot';
import type { SavedPathwaySnapshot } from '../types/savedPathway';

const index = buildIndex(graph);

function withFoundation() {
  const pathway = createPathway('spm');
  const added = pathwayReducer(pathway, {
    type: 'ADD_CHILD',
    parentId: pathway.rootId,
    graphNodeId: 'foundation-psychology',
    edgeId: 'e-spm-foundation-psychology',
  });
  const topId = pathwayTopIds(added)[0];
  return { pathway: added, topId };
}

function save(pathway: ReturnType<typeof createPathway>, topId: string): SavedPathwaySnapshot {
  const snapshot = liveSnapshotFor(pathway, index, topId, {}, {}, 'student');
  if (!snapshot) throw new Error('no snapshot');
  return snapshot;
}

describe('computeSavedPathwaySync', () => {
  it('links a saved entry to its pathway and names it after the pathway', () => {
    const { pathway, topId } = withFoundation();
    const snapshot = save(pathway, topId);
    expect(snapshot.source).toEqual({ pathwayTopId: topId });
    expect(snapshot.name).toBe('Pathway 1');
    expect(computeSavedPathwaySync([snapshot], 'student', pathway, index, {}, {})).toEqual({ updates: [], removeIds: [] });
  });

  it('updates the entry when the pathway is edited, keeping rank, note and verified', () => {
    const { pathway, topId } = withFoundation();
    const snapshot = { ...save(pathway, topId), preferenceRank: 2, comparisonNote: 'my pick', verified: true };
    const withSunway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: topId, institutionId: 'inst-sunway' });
    const { updates, removeIds } = computeSavedPathwaySync([snapshot], 'student', withSunway, index, {}, {});
    expect(removeIds).toEqual([]);
    expect(updates).toHaveLength(1);
    expect(updates[0].id).toBe(snapshot.id);
    expect(updates[0].finalUniversityName).toMatch(/sunway/i);
    expect(updates[0].preferenceRank).toBe(2);
    expect(updates[0].comparisonNote).toBe('my pick');
    expect(updates[0].verified).toBe(true);
    // Once applied, nothing further changes.
    expect(computeSavedPathwaySync(updates, 'student', withSunway, index, {}, {}).updates).toEqual([]);
  });

  it('follows a lengthened pathway and a renamed pathway', () => {
    const { pathway, topId } = withFoundation();
    const snapshot = save(pathway, topId);
    const degree = index.graph.edges.find((e) => e.from === 'foundation-psychology' && e.to.startsWith('degree-'));
    expect(degree).toBeDefined();
    const longer = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: topId, graphNodeId: degree!.to, edgeId: degree!.id });
    const renamed = pathwayReducer(longer, { type: 'RENAME_PATHWAY_BRANCH', topId, label: 'Psychology route' });
    const { updates } = computeSavedPathwaySync([snapshot], 'student', renamed, index, {}, {});
    expect(updates[0].stages).toHaveLength(snapshot.stages.length + 1);
    expect(updates[0].name).toBe('Psychology route');
  });

  it('removes the entry when its pathway is deleted', () => {
    const { pathway, topId } = withFoundation();
    const snapshot = save(pathway, topId);
    const deleted = pathwayReducer(pathway, { type: 'REMOVE_NODE', pathwayTreeNodeId: topId });
    expect(computeSavedPathwaySync([snapshot], 'student', deleted, index, {}, {}).removeIds).toEqual([snapshot.id]);
  });

  it('leaves the other workspace alone', () => {
    const { pathway, topId } = withFoundation();
    const snapshot = save(pathway, topId);
    const deleted = pathwayReducer(pathway, { type: 'REMOVE_NODE', pathwayTreeNodeId: topId });
    expect(computeSavedPathwaySync([snapshot], 'counsellor', deleted, index, {}, {})).toEqual({ updates: [], removeIds: [] });
  });

  it('links an older, unlinked entry to the pathway that matches it exactly', () => {
    const { pathway, topId } = withFoundation();
    const leaf = chainFromTop(pathway, topId).at(-1)!;
    const old = buildSavedPathwaySnapshot(pathway, index, leaf.id, {}, {}, 'student', 'Old name', null);
    expect(old.source).toBeUndefined();
    const { updates } = computeSavedPathwaySync([old], 'student', pathway, index, {}, {});
    expect(updates[0].source).toEqual({ pathwayTopId: topId });
  });

  it('leaves an older entry alone when no pathway matches it', () => {
    const { pathway, topId } = withFoundation();
    const leaf = chainFromTop(pathway, topId).at(-1)!;
    const old = buildSavedPathwaySnapshot(pathway, index, leaf.id, {}, {}, 'student', 'Old name', null);
    const changed = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: topId, institutionId: 'inst-sunway' });
    expect(computeSavedPathwaySync([old], 'student', changed, index, {}, {})).toEqual({ updates: [], removeIds: [] });
  });
});

describe('pathwayTopOf', () => {
  it('is the child of the starting card on the way to a node, and null for the starting card', () => {
    const { pathway, topId } = withFoundation();
    expect(pathwayTopOf(pathway, topId)).toBe(topId);
    expect(pathwayTopOf(pathway, pathway.rootId)).toBeNull();
  });
});
