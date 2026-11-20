import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from './store';
import { buildIndex } from './traversal';
import { graph } from '../data/seed';
import { sampleOutcome } from './sampleOutcome';
import type { SampleResult } from '../eligibility/sampleResults';

const index = buildIndex(graph);
const eightA: SampleResult = {
  results: ['Bahasa Melayu', 'English', 'Mathematics', 'Sejarah', 'Science', 'Physics', 'Chemistry', 'Biology'].map((subject) => ({ subject, grade: 'A+' })),
};

function foundationWith(institutionId: string | null) {
  let p = createPathway('spm');
  p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'foundation-business', edgeId: 'e-spm-foundation-business', childId: 'f' });
  if (institutionId) p = pathwayReducer(p, { type: 'SET_INSTITUTION', pathwayTreeNodeId: 'f', institutionId });
  return p;
}

describe('sampleOutcome waiver across universities', () => {
  it('reads as the range across all universities even when a university is already chosen', () => {
    const chosen = foundationWith('inst-sunway');
    const ctx = { pathway: chosen, index, treeNodeId: 'f', levelId: 'spm', resultsByLevel: {}, aggregateResultsByLevel: {} };
    const own = sampleOutcome(ctx, eightA).merit!;
    const any = sampleOutcome(ctx, eightA, { anyUniversity: true }).merit!;
    expect(own.waiverPercent!.min).toBe(own.waiverPercent!.max); // one university: a fixed figure
    expect(any.waiverPercent!.min).toBeLessThan(any.waiverPercent!.max); // all universities: a range
    // the same answer as a card with no university at all
    const none = sampleOutcome({ ...ctx, pathway: foundationWith(null) }, eightA).merit!;
    expect(any.waiver).toBe(none.waiver);
  });
});
