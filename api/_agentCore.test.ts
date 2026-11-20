import { describe, expect, it, vi } from 'vitest';
import { LIMITS, parseMessages, runAgentTurn } from './_agentCore.ts';
import type { AgentDeps, ModelResult } from './_agentCore.ts';
import { createMemoryStore, monthKey } from './_budget.ts';

const now = new Date('2026-11-18T10:00:00Z');
const hello = { messages: [{ role: 'user', content: 'I want to study business' }] };
const reply: ModelResult = { content: [{ type: 'text', text: 'Which country?' }], stop_reason: 'end_turn', usage: { input_tokens: 2000, output_tokens: 200 } };

function deps(over: Partial<AgentDeps> = {}) {
  const callModel = vi.fn(async () => reply);
  const value: AgentDeps = { callModel, store: createMemoryStore(), env: { ANTHROPIC_API_KEY: 'test-key' }, now, clientId: '1.2.3.4', ...over };
  return { value, callModel };
}

describe('parseMessages', () => {
  it('accepts plain conversations including tool and thinking blocks', () => {
    expect(parseMessages(hello)).not.toBeNull();
    expect(
      parseMessages({
        messages: [
          { role: 'user', content: 'hi' },
          { role: 'assistant', content: [{ type: 'thinking' }, { type: 'tool_use', id: 't1', name: 'get_student_context', input: {} }] },
          { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: '{}' }] },
        ],
      }),
    ).not.toBeNull();
  });

  it('rejects anything else: wrong roles, unknown block types, empty, too many, too big', () => {
    expect(parseMessages(null)).toBeNull();
    expect(parseMessages({ messages: [] })).toBeNull();
    expect(parseMessages({ messages: [{ role: 'system', content: 'x' }] })).toBeNull();
    expect(parseMessages({ messages: [{ role: 'user', content: [{ type: 'image' }] }] })).toBeNull();
    expect(parseMessages({ messages: Array.from({ length: LIMITS.maxMessages + 1 }, () => ({ role: 'user', content: 'x' })) })).toBeNull();
    expect(parseMessages({ messages: [{ role: 'user', content: 'x'.repeat(LIMITS.maxBodyChars + 1) }] })).toBeNull();
  });
});

describe('runAgentTurn', () => {
  it('calls the model and returns its reply, and records the cost against this month', async () => {
    const { value, callModel } = deps();
    const result = await runAgentTurn(hello, value);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ ok: true, content: reply.content, stop_reason: 'end_turn' });
    expect(callModel).toHaveBeenCalledTimes(1);
    expect(await value.store!.get(monthKey(now))).toBeGreaterThan(0);
  });

  it('refuses without calling the model once the monthly cap is reached', async () => {
    const { value, callModel } = deps();
    await value.store!.add(monthKey(now), 9.9);
    const result = await runAgentTurn(hello, value);
    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({ ok: false, error: 'budget_reached' });
    expect(callModel).not.toHaveBeenCalled();
  });

  it('respects a lower budget set by the env var: it stops before spend can pass it', async () => {
    const { value, callModel } = deps({ env: { ANTHROPIC_API_KEY: 'k', AGENT_MONTHLY_BUDGET_USD: '0.05' } });
    let served = 0;
    let refused: unknown = null;
    for (let i = 0; i < 12 && !refused; i++) {
      const result = await runAgentTurn(hello, value);
      if (result.status === 200) served += 1;
      else refused = result.body;
    }
    expect(refused).toMatchObject({ ok: false, error: 'budget_reached' });
    expect(served).toBe(callModel.mock.calls.length);
    // Each reply costs $0.012, so 4 fit under 98% of $0.05 and the 5th (the last allowed, spend then 0.048 < 0.049) may run; the 6th must not.
    expect(served).toBeLessThanOrEqual(5);
    expect(await value.store!.get(monthKey(now))).toBeLessThanOrEqual(0.05 + 0.012);
  });

  it('fails closed when there is no shared store or no API key', async () => {
    const noStore = deps({ store: null });
    expect((await runAgentTurn(hello, noStore.value)).body).toMatchObject({ ok: false, error: 'not_configured' });
    const noKey = deps({ env: {} });
    expect((await runAgentTurn(hello, noKey.value)).body).toMatchObject({ ok: false, error: 'not_configured' });
    expect(noStore.callModel).not.toHaveBeenCalled();
    expect(noKey.callModel).not.toHaveBeenCalled();
  });

  it('fails closed when the store breaks while the cap is being checked', async () => {
    const store = createMemoryStore();
    store.get = async () => {
      throw new Error('redis down');
    };
    const { value, callModel } = deps({ store });
    expect((await runAgentTurn(hello, value)).body).toMatchObject({ ok: false, error: 'not_configured' });
    expect(callModel).not.toHaveBeenCalled();
  });

  it('rate-limits a visitor per minute', async () => {
    const { value } = deps();
    let last = await runAgentTurn(hello, value);
    for (let i = 0; i < LIMITS.perMinute; i++) last = await runAgentTurn(hello, value);
    expect(last.status).toBe(429);
    expect(last.body).toMatchObject({ ok: false, error: 'rate_limited' });
  });

  it('rejects a malformed request before spending anything', async () => {
    const { value, callModel } = deps();
    const result = await runAgentTurn({ messages: 'nope' }, value);
    expect(result.status).toBe(400);
    expect(callModel).not.toHaveBeenCalled();
  });

  it('maps upstream failures to friendly errors and does not charge for them', async () => {
    const busy = deps({ callModel: async () => Promise.reject(Object.assign(new Error('x'), { status: 429 })) });
    expect((await runAgentTurn(hello, busy.value)).body).toMatchObject({ ok: false, error: 'busy' });
    const broken = deps({ callModel: async () => Promise.reject(new Error('boom')) });
    expect((await runAgentTurn(hello, broken.value)).body).toMatchObject({ ok: false, error: 'upstream' });
    expect(await broken.value.store!.get(monthKey(now))).toBe(0);
  });
});
