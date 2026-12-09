/**
 * What can follow a given stage, so Find and Pick and Choose only offer what makes sense next: after a Foundation in Business, Business
 * degrees; after a degree, Master's. From a secondary qualification everything is open, since a route there can take several stages.
 */
import { validNextSteps } from './traversal';
import type { GraphIndex } from './traversal';
import { typeBucketFor } from './stepBuckets';
import { rootKindOf } from './recommendCandidates';

export interface StageReach {
  /** Whether routes to a degree can start here. */
  canDegree: boolean;
  /** The degree fields open from here, or null for every field. */
  fields: ReadonlySet<string> | null;
  /** The universities and colleges that offer a next stage, or null for all of them. */
  unis: ReadonlySet<string> | null;
}

export function stageReach(index: GraphIndex, fromNodeId: string): StageReach {
  if (rootKindOf(fromNodeId) === 'secondary') return { canDegree: true, fields: null, unis: null };
  const options = validNextSteps(index, fromNodeId).filter((s) => s.node.type !== 'institution');
  const fields = new Set<string>();
  const unis = new Set<string>();
  for (const option of options) {
    if (typeBucketFor(option) === 'degree' && option.node.field) fields.add(option.node.field);
    for (const next of validNextSteps(index, option.node.id)) if (next.node.type === 'institution') unis.add(next.node.id);
  }
  return { canDegree: rootKindOf(fromNodeId) !== null && fields.size > 0, fields, unis };
}
