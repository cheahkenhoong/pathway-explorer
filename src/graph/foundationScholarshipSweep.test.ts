import { describe, expect, it } from 'vitest';
import { computeMeritTierForNode } from './meritTier';
import { createPathway, pathwayReducer } from './store';
import { buildIndex, validNextSteps } from './traversal';
import { graph } from '../data/seed';

const index = buildIndex(graph);
const sixAPlus = Array.from({ length: 6 }, (_, i) => ({ subject: `Subject${i}`, grade: 'A+' }));

function addChild(pathwayIn: ReturnType<typeof createPathway>, parentId: string, graphNodeId: string) {
  const parentGraphNodeId = pathwayIn.nodes[parentId].graphNodeId;
  const option = validNextSteps(index, parentGraphNodeId).find((o) => o.node.id === graphNodeId);
  if (!option) return null;
  const pathway = pathwayReducer(pathwayIn, { type: 'ADD_CHILD', parentId, graphNodeId, edgeId: option.edge.id });
  const childId = pathway.nodes[parentId].childrenIds[pathway.nodes[parentId].childrenIds.length - 1];
  return { pathway, childId };
}

describe('sweep: every MY foundation-{field} node shows a non-excluded merit tier given SPM results', () => {
  const fieldIds = Object.values(index.graph.nodes)
    .filter((n) => n.id.startsWith('foundation-'))
    .map((n) => n.field)
    .filter((f): f is string => Boolean(f));

  it('lists the fields found (sanity: should be ~32)', () => {
    console.log('MY foundation fields:', fieldIds.length, fieldIds.sort().join(', '));
    expect(fieldIds.length).toBeGreaterThan(20);
  });

  for (const fieldId of fieldIds) {
    it(`foundation-${fieldId} is not excluded`, () => {
      const pathway = createPathway('spm');
      const added = addChild(pathway, pathway.rootId, `foundation-${fieldId}`);
      expect(added).not.toBeNull();
      const info = computeMeritTierForNode(added!.pathway, index, added!.childId, { spm: sixAPlus }, {});
      expect(info).not.toBeNull();
      if (info!.excluded) {
        console.log(`EXCLUDED: foundation-${fieldId}`, info!.reason);
      }
      expect(info!.excluded).toBe(false);
    });
  }
});

describe('sweep: every UK uk-foundation-{field} node has offeringScholarshipPct on at least one edge', () => {
  const ukFoundationNodeIds = Object.values(index.graph.nodes)
    .filter((n) => n.id.startsWith('uk-foundation-'))
    .map((n) => n.id);

  it('lists the nodes found', () => {
    console.log('UK foundation nodes:', ukFoundationNodeIds.length);
    expect(ukFoundationNodeIds.length).toBeGreaterThan(20);
  });

  for (const nodeId of ukFoundationNodeIds) {
    it(`${nodeId} has at least one offeringScholarshipPct edge`, () => {
      const edges = index.graph.edges.filter((e) => e.from === nodeId);
      const withPct = edges.filter((e) => e.offeringScholarshipPct !== undefined);
      if (withPct.length === 0) {
        console.log(`NO SCHOLARSHIP DATA: ${nodeId} (${edges.length} edges)`);
      }
      expect(withPct.length).toBeGreaterThan(0);
    });
  }
});

describe('sweep: every AU au-foundation-{field} node has offeringScholarshipPct on at least one edge', () => {
  const auFoundationNodeIds = Object.values(index.graph.nodes)
    .filter((n) => n.id.startsWith('au-foundation-'))
    .map((n) => n.id);

  it('lists the nodes found', () => {
    console.log('AU foundation nodes:', auFoundationNodeIds.length);
    expect(auFoundationNodeIds.length).toBeGreaterThan(20);
  });

  for (const nodeId of auFoundationNodeIds) {
    it(`${nodeId} has at least one offeringScholarshipPct edge`, () => {
      const edges = index.graph.edges.filter((e) => e.from === nodeId);
      const withPct = edges.filter((e) => e.offeringScholarshipPct !== undefined);
      if (withPct.length === 0) {
        console.log(`NO SCHOLARSHIP DATA: ${nodeId} (${edges.length} edges)`);
      }
      expect(withPct.length).toBeGreaterThan(0);
    });
  }
});
