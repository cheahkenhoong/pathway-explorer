import type { GraphNode } from '../types/graph';

/** Short display names for the secondary / pre-university qualifications whose graph names carry extras. */
const SHORT_NAMES: Record<string, string> = {
  ibdp: 'IB',
  matrikulasi: 'Matrikulasi',
  uec: 'UEC',
};

/**
 * The short name of a qualification for button labels. Secondary school and international pre-university
 * qualifications keep their own name (SPM, IGCSE, STPM, IB, A-Level, AUSMAT, ...); every programme level is just
 * its level (Foundation, Diploma, Degree, Masters, PhD) so the words stay short. Works for the Malaysian, UK and
 * Australian copies of a node (uk-/au- prefixes).
 */
export function shortQualificationName(graphNodeId: string, node?: Pick<GraphNode, 'name'>): string {
  const id = graphNodeId.replace(/^(uk|au)-/, '');
  if (id.startsWith('foundation-')) return 'Foundation';
  if (id.startsWith('diploma-')) return 'Diploma';
  if (id.startsWith('degree-')) return 'Degree';
  if (id.startsWith('master-')) return 'Masters';
  if (id.startsWith('phd-')) return 'PhD';
  if (id.startsWith('certificate-')) return 'Certificate';
  if (id.startsWith('acca-')) return 'ACCA';
  if (id.startsWith('transfer-')) return id.endsWith('-preu') ? 'Foundation' : 'Degree';
  if (SHORT_NAMES[id]) return SHORT_NAMES[id];
  const name = node?.name ?? graphNodeId;
  // "Matrikulasi (MOE)" -> "Matrikulasi"; keeps names like "SACE/SAM" and "A-Level" whole.
  return name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name;
}

/** "1. Enter SPM Results", "1. Enter Diploma Results", ... for the first button on a card (step 1 of 3). */
export function enterResultsLabel(graphNodeId: string, node?: Pick<GraphNode, 'name'>): string {
  return `1. Enter ${shortQualificationName(graphNodeId, node)} Results`;
}
