import type { AssistantErrorCode, Block } from './types';

export type AgentResponse = { ok: true; content: Block[]; stop_reason: string | null } | { ok: false; error: AssistantErrorCode; message: string };

/** One turn of the assistant: sends the conversation to the server function and returns its reply, never throwing. */
export async function postAgent(messages: unknown[]): Promise<AgentResponse> {
  try {
    const response = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages }) });
    const body = (await response.json()) as AgentResponse;
    if (body && typeof body === 'object' && 'ok' in body) return body;
    return { ok: false, error: 'upstream', message: 'The assistant could not answer. Please try again.' };
  } catch {
    return { ok: false, error: 'network', message: 'Could not reach the assistant. Check your connection and try again.' };
  }
}
