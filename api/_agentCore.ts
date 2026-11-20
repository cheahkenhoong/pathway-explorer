import { budgetUsdFromEnv, checkBudget, recordSpend } from './_budget.ts';
import type { SpendStore, Usage } from './_budget.ts';

/** Limits that keep one conversation, and one visitor, small. */
export const LIMITS = {
  maxMessages: 80,
  maxBodyChars: 150_000,
  perMinute: 12,
  perDay: 250,
};

export interface ModelRequest {
  messages: unknown[];
}

export interface ModelResult {
  content: unknown[];
  stop_reason: string | null;
  usage: Usage;
}

export interface AgentDeps {
  /** Calls Claude with the fixed system prompt and tools; injected so tests need no network. */
  callModel(req: ModelRequest): Promise<ModelResult>;
  /** null when no shared store is configured. */
  store: SpendStore | null;
  env: Record<string, string | undefined>;
  now: Date;
  clientId: string;
}

export type AgentError = 'bad_request' | 'rate_limited' | 'budget_reached' | 'not_configured' | 'busy' | 'upstream';

export interface AgentReply {
  status: number;
  body: { ok: true; content: unknown[]; stop_reason: string | null } | { ok: false; error: AgentError; message: string };
}

const fail = (status: number, error: AgentError, message: string): AgentReply => ({ status, body: { ok: false, error, message } });

const BLOCK_TYPES = new Set(['text', 'tool_use', 'tool_result', 'thinking', 'redacted_thinking']);

/** Accepts only a plain conversation: user/assistant turns made of text, tool and thinking blocks, within the size limits. */
export function parseMessages(body: unknown): unknown[] | null {
  if (!body || typeof body !== 'object') return null;
  const messages = (body as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > LIMITS.maxMessages) return null;
  for (const m of messages) {
    if (!m || typeof m !== 'object') return null;
    const { role, content } = m as { role?: unknown; content?: unknown };
    if (role !== 'user' && role !== 'assistant') return null;
    if (typeof content === 'string') continue;
    if (!Array.isArray(content) || content.length === 0) return null;
    for (const block of content) {
      if (!block || typeof block !== 'object' || !BLOCK_TYPES.has((block as { type?: string }).type ?? '')) return null;
    }
  }
  if (JSON.stringify(messages).length > LIMITS.maxBodyChars) return null;
  return messages;
}

/** One assistant turn: validate, rate-limit, check the monthly cap, call the model, record what it cost. */
export async function runAgentTurn(body: unknown, deps: AgentDeps): Promise<AgentReply> {
  const messages = parseMessages(body);
  if (!messages) return fail(400, 'bad_request', 'That request could not be read.');

  const { store, env, now, clientId } = deps;
  if (!store) return fail(503, 'not_configured', 'The assistant is not set up yet.');
  if (!env.ANTHROPIC_API_KEY) return fail(503, 'not_configured', 'The assistant is not set up yet.');

  try {
    const minute = await store.hit(`agent-rl:min:${clientId}:${Math.floor(now.getTime() / 60_000)}`, 90);
    const day = await store.hit(`agent-rl:day:${clientId}:${now.toISOString().slice(0, 10)}`, 60 * 60 * 26);
    if (minute > LIMITS.perMinute || day > LIMITS.perDay) return fail(429, 'rate_limited', 'You are sending messages too quickly. Please wait a moment.');

    const budget = await checkBudget(store, now, budgetUsdFromEnv(env));
    if (!budget.ok) return fail(503, 'budget_reached', 'The assistant has reached its monthly limit and is back next month.');
  } catch {
    // The cap cannot be checked, so the model is not called: failing closed is the point of the cap.
    return fail(503, 'not_configured', 'The assistant is not set up yet.');
  }

  let result: ModelResult;
  try {
    result = await deps.callModel({ messages });
  } catch (error) {
    const status = (error as { status?: number }).status;
    return status === 429 || status === 529 || status === 503
      ? fail(503, 'busy', 'The assistant is busy right now. Please try again in a moment.')
      : fail(502, 'upstream', 'The assistant could not answer. Please try again.');
  }

  try {
    await recordSpend(store, now, result.usage);
  } catch {
    // The answer was already paid for; losing the count is better than losing the reply, and the Console limit still applies.
  }
  return { status: 200, body: { ok: true, content: result.content, stop_reason: result.stop_reason } };
}
