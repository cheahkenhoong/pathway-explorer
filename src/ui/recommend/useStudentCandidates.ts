import { useMemo } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { buildCandidateIndex, rootKindOf } from '../../graph/recommendCandidates';
import type { CandidateIndex } from '../../graph/recommendCandidates';
import { useLeveledResults } from '../../hooks/useEligibility';
import { useStartInstitution } from './startInstitution';

export interface StudentCandidates {
  /** Routes for the field, scored against the student's results; null until a field is chosen or if the starting point is unsupported. */
  data: CandidateIndex | null;
  supported: boolean;
  /** The student has entered nothing for their starting qualification, so every route will read as not met. */
  noResults: boolean;
}

export function useStudentCandidates(index: GraphIndex, rootNodeId: string, fieldId: string | null, focusInstId?: string, includeUpgrades = false, preuNodeId?: string): StudentCandidates {
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const rootInstId = useStartInstitution();
  const supported = rootKindOf(rootNodeId) !== null;
  const data = useMemo(
    () => (supported && fieldId ? buildCandidateIndex({ index, fieldId, rootNodeId, resultsByLevel, aggregateResultsByLevel, focusInstId, includeUpgrades, rootInstId, preuNodeId }) : null),
    [supported, index, fieldId, rootNodeId, resultsByLevel, aggregateResultsByLevel, focusInstId, includeUpgrades, rootInstId, preuNodeId],
  );
  const noResults = (resultsByLevel[rootNodeId]?.length ?? 0) === 0 && !aggregateResultsByLevel[rootNodeId];
  return { data, supported, noResults };
}
