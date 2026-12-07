import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex, validNextSteps } from './traversal';
import { buildCandidateIndex } from './recommendCandidates';

const index = buildIndex(graph);
const monash = 'au-inst-monash-university';

describe('MUFY leads into Australian degrees', () => {
  it('offers every open Australian degree from MUFY, but none in the UK', () => {
    const abroad = validNextSteps(index, 'mufy').filter((s) => s.node.type !== 'institution' && s.node.countryDestination !== 'MY');
    expect(new Set(abroad.map((s) => s.node.countryDestination))).toEqual(new Set(['AU']));
    const unis = validNextSteps(index, 'au-degree-business').filter((s) => s.node.type === 'institution');
    expect(abroad.map((s) => s.node.id)).toContain('au-degree-business');
    expect(unis.length).toBeGreaterThan(5);
  });
  it("shows Monash Malaysia's MUFY in the pre-university route to Monash", () => {
    const data = buildCandidateIndex({ index, fieldId: 'business', rootNodeId: 'spm', resultsByLevel: {}, aggregateResultsByLevel: {} } as Parameters<typeof buildCandidateIndex>[0]);
    const viaMufy = data.candidates.filter((c) => c.intent === 'local-pre+abroad' && c.stages[0].graphNodeId === 'mufy');
    expect(viaMufy.some((c) => c.finalUniId === monash && c.stages[0].providerId === 'inst-monash')).toBe(true);
    expect(viaMufy.some((c) => c.finalUniId !== monash)).toBe(true);
    expect(viaMufy.every((c) => c.dest === 'AU')).toBe(true);
  });
});
