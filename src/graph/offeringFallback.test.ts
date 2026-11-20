import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { fillMissingOfferings } from './offeringFallback';
import type { Edge, GraphNode } from '../types/graph';

const nodes = graph.nodes;

describe('every university + course choice has one fixed fee and duration', () => {
  it('holds for every stage -> institution row (official transfer stages are priced by their phase split)', () => {
    const gaps = graph.edges.filter(
      (e) => nodes[e.to]?.type === 'institution' && !e.from.startsWith('transfer-') && (e.offeringDurationMonths === undefined || e.offeringCostMYR === undefined),
    );
    expect(gaps.map((e) => e.id)).toEqual([]);
  });

  it('gives Monash Foundation (Science and Arts track) a fixed fee inside the stage range, flagged as an estimate', () => {
    for (const id of ['e-foundation-science-track-inst-monash', 'e-foundation-arts-track-inst-monash']) {
      const e = graph.edges.find((x) => x.id === id)!;
      expect(e.offeringEstimated).toBe(true);
      expect(e.offeringCostMYR).toBeGreaterThanOrEqual(11000);
      expect(e.offeringCostMYR).toBeLessThanOrEqual(39000);
      expect(e.offeringDurationMonths).toBe(12);
    }
  });

  it('leaves rows that already have a fee and duration untouched', () => {
    const e = graph.edges.find((x) => x.offeringCostMYR !== undefined && x.offeringDurationMonths !== undefined && nodes[x.to]?.type === 'institution')!;
    expect(e.offeringEstimated).toBeUndefined();
  });
});

describe('fillMissingOfferings', () => {
  const mk = (id: string, cost: [number, number], extra: Partial<GraphNode> = {}) => ({ id, type: 'qualification', name: id, cost: { minMYR: cost[0], maxMYR: cost[1] }, ...extra }) as unknown as GraphNode;
  const inst = { id: 'inst-x', type: 'institution', name: 'X' } as unknown as GraphNode;
  const edge = (id: string, from: string, extra: Partial<Edge> = {}): Edge => ({ id, from, to: 'inst-x', kind: 'OPTIONAL', validity: 'VALID', ...extra }) as Edge;

  it('puts a premium university in the upper half of the range and rounds to RM500', () => {
    const n = { a: mk('a', [10000, 30000]), b: mk('b', [10000, 30000]), 'inst-x': inst };
    const out = fillMissingOfferings(n, [edge('e1', 'a', { offeringCostMYR: 28000, offeringDurationMonths: 12 }), edge('e2', 'b')]);
    const filled = out.find((e) => e.id === 'e2')!;
    expect(filled.offeringCostMYR).toBe(28000 > 20000 ? 28000 : 0); // ratio 1.4 x 20000 = 28000
    expect(filled.offeringCostMYR! % 500).toBe(0);
    expect(filled.offeringEstimated).toBe(true);
  });

  it('uses typical durations for master and PhD rows', () => {
    const n = { m: mk('m', [17500, 40000], { level: 'master' } as never), p: mk('p', [21000, 50000], { level: 'phd' } as never), 'inst-x': inst };
    const out = fillMissingOfferings(n, [edge('e1', 'm', { offeringCostMYR: 30000 }), edge('e2', 'p', { offeringCostMYR: 40000 })]);
    expect(out[0].offeringDurationMonths).toBe(18);
    expect(out[1].offeringDurationMonths).toBe(36);
  });

  it('skips official transfer stages', () => {
    const n = { 'transfer-FA-001-local': mk('transfer-FA-001-local', [1, 2]), 'inst-x': inst };
    const e = edge('t', 'transfer-FA-001-local');
    expect(fillMissingOfferings(n, [e])[0]).toBe(e);
  });
});
