import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from './store';

function withFoundationChild() {
  const pathway = createPathway('spm');
  return pathwayReducer(pathway, {
    type: 'ADD_CHILD',
    parentId: pathway.rootId,
    graphNodeId: 'foundation-psychology',
    edgeId: 'e-spm-foundation-psychology',
  });
}

describe('pathwayReducer institution selection resets meritScholarshipIncluded', () => {
  it('defaults meritScholarshipIncluded to true on a fresh node', () => {
    const pathway = withFoundationChild();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    expect(pathway.nodes[foundationId].meritScholarshipIncluded).toBe(true);
  });

  it('re-ticks meritScholarshipIncluded when switching to a NEW institution after it was unticked', () => {
    let pathway = withFoundationChild();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];

    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });
    pathway = pathwayReducer(pathway, { type: 'SET_MERIT_SCHOLARSHIP_INCLUDED', pathwayTreeNodeId: foundationId, included: false });
    expect(pathway.nodes[foundationId].meritScholarshipIncluded).toBe(false);

    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-taylors' });
    expect(pathway.nodes[foundationId].meritScholarshipIncluded).toBe(true);
  });

  it('does not reset meritScholarshipIncluded when deselecting an institution (institutionId: null)', () => {
    let pathway = withFoundationChild();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];

    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });
    pathway = pathwayReducer(pathway, { type: 'SET_MERIT_SCHOLARSHIP_INCLUDED', pathwayTreeNodeId: foundationId, included: false });
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: null });

    expect(pathway.nodes[foundationId].meritScholarshipIncluded).toBe(false);
  });

  it('re-ticks meritScholarshipIncluded when entering custom-institution mode after it was unticked', () => {
    let pathway = withFoundationChild();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];

    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });
    pathway = pathwayReducer(pathway, { type: 'SET_MERIT_SCHOLARSHIP_INCLUDED', pathwayTreeNodeId: foundationId, included: false });

    pathway = pathwayReducer(pathway, { type: 'SET_CUSTOM_INSTITUTION', pathwayTreeNodeId: foundationId, name: '' });
    expect(pathway.nodes[foundationId].meritScholarshipIncluded).toBe(true);
  });

  it('does not re-tick on every keystroke while typing a custom institution name', () => {
    let pathway = withFoundationChild();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];

    pathway = pathwayReducer(pathway, { type: 'SET_CUSTOM_INSTITUTION', pathwayTreeNodeId: foundationId, name: '' });
    pathway = pathwayReducer(pathway, { type: 'SET_MERIT_SCHOLARSHIP_INCLUDED', pathwayTreeNodeId: foundationId, included: false });

    pathway = pathwayReducer(pathway, { type: 'SET_CUSTOM_INSTITUTION', pathwayTreeNodeId: foundationId, name: 'S' });
    pathway = pathwayReducer(pathway, { type: 'SET_CUSTOM_INSTITUTION', pathwayTreeNodeId: foundationId, name: 'Some Uni' });

    expect(pathway.nodes[foundationId].meritScholarshipIncluded).toBe(false);
  });
});

describe('pathwayReducer selectedCourseId', () => {
  it('defaults to null on a fresh node', () => {
    const pathway = withFoundationChild();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];
    expect(pathway.nodes[foundationId].selectedCourseId).toBe(null);
  });

  it('keeps a picked course on a same-id re-dispatch (no-op)', () => {
    let pathway = withFoundationChild();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];

    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });
    pathway = pathwayReducer(pathway, { type: 'SET_COURSE', pathwayTreeNodeId: foundationId, courseId: 'Marketing' });
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });

    expect(pathway.nodes[foundationId].selectedCourseId).toBe('Marketing');
  });

  it('clears the picked course when switching to a different institution', () => {
    let pathway = withFoundationChild();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];

    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });
    pathway = pathwayReducer(pathway, { type: 'SET_COURSE', pathwayTreeNodeId: foundationId, courseId: 'Marketing' });
    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-taylors' });

    expect(pathway.nodes[foundationId].selectedCourseId).toBe(null);
  });

  it('clears the picked course when switching to a custom institution', () => {
    let pathway = withFoundationChild();
    const foundationId = pathway.nodes[pathway.rootId].childrenIds[0];

    pathway = pathwayReducer(pathway, { type: 'SET_INSTITUTION', pathwayTreeNodeId: foundationId, institutionId: 'inst-sunway' });
    pathway = pathwayReducer(pathway, { type: 'SET_COURSE', pathwayTreeNodeId: foundationId, courseId: 'Marketing' });
    pathway = pathwayReducer(pathway, { type: 'SET_CUSTOM_INSTITUTION', pathwayTreeNodeId: foundationId, name: 'Some Uni' });

    expect(pathway.nodes[foundationId].selectedCourseId).toBe(null);
  });
});

import { activePathwayChildId, pathwayLabelFor, chainFromTop, splitIntoLinearPathways } from './pathwayBranches';
import type { Pathway } from '../types/pathway';
import { newId } from './store';

function add(p: Pathway, parentId: string, graphNodeId: string, childId: string): Pathway {
  return pathwayReducer(p, { type: 'ADD_CHILD', parentId, graphNodeId, edgeId: null, childId });
}

/** SPM with Pathway 1 = foundation -> degree and Pathway 2 = diploma. */
function twoPathways(): Pathway {
  let p = createPathway('spm');
  p = add(p, p.rootId, 'foundation-compsci', 'f1');
  p = add(p, 'f1', 'degree-compsci', 'd1');
  p = add(p, p.rootId, 'diploma-compsci', 'dip');
  return p;
}

describe('pathways as straight chains under the starting card', () => {
  it('lets the starting card have several pathways but never forks below it', () => {
    let p = twoPathways();
    expect(p.nodes[p.rootId].childrenIds).toEqual(['f1', 'dip']);
    p = add(p, 'f1', 'degree-business', 'alt');
    expect(p.nodes.alt).toBeUndefined();
    expect(p.nodes.f1.childrenIds).toEqual(['d1']);
    const t = pathwayReducer(p, { type: 'ADD_TRANSFER', parentId: 'f1', transfer: { origin: 'custom', targetInstitutionId: 'inst-x', targetCountry: 'UK', yearsAbroad: 2 }, childId: 'tr' });
    expect(t.nodes.tr).toBeUndefined();
  });

  it('shows the newest pathway, and falls back to the first one when the shown pathway is removed', () => {
    let p = twoPathways();
    expect(activePathwayChildId(p)).toBe('dip');
    p = pathwayReducer(p, { type: 'SELECT_PATHWAY', topId: 'f1' });
    expect(activePathwayChildId(p)).toBe('f1');
    p = pathwayReducer(p, { type: 'REMOVE_NODE', pathwayTreeNodeId: 'f1' });
    expect(activePathwayChildId(p)).toBe('dip');
  });

  it('starts a new pathway with SELECT_PATHWAY null, then shows it once its first step is added', () => {
    let p = twoPathways();
    p = pathwayReducer(p, { type: 'SELECT_PATHWAY', topId: null });
    expect(activePathwayChildId(p)).toBeNull();
    p = add(p, p.rootId, 'foundation-business', 'f3');
    expect(activePathwayChildId(p)).toBe('f3');
  });

  it('names pathways by position and lets the student rename them', () => {
    let p = twoPathways();
    expect(pathwayLabelFor(p, 'dip')).toBe('Pathway 2');
    p = pathwayReducer(p, { type: 'RENAME_PATHWAY_BRANCH', topId: 'dip', label: '  Plan B ' });
    expect(pathwayLabelFor(p, 'dip')).toBe('Plan B');
    p = pathwayReducer(p, { type: 'RENAME_PATHWAY_BRANCH', topId: 'dip', label: '' });
    expect(pathwayLabelFor(p, 'dip')).toBe('Pathway 2');
  });

  it('copies a pathway with its choices but not its verified or applied marks', () => {
    let p = twoPathways();
    p = pathwayReducer(p, { type: 'SET_INSTITUTION', pathwayTreeNodeId: 'd1', institutionId: 'inst-apu' });
    p = pathwayReducer(p, { type: 'SET_VERIFIED', pathwayTreeNodeId: 'd1', verified: true });
    p = pathwayReducer(p, { type: 'COPY_PATHWAY', sourceTopId: 'f1', newIds: ['c1', 'c2'] });
    expect(p.nodes[p.rootId].childrenIds).toEqual(['f1', 'dip', 'c1']);
    expect(activePathwayChildId(p)).toBe('c1');
    expect(chainFromTop(p, 'c1').map((n) => n.graphNodeId)).toEqual(['foundation-compsci', 'degree-compsci']);
    expect(p.nodes.c2.selectedInstitutionId).toBe('inst-apu');
    expect(p.nodes.c2.verified).toBe(false);
    expect(p.nodes.d1.verified).toBe(true);
    expect(p.nodes.c2.parentId).toBe('c1');
  });

  it('splits a canvas that forked mid-way into one pathway per route, keeping every stage', () => {
    let p = createPathway('spm');
    p = add(p, p.rootId, 'foundation-compsci', 'f1');
    p = add(p, 'f1', 'degree-compsci', 'd1');
    // An older save: a second degree under the same foundation.
    const forked: Pathway = {
      ...p,
      nodes: {
        ...p.nodes,
        f1: { ...p.nodes.f1, childrenIds: ['d1', 'd2'] },
        d2: { ...p.nodes.d1, id: 'd2', graphNodeId: 'degree-business', parentId: 'f1' },
      },
    };
    const split = splitIntoLinearPathways(forked, newId);
    const tops = split.nodes[split.rootId].childrenIds;
    expect(tops).toHaveLength(2);
    expect(chainFromTop(split, tops[0]).map((n) => n.graphNodeId)).toEqual(['foundation-compsci', 'degree-compsci']);
    expect(chainFromTop(split, tops[1]).map((n) => n.graphNodeId)).toEqual(['foundation-compsci', 'degree-business']);
    expect(Object.values(split.nodes).every((n) => n.parentId === null || n.childrenIds.length <= 1)).toBe(true);
    expect(splitIntoLinearPathways(split, newId)).toBe(split);
  });
});
