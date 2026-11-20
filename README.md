# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Pathway Assistant (the AI agent)

A chat that works out a student's higher-education needs (asking when anything is unclear) and proposes a pathway to add to their canvas. Only higher-education pathways; nothing is added until the student taps Add.

- **How it runs:** the browser sends the conversation to one serverless function, `api/agent.ts` (Vercel, or the same file served by `npm run dev`). The function holds the Anthropic API key, calls Claude, and enforces the spend cap and rate limits. The tools (search fields, find routes, check a chain, propose) run in the browser against the app's own data, so the assistant can only propose real universities and courses.
- **Setup:** copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY`. The API is billed per token and is separate from any Claude subscription. On Vercel, set the same variables in Project Settings, and add the free **Upstash Redis** integration (Marketplace) so the cap is shared between server instances. Without it the assistant refuses to run in production.
- **Spend cap:** US$10 per calendar month (UTC) by default, enforced in `api/_budget.ts`; the only way to change it is the `AGENT_MONTHLY_BUDGET_USD` env var. When it is reached the chat says so and the rest of the app is unaffected. Also set a $10 monthly limit on the API workspace in the Anthropic Console as an independent backstop.
- **Model:** `MODEL` and `PRICES` in `api/_budget.ts` (keep them together so the cap stays accurate when you change the model).
- **Checks:** `npx vitest run` covers the cap, the server logic, the tools and the tool loop. `LIVE_EVAL_CASES` in `src/assistant/contract.test.ts` lists conversations to try by hand with a real key.
