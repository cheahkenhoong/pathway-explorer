import { describe, expect, it } from 'vitest';
import { netFeeForRow } from './UniversitiesCoursesButton';
import { graph } from '../../data/seed';
import type { Edge } from '../../types/graph';

describe('netFeeForRow breakdown fields', () => {
  it('reports the percentage and kind for a UK/AU tuition scholarship', () => {
    const node = graph.nodes['uk-degree-business'] ?? Object.values(graph.nodes).find((n) => n.countryDestination === 'UK' && n.type === 'programme')!;
    const edge = { id: 'e', from: node.id, to: 'x', kind: 'OPTIONAL', validity: 'VALID', offeringScholarshipPct: 10 } as Edge;
    const row = netFeeForRow(edge, 'x', 100000, node, null, null, true)!;
    expect(row.kind).toBe('tuition');
    expect(row.waiverPercent).toEqual({ min: 10, max: 10 });
    expect(row.grossMYR - row.netMYR).toBe(10000);
  });

  it('returns nothing when the merit scholarship is switched off', () => {
    const node = Object.values(graph.nodes).find((n) => n.countryDestination === 'UK' && n.type === 'programme')!;
    const edge = { id: 'e', from: node.id, to: 'x', kind: 'OPTIONAL', validity: 'VALID', offeringScholarshipPct: 10 } as Edge;
    expect(netFeeForRow(edge, 'x', 100000, node, null, null, false)).toBeNull();
  });
});

describe('netFeeForRow with instant waivers', () => {
  const node = () => Object.values(graph.nodes).find((n) => n.countryDestination === 'UK' && n.type === 'programme')!;
  const edge = (node: { id: string }) => ({ id: 'e', from: node.id, to: 'x', kind: 'OPTIONAL', validity: 'VALID', offeringScholarshipPct: 10 }) as Edge;

  it('subtracts the instant waiver after the scholarship', () => {
    const n = node();
    const row = netFeeForRow(edge(n), 'x', 100000, n, null, null, true, 1500)!;
    expect(row.scholarshipMYR).toBe(10000);
    expect(row.instantWaiverMYR).toBe(1500);
    expect(row.netMYR).toBe(88500);
  });

  it('still shows a net fee when only an instant waiver applies (no scholarship)', () => {
    const n = node();
    const row = netFeeForRow(edge(n), 'x', 100000, n, null, null, false, 800)!;
    expect(row.kind).toBeNull();
    expect(row.scholarshipMYR).toBe(0);
    expect(row.netMYR).toBe(99200);
  });

  it('returns nothing when neither a scholarship nor an instant waiver applies', () => {
    const n = node();
    expect(netFeeForRow(edge(n), 'x', 100000, n, null, null, false, 0)).toBeNull();
  });
});
