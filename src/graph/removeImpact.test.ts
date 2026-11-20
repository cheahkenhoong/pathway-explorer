import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from './store';
import { removeImpact } from './removeImpact';

function build() {
  let p = createPathway('spm');
  p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'a_level', edgeId: null, childId: 'top1' });
  p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: 'top1', graphNodeId: 'foundation-arts-track', edgeId: null, childId: 'second1' });
  p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'a_level', edgeId: null, childId: 'top2' });
  return p;
}

describe('removeImpact', () => {
  it('flags a top stage as taking the whole pathway, named, even when it is the only stage', () => {
    const p = build();
    expect(removeImpact(p, 'top2')).toEqual({ kind: 'pathway', pathwayName: 'Pathway 2' });
    expect(removeImpact(p, 'top1')).toEqual({ kind: 'pathway', pathwayName: 'Pathway 1' });
  });
  it('flags a middle stage as taking the later stages, and the last stage as only itself', () => {
    let p = build();
    p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: 'second1', graphNodeId: 'a_level', edgeId: null, childId: 'third1' });
    expect(removeImpact(p, 'second1').kind).toBe('later-stages');
    expect(removeImpact(p, 'third1').kind).toBe('stage');
  });
});
