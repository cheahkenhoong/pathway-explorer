import { useMemo } from 'react';
import { useWorkingPathway } from '../graph/store';
import { computeMeritTierForNode } from '../graph/meritTier';
import { useGraphIndex } from './useGraphState';
import { useLeveledResults } from './useEligibility';

export type { MeritTierInfo } from '../graph/meritTier';
export { levelFeedsAMeritScholarship } from '../graph/meritTier';

/** Reactive, single-node wrapper around computeMeritTierForNode (graph/meritTier.ts) — see that
 * function's doc comment for what it actually computes. This hook exists so components can read
 * the merit tier for whichever node is currently selected without threading pathway/index/results
 * through props themselves; graph/scholarships.ts's chainScholarshipValueMYR calls the plain
 * function directly instead, to aggregate over every node in a pathway chain at once. */
export function useMeritTier(pathwayTreeNodeId: string) {
  const pathway = useWorkingPathway();
  const index = useGraphIndex();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();

  return useMemo(
    () => computeMeritTierForNode(pathway, index, pathwayTreeNodeId, resultsByLevel, aggregateResultsByLevel),
    [pathway, index, pathwayTreeNodeId, resultsByLevel, aggregateResultsByLevel],
  );
}
