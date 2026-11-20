import { postAgent } from './api';
import type { AgentResponse } from './api';
import { executeTool } from './tools';
import type { AssistantEnv } from './tools';
import { getAssistantState, resetAssistant, setAssistantState } from './store';
import type { ApiMessage, Block, PendingQuestion } from './types';

/** The assistant stops after this many model calls in one turn, so a confused loop cannot run up a bill. */
export const MAX_ROUNDS = 8;

/** Routes shown so far, so propose_pathway can find the chain behind a route_id. Cleared with the conversation. */
export const routeMemory: AssistantEnv['routes'] = new Map();

export interface TurnDeps {
  getEnv: () => AssistantEnv;
  /** Injected so tests need no network. */
  send?: (messages: ApiMessage[]) => Promise<AgentResponse>;
}

const isToolUse = (b: Block): b is Extract<Block, { type: 'tool_use' }> => b.type === 'tool_use';

/**
 * Runs the assistant until it either finishes its turn (plain text) or needs the student (a question). Each pass: ask the model; run
 * the tools it called here in the browser against the student's own data; send the results back; repeat. A question pauses the loop,
 * and any tool results from the same turn wait with it, because they must travel in the same message as the answer.
 */
export async function runTurn(deps: TurnDeps): Promise<void> {
  const send = deps.send ?? postAgent;
  setAssistantState({ busy: true, error: null });
  try {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const reply = await send(getAssistantState().messages);
      if (!reply.ok) {
        setAssistantState({ error: { code: reply.error, message: reply.message } });
        return;
      }
      const { messages } = getAssistantState();
      setAssistantState({ messages: [...messages, { role: 'assistant', content: reply.content }] });
      if (reply.stop_reason === 'refusal') {
        setAssistantState({
          error: { code: 'declined', message: 'I cannot help with that one. Is there something about your study pathway I can help with?' },
        });
        return;
      }
      const calls = reply.content.filter(isToolUse);
      if (calls.length === 0) return;

      const results: Block[] = [];
      let question: PendingQuestion | null = null;
      const proposals = { ...getAssistantState().proposals };
      for (const call of calls) {
        if (call.name === 'ask_user') {
          const input = (call.input ?? {}) as { question?: string; options?: string[]; allow_free_text?: boolean };
          if (question) {
            results.push({ type: 'tool_result', tool_use_id: call.id, content: 'Ask one question at a time.', is_error: true });
            continue;
          }
          question = {
            toolUseId: call.id,
            question: String(input.question ?? ''),
            options: Array.isArray(input.options) ? input.options.slice(0, 5).map(String) : [],
            allowFreeText: input.allow_free_text !== false,
          };
          continue;
        }
        const outcome = executeTool(call.name, call.input, { ...deps.getEnv(), routes: routeMemory }, call.id);
        if (outcome.proposal) proposals[call.id] = outcome.proposal;
        results.push({ type: 'tool_result', tool_use_id: call.id, content: outcome.content, is_error: outcome.isError || undefined });
      }
      if (question) {
        setAssistantState({ pending: question, held: results, proposals });
        return;
      }
      setAssistantState({ proposals, messages: [...getAssistantState().messages, { role: 'user', content: results }] });
    }
    setAssistantState({ error: { code: 'too_many_steps', message: 'That took too many steps. Try asking in a simpler way.' } });
  } finally {
    setAssistantState({ busy: false });
  }
}

/** The student typed or tapped something: it answers a waiting question, or starts/continues the conversation. */
export async function sendStudentMessage(text: string, deps: TurnDeps): Promise<void> {
  const clean = text.trim();
  if (!clean || getAssistantState().busy) return;
  const { pending, held, messages } = getAssistantState();
  if (pending) {
    const answer: Block = { type: 'tool_result', tool_use_id: pending.toolUseId, content: clean };
    setAssistantState({ pending: null, held: [], messages: [...messages, { role: 'user', content: [...held, answer] }] });
  } else {
    setAssistantState({ messages: [...messages, { role: 'user', content: clean }] });
  }
  await runTurn(deps);
}

/** Tries the last request again after an error (the conversation was not changed by the failed attempt). */
export async function retryTurn(deps: TurnDeps): Promise<void> {
  if (getAssistantState().busy) return;
  await runTurn(deps);
}

/** Start over: empties the chat and forgets the routes shown. */
export function resetConversation(): void {
  routeMemory.clear();
  resetAssistant();
}
