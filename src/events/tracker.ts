import type { BehaviorEvent, EventType } from '../types/events';
import type { NodeType } from '../types/graph';
import { loadFromStorage, saveToStorage } from '../persistence/localStorageAdapter';
import { getSessionId } from './sessionId';

const EVENTS_KEY = 'events';
const MAX_STORED_EVENTS = 1000;

/** Records one behavioural event — spec §14's exact six-field shape, persisted for the counsellor view. */
export function trackEvent(
  eventType: EventType,
  opts: { nodeId?: string | null; nodeType?: NodeType | null; pathwayId?: string | null } = {},
): BehaviorEvent {
  const event: BehaviorEvent = {
    event_type: eventType,
    node_id: opts.nodeId ?? null,
    node_type: opts.nodeType ?? null,
    timestamp: new Date().toISOString(),
    session_id: getSessionId(),
    pathway_id: opts.pathwayId ?? null,
  };

  const events = loadFromStorage<BehaviorEvent[]>(EVENTS_KEY, []);
  events.push(event);
  if (events.length > MAX_STORED_EVENTS) {
    events.splice(0, events.length - MAX_STORED_EVENTS);
  }
  saveToStorage(EVENTS_KEY, events);

  return event;
}

export function getStoredEvents(): BehaviorEvent[] {
  return loadFromStorage<BehaviorEvent[]>(EVENTS_KEY, []);
}
