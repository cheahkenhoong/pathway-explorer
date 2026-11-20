// =============================================================================
// "My Student Life" readiness check
// =============================================================================
// Whether every stage in the pathway leading to a given card has a university
// AND (where it applies) a course chosen — the gate for showing the solid,
// clickable "My Student Life" button vs. its dotted, not-yet-ready state.
// Mirrors UniversitiesCoursesButton.tsx's own per-node hasSelectedInstitution/
// courseSelectionApplies logic, applied across the whole root->here chain.
// =============================================================================
import type { GraphIndex } from '../graph/traversal';
import type { PathwayActions } from '../hooks/useGraphState';
import type { Pathway } from '../types/pathway';
import { getAncestorChain } from '../graph/summary';
import { isCourseLevelGraphNodeId } from '../graph/courses';

export function studentLifePathwayReadiness(pathway: Pathway, index: GraphIndex, actions: PathwayActions, treeNodeId: string): boolean {
  const chain = getAncestorChain(pathway, treeNodeId);
  let sawAnyStage = false;
  for (const node of chain) {
    if (node.parentId === null) continue; // the root "Start Here" card has nothing to choose
    const graphNode = index.graph.nodes[node.graphNodeId];
    if (!graphNode) continue;
    const institutions = actions.institutionsFor(node.id);
    if (institutions.length === 0) continue; // nothing to pick for this stage
    sawAnyStage = true;

    const hasInstitution = node.selectedInstitutionId !== null || node.customInstitutionName !== null;
    if (!hasInstitution) return false;

    const courseApplies = Boolean(graphNode.field && isCourseLevelGraphNodeId(graphNode.id));
    if (courseApplies && node.selectedCourseId === null) return false;
  }
  // A bare root — nothing built yet — must not read as "ready": there's no field, institution or
  // story to show, even though the loop above found nothing *unfulfilled* either.
  return sawAnyStage;
}
