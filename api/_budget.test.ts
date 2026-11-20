import { describe, expect, it } from 'vitest';
import { DEFAULT_MONTHLY_BUDGET_USD, SAFETY_FRACTION, budgetUsdFromEnv, checkBudget, costUsd, createMemoryStore, monthKey, recordSpend } from './_budget.ts';

describe('costUsd', () => {
  it('prices input, cache writes, cache reads and output at the Opus 5.5 rates', () => {
    // 1M of each: $4 + $5 + $0.20 + $20
    expect(
      costUsd({ input_tokens: 1_000_000, cache_creation_input_tokens: 1_000_000, cache_read_input_tokens: 1_000_000, output_tokens: 1_000_000 }),
    ).toBeCloseTo(29.2, 6);
  });

  it('a typical small reply costs fractions of a cent', () => {
    expect(costUsd({ input_tokens: 3000, output_tokens: 400 })).toBeCloseTo(0.02, 6);
  });

  it('treats missing counts as zero and never rounds a call down to free', () => {
    expect(costUsd({})).toBe(0);
    expect(costUsd({ input_tokens: 1 })).toBeGreaterThan(0);
  });
});

describe('budgetUsdFromEnv', () => {
  it('defaults to $10 and only the env var changes it', () => {
    expect(budgetUsdFromEnv({})).toBe(DEFAULT_MONTHLY_BUDGET_USD);
    expect(DEFAULT_MONTHLY_BUDGET_USD).toBe(10);
    expect(budgetUsdFromEnv({ AGENT_MONTHLY_BUDGET_USD: '25' })).toBe(25);
  });

  it('ignores a value that is not a positive number', () => {
    for (const bad of ['', 'abc', '0', '-5']) expect(budgetUsdFromEnv({ AGENT_MONTHLY_BUDGET_USD: bad })).toBe(10);
  });
});

describe('the monthly counter', () => {
  const now = new Date('2026-11-18T10:00:00Z');

  it('keys spend by UTC calendar month, so a new month starts from zero', async () => {
    expect(monthKey(now)).toBe('agent-spend:2026-11');
    const store = createMemoryStore();
    await store.add(monthKey(now), 9.9);
    expect((await checkBudget(store, new Date('2026-12-01T00:00:00Z'), 10)).spentUsd).toBe(0);
  });

  it('allows calls below the safety threshold and refuses at it, before the budget itself is reached', async () => {
    const store = createMemoryStore();
    await store.add(monthKey(now), 10 * SAFETY_FRACTION - 0.01);
    expect((await checkBudget(store, now, 10)).ok).toBe(true);
    await store.add(monthKey(now), 0.01);
    const status = await checkBudget(store, now, 10);
    expect(status.ok).toBe(false);
    expect(status.spentUsd).toBeLessThan(10);
  });

  it('records what each reply cost and adds it up', async () => {
    const store = createMemoryStore();
    await recordSpend(store, now, { input_tokens: 1_000_000 });
    const total = await recordSpend(store, now, { output_tokens: 1_000_000 });
    expect(total).toBeCloseTo(24, 6);
  });

  it('counts events inside a window for rate limits', async () => {
    const store = createMemoryStore();
    expect(await store.hit('k', 60)).toBe(1);
    expect(await store.hit('k', 60)).toBe(2);
  });
});
