import { useEffect, useMemo, useState } from 'react';
import { FOS_GROUPS } from '../../data/recommendPlaceholders';
import type { GraphIndex } from '../../graph/traversal';
import { allOfferedFieldIds, buildCandidateIndex, mergeCandidateIndexes, rootKindOf } from '../../graph/recommendCandidates';
import type { CandidateIndex } from '../../graph/recommendCandidates';
import { useLeveledResults } from '../../hooks/useEligibility';
import { useStartInstitution } from './startInstitution';

export interface AllFieldCandidates {
  /** Routes for every field, scored against the student's results; null while still loading or if the starting point is unsupported. */
  data: CandidateIndex | null;
  supported: boolean;
  loading: boolean;
}

/** Finished indexes, so reopening an "All" screen is instant. Small: a student changes results rarely. */
const cache = new Map<string, CandidateIndex>();
const CACHE_LIMIT = 4;

/**
 * The "All fields" view's data: a candidate index for every field that has offerings, built one field at a time
 * (each takes a few tens of milliseconds) so the screen paints first and never freezes while the full set loads.
 */
export function useAllFieldCandidates(index: GraphIndex, rootNodeId: string): AllFieldCandidates {
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const rootInstId = useStartInstitution();
  const supported = rootKindOf(rootNodeId) !== null;
  const fieldIds = useMemo(() => allOfferedFieldIds(index, FOS_GROUPS.flatMap((g) => g.fieldIds)), [index]);
  const key = useMemo(
    () => `${rootNodeId}|${rootInstId ?? ''}|${JSON.stringify(resultsByLevel[rootNodeId] ?? [])}|${JSON.stringify(aggregateResultsByLevel[rootNodeId] ?? null)}|${fieldIds.length}`,
    [rootNodeId, rootInstId, resultsByLevel, aggregateResultsByLevel, fieldIds],
  );
  const [built, setBuilt] = useState<{ key: string; data: CandidateIndex } | null>(null);

  useEffect(() => {
    if (!supported) return;
    const hit = cache.get(key);
    if (hit) {
      setBuilt({ key, data: hit });
      return;
    }
    const parts: CandidateIndex[] = [];
    let i = 0;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      parts.push(buildCandidateIndex({ index, fieldId: fieldIds[i], rootNodeId, resultsByLevel, aggregateResultsByLevel, rootInstId }));
      i += 1;
      if (i < fieldIds.length) {
        timer = setTimeout(step, 0);
        return;
      }
      const data = mergeCandidateIndexes(rootNodeId, parts);
      if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
      cache.set(key, data);
      setBuilt({ key, data });
    };
    timer = setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [supported, key, index, fieldIds, rootNodeId, rootInstId, resultsByLevel, aggregateResultsByLevel]);

  const data = built && built.key === key ? built.data : null;
  return { data, supported, loading: supported && data === null };
}
