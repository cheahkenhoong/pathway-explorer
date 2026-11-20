import { describe, expect, it } from 'vitest';
import type { GraphNode } from '../types/graph';
import { specialScholarshipsForNode, stageForGraphNode } from './specialScholarships';

function node(id: string, overrides: Partial<GraphNode> = {}): GraphNode {
  return { id, type: 'qualification', name: id, countryOrigin: 'MY', countryDestination: 'MY', ...overrides };
}

describe('stageForGraphNode', () => {
  it('recognises Foundation/Diploma/Degree by id prefix', () => {
    expect(stageForGraphNode(node('foundation-medicine'))).toBe('foundation');
    expect(stageForGraphNode(node('diploma-compsci'))).toBe('diploma');
    expect(stageForGraphNode(node('degree-law'))).toBe('degree');
  });

  it('recognises UK/AU Degree nodes as the same "degree" stage as Malaysia\'s', () => {
    expect(stageForGraphNode(node('uk-degree-medicine'))).toBe('degree');
    expect(stageForGraphNode(node('au-degree-medicine'))).toBe('degree');
  });

  it('recognises every merit-eligible-or-not generic Pre-U route, including STPM/UEC/Matrikulasi', () => {
    for (const id of ['a_level', 'ausmat', 'sace', 'cimp', 'mufy', 'ibdp', 'stpm', 'uec', 'matrikulasi']) {
      expect(stageForGraphNode(node(id))).toBe('preu');
    }
  });

  it('returns null for node types special scholarships never apply to', () => {
    expect(stageForGraphNode(node('spm'))).toBeNull();
    expect(stageForGraphNode(node('igcse'))).toBeNull();
    expect(stageForGraphNode(node('inst-sunway', { type: 'institution' }))).toBeNull();
    expect(stageForGraphNode(node('career-doctor', { type: 'career' }))).toBeNull();
  });
});

describe('specialScholarshipsForNode', () => {
  it('returns the same non-empty list for any Degree node regardless of field or country', () => {
    const my = specialScholarshipsForNode(node('degree-medicine'));
    const uk = specialScholarshipsForNode(node('uk-degree-law'));
    expect(my.length).toBeGreaterThan(0);
    expect(my).toEqual(uk);
  });

  it('is never gated by results or institution — a bare node with no other data still returns entries', () => {
    const result = specialScholarshipsForNode(node('foundation-psychology'));
    expect(result.length).toBeGreaterThan(0);
  });

  it('every entry has a non-empty plain-text criteria string, never a machine-evaluated condition', () => {
    const result = specialScholarshipsForNode(node('degree-medicine'));
    for (const s of result) {
      expect(typeof s.criteria).toBe('string');
      expect(s.criteria.length).toBeGreaterThan(0);
    }
  });

  it('returns [] for a node type with no matching stage', () => {
    expect(specialScholarshipsForNode(node('spm'))).toEqual([]);
  });
});
