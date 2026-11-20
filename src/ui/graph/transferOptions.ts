import { foreignDegreeInstitutionsFor } from '../../graph/traversal';
import type { GraphIndex } from '../../graph/traversal';
import type { GraphNode } from '../../types/graph';
import type { PathwayTreeNode } from '../../types/pathway';
import type { ForeignInstitutionGroup } from './TransferForm';

/**
 * What a transfer off `treeNode` (the home degree or diploma the student leaves part-way) can be: whether transfers apply to this
 * card at all, the universities offered per country, and the home programme's own length (it decides which "home + abroad" splits
 * exist). Shared by "+ Build a transfer" (TransferBuilderSlot) and a transfer card's "change your transfer" step.
 *
 * A MY Bachelor's degree OR Diploma card is where transfer-building is offered in principle: some Malaysian, UK or AU universities
 * do recognise a completed (or partly-completed) local Diploma for advanced-standing entry, the same real-world pattern as a
 * mid-degree transfer. One can only actually be built off a real, currently-selected local offering (there is nothing to transfer
 * FROM until a university, and so its known duration, is picked). No `type` check: Degree is 'programme' but Diploma is
 * 'qualification' (generateFieldGraph.ts); the id prefix alone disambiguates precisely.
 */
export function transferOptionsFor(treeNode: PathwayTreeNode, graphNode: GraphNode, index: GraphIndex) {
  const offeringEdge = treeNode.selectedInstitutionId
    ? index.graph.edges.find((e) => e.from === graphNode.id && e.to === treeNode.selectedInstitutionId)
    : undefined;
  const applicable =
    (graphNode.id.startsWith('degree-') || graphNode.id.startsWith('diploma-')) && graphNode.countryDestination === 'MY' && Boolean(graphNode.field);
  const foreignGroups: ForeignInstitutionGroup[] = applicable
    ? [
        {
          country: 'MY',
          label: 'Malaysia',
          // Moving to another Malaysian university: the one this card already uses is not an option.
          institutions: foreignDegreeInstitutionsFor(index, graphNode.field as string, 'MY').filter(({ node }) => node.id !== treeNode.selectedInstitutionId),
        },
        { country: 'UK', label: 'United Kingdom', institutions: foreignDegreeInstitutionsFor(index, graphNode.field as string, 'UK') },
        { country: 'AU', label: 'Australia', institutions: foreignDegreeInstitutionsFor(index, graphNode.field as string, 'AU') },
      ]
    : [];
  const hasForeignOptions = foreignGroups.some((group) => group.institutions.length > 0);
  const offeringDurationMonths = offeringEdge?.offeringDurationMonths;
  const canBuild = applicable && hasForeignOptions && Boolean(treeNode.selectedInstitutionId) && offeringDurationMonths !== undefined;
  return { applicable, foreignGroups, hasForeignOptions, offeringDurationMonths, canBuild };
}
