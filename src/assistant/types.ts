import type { ChainStep } from '../graph/resolveProviderInstitution';

/** The conversation, in the shape the Messages API takes it. Thinking blocks are kept untouched and sent back as they came. */
export type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: unknown }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean }
  | { type: 'thinking' | 'redacted_thinking'; [key: string]: unknown };

export interface ApiMessage {
  role: 'user' | 'assistant';
  content: string | Block[];
}

export interface StageSummary {
  kind: string;
  /** Where the stage is studied, e.g. "Malaysia". */
  where: string;
  provider: string | null;
  name: string;
  years: number | null;
  tuitionRM: number | null;
}

/** A pathway the assistant has laid out for the student to accept or not. */
export interface Proposal {
  id: string;
  title: string;
  rationale: string;
  caveats: string[];
  chain: ChainStep[];
  /** The qualification the chain starts from. */
  startingPointId: string;
  stages: StageSummary[];
  totals: { grossRM: number | null; netRM: number | null; years: number | null };
  entry: 'comfortable' | 'just' | 'unknown';
  status: 'pending' | 'added';
}

export interface PendingQuestion {
  toolUseId: string;
  question: string;
  options: string[];
  allowFreeText: boolean;
}

export type AssistantErrorCode =
  'bad_request' | 'rate_limited' | 'budget_reached' | 'not_configured' | 'busy' | 'upstream' | 'network' | 'too_many_steps' | 'declined';

export interface AssistantError {
  code: AssistantErrorCode;
  message: string;
}
