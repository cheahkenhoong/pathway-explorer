// =============================================================================
// REAL PATHWAY -> STORY ATOM MAPPING
// =============================================================================
// Translates a student's actual built pathway (the app's own graph/tree data)
// into the `stages[]` shape assemblePathway() expects. The atom system only
// has a handful of real institutions authored so far (see atoms/institutions.ts
// — a deliberately minimal stub set), so most real pathways will resolve a
// real discipline atom but a null/sparse institution and place — that's the
// system's own coverage()/graceful-degradation design working as intended,
// not a bug. Calendar years aren't tracked anywhere in this app's data model
// (no start date lives on a pathway node), so each stage's startYear is
// synthesised by counting forward from the real current year — the one part
// of this that's actually real, not a guess.
// =============================================================================
import { generatedInstitutionIdForName } from './atoms/generated';
import type { GraphIndex } from '../graph/traversal';
import type { GraphNode } from '../types/graph';
import type { Pathway, PathwayTreeNode, TransferSpec } from '../types/pathway';
import { getAncestorChain } from '../graph/summary';
import { localPhaseOfferingFor } from '../graph/syntheticTransfers';
import { computeEffectiveOffering, computeEffectiveProperties } from '../graph/effectiveProperties';
import type { PathwayStage, StudentAtomInfo } from './atoms/types';

/** App field id -> atoms/disciplines-{a,b}.ts code. Covers every field id in
 * pathway-data/fields.json — see FeesScholarshipsButton.tsx-adjacent files for
 * the same field-id list used elsewhere in this codebase. 'acca' shares
 * ACCFIN with 'accounting' — same discipline atom, no ACCA-specific one exists. */
const FIELD_ID_TO_DISCIPLINE_CODE: Record<string, string> = {
  medicine: 'MED',
  dentistry: 'DENT',
  health: 'HSCI',
  psychology: 'PSY',
  pharmacy: 'PHARM',
  nursing: 'NURS',
  law: 'LAW',
  engineering: 'ENGGEN',
  mech_eng: 'MECH',
  ee_eng: 'EEE',
  civil_eng: 'CIVIL',
  architecture: 'ARCH',
  accounting: 'ACCFIN',
  acca: 'ACCFIN',
  compsci: 'CS',
  cyber: 'CYBER',
  ai: 'AI',
  business: 'BUS',
  arts: 'ARTS',
  hospitality: 'HOSP',
  culinary: 'CULIN',
  logistics: 'LOG',
  vetmed: 'VET',
  biomed: 'BIOMED',
  biotech: 'BIOTECH',
  mls: 'MLS',
  physio: 'PHYSIO',
  datasci: 'DATA',
  actuarial: 'ACTSCI',
  qs: 'QS',
  economics: 'ECON',
  education: 'EDU',
  ece: 'ECE',
};

/** Generic (non-field-specific) Pre-U route id -> atoms/transitions.ts's preU map key. Only
 * A-Level/SACE/AUSMAT/MUFY have an authored preU atom (see transitions.ts) — STPM, IBDP, CIMP,
 * Matrikulasi and UEC have none yet, so they map to null and the "Arriving" screen simply shows
 * no dedicated preU narrative for that stage (graceful, not broken). */
const PREU_ROUTE_TO_ATOM_CODE: Record<string, string | null> = {
  a_level: 'ALEVEL',
  sace: 'SACE',
  ausmat: 'SACE', // atoms/transitions.ts's SACE entry is explicitly labelled "SACE / AUSMAT"
  mufy: 'MUFY',
  stpm: null,
  ibdp: null,
  cimp: null,
  matrikulasi: null,
  uec: null,
};

/** Real institution NAME (as it appears on the graph node / universities data) -> the tiny
 * stub set in atoms/institutions.ts. Matched by name, not internal id, since institution ids
 * differ in shape across MY/UK/AU data — name is the one thing consistent everywhere. Every
 * real institution not in this table simply resolves to no institution/place atom, which
 * coverage() already renders as a deliberate "less-travelled pathway" state, not an empty one. */
const INSTITUTION_NAME_TO_ATOM_ID: Record<string, string> = {
  'Sunway University': 'sunway-university',
  'Curtin University Malaysia': 'curtin-malaysia',
  "Taylor's University": 'taylors-university',
  'University of Manchester': 'university-of-manchester',
};

function levelForGraphNodeId(graphNodeId: string): PathwayStage['level'] | null {
  // UK and Australian programmes are the same kinds of stage as Malaysia's: without these, a pathway that goes overseas
  // dropped its overseas years from the story, and an all-UK pathway had no story at all (2026-11-18).
  const id = graphNodeId.replace(/^(uk|au)-/, '');
  if (id !== graphNodeId && (id.startsWith('foundation-') || id.startsWith('degree-') || id.startsWith('master-'))) {
    return id.startsWith('foundation-') ? 'preU' : 'degree';
  }
  if (graphNodeId.startsWith('foundation-')) return 'preU';
  if (graphNodeId.startsWith('diploma-')) return 'diploma';
  if (graphNodeId.startsWith('degree-')) return 'degree';
  if (graphNodeId.startsWith('master-')) return 'degree'; // atoms don't model postgrad separately
  if (graphNodeId in PREU_ROUTE_TO_ATOM_CODE) return 'preU';
  return null; // secondary quals, career/professional_requirement/institution nodes, transfers
}

function programmeCodeFor(graphNodeId: string, field: string | null | undefined, level: PathwayStage['level']): string | null {
  if (level === 'preU' && graphNodeId in PREU_ROUTE_TO_ATOM_CODE) {
    return PREU_ROUTE_TO_ATOM_CODE[graphNodeId];
  }
  if (field) return FIELD_ID_TO_DISCIPLINE_CODE[field] ?? null;
  return null;
}

/** The hand-written atom for a university when there is one, otherwise its generated placeholder (see atoms/generated.ts). */
function atomIdForName(name: string): string | null {
  return INSTITUTION_NAME_TO_ATOM_ID[name] ?? generatedInstitutionIdForName(name);
}

function institutionAtomIdFor(index: GraphIndex, node: PathwayTreeNode): string | null {
  const name = node.customInstitutionName
    ? node.customInstitutionName
    : node.selectedInstitutionId
      ? (index.graph.nodes[node.selectedInstitutionId]?.name ?? null)
      : null;
  return name ? atomIdForName(name) : null;
}

/** Same lookup as institutionAtomIdFor, but for a transfer's destination — a transfer node never
 * has selectedInstitutionId set (see store.ts's ADD_TRANSFER), its institution lives in
 * `transfer.targetInstitutionId` instead. */
function transferInstitutionAtomIdFor(index: GraphIndex, transfer: TransferSpec): string | null {
  const name = index.graph.nodes[transfer.targetInstitutionId]?.name ?? null;
  return name ? atomIdForName(name) : null;
}

/** A node's actual duration in months, at the same precedence graph/summary.ts's
 * computeChainSummary and GraphCanvas's own card use: once a specific institution is picked, its
 * fixed offering (adjusted for any advanced standing) replaces the node's generic indicative
 * range. Skipping this and using the generic range unconditionally (as this file used to) drifts
 * the calendar year shown here away from the fixed duration the student's own card displays —
 * invisible back when the cold open only said a vague age, but a wrong graduation YEAR is a much
 * more noticeable mismatch once the story states one outright. */
function durationMonthsFor(index: GraphIndex, node: PathwayTreeNode, graphNode: GraphNode): number {
  const incomingEdge = node.edgeId ? index.graph.edges.find((e) => e.id === node.edgeId) : undefined;
  const exemptMonths = incomingEdge?.advancedStandingMonths ?? 0;
  const offeringEdge = node.selectedInstitutionId
    ? index.graph.edges.find((e) => e.from === node.graphNodeId && e.to === node.selectedInstitutionId)
    : undefined;
  if (offeringEdge?.offeringDurationMonths !== undefined && offeringEdge?.offeringCostMYR !== undefined) {
    return computeEffectiveOffering(offeringEdge.offeringDurationMonths, offeringEdge.offeringCostMYR, exemptMonths).durationMonths;
  }
  const { duration } = computeEffectiveProperties(graphNode, exemptMonths);
  return duration ? (duration.minMonths + duration.maxMonths) / 2 : 12;
}

export interface RealPathwayStages {
  stages: PathwayStage[];
  student: StudentAtomInfo;
}

/** Builds the `stages[]` + `student` assemblePathway() needs from the real pathway ancestor
 * chain (root -> treeNodeId). Skips ancestors that aren't a study "stage" in the atom system's
 * sense (secondary quals, career/professional_requirement/institution nodes). A mid-programme
 * transfer node (see types/pathway.ts's TransferSpec) becomes its own stage — the overseas leg,
 * same field/level as the local stage it continues — rather than being skipped: the whole point
 * of "Build a Transfer" is that the student ends up somewhere else, and the story should say so
 * (see coldOpen's final-institution line and pickMidTransition's country-crossing transition).
 * Returns null if the chain resolves to zero real stages (nothing to tell a story about). */
export function buildRealPathwayStages(pathway: Pathway, index: GraphIndex, treeNodeId: string): RealPathwayStages | null {
  const chain = getAncestorChain(pathway, treeNodeId);
  let year = new Date().getFullYear();
  const stages: PathwayStage[] = [];

  for (const node of chain) {
    if (node.transfer) {
      const prevStage = stages[stages.length - 1];
      if (!prevStage) continue; // a transfer with no preceding real stage has nothing to continue
      const years = Math.max(1, Math.round(node.transfer.yearsAbroad));
      const institutionId = transferInstitutionAtomIdFor(index, node.transfer);
      stages.push({ institutionId, programmeCode: prevStage.programmeCode, level: prevStage.level, startYear: year, years });
      year += years;
      continue;
    }

    const graphNode = index.graph.nodes[node.graphNodeId];
    if (!graphNode) continue;
    const level = levelForGraphNodeId(graphNode.id);
    if (!level) continue;

    // A node with a transfer child only covers the LOCAL portion of its own indicative duration
    // (e.g. 2 of a 3-year degree in a 2+1) — use that prorated figure when available so the
    // transfer stage's own years don't get double-counted into the pathway's total.
    const localPhase = localPhaseOfferingFor(node.id, pathway, index);
    const durationMonths = localPhase ? localPhase.durationMonths : durationMonthsFor(index, node, graphNode);
    const years = Math.max(1, Math.round(durationMonths / 12));
    const programmeCode = programmeCodeFor(graphNode.id, graphNode.field, level);
    const institutionId = institutionAtomIdFor(index, node);

    stages.push({ institutionId, programmeCode, level, startYear: year, years });
    year += years;
  }

  if (stages.length === 0) return null;
  return { stages, student: {} };
}
