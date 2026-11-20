import type { NodeType } from './graph';

export type EventType =
  | 'node_opened'
  | 'node_expanded'
  | 'pathway_saved'
  | 'result_changed'
  | 'comparison_made'
  | 'career_selected'
  | 'filter_applied'
  | 'branch_created';

/** Exact six-field behavioural event shape — spec §14. Do not add fields. */
export interface BehaviorEvent {
  event_type: EventType;
  node_id: string | null;
  node_type: NodeType | null;
  timestamp: string;
  session_id: string;
  pathway_id: string | null;
}
