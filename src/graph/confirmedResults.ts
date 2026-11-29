import type { LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { Pathway } from '../types/pathway';
import { getAncestorChain, nearestRealAncestor } from './summary';

/**
 * Results are saved once per qualification and shared, so a new pathway could otherwise pick up grades entered earlier
 * and show a scholarship or an eligibility verdict before the student has done step 2 on that card. A card's checks and
 * scholarship therefore use the saved results only once the student has pressed Done on its "Enter My [xx] Results" box
 * (`resultsConfirmed`); until then they behave as if nothing had been entered.
 *
 * One carry-over: grades the student already confirmed further back along THIS pathway still count. The card after an
 * A-Level confirms the SPM grades (its step 2 is "Enter SPM Results"), and the Degree after it lists SPM subject
 * requirements too, so those SPM grades are treated as entered there without asking again. Only the levels an earlier
 * card confirmed carry over; the Degree's own step (the A-Level grades) still waits for its own Done.
 */
export function confirmedResultsFor(
  pathway: Pathway,
  treeNodeId: string,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
): { resultsByLevel: LeveledResults; aggregateResultsByLevel: LeveledAggregateResults } {
  if (pathway.nodes[treeNodeId]?.resultsConfirmed === true) return { resultsByLevel, aggregateResultsByLevel };

  const carriedLevelIds = new Set<string>();
  for (const node of getAncestorChain(pathway, treeNodeId)) {
    if (node.id === treeNodeId || node.resultsConfirmed !== true) continue;
    // A starting programme (Diploma, Degree, ...) confirms its OWN results on the starting card; they carry to every stage after it.
    if (node.parentId === null) {
      carriedLevelIds.add(node.graphNodeId);
      continue;
    }
    const previous = nearestRealAncestor(pathway, node.id);
    if (previous) carriedLevelIds.add(previous.graphNodeId);
  }
  const only = <T,>(all: Record<string, T>): Record<string, T> =>
    Object.fromEntries(Object.entries(all).filter(([levelId]) => carriedLevelIds.has(levelId)));
  return { resultsByLevel: only(resultsByLevel), aggregateResultsByLevel: only(aggregateResultsByLevel) };
}

/**
 * Whether a card's "Enter My [xx] Results" step counts as confirmed: pressed Done on the card itself, or, for a card straight
 * after a starting programme (Diploma, Degree, ...), on the starting card, where those results are entered.
 */
export function resultsConfirmedOn(pathway: Pathway, treeNodeId: string): boolean {
  const node = pathway.nodes[treeNodeId];
  if (!node) return false;
  if (node.resultsConfirmed === true) return true;
  const previous = nearestRealAncestor(pathway, treeNodeId);
  return Boolean(previous && previous.parentId === null && previous.resultsConfirmed === true);
}
