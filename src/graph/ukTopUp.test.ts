import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex, validNextSteps } from './traversal';
import { directTopUps, topUpRoutesFrom, topUpUniversities } from './ukTopUp';

const index = buildIndex(graph);
const stepsFrom = (id: string) => validNextSteps(index, id).filter((s) => s.node.type !== 'institution');

describe('Diploma + UK Top-Up Degree', () => {
  it('offers both stages from SPM, each Diploma paired with its own UK final year', () => {
    const routes = topUpRoutesFrom(index, stepsFrom('spm'));
    expect(routes.map((r) => r.fieldId)).toContain('business');
    for (const r of routes) {
      expect(r.diploma?.node.id).toBe(`diploma-${r.fieldId}`);
      expect(r.topUp.node.id).toBe(`uk-degree-topup-${r.fieldId}`);
      expect(topUpUniversities(index, r).length).toBeGreaterThan(0);
    }
  });
  it('offers only the UK year to a student already on a Diploma', () => {
    const options = stepsFrom('diploma-business');
    expect(topUpRoutesFrom(index, options)).toEqual([]);
    expect(directTopUps(options)).toMatchObject([{ fieldId: 'business', diploma: null }]);
  });
  it('prices only the UK year, cheapest first', () => {
    const [route] = directTopUps(stepsFrom('diploma-business'));
    const list = topUpUniversities(index, route);
    const fees = list.map((u) => u.feeMYR ?? Infinity);
    expect(fees).toEqual([...fees].sort((a, b) => a - b));
    // Two of the three years are credited by the Diploma, so the fee is well under the full programme's.
    for (const u of list) if (u.feeMYR != null) expect(u.feeMYR).toBeLessThan((u.option.edge.offeringCostMYR ?? 0) / 2);
  });
});
