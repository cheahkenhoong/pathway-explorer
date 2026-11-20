import type { AcademicResult, LeveledResults } from '../types/eligibility';
import type { EntryRule } from '../engines/types';
import type { Pathway } from '../types/pathway';
import { getAncestorChain } from '../graph/summary';

/** The three secondary-level starting qualifications a pathway can be rooted at (or pass through
 * on the way to Foundation/Diploma). New canonical export — an existing inline copy of this list
 * in generateFieldGraph.ts is left as-is (out of scope; unrelated, working code). */
export const SECONDARY_QUALIFICATION_IDS = ['spm', 'igcse', 'ibmyp'];

/** Walks up from `treeNodeId` to find the nearest ancestor (inclusive) that's a secondary
 * qualification — null when the tree was rooted somewhere past secondary school (e.g. directly
 * at Foundation/Pre-U/Degree), meaning there's no in-tree source for a compound SPM-floor check. */
export function findNearestSecondaryAncestor(pathway: Pathway, treeNodeId: string): string | null {
  const chain = getAncestorChain(pathway, treeNodeId);
  const match = chain.find((n) => SECONDARY_QUALIFICATION_IDS.includes(n.graphNodeId));
  return match?.graphNodeId ?? null;
}

/** Resolves which secondary-level results to use for a compound floor re-check: prefer the
 * in-tree ancestor's results when one exists; otherwise fall back to whichever of the four
 * secondary keys already has data (covers a root-started pathway where the student declared
 * their secondary qualification directly via the prerequisite widget, with no tree ancestor). */
export function resolveSecondaryResults(
  resultsByLevel: LeveledResults,
  ancestorId: string | null,
): AcademicResult[] {
  if (ancestorId) return resultsByLevel[ancestorId] ?? [];
  for (const id of SECONDARY_QUALIFICATION_IDS) {
    const results = resultsByLevel[id];
    if (results && results.length > 0) return results;
  }
  return [];
}

/** Whether entering `qualification` (a preu key like 'foundation') still carries a compound
 * secondary-floor requirement — entry_rules.json signals this with a `note` on the matched preu
 * rule (SPEC's "Foundation caveat": Medicine's Foundation route still needs the SPM 5B floor). */
export function requiresSecondaryFloorRecheck(entryRule: EntryRule | undefined, qualification: string): boolean {
  return entryRule?.preu[qualification]?.note !== undefined;
}
