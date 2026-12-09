import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex, validNextSteps } from './traversal';
import { chainForOffering, courseLevelOf, courseOfferings, searchProgrammes } from './programmeSearch';
import { PROGRAMME_SEARCH_ALIASES } from '../data/programmeSearchAliases';

const index = buildIndex(graph);
const fromSpm = validNextSteps(index, 'spm').filter((s) => s.node.type !== 'institution');
const top = (q: string) => searchProgrammes(q, index, fromSpm).map((m) => m.nodeId);

describe('programme search', () => {
  it('finds pre-university and professional programmes by name or short name', () => {
    expect(top('a-level')[0]).toBe('a_level');
    expect(top('alevel')[0]).toBe('a_level');
    expect(top('ausmat')[0]).toBe('ausmat');
    expect(top('acca')[0]).toBe('acca-direct');
    expect(top('acca')).not.toContain('ibdp');
    expect(top('stpm')[0]).toBe('stpm');
    expect(top('matrik')[0]).toBe('matrikulasi');
  });
  it('finds Diplomas and Foundations, and never a degree', () => {
    expect(top('diploma business')).toContain('diploma-business');
    for (const m of searchProgrammes('business', index, fromSpm, 50)) expect(m.level).not.toBe('degree' as never);
  });
  it('only searches what follows the starting point', () => {
    const fromALevel = validNextSteps(index, 'a_level').filter((s) => s.node.type !== 'institution');
    expect(searchProgrammes('ausmat', index, fromALevel)).toEqual([]);
  });
  it('only aliases real programmes', () => {
    for (const id of Object.keys(PROGRAMME_SEARCH_ALIASES)) expect(graph.nodes[id], id).toBeDefined();
  });
  it('lists the colleges, cheapest first, and keeps a programme with none addable', () => {
    const aLevel = courseOfferings(index, fromSpm.filter((s) => s.node.id === 'a_level'));
    expect(aLevel.map((o) => o.instId)).toContain('inst-mckl');
    const fees = aLevel.map((o) => o.costMYR ?? Infinity);
    expect(fees).toEqual([...fees].sort((a, b) => a - b));
    const stpm = courseOfferings(index, fromSpm.filter((s) => s.node.id === 'stpm'));
    expect(stpm).toMatchObject([{ instId: null }]);
    expect(chainForOffering(stpm[0])).toEqual([{ graphNodeId: 'stpm', institution: { kind: 'none' } }]);
  });
  it('gives MCKL its courses from SPM', () => {
    const levels = new Set(courseOfferings(index, fromSpm).filter((o) => o.instId === 'inst-mckl').map((o) => o.level));
    expect(levels).toEqual(new Set(['preu', 'foundation', 'diploma']));
    expect(fromSpm.some((s) => courseLevelOf(s) === null)).toBe(false);
  });
});
