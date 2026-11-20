import { describe, expect, it } from 'vitest';
import { graph } from './index';

describe('Master of Clinical Psychology offerings', () => {
  const offerings = graph.edges.filter((e) => e.from === 'master-clinical-psych' && e.to.startsWith('inst-'));
  const masterUnis = graph.edges.filter((e) => e.from === 'master-psychology' && e.to.startsWith('inst-')).map((e) => e.to).sort();

  it('lists the universities that run a psychology Master\'s, so a university and course can be chosen', () => {
    expect(offerings.map((e) => e.to).sort()).toEqual(masterUnis);
    expect(offerings.length).toBeGreaterThan(0);
  });
  it('uses the clinical programme\'s 2-year duration and a fee from the dataset', () => {
    for (const e of offerings) {
      expect(e.offeringDurationMonths).toBe(24);
      expect(e.offeringCostMYR).toBeGreaterThan(0);
    }
  });
  it('keeps the node\'s institution count in step with the offerings', () => {
    expect(graph.nodes['master-clinical-psych'].institutionCount).toBe(offerings.length);
  });
  it('has unique edge ids', () => {
    const ids = graph.edges.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
