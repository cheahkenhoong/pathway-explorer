import { defineConfig, loadEnv } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Serves POST /api/agent while developing, by loading the very same function Vercel runs (api/agent.ts). Secrets come from
 * .env.local (ANTHROPIC_API_KEY, optionally AGENT_MONTHLY_BUDGET_USD); they are put on process.env for the function only and are
 * never exposed to the browser, because only VITE_-prefixed variables ever are.
 */
function agentApi(mode: string): Plugin {
  return {
    name: 'agent-api',
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), '');
      for (const [key, value] of Object.entries(env)) if (!key.startsWith('VITE_') && process.env[key] === undefined) process.env[key] = value;
      server.middlewares.use('/api/agent', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const headers = new Headers();
          for (const [name, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(name, value);
          const request = new Request(`http://${req.headers.host ?? 'localhost'}/api/agent`, { method: 'POST', headers, body: Buffer.concat(chunks) });
          const { POST } = (await server.ssrLoadModule('/api/agent.ts')) as { POST: (request: Request) => Promise<Response> };
          const response = await POST(request);
          res.statusCode = response.status;
          response.headers.forEach((value, name) => res.setHeader(name, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (error) {
          console.error('[agent-api]', error);
          res.statusCode = 500;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'upstream', message: 'The assistant could not answer. Please try again.' }));
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), agentApi(mode)],
}));
