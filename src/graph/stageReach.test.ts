import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex, validNextSteps } from './traversal';
import { stageReach } from './stageReach';
import { browseLevels } from './browse';
import { buildCandidateIndex } from './recommendCandidates';
import type { BuildInput } from './recommendCandidates';

const index = buildIndex(graph);
const next = (id: string) => validNextSteps(index, id).filter((s) => s.node.type !== 'institution');
const levels = (id: string) => browseLevels(next(id), stageReach(index, id).canDegree);
const routes = (fieldId: string, rootNodeId: string) => buildCandidateIndex({ index, fieldId, rootNodeId, resultsByLevel: {}, aggregateResultsByLevel: {} } as BuildInput).candidates;

describe('what can follow a stage', () => {
  it('is everything from a secondary qualification', () => {
    expect(stageReach(index, 'spm')).toEqual({ canDegree: true, fields: null, unis: null });
  });
  it('is only the matching degrees after a Foundation, in Malaysia or abroad', () => {
    expect([...stageReach(index, 'foundation-business').fields!]).toEqual(['business']);
    expect(levels('foundation-business')[0]).toBe('degree');
    expect(levels('foundation-business')).not.toContain('foundation');
    expect(stageReach(index, 'uk-foundation-business').canDegree).toBe(true);
    expect(routes('business', 'foundation-business').length).toBeGreaterThan(0);
    expect(routes('compsci', 'foundation-business')).toEqual([]);
  });
  it('includes the UK top-up final year after a Diploma', () => {
    const topUps = routes('business', 'diploma-business').filter((c) => c.topUp);
    expect(topUps.length).toBeGreaterThan(0);
    for (const c of topUps) expect(c.chain).toHaveLength(1);
  });
  it("moves on to Master's after a degree, with no degree routes", () => {
    expect(stageReach(index, 'degree-business').canDegree).toBe(false);
    expect(levels('degree-business')).toContain('master');
    expect(levels('degree-business')).not.toContain('degree');
  });
});
