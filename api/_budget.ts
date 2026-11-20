/**
 * The Pathway Assistant's spend cap. Every model call is priced from its `usage` and added to a counter for the calendar month
 * (UTC); once the counter reaches 98% of the budget the function refuses to call the model. The budget is US$10 unless
 * AGENT_MONTHLY_BUDGET_USD says otherwise: that env var is the only way to change it. The counter lives in a shared store (Upstash
 * Redis on Vercel) because serverless instances share no memory. This module is pure (the store is injected) so it is unit-tested
 * without Redis.
 */

/** US$ per million tokens for the model in api/agent.ts. Keep these next to MODEL so changing the model keeps the cap accurate. */
export const MODEL = 'claude-opus-5-5';
export const PRICES = { inputPerM: 4, cacheWritePerM: 5, cacheReadPerM: 0.2, outputPerM: 20 } as const;

export const DEFAULT_MONTHLY_BUDGET_USD = 10;
/** Stop at this fraction of the budget, so the one call that is already running when it is reached cannot realistically push the month over. */
export const SAFETY_FRACTION = 0.98;

export interface Usage {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

/** What one response cost, in US dollars, rounded up to a millionth. */
export function costUsd(usage: Usage): number {
  const perToken = (n: number | null | undefined, perM: number) => ((n ?? 0) * perM) / 1_000_000;
  const total =
    perToken(usage.input_tokens, PRICES.inputPerM) +
    perToken(usage.cache_creation_input_tokens, PRICES.cacheWritePerM) +
    perToken(usage.cache_read_input_tokens, PRICES.cacheReadPerM) +
    perToken(usage.output_tokens, PRICES.outputPerM);
  return Math.ceil(total * 1_000_000) / 1_000_000;
}

export function budgetUsdFromEnv(env: Record<string, string | undefined>): number {
  const parsed = Number(env.AGENT_MONTHLY_BUDGET_USD);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MONTHLY_BUDGET_USD;
}

export function monthKey(now: Date): string {
  return `agent-spend:${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** The shared counters the function needs. `add` returns the new total; `hit` counts events inside a window (for rate limits). */
export interface SpendStore {
  get(key: string): Promise<number>;
  add(key: string, amount: number): Promise<number>;
  hit(key: string, ttlSeconds: number): Promise<number>;
}

export function createMemoryStore(): SpendStore {
  const values = new Map<string, number>();
  const windows = new Map<string, { count: number; expires: number }>();
  return {
    async get(key) {
      return values.get(key) ?? 0;
    },
    async add(key, amount) {
      const next = Math.round(((values.get(key) ?? 0) + amount) * 1_000_000) / 1_000_000;
      values.set(key, next);
      return next;
    },
    async hit(key, ttlSeconds) {
      const now = Date.now();
      const current = windows.get(key);
      if (!current || current.expires <= now) {
        windows.set(key, { count: 1, expires: now + ttlSeconds * 1000 });
        return 1;
      }
      current.count += 1;
      return current.count;
    },
  };
}

/** The store on Vercel: Upstash Redis, added from the Vercel Marketplace (it sets KV_REST_API_* or UPSTASH_REDIS_REST_* env vars). */
export async function createUpstashStore(env: Record<string, string | undefined>): Promise<SpendStore | null> {
  const url = env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  const { Redis } = await import('@upstash/redis');
  const redis = new Redis({ url, token });
  return {
    async get(key) {
      return Number((await redis.get<number | string | null>(key)) ?? 0);
    },
    async add(key, amount) {
      const total = await redis.incrbyfloat(key, amount);
      // Keep a month's counter for a little over a month so a late call is still counted, then let it go.
      await redis.expire(key, 60 * 60 * 24 * 40);
      return total;
    },
    async hit(key, ttlSeconds) {
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, ttlSeconds);
      return count;
    },
  };
}

export interface BudgetStatus {
  ok: boolean;
  spentUsd: number;
  budgetUsd: number;
}

/** Whether another model call may start. */
export async function checkBudget(store: SpendStore, now: Date, budgetUsd: number): Promise<BudgetStatus> {
  const spentUsd = await store.get(monthKey(now));
  return { ok: spentUsd < budgetUsd * SAFETY_FRACTION, spentUsd, budgetUsd };
}

/** Adds one response's cost to this month's total. */
export async function recordSpend(store: SpendStore, now: Date, usage: Usage): Promise<number> {
  return store.add(monthKey(now), costUsd(usage));
}
