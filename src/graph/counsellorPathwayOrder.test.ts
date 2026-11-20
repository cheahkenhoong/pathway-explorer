import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from './store';
import { activePathwayChildId, migrateLegacyCounsellorLabels, ownPathwayCount, pathwayLabelFor, pathwayTopIds } from './pathwayBranches';
import type { Pathway } from '../types/pathway';

function addPathway(pathway: Pathway, id: string, byCounsellor = false): Pathway {
  let next = pathwayReducer(pathway, { type: 'ADD_CHILD', parentId: pathway.rootId, graphNodeId: 'foundation-psychology', edgeId: null, childId: id, initialInstitutionId: null, initialCourseId: null });
  if (byCounsellor) next = pathwayReducer(next, { type: 'MARK_COUNSELLOR_PATHWAY', topId: id });
  return next;
}

describe('counsellor pathways in the list', () => {
  // student 1, counsellor 1, student 2, counsellor 2: added in that order
  let pathway = createPathway('spm');
  pathway = addPathway(pathway, 'a');
  pathway = addPathway(pathway, 'b', true);
  pathway = addPathway(pathway, 'c');
  pathway = addPathway(pathway, 'd', true);

  it('lists the student’s own pathways first, then the counsellor’s, however they were added', () => {
    expect(pathwayTopIds(pathway)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('numbers the two kinds separately', () => {
    expect(['a', 'c', 'b', 'd'].map((id) => pathwayLabelFor(pathway, id))).toEqual([
      'Pathway 1',
      'Pathway 2',
      'Pathway 1 (by counsellor)',
      'Pathway 2 (by counsellor)',
    ]);
    expect(ownPathwayCount(pathway)).toBe(2);
  });

  it('cannot be renamed', () => {
    const renamed = pathwayReducer(pathway, { type: 'RENAME_PATHWAY_BRANCH', topId: 'b', label: 'Mine now' });
    expect(pathwayLabelFor(renamed, 'b')).toBe('Pathway 1 (by counsellor)');
    const ownRenamed = pathwayReducer(pathway, { type: 'RENAME_PATHWAY_BRANCH', topId: 'a', label: 'Mine' });
    expect(pathwayLabelFor(ownRenamed, 'a')).toBe('Mine');
  });

  it('renumbers when one is deleted', () => {
    const without = pathwayReducer(pathway, { type: 'REMOVE_NODE', pathwayTreeNodeId: 'b' });
    expect(pathwayLabelFor(without, 'd')).toBe('Pathway 1 (by counsellor)');
  });

  it('shows the student’s first own pathway by default, not a counsellor one added earlier', () => {
    let only = createPathway('spm');
    only = addPathway(only, 'b', true);
    only = addPathway(only, 'a');
    expect(activePathwayChildId({ ...only, activePathwayChildId: undefined })).toBe('a');
  });

  it('a copy of a counsellor pathway is the student’s own, and renamable', () => {
    const copied = pathwayReducer(pathway, { type: 'COPY_PATHWAY', sourceTopId: 'b', newIds: ['x1'] });
    const top = copied.nodes[copied.rootId].childrenIds.find((id) => !['a', 'b', 'c', 'd'].includes(id));
    expect(top).toBeDefined();
    expect(copied.nodes[top as string].fromCounsellor).toBeUndefined();
    expect(pathwayLabelFor(copied, top as string)).toBe('Pathway 3');
  });

  it('turns a counsellor pathway saved with its name typed in as the label into a proper one', () => {
    let legacy = createPathway('spm');
    legacy = addPathway(legacy, 'a');
    legacy = addPathway(legacy, 'b');
    legacy = { ...legacy, nodes: { ...legacy.nodes, b: { ...legacy.nodes.b, label: 'Pathway 2 (by counsellor)' } } };
    const migrated = migrateLegacyCounsellorLabels(legacy);
    expect(migrated.nodes.b.fromCounsellor).toBe(true);
    expect(pathwayLabelFor(migrated, 'b')).toBe('Pathway 1 (by counsellor)');
    expect(pathwayLabelFor(migrated, 'a')).toBe('Pathway 1');
    expect(migrateLegacyCounsellorLabels(migrated)).toBe(migrated);
  });
});
