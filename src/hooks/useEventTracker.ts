import { useCallback } from 'react';
import type { EventType } from '../types/events';
import type { NodeType } from '../types/graph';
import { trackEvent } from '../events/tracker';

/** Bound to the current working pathway id so every dispatched event carries it automatically. */
export function useEventTracker(pathwayId: string | null) {
  return useCallback(
    (eventType: EventType, nodeId: string | null = null, nodeType: NodeType | null = null) => {
      trackEvent(eventType, { nodeId, nodeType, pathwayId });
    },
    [pathwayId],
  );
}
