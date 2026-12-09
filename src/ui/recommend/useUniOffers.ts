import { useMemo } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { validNextSteps } from '../../graph/traversal';
import { allUniversities, uniOffers } from '../../graph/browse';
import { rootKindOf } from '../../graph/recommendCandidates';
import { stageReach } from '../../graph/stageReach';

/** The universities and colleges open from here, with what each offers by level. */
export function useUniOffers(index: GraphIndex, rootGraphNodeId: string) {
  return useMemo(() => {
    const reach = stageReach(index, rootGraphNodeId);
    const all = allUniversities(index)
      .filter((u) => !reach.unis || reach.unis.has(u.id))
      .map((u) => (reach.fields ? { ...u, fieldIds: reach.canDegree ? u.fieldIds.filter((f) => reach.fields!.has(f)) : [] } : u));
    const options = validNextSteps(index, rootGraphNodeId).filter((s) => s.node.type !== 'institution');
    return { all, offers: uniOffers(index, options, all, reach.canDegree, rootKindOf(rootGraphNodeId) === 'secondary') };
  }, [index, rootGraphNodeId]);
}
