import type { Dest } from '../engines/recommendTypes';
import type { GraphIndex } from './traversal';

const DEGREE_NODE_PREFIX: Record<Dest, string> = { MY: 'degree-', UK: 'uk-degree-', AU: 'au-degree-' };

/** The destinations a Pre-U qualification (A-Level, IBDP, AUSMAT, …) can lead on to for this field, i.e.
 * those whose degree stage it has a progression edge into. This is what "flexible" means for Pre-U. */
export function openDestinationsFor(index: GraphIndex, preNodeId: string, fieldId: string): Dest[] {
  const out = index.outgoing[preNodeId] ?? [];
  return (['MY', 'UK', 'AU'] as const).filter((d) => out.some((e) => e.to === `${DEGREE_NODE_PREFIX[d]}${fieldId}`));
}
