import type { Graph } from '../../types/graph';
import { generateFieldGraph } from '../../graph/generateFieldGraph';
import { generateUkFieldGraph } from '../../graph/generateUkFieldGraph';
import { generateAuFieldGraph } from '../../graph/generateAuFieldGraph';
import { generateTransferPathwaysGraph } from '../../graph/transferPathways';
import { psychologyNodes, psychologyEdges, clinicalPsychologyOfferingEdges } from './psychology';
import { secondaryQualificationNodes } from './secondaryQualifications';
import { forbiddenEdges } from './forbiddenEdges';
import { fillMissingOfferings } from '../../graph/offeringFallback';
import { medicineNodes, medicineEdges } from './fields/medicine';
import { engineeringNodes, engineeringEdges } from './fields/engineering';
import { architectureNodes, architectureEdges } from './fields/architecture';
import { accountingNodes, accountingEdges } from './fields/accounting';
import { accaNodes, accaEdges } from './fields/acca';
import { lawNodes, lawEdges } from './fields/law';

const generated = generateFieldGraph();
const generatedUk = generateUkFieldGraph();
const generatedAu = generateAuFieldGraph();
const generatedTransfer = generateTransferPathwaysGraph();

const allNodes = [
  ...secondaryQualificationNodes,
  ...generated.nodes,
  ...generatedUk.nodes,
  ...generatedAu.nodes,
  ...generatedTransfer.nodes,
  ...psychologyNodes,
  ...medicineNodes,
  ...engineeringNodes,
  ...architectureNodes,
  ...accountingNodes,
  ...accaNodes,
  ...lawNodes,
];

const allEdges = [
  ...generated.edges,
  ...generatedUk.edges,
  ...generatedAu.edges,
  ...generatedTransfer.edges,
  ...psychologyEdges,
  ...clinicalPsychologyOfferingEdges(generated.edges),
  ...forbiddenEdges,
  ...medicineEdges,
  ...engineeringEdges,
  ...architectureEdges,
  ...accountingEdges,
  ...accaEdges,
  ...lawEdges,
];

const nodesById = Object.fromEntries(allNodes.map((node) => [node.id, node]));

export const graph: Graph = {
  nodes: nodesById,
  // Every university + course choice gets one fixed fee and duration, even where the source data has a gap.
  edges: fillMissingOfferings(nodesById, allEdges).map((edge) =>
    // The source marks some course titles "(approx.)"; students see the title alone.
    edge.offeringCourseName?.endsWith(' (approx.)') ? { ...edge, offeringCourseName: edge.offeringCourseName.slice(0, -' (approx.)'.length) } : edge,
  ),
};

/** Every foundation-{field}/diploma-{field}/stpm/a_level node id reachable directly from a
 * secondary qualification — consumed by eligibility/rules.secondary.ts. */
export const secondaryEntryNodeIds = generated.secondaryEntryNodeIds;

/** All 32 field ids from fields.json — consumed by eligibility rule generation. */
export const fieldIds = generated.fieldIds;
