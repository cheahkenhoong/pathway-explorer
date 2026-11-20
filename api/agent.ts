/**
 * POST /api/agent: one turn of the Pathway Assistant. The browser sends the conversation so far; this function adds the instructions
 * and tool list, calls Claude with the API key (an env var, never in the browser bundle), enforces the monthly spend cap and the rate
 * limits (see _budget.ts and _agentCore.ts) and returns the reply. The tools run in the browser, so a reply that asks for one comes
 * back to this function with the result on the next request. Stateless: nothing is stored about the student.
 */
import Anthropic from '@anthropic-ai/sdk';
import { runAgentTurn } from './_agentCore.ts';
import type { AgentDeps } from './_agentCore.ts';
import { MODEL, createMemoryStore, createUpstashStore } from './_budget.ts';
import type { SpendStore } from './_budget.ts';
import { SYSTEM_PROMPT } from './_prompt.ts';
import { TOOLS } from './_tools.ts';

let cachedStore: SpendStore | null | undefined;
let devStore: SpendStore | undefined;

/** Upstash on Vercel. Without it the cap cannot be shared between instances, so production refuses to run; local development gets an in-memory counter. */
async function storeFor(env: Record<string, string | undefined>): Promise<SpendStore | null> {
  if (cachedStore !== undefined) return cachedStore;
  const shared = await createUpstashStore(env);
  if (shared) return (cachedStore = shared);
  if (env.VERCEL || env.NODE_ENV === 'production') return (cachedStore = null);
  console.warn('[agent] No Upstash Redis configured: using an in-memory spend counter (local development only).');
  return (cachedStore = devStore ??= createMemoryStore());
}

function clientIdOf(request: Request): string {
  return (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
}

/** Same-origin only: the page calling this must be served from the same host as the function. */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host);
  } catch {
    return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  if (!sameOrigin(request)) return json(403, { ok: false, error: 'bad_request', message: 'Not allowed.' });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, { ok: false, error: 'bad_request', message: 'That request could not be read.' });
  }

  const env = process.env as Record<string, string | undefined>;
  let client: Anthropic | null = null;
  const deps: AgentDeps = {
    store: await storeFor(env),
    env,
    now: new Date(),
    clientId: clientIdOf(request),
    async callModel({ messages }) {
      client ??= new Anthropic();
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 8000,
        // The stable system prompt and tool list are cached; the conversation after them is what changes.
        cache_control: { type: 'ephemeral' },
        system: SYSTEM_PROMPT,
        tools: TOOLS as unknown as Anthropic.Beta.BetaTool[],
        tool_choice: { type: 'auto' },
        thinking: { type: 'adaptive' },
        output_config: { effort: 'medium' },
        messages: messages as Anthropic.Beta.BetaMessageParam[],
        // If a safety classifier declines, the API re-runs the request on a fallback model inside the same call.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      } as Anthropic.Beta.MessageCreateParamsNonStreaming);
      return { content: response.content as unknown[], stop_reason: response.stop_reason, usage: response.usage };
    },
  };

  const reply = await runAgentTurn(body, deps);
  return json(reply.status, reply.body);
}
