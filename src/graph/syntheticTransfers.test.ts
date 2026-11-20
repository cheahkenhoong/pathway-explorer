import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { mergeSyntheticTransfers, localPhaseOfferingFor } from './syntheticTransfers';
import type { Pathway, PathwayTreeNode, TransferSpec } from '../types/pathway';

function node(id: string, overrides: Partial<PathwayTreeNode> = {}): PathwayTreeNode {
  return {
    id,
    graphNodeId: id,
    parentId: null,
    edgeId: null,
    childrenIds: [],
    collapsed: false,
    minimized: false,
    source: 'manual',
    selectedInstitutionId: null,
    customInstitutionName: null,
    selectedCourseId: null,
    transfer: null,
    meritScholarshipIncluded: true,
    ptptnLoanIncluded: true,
    otherScholarshipsIncluded: true,
    feeWaiversIncluded: true,
    specialScholarshipSelections: {},
    note: '',
    verified: false,
    appliedForApplication: false,
    ...overrides,
  };
}

function pathway(nodes: PathwayTreeNode[], rootId: string): Pathway {
  return {
    id: 'p',
    name: 'test',
    rootId,
    nodes: Object.fromEntries(nodes.map((n) => [n.id, n])),
    countryOrigin: 'MY',
    countryDestination: 'MY',
    createdAt: '',
    lastModified: '',
  };
}

describe('mergeSyntheticTransfers', () => {
  const baseIndex = buildIndex(graph);

  it('returns the same index reference when there are no transfers in the pathway', () => {
    const p = pathway([node('a', { graphNodeId: 'spm' })], 'a');
    expect(mergeSyntheticTransfers(p, baseIndex)).toBe(baseIndex);
  });

  it('synthesizes a Southampton 2+2 transfer node/edge and merges them into the index without mutating the base', () => {
    const transfer: TransferSpec = {
      origin: 'official',
      targetInstitutionId: 'uk-inst-university-of-southampton',
      targetCountry: 'UK',
      yearsAbroad: 2,
    };
    const p = pathway(
      [
        node('a', { graphNodeId: 'spm' }),
        node('b', { graphNodeId: 'degree-engineering', parentId: 'a', selectedInstitutionId: 'inst-southampton' }),
        node('c', { graphNodeId: 'synth-node-c', parentId: 'b', edgeId: 'synth-edge-c', transfer }),
      ],
      'a',
    );

    const merged = mergeSyntheticTransfers(p, baseIndex);

    expect(merged).not.toBe(baseIndex);
    expect(baseIndex.graph.nodes['synth-node-c']).toBeUndefined(); // base index untouched

    const syntheticNode = merged.graph.nodes['synth-node-c'];
    expect(syntheticNode).toBeDefined();
    expect(syntheticNode?.countryDestination).toBe('UK');
    expect(syntheticNode?.field).toBe('engineering');
    expect(syntheticNode?.transferMeta?.origin).toBe('official');
    // Matches phaseSplit.test.ts's real-Southampton-numbers case: the real UK rate exceeds the
    // flat package total, so this should fall back to an even tenure split.
    expect(syntheticNode?.transferMeta?.costBasis).toBe('package-fallback');
    expect(syntheticNode?.cost?.minMYR).toBe(130000);
    expect(syntheticNode?.duration?.minMonths).toBe(24);

    const edge = merged.graph.edges.find((e) => e.id === 'synth-edge-c');
    expect(edge).toBeDefined();
    expect(edge?.from).toBe('degree-engineering');
    expect(edge?.to).toBe('synth-node-c');
    expect(merged.outgoing['degree-engineering']?.some((e) => e.id === 'synth-edge-c')).toBe(true);
    expect(merged.incoming['synth-node-c']?.some((e) => e.id === 'synth-edge-c')).toBe(true);

    // Progression edges (e.g. -> uk-master-engineering) are inherited, institution picks are not.
    const outgoingFromSynthetic = merged.outgoing['synth-node-c'] ?? [];
    expect(outgoingFromSynthetic.some((e) => e.to === 'uk-master-engineering')).toBe(true);
    expect(outgoingFromSynthetic.every((e) => merged.graph.nodes[e.to]?.type !== 'institution')).toBe(true);
  });

  it('does not synthesize anything when the parent has no institution selected', () => {
    const transfer: TransferSpec = {
      origin: 'custom',
      targetInstitutionId: 'uk-inst-university-of-southampton',
      targetCountry: 'UK',
      yearsAbroad: 2,
    };
    const p = pathway(
      [
        node('a', { graphNodeId: 'spm' }),
        node('b', { graphNodeId: 'degree-engineering', parentId: 'a' }), // no selectedInstitutionId
        node('c', { graphNodeId: 'synth-node-c', parentId: 'b', edgeId: 'synth-edge-c', transfer }),
      ],
      'a',
    );
    expect(mergeSyntheticTransfers(p, baseIndex)).toBe(baseIndex);
  });

  it('synthesizes an Australia-targeted custom transfer using au-degree-{field}, not the UK graph', () => {
    const transfer: TransferSpec = {
      origin: 'custom',
      targetInstitutionId: 'au-inst-university-of-melbourne',
      targetCountry: 'AU',
      yearsAbroad: 2,
    };
    const p = pathway(
      [
        node('a', { graphNodeId: 'spm' }),
        node('b', { graphNodeId: 'degree-engineering', parentId: 'a', selectedInstitutionId: 'inst-southampton' }),
        node('c', { graphNodeId: 'synth-node-c', parentId: 'b', edgeId: 'synth-edge-c', transfer }),
      ],
      'a',
    );

    const merged = mergeSyntheticTransfers(p, baseIndex);
    const syntheticNode = merged.graph.nodes['synth-node-c'];
    expect(syntheticNode).toBeDefined();
    expect(syntheticNode?.countryDestination).toBe('AU');
    expect(syntheticNode?.name).toContain('University of Melbourne');
  });
});

describe('localPhaseOfferingFor', () => {
  const baseIndex = buildIndex(graph);

  it('returns null when the node has no transfer child', () => {
    const p = pathway([node('a', { graphNodeId: 'spm' }), node('b', { graphNodeId: 'degree-engineering', parentId: 'a', childrenIds: [] })], 'a');
    expect(localPhaseOfferingFor('b', p, baseIndex)).toBeNull();
  });

  it("prorates the parent's own local-phase duration/cost to match the Southampton 2+2 split exactly", () => {
    const transfer: TransferSpec = {
      origin: 'official',
      targetInstitutionId: 'uk-inst-university-of-southampton',
      targetCountry: 'UK',
      yearsAbroad: 2,
    };
    const p = pathway(
      [
        node('a', { graphNodeId: 'spm' }),
        node('b', {
          graphNodeId: 'degree-engineering',
          parentId: 'a',
          selectedInstitutionId: 'inst-southampton',
          childrenIds: ['c'],
        }),
        node('c', { graphNodeId: 'synth-node-c', parentId: 'b', edgeId: 'synth-edge-c', transfer }),
      ],
      'a',
    );

    const local = localPhaseOfferingFor('b', p, baseIndex);
    expect(local).toEqual({ durationMonths: 24, costMYR: 130000 });

    // Cross-check against the abroad phase from the same split (mergeSyntheticTransfers'
    // existing test) — together they should account for the whole package: 24+24mo, 130k+130k.
    const merged = mergeSyntheticTransfers(p, baseIndex);
    const abroad = merged.graph.nodes['synth-node-c'];
    expect(local!.durationMonths + (abroad?.duration?.minMonths ?? 0)).toBe(48);
    expect(local!.costMYR + (abroad?.cost?.minMYR ?? 0)).toBe(260000);
  });

  it('synthesizes a transfer to another Malaysian university using degree-{field}, with no country prefix', () => {
    const transfer: TransferSpec = {
      origin: 'custom',
      targetInstitutionId: 'inst-taylors',
      targetCountry: 'MY',
      yearsAbroad: 2,
    };
    const p = pathway(
      [
        node('a', { graphNodeId: 'spm' }),
        node('b', { graphNodeId: 'degree-engineering', parentId: 'a', childrenIds: ['c'], selectedInstitutionId: 'inst-sunway' }),
        node('c', { graphNodeId: 'synth-node-c', parentId: 'b', edgeId: 'synth-edge-c', transfer }),
      ],
      'a',
    );

    const merged = mergeSyntheticTransfers(p, baseIndex);
    const syntheticNode = merged.graph.nodes['synth-node-c'];
    expect(syntheticNode).toBeDefined();
    expect(syntheticNode?.countryDestination).toBe('MY');
    expect(syntheticNode?.name).toContain('Taylor');
    expect(syntheticNode?.cost?.minMYR).toBeGreaterThan(0);
    expect(syntheticNode?.duration?.minMonths).toBe(24);
    // The local phase is priced too, so the original card shows its share rather than the whole programme.
    expect(localPhaseOfferingFor('b', p, merged)).not.toBeNull();
  });
});
