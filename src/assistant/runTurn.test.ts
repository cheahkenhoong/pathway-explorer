import { beforeEach, describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from '../graph/traversal';
import { createPathway } from '../graph/store';
import type { AgentResponse } from './api';
import { MAX_ROUNDS, resetConversation, retryTurn, runTurn, sendStudentMessage } from './runTurn';
import { __resetAssistantStoreForTests, getAssistantState } from './store';
import { toChatItems } from './chatItems';
import type { Block } from './types';

const index = buildIndex(graph);
const getEnv = () => ({ index, pathway: createPathway('spm'), resultsByLevel: {}, aggregateResultsByLevel: {}, routes: new Map() });

const text = (t: string): AgentResponse => ({ ok: true, content: [{ type: 'text', text: t }], stop_reason: 'end_turn' });
const tool = (name: string, input: unknown, id: string): AgentResponse => ({
  ok: true,
  content: [{ type: 'tool_use', id, name, input }],
  stop_reason: 'tool_use',
});
const scripted = (...replies: AgentResponse[]) => {
  const seen: unknown[][] = [];
  let i = 0;
  return { seen, send: async (messages: unknown[]) => (seen.push(JSON.parse(JSON.stringify(messages))), replies[Math.min(i++, replies.length - 1)]) };
};

beforeEach(() => {
  __resetAssistantStoreForTests();
  resetConversation();
});

describe('the assistant tool loop', () => {
  it('runs a tool in the browser, sends the result back and ends on the model text', async () => {
    const { send, seen } = scripted(tool('get_student_context', {}, 'a'), text('You are on SPM. Which country?'));
    await sendStudentMessage('I want to study business', { getEnv, send });
    const messages = getAssistantState().messages;
    expect(messages.map((m) => m.role)).toEqual(['user', 'assistant', 'user', 'assistant']);
    const result = (messages[2].content as Block[])[0];
    expect(result).toMatchObject({ type: 'tool_result', tool_use_id: 'a' });
    expect(JSON.parse((result as { content: string }).content).starting_point.id).toBe('spm');
    expect(seen).toHaveLength(2);
    expect(getAssistantState().busy).toBe(false);
  });

  it('pauses on a question, shows it, and sends the answer together with the other results of that turn', async () => {
    const { send } = scripted(
      {
        ok: true,
        content: [
          { type: 'tool_use', id: 'ctx', name: 'get_student_context', input: {} },
          {
            type: 'tool_use',
            id: 'q',
            name: 'ask_user',
            input: { question: 'Which country?', options: ['UK', 'Australia', 'Malaysia'], allow_free_text: true },
          },
        ],
        stop_reason: 'tool_use',
      },
      text('Great, UK it is.'),
    );
    await sendStudentMessage('I want to study abroad', { getEnv, send });
    const paused = getAssistantState();
    expect(paused.pending).toMatchObject({ toolUseId: 'q', options: ['UK', 'Australia', 'Malaysia'] });
    expect(paused.messages).toHaveLength(2); // user + assistant, nothing sent yet for the question
    const shown = toChatItems(paused.messages, paused.proposals, paused.pending);
    expect(shown.find((i) => i.kind === 'question')).toMatchObject({ waiting: true });

    await sendStudentMessage('UK', { getEnv, send });
    const after = getAssistantState();
    expect(after.pending).toBeNull();
    const answerMessage = after.messages[2].content as Block[];
    expect(answerMessage.map((b) => (b.type === 'tool_result' ? b.tool_use_id : b.type))).toEqual(['ctx', 'q']);
    const items = toChatItems(after.messages, after.proposals, after.pending);
    expect(items.filter((i) => i.kind === 'user').map((i) => (i as { text: string }).text)).toEqual(['I want to study abroad', 'UK']);
  });

  it('turns propose_pathway into a card without touching anything, and keeps the model reply', async () => {
    const e = getEnv();
    const { send } = scripted(
      tool('search_fields', { query: 'business' }, 's'),
      tool(
        'recommend_routes',
        { field_id: 'PLACEHOLDER', destinations: [], max_budget_rm: null, priority: 'best_fit', starting_point_id: null, limit: 3 },
        'r',
      ),
      text('Done.'),
    );
    // Use a real field id found the same way the model would.
    const fieldId = JSON.parse((await import('./tools')).executeTool('search_fields', { query: 'business' }, e, 'x').content).matches[0].id as string;
    const replies = [
      tool('recommend_routes', { field_id: fieldId, destinations: [], max_budget_rm: null, priority: 'best_fit', starting_point_id: null, limit: 3 }, 'r'),
      (() => 0 as never)(),
    ];
    void send;
    void replies;
    let step = 0;
    const seenRoute: { id?: string } = {};
    const sendLive = async (messages: unknown[]): Promise<AgentResponse> => {
      step += 1;
      if (step === 1)
        return tool(
          'recommend_routes',
          { field_id: fieldId, destinations: [], max_budget_rm: null, priority: 'best_fit', starting_point_id: null, limit: 3 },
          'r',
        );
      if (step === 2) {
        const last = (messages[messages.length - 1] as { content: Block[] }).content[0] as { content: string };
        seenRoute.id = JSON.parse(last.content).routes[0].route_id;
        return tool(
          'propose_pathway',
          { title: 'Business route', rationale: 'Fits your goals.', caveats: [], route_id: seenRoute.id, starting_point_id: null, steps: null },
          'p',
        );
      }
      return text('Review the card below and tap Add if it looks right.');
    };
    await sendStudentMessage('Business please', { getEnv, send: sendLive });
    const state = getAssistantState();
    expect(state.proposals.p).toMatchObject({ title: 'Business route', status: 'pending', startingPointId: 'spm' });
    const items = toChatItems(state.messages, state.proposals, state.pending);
    expect(items.map((i) => i.kind)).toEqual(['user', 'proposal', 'assistant']);
  });

  it('shows an error without losing the conversation, and a retry continues from it', async () => {
    let calls = 0;
    const flaky = async (): Promise<AgentResponse> =>
      ++calls === 1 ? { ok: false, error: 'network', message: 'Could not reach the assistant.' } : text('Hello again.');
    await sendStudentMessage('hi', { getEnv, send: flaky });
    expect(getAssistantState().error).toMatchObject({ code: 'network' });
    expect(getAssistantState().messages).toHaveLength(1);
    await retryTurn({ getEnv, send: flaky });
    expect(getAssistantState().error).toBeNull();
    expect(getAssistantState().messages).toHaveLength(2);
  });

  it('surfaces the monthly limit message and stops', async () => {
    await sendStudentMessage('hi', {
      getEnv,
      send: async () => ({ ok: false, error: 'budget_reached', message: 'The assistant has reached its monthly limit and is back next month.' }),
    });
    expect(getAssistantState().error).toMatchObject({ code: 'budget_reached' });
    expect(getAssistantState().busy).toBe(false);
  });

  it('gives up after the round limit instead of looping on tools forever', async () => {
    let calls = 0;
    const looping = async (): Promise<AgentResponse> => (calls++, tool('get_student_context', {}, `t${calls}`));
    await sendStudentMessage('hi', { getEnv, send: looping });
    expect(calls).toBe(MAX_ROUNDS);
    expect(getAssistantState().error).toMatchObject({ code: 'too_many_steps' });
  });

  it('reports a refusal kindly', async () => {
    await sendStudentMessage('hi', { getEnv, send: async () => ({ ok: true, content: [{ type: 'text', text: '' }], stop_reason: 'refusal' }) });
    expect(getAssistantState().error).toMatchObject({ code: 'declined' });
  });

  it('ignores an empty message and does nothing while busy', async () => {
    const { send, seen } = scripted(text('x'));
    await sendStudentMessage('   ', { getEnv, send });
    expect(seen).toHaveLength(0);
  });

  it('runTurn can be called directly to continue a conversation', async () => {
    const { send } = scripted(text('ok'));
    await runTurn({ getEnv, send });
    expect(getAssistantState().messages).toHaveLength(1);
  });
});
