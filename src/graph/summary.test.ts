import { describe, expect, it } from 'vitest';
import type { Pathway, PathwayTreeNode, TransferSpec } from '../types/pathway';
import type { Graph, GraphNode } from '../types/graph';
import { buildIndex } from './traversal';
import { computeChainSummary, deepestDescendantId, nearestRealAncestor } from './summary';

function node(
  id: string,
  graphNodeId: string,
  parentId: string | null,
  transfer: TransferSpec | null = null,
  childrenIds: string[] = [],
): PathwayTreeNode {
  return {
    id,
    graphNodeId,
    parentId,
    edgeId: null,
    childrenIds,
    collapsed: false,
    minimized: false,
    source: 'manual',
    selectedInstitutionId: null,
    customInstitutionName: null,
    selectedCourseId: null,
    transfer,
    meritScholarshipIncluded: true,
    ptptnLoanIncluded: true,
    otherScholarshipsIncluded: true,
    feeWaiversIncluded: true,
    specialScholarshipSelections: {},
    note: '',
    verified: false,
    appliedForApplication: false,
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

describe('nearestRealAncestor', () => {
  it('returns the immediate parent when it is a real node', () => {
    const p = pathway([node('a', 'spm', null), node('b', 'degree-compsci', 'a')], 'a');
    expect(nearestRealAncestor(p, 'b')?.id).toBe('a');
  });

  it('skips over a synthetic transfer node to find the nearest real ancestor', () => {
    const transferSpec: TransferSpec = { origin: 'custom', targetInstitutionId: 'uk-inst-x', targetCountry: 'UK', yearsAbroad: 2 };
    const p = pathway(
      [
        node('a', 'spm', null),
        node('b', 'degree-compsci', 'a'),
        node('c', 'synth-node-c', 'b', transferSpec),
        node('d', 'uk-master-compsci', 'c'),
      ],
      'a',
    );
    // Evaluating 'd' should resolve its "real" parent as 'b' (the actual degree node), not 'c'
    // (the transfer node itself), since results are only ever entered under real graph node ids.
    expect(nearestRealAncestor(p, 'd')?.id).toBe('b');
  });

  it('returns undefined at the root (no ancestors)', () => {
    const p = pathway([node('a', 'spm', null)], 'a');
    expect(nearestRealAncestor(p, 'a')).toBeUndefined();
  });

  it('skips multiple consecutive transfer nodes', () => {
    const spec: TransferSpec = { origin: 'official', targetInstitutionId: 'uk-inst-x', targetCountry: 'UK', yearsAbroad: 2 };
    const p = pathway(
      [
        node('a', 'spm', null),
        node('b', 'degree-engineering', 'a'),
        node('c', 'synth-node-c', 'b', spec),
        node('d', 'synth-node-d', 'c', spec),
        node('e', 'uk-master-engineering', 'd'),
      ],
      'a',
    );
    expect(nearestRealAncestor(p, 'e')?.id).toBe('b');
  });
});

describe('deepestDescendantId', () => {
  it('returns the node itself when it has no children', () => {
    const p = pathway([node('a', 'spm', null)], 'a');
    expect(deepestDescendantId(p, 'a')).toBe('a');
  });

  it('walks straight down a single unbranched chain to its leaf', () => {
    const p = pathway(
      [
        node('a', 'spm', null, null, ['b']),
        node('b', 'degree-compsci', 'a', null, ['c']),
        node('c', 'career-compsci', 'b'),
      ],
      'a',
    );
    expect(deepestDescendantId(p, 'a')).toBe('c');
  });

  it('picks the deeper of two forked branches below a node', () => {
    // b forks into a short branch (c) and a longer one (d -> e).
    const p = pathway(
      [
        node('a', 'spm', null, null, ['b']),
        node('b', 'degree-compsci', 'a', null, ['c', 'd']),
        node('c', 'career-compsci', 'b'),
        node('d', 'master-compsci', 'b', null, ['e']),
        node('e', 'phd-compsci', 'd'),
      ],
      'a',
    );
    expect(deepestDescendantId(p, 'b')).toBe('e');
    expect(deepestDescendantId(p, 'a')).toBe('e');
  });
});

describe('computeChainSummary upToNodeName', () => {
  function graphNode(id: string, name: string): GraphNode {
    return { id, type: 'qualification', name, countryOrigin: 'MY', countryDestination: 'MY' };
  }

  function indexFor(nodes: GraphNode[]) {
    const graph: Graph = { nodes: Object.fromEntries(nodes.map((n) => [n.id, n])), edges: [] };
    return buildIndex(graph);
  }

  it('names the chain by its last (selected) node, not the root', () => {
    const p = pathway(
      [node('a', 'spm', null, null, ['b']), node('b', 'degree-compsci', 'a')],
      'a',
    );
    const index = indexFor([graphNode('spm', 'SPM'), graphNode('degree-compsci', "Bachelor's — Computer Science")]);
    const summary = computeChainSummary(p, index, 'b', 0);
    expect(summary.upToNodeName).toBe("Bachelor's — Computer Science");
  });
});
