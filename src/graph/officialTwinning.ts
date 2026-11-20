/**
 * Lookup for programmes already flagged in the MY dataset as an official twinning arrangement —
 * currently just Southampton's "2+2 UK" (src/pathway-data/fees.json's `fee.note` on
 * engineering/mech_eng/ee_eng/civil_eng at institution id `southampton`). A real twinning dataset
 * will eventually replace/extend this small table. It also doubles as the join the two datasets
 * don't otherwise share: MY names it "University of Southampton Malaysia", UK names it
 * "University of Southampton" — different files, no common id.
 */
import { fees } from './pathwayData';
import type { GraphNode } from '../types/graph';
import type { TransferSpec } from '../types/pathway';

export interface OfficialTwinningArrangement {
  myInstitutionId: string;
  ukInstitutionId: string;
  yearsAbroad: number;
}

export const OFFICIAL_TWINNING_ARRANGEMENTS: OfficialTwinningArrangement[] = [
  {
    myInstitutionId: 'inst-southampton',
    ukInstitutionId: 'uk-inst-university-of-southampton',
    // The "2+2" note is symmetric (2 years local, 2 years abroad), so this figure is the same
    // number under either interpretation — not a coincidence to rely on for a future asymmetric
    // arrangement (e.g. "3+1"), where this must be the ABROAD half.
    yearsAbroad: 2,
  },
];

export function findOfficialTwinning(myInstitutionId: string): OfficialTwinningArrangement | undefined {
  return OFFICIAL_TWINNING_ARRANGEMENTS.find((a) => a.myInstitutionId === myInstitutionId);
}

/** Defensive cross-check against the underlying fee cell's `note`, so the twinning table above
 * can never fire for a field that doesn't actually carry an "N+M"-shaped twinning marker (e.g.
 * Southampton's own non-engineering fields, which aren't part of the 2+2 arrangement). */
const TWINNING_NOTE_PATTERN = /\d\s*\+\s*\d/;

export function hasOfficialTwinningNote(fieldId: string, myInstitutionGraphNodeId: string): boolean {
  const uniId = myInstitutionGraphNodeId.replace(/^inst-/, '');
  const note = fees[fieldId]?.[uniId]?.degree?.fee.note;
  return typeof note === 'string' && TWINNING_NOTE_PATTERN.test(note);
}

/** Whether picking `institutionId` for `graphNode` should auto-attach an official twinning
 * transfer, and what to attach — the exact rule useGraphState's setInstitution already applies
 * post-hoc to an existing tree node, extracted so `expand` (choosing university+field together in
 * one step, see AddNextStepMenu) can apply the identical rule to a brand-new node without
 * duplicating the condition. */
export function officialTwinningTransferFor(graphNode: GraphNode, institutionId: string): TransferSpec | null {
  const arrangement = findOfficialTwinning(institutionId);
  const isOfficialTwinning =
    Boolean(arrangement) &&
    graphNode.type === 'programme' &&
    graphNode.id.startsWith('degree-') &&
    graphNode.countryDestination === 'MY' &&
    Boolean(graphNode.field) &&
    hasOfficialTwinningNote(graphNode.field as string, institutionId);
  if (!isOfficialTwinning || !arrangement) return null;
  return {
    origin: 'official',
    targetInstitutionId: arrangement.ukInstitutionId,
    targetCountry: 'UK',
    yearsAbroad: arrangement.yearsAbroad,
  };
}
