import { useMemo } from 'react';
import { useWorkingPathway } from '../graph/store';
import { sampleLevelsFor } from '../graph/sampleFlag';
import type { SampleLevel } from '../graph/sampleFlag';
import { useLeveledResults } from './useEligibility';

/** The qualifications behind this card whose saved results are samples (empty when every result is the student's own). */
export function useSampleLevels(treeNodeId: string): SampleLevel[] {
  const pathway = useWorkingPathway();
  const { resultsByLevel, aggregateResultsByLevel, resultsSourceByLevel, transcriptsByLevel } = useLeveledResults();
  return useMemo(
    () => sampleLevelsFor(pathway, treeNodeId, resultsByLevel, aggregateResultsByLevel, resultsSourceByLevel, transcriptsByLevel),
    [pathway, treeNodeId, resultsByLevel, aggregateResultsByLevel, resultsSourceByLevel, transcriptsByLevel],
  );
}
