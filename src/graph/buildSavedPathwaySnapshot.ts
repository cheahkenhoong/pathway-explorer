import type { Country, GraphNode } from '../types/graph';
import type { Pathway, PathwayTreeNode } from '../types/pathway';
import type { EligibilityState, LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { SavedPathwaySnapshot, SavedPathwayStage, SpecialArrangement } from '../types/savedPathway';
import type { PathwayActions } from '../hooks/useGraphState';
import type { GraphIndex } from './traversal';
import { newId } from './store';
import { getAncestorChain, computeChainSummary, stageFigures } from './summary';
import { chainQualifyingScholarshipCount, chainScholarshipValueMYR } from './scholarships';
import { GENERIC_PREU_ROUTE_IDS } from './generateFieldGraph';
import { resolveSelectedCourse } from './courses';
import { fields } from './pathwayData';
import { ukFields } from './ukPathwayData';
import { auFields } from './auPathwayData';

const PREU_ROUTE_ID_SET = new Set(GENERIC_PREU_ROUTE_IDS);

/** Field id -> display name, per destination country — independent duplicate of
 * AddNextStepMenu.tsx's/DetailPanel.tsx's/GraphCanvas.tsx's own FIELD_NAMES_BY_COUNTRY (see this
 * codebase's "independent literal copies over coupling" convention). Needed to re-derive a
 * selected course's display name at save time (graph/courses.ts takes an already-resolved field
 * display name, not a raw field id). */
const FIELD_NAMES_BY_COUNTRY: Record<Country, Record<string, string>> = {
  MY: Object.fromEntries(fields.map((f) => [f.id, f.name])),
  UK: Object.fromEntries(ukFields.map((f) => [f.id, f.name])),
  AU: Object.fromEntries(auFields.map((f) => [f.id, f.name])),
};

/** Re-derives the display name of the course chosen on this stage (if any) — frozen into the
 * snapshot as plain text (SavedPathwayStage.courseName) since every other snapshot figure is
 * likewise fixed at save time rather than left re-resolvable. Exported for pathwayMatching.ts,
 * which needs the exact same per-stage identity a saved snapshot already carries in order to
 * recognize "the same pathway" on the live tree. */
export function resolvedCourseNameFor(treeNode: PathwayTreeNode, graphNode: GraphNode | undefined, index: GraphIndex): string | null {
  if (!treeNode.selectedCourseId || !treeNode.selectedInstitutionId || !graphNode?.field) return null;
  const institutionNode = index.graph.nodes[treeNode.selectedInstitutionId];
  if (!institutionNode) return null;
  const offeringEdge = index.graph.edges.find((e) => e.from === graphNode.id && e.to === treeNode.selectedInstitutionId);
  const course = resolveSelectedCourse(treeNode.selectedCourseId, {
    graphNodeId: graphNode.id,
    fieldId: graphNode.field,
    fieldDisplayName: FIELD_NAMES_BY_COUNTRY[graphNode.countryDestination][graphNode.field] ?? graphNode.name,
    institutionGraphNodeId: treeNode.selectedInstitutionId,
    institutionName: institutionNode.name,
    offeringCourseName: offeringEdge?.offeringCourseName ?? null,
  });
  return course?.name ?? null;
}

/** Independent duplicate of AddNextStepMenu.tsx's internal (non-exported) typeBucketFor/
 * TYPE_BUCKET_LABEL, adapted to take a GraphNode directly rather than a StepOption — this
 * codebase's own convention is to keep id-prefix classification logic duplicated per consumer
 * rather than sharing an import, since the two use cases (menu grouping vs. saved-pathway
 * labelling) are allowed to diverge later. Falls back to a generic node-type label for ids that
 * don't match any known prefix (e.g. a starting-point qualification like SPM, which is never
 * itself offered as an Add Next Step option and so has no bucket in the original). */
const NODE_TYPE_LABEL: Record<GraphNode['type'], string> = {
  qualification: 'Qualification',
  programme: 'Programme',
  institution: 'Institution',
  career: 'Career',
  professional_requirement: 'Professional requirement',
};

/** Ids of the ACCA entry-point nodes (see data/seed/fields/acca.ts) — independent duplicate of
 * AddNextStepMenu.tsx's own PROFESSIONAL_QUALIFICATION_ID_SET, per this file's own established
 * "id-prefix classification logic duplicated per consumer" convention (see doc comment above). */
const PROFESSIONAL_QUALIFICATION_ID_SET = new Set(['acca-direct', 'acca-diploma-entry', 'acca-degree-entry']);

export function stageTypeLabel(node: GraphNode): string {
  const id = node.id;
  if (PREU_ROUTE_ID_SET.has(id)) return 'Pre-University';
  const prefix = `${node.countryDestination.toLowerCase()}-`;
  const unprefixed = node.countryDestination !== 'MY' && id.startsWith(prefix) ? id.slice(prefix.length) : id;
  if (unprefixed === 'foundation-navitas') return 'Navitas Pathway Programme';
  if (unprefixed.startsWith('foundation-')) return 'Foundation';
  if (unprefixed.startsWith('diploma-')) return 'Diploma';
  if (unprefixed === 'certificate-vocational') return 'Certificate / Vocational';
  if (PROFESSIONAL_QUALIFICATION_ID_SET.has(unprefixed)) return 'Professional Qualification';
  if (unprefixed.startsWith('degree-')) return "Bachelor's";
  if (unprefixed.startsWith('master-')) return "Master's";
  if (unprefixed.startsWith('phd-')) return 'PhD';
  return NODE_TYPE_LABEL[node.type] ?? 'Other';
}

/** Detects the special arrangement (if any) a chain stage represents — id-prefix conventions
 * mirrored from graph/generateUkFieldGraph.ts / generateAuFieldGraph.ts's Top-Up/Navitas node
 * generation, and types/pathway.ts's TransferSpec for twinning/transfer nodes. */
export function stageSpecialArrangement(treeNode: PathwayTreeNode, graphNode: GraphNode): SpecialArrangement | null {
  if (treeNode.transfer) return treeNode.transfer.origin === 'official' ? 'transfer-official' : 'transfer-custom';
  if (graphNode.id.startsWith('uk-degree-topup-')) return 'topup';
  if (
    graphNode.id === 'uk-foundation-navitas' ||
    graphNode.id === 'au-foundation-navitas' ||
    graphNode.id.startsWith('uk-degree-navitas-') ||
    graphNode.id.startsWith('au-degree-navitas-')
  ) {
    return 'navitas';
  }
  return null;
}

/** Whether every node in the root-to-`treeNodeId` chain that OFFERS institution choices
 * (`actions.institutionsFor(node.id).length > 0`) has actually had one picked
 * (`selectedInstitutionId` or `customInstitutionName`) — the gate for the per-leaf Save button. A
 * node that never offers institution choices (e.g. a Pre-U qualification) can't block the chain.
 * Only needs `institutionsFor`, not the full PathwayActions surface — kept narrow so tests can
 * pass a minimal stand-in instead of a real hook-backed actions object. */
export function chainSaveGateSatisfied(
  pathway: Pathway,
  actions: Pick<PathwayActions, 'institutionsFor'>,
  treeNodeId: string,
): boolean {
  const chain = getAncestorChain(pathway, treeNodeId);
  return chain.every((node) => {
    const needsInstitution = actions.institutionsFor(node.id).length > 0;
    if (!needsInstitution) return true;
    return Boolean(node.selectedInstitutionId || node.customInstitutionName);
  });
}

/**
 * Freezes a snapshot of one root-to-`treeNodeId` branch at the moment of saving — duration, cost,
 * and scholarship value are computed once here via the same engines the live UI uses
 * (computeChainSummary, chainScholarshipValueMYR/chainQualifyingScholarshipCount), then stored as
 * plain numbers so the saved record never silently drifts if the working pathway or the student's
 * entered results change afterwards.
 */
export function buildSavedPathwaySnapshot(
  pathway: Pathway,
  index: GraphIndex,
  treeNodeId: string,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
  workspace: 'student' | 'counsellor',
  name: string,
  leafEligibility: EligibilityState | null,
  pathwayTopId?: string,
): SavedPathwaySnapshot {
  const chain = getAncestorChain(pathway, treeNodeId);

  const stages: SavedPathwayStage[] = chain.map((treeNode) => {
    const graphNode = index.graph.nodes[treeNode.graphNodeId];
    // A transfer stage's university is the one transferred to.
    const instId = treeNode.selectedInstitutionId ?? treeNode.transfer?.targetInstitutionId;
    const universityName = treeNode.customInstitutionName ? treeNode.customInstitutionName : instId ? (index.graph.nodes[instId]?.name ?? null) : null;
    return {
      graphNodeId: treeNode.graphNodeId,
      name: graphNode?.name ?? treeNode.graphNodeId,
      programmeTypeLabel: graphNode ? stageTypeLabel(graphNode) : 'Other',
      universityName,
      courseName: resolvedCourseNameFor(treeNode, graphNode, index),
      note: treeNode.note ?? '',
      specialArrangement: graphNode ? stageSpecialArrangement(treeNode, graphNode) : null,
      ...(graphNode
        ? (() => {
            const figures = stageFigures(index, treeNode, pathway);
            return {
              country: graphNode.countryDestination,
              durationMonths: { minMonths: figures.minMonths, maxMonths: figures.maxMonths },
              costMYR: { minMYR: figures.minCost, maxMYR: figures.maxCost },
            };
          })()
        : {}),
    };
  });

  const qualifyingScholarshipCount = chainQualifyingScholarshipCount(pathway, treeNodeId, resultsByLevel);
  const scholarshipValueMYR = chainScholarshipValueMYR(pathway, index, treeNodeId, resultsByLevel, aggregateResultsByLevel);
  const chainSummary = computeChainSummary(pathway, index, treeNodeId, qualifyingScholarshipCount, scholarshipValueMYR);

  const finalStage = stages[stages.length - 1];

  return {
    id: newId('saved'),
    name,
    savedAt: new Date().toISOString(),
    workspace,
    startingPointName: stages[0]?.name ?? '',
    stages,
    finalProgrammeTypeLabel: finalStage?.programmeTypeLabel ?? 'Other',
    finalStageName: finalStage?.name ?? '',
    finalUniversityName: finalStage?.universityName ?? null,
    country: chainSummary.country,
    totalDurationMonths: chainSummary.totalDurationMonths,
    totalCostGrossMYR: { minMYR: chainSummary.totalCost.minMYR, maxMYR: chainSummary.totalCost.maxMYR },
    scholarshipValueMYR: chainSummary.scholarshipValueMYR,
    eligibility: leafEligibility,
    preferenceRank: null,
    comparisonNote: '',
    verified: false,
    ...(pathwayTopId ? { source: { pathwayTopId } } : {}),
  };
}
