import type { GraphIndex } from '../graph/traversal';
import { validNextSteps } from '../graph/traversal';
import type { Pathway } from '../types/pathway';
import type { LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { RecommendCandidate } from '../engines/recommendTypes';
import { DEFAULT_PREFS, DESTS } from '../engines/recommendTypes';
import type { Dest, FitBucket, RecommendProfile } from '../engines/recommendTypes';
import { rankCandidates } from '../engines/recommendRanking';
import { buildCandidateIndex, fieldHasOfferings, rootKindOf } from '../graph/recommendCandidates';
import { FIELD_CATALOG } from '../graph/fieldCatalog';
import { chainFromTop, pathwayLabelFor, pathwayTopIds } from '../graph/pathwayBranches';
import { UNSET_ROOT_GRAPH_NODE_ID } from '../graph/store';
import type { ChainStep } from '../graph/resolveProviderInstitution';
import { validateChain } from './chain';
import type { ChainInputStep } from './chain';
import type { Proposal, StageSummary } from './types';

/** What the tools can see: the student's canvas and results, the graph, and the routes already shown in this conversation. */
export interface AssistantEnv {
  index: GraphIndex;
  pathway: Pathway;
  resultsByLevel: LeveledResults;
  aggregateResultsByLevel: LeveledAggregateResults;
  /** Routes returned by recommend_routes, by route_id, so propose_pathway can find the chain behind an id. Not persisted. */
  routes: Map<string, { candidate: RecommendCandidate; startingPointId: string; entryChecked: boolean }>;
}

export interface ToolOutcome {
  content: string;
  isError: boolean;
  proposal?: Proposal;
}

const ok = (value: unknown): ToolOutcome => ({ content: JSON.stringify(value), isError: false });
const err = (message: string): ToolOutcome => ({ content: message, isError: true });

const COUNTRY = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' } as const;
const MAX_ROUTES = 8;
const FIELD_NAMES: Record<string, string> = Object.fromEntries(FIELD_CATALOG.map((f) => [f.id, f.name]));

/** The qualification the student starts from, or null when they have not chosen one yet. */
export function rootOf(env: AssistantEnv): string | null {
  const id = env.pathway.nodes[env.pathway.rootId]?.graphNodeId;
  return !id || id === UNSET_ROOT_GRAPH_NODE_ID ? null : id;
}

function startingPoint(env: AssistantEnv, given: string | null | undefined): { id: string } | { error: string } {
  const root = rootOf(env);
  if (root) return { id: root };
  if (!given)
    return {
      error:
        'The student has no starting qualification yet. Ask which qualification they have finished or are studying (for example SPM, IGCSE, A-Level, STPM), then pass its id as starting_point_id.',
    };
  if (!env.index.graph.nodes[given] || rootKindOf(given) === null)
    return {
      error: `"${given}" is not a supported starting qualification. Supported ids include spm, igcse, ibmyp, a_level, stpm, ibdp, uec, matrikulasi and any foundation or diploma stage id.`,
    };
  return { id: given };
}

function qualificationName(env: AssistantEnv, id: string): string {
  return env.index.graph.nodes[id]?.name ?? id;
}

function getStudentContext(env: AssistantEnv): ToolOutcome {
  const root = rootOf(env);
  const results = Object.entries(env.resultsByLevel)
    .filter(([, list]) => list.length > 0)
    .map(([id, list]) => ({ qualification: qualificationName(env, id), subjects: list.map((r) => `${r.subject}: ${r.grade}`) }));
  const scores = Object.entries(env.aggregateResultsByLevel).map(([id, r]) => ({ qualification: qualificationName(env, id), [r.kind]: r.value }));
  const pathways = pathwayTopIds(env.pathway).map((topId) => ({
    name: pathwayLabelFor(env.pathway, topId),
    stages: chainFromTop(env.pathway, topId).map((n) => env.index.graph.nodes[n.graphNodeId]?.name ?? n.graphNodeId),
  }));
  return ok({
    starting_point: root ? { id: root, name: qualificationName(env, root) } : null,
    results: results.length || scores.length ? { subjects: results, scores } : 'none entered yet',
    existing_pathways: pathways,
  });
}

function searchFields(query: string): ToolOutcome {
  const words = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1);
  if (words.length === 0) return err('Give a field name to search for.');
  const scored = FIELD_CATALOG
    .map((f) => {
      const name = f.name.toLowerCase();
      const score = words.reduce((s, w) => s + (name.includes(w) ? 2 : f.id.includes(w) ? 1 : 0), 0);
      return { id: f.id, name: f.name, score };
    })
    .filter((f) => f.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
  return ok({
    matches: scored.map(({ id, name }) => ({ id, name })),
    note: scored.length ? undefined : 'No field matched; try another word or a broader term.',
  });
}

const BUCKET_ORDER: FitBucket[] = ['best', 'good', 'relevant', 'all'];
const entryOf = (c: RecommendCandidate): 'comfortable' | 'just' | 'unknown' => (c.entry.label === 'fail' ? 'unknown' : c.entry.label);

function stagesOf(c: RecommendCandidate): StageSummary[] {
  return c.stages.map((s) => ({
    kind: s.kind,
    where: COUNTRY[s.location],
    provider: s.providerName,
    name: s.courseName ?? s.graphNodeId,
    years: s.years,
    tuitionRM: Math.round(s.costMYR),
  }));
}

interface RecommendInput {
  field_id: string;
  destinations: string[];
  max_budget_rm: number | null;
  priority: 'best_fit' | 'lowest_cost' | 'highest_ranked';
  starting_point_id: string | null;
  limit: number | null;
}

/** Real routes for a field, ranked by the same engine as the Recommend Pathways screen, then narrowed by budget and ordered by the student's priority. */
function recommendRoutes(env: AssistantEnv, input: RecommendInput): ToolOutcome {
  const start = startingPoint(env, input.starting_point_id);
  if ('error' in start) return err(start.error);
  if (rootKindOf(start.id) === null) return err('Route search does not support this starting qualification yet.');
  if (!FIELD_NAMES[input.field_id] || !fieldHasOfferings(env.index, input.field_id))
    return err(`"${input.field_id}" is not a field with degree offerings. Use search_fields.`);

  const built = buildCandidateIndex({
    index: env.index,
    fieldId: input.field_id,
    rootNodeId: start.id,
    resultsByLevel: env.resultsByLevel,
    aggregateResultsByLevel: env.aggregateResultsByLevel,
  });
  // With no results entered every route reads as "entry not met" and the engine hides them all. The assistant still needs to explore,
  // so entry is left unchecked (and reported as such) until the student enters their results.
  const noResults = (env.resultsByLevel[start.id]?.length ?? 0) === 0 && !env.aggregateResultsByLevel[start.id];
  const data = noResults ? { ...built, candidates: built.candidates.map((c) => ({ ...c, entry: { ...c.entry, label: 'just' as const } })) } : built;
  const dests = (input.destinations.length ? input.destinations.filter((d): d is Dest => (DESTS as readonly string[]).includes(d)) : [...DESTS]) as Dest[];
  const profile: RecommendProfile = { fieldId: input.field_id, dests: dests.length ? dests : [...DESTS], tierByDest: {}, prefs: DEFAULT_PREFS, priorities: [] };
  const report = rankCandidates(data.candidates, profile, { uni: data.uni, now: new Date() });

  // One best route per university, in the engine's order within each destination, then interleaved so one country does not crowd the list.
  const perDest = DESTS.map((d) => BUCKET_ORDER.flatMap((b) => report.byDest[d]?.[b] ?? []).map((entry) => entry.best.candidate));
  let ordered: RecommendCandidate[] = [];
  for (let i = 0; perDest.some((list) => i < list.length); i++) for (const list of perDest) if (list[i]) ordered.push(list[i]);

  const cost = (c: RecommendCandidate) => c.netMYR ?? c.grossMYR;
  const total = ordered.length;
  const withinBudget = input.max_budget_rm ? ordered.filter((c) => cost(c) <= input.max_budget_rm!) : ordered;
  const overBudget = ordered.length - withinBudget.length;
  const cheapest = ordered.length ? Math.min(...ordered.map(cost)) : null;
  ordered = withinBudget;
  if (input.priority === 'lowest_cost') ordered = [...ordered].sort((a, b) => cost(a) - cost(b));
  if (input.priority === 'highest_ranked')
    ordered = [...ordered].sort((a, b) => (data.uni[a.finalUniId]?.qsWorld ?? 9999) - (data.uni[b.finalUniId]?.qsWorld ?? 9999));

  const limit = Math.min(Math.max(input.limit ?? 5, 1), MAX_ROUTES);
  const picked = ordered.slice(0, limit);
  for (const c of picked) env.routes.set(c.id, { candidate: c, startingPointId: start.id, entryChecked: !noResults });

  return ok({
    field: FIELD_NAMES[input.field_id],
    starting_point: qualificationName(env, start.id),
    routes: picked.map((c) => ({
      route_id: c.id,
      destination: COUNTRY[c.dest],
      final_university: c.finalUniName,
      total_years: c.totalYears,
      tuition_before_scholarship_rm: Math.round(c.grossMYR),
      tuition_after_scholarship_rm: c.netMYR === null ? null : Math.round(c.netMYR),
      stages: stagesOf(c).map((s) => `${s.where}: ${s.name}${s.provider ? ` at ${s.provider}` : ''}, ${s.years ?? '?'} yr, RM${s.tuitionRM}`),
      entry: noResults
        ? { verdict: 'not_checked', note: 'No results entered yet.' }
        : { verdict: c.entry.label, note: c.entry.caveats[0] ?? c.entry.progressionNote ?? null },
      flags: c.dataFlags,
    })),
    routes_found: total,
    over_budget_count: overBudget,
    routes_hidden_because_entry_not_met: report.hiddenByEligibility,
    cheapest_found_rm: cheapest === null ? null : Math.round(cheapest),
    note:
      [
        noResults
          ? 'The student has not entered results, so entry requirements were NOT checked. Say so, and suggest they enter their results (Enter Results on a stage card) for an entry check.'
          : null,
        picked.length === 0 && overBudget > 0 ? 'Every route is over the budget; tell the student the cheapest figure and offer alternatives.' : null,
      ]
        .filter(Boolean)
        .join(' ') || undefined,
  });
}

function exploreOptions(env: AssistantEnv, from: string | null): ToolOutcome {
  const origin = from ?? rootOf(env);
  if (!origin) return err('The student has no starting qualification yet. Ask them, or pass a stage id.');
  const node = env.index.graph.nodes[origin];
  if (!node) return err(`"${origin}" is not a known id.`);
  const next = validNextSteps(env.index, origin);
  const stages = next
    .filter((s) => s.node.type !== 'institution')
    .map((s) => ({ graph_node_id: s.node.id, name: s.node.name, country: COUNTRY[s.node.countryDestination] }));
  const insts = next
    .filter((s) => s.node.type === 'institution')
    .map((s) => ({
      institution_id: s.node.id,
      name: s.node.name,
      years: s.edge.offeringDurationMonths !== undefined ? Math.round((s.edge.offeringDurationMonths / 12) * 10) / 10 : null,
      tuition_rm: s.edge.offeringCostMYR ?? null,
    }));
  return ok({
    from: { id: origin, name: node.name },
    next_stages: stages.slice(0, 30),
    universities_offering_this_stage: insts.slice(0, 15),
    universities_total: insts.length,
  });
}

function checkChain(env: AssistantEnv, input: { starting_point_id: string | null; steps: ChainInputStep[] }): ToolOutcome {
  const start = startingPoint(env, input.starting_point_id);
  if ('error' in start) return err(start.error);
  const check = validateChain(env.index, start.id, input.steps);
  return check.ok
    ? ok({ valid: true, stages: check.stages, totals: check.totals, warnings: check.warnings })
    : { content: JSON.stringify({ valid: false, errors: check.errors, warnings: check.warnings }), isError: true };
}

interface ProposeInput {
  title: string;
  rationale: string;
  caveats: string[];
  route_id: string | null;
  starting_point_id: string | null;
  steps: ChainInputStep[] | null;
}

/** Stages a proposal card for the student. Nothing is added to the canvas here; that happens only when they tap Add. */
function proposePathway(env: AssistantEnv, input: ProposeInput, toolUseId: string): ToolOutcome {
  const start = startingPoint(env, input.starting_point_id);
  if ('error' in start) return err(start.error);
  if (!input.route_id === !input.steps) return err('Give exactly one of route_id or steps.');

  let chain: ChainStep[];
  let stages: StageSummary[];
  let totals: Proposal['totals'];
  let entry: Proposal['entry'] = 'unknown';
  const caveats = [...input.caveats];
  if (input.route_id) {
    const found = env.routes.get(input.route_id);
    if (!found) return err(`Unknown route_id "${input.route_id}". Call recommend_routes again and use a route_id it returns.`);
    // The route was built from the student's starting qualification at the time; it must still be that one.
    if (found.startingPointId !== start.id) return err('The starting qualification has changed since that route was found. Call recommend_routes again.');
    const candidate = found.candidate;
    chain = candidate.chain as ChainStep[];
    stages = stagesOf(candidate);
    totals = { grossRM: Math.round(candidate.grossMYR), netRM: candidate.netMYR === null ? null : Math.round(candidate.netMYR), years: candidate.totalYears };
    entry = found.entryChecked ? entryOf(candidate) : 'unknown';
    if (!found.entryChecked) caveats.push('Entry requirements were not checked because no results are entered yet.');
    for (const c of candidate.entry.caveats.slice(0, 2)) if (!caveats.includes(c)) caveats.push(c);
  } else {
    const check = validateChain(env.index, start.id, input.steps ?? []);
    if (!check.ok) return { content: JSON.stringify({ valid: false, errors: check.errors }), isError: true };
    chain = check.chain;
    stages = check.stages;
    totals = { grossRM: check.totals.grossRM, netRM: null, years: check.totals.years };
    caveats.push(...check.warnings);
  }
  const proposal: Proposal = {
    id: toolUseId,
    title: input.title,
    rationale: input.rationale,
    caveats,
    chain,
    startingPointId: start.id,
    stages,
    totals,
    entry,
    status: 'pending',
  };
  return {
    content:
      'Shown to the student as a card with an Add button. Tell them briefly to review it and tap Add if it looks right. Do not call propose_pathway again unless they ask for a change.',
    isError: false,
    proposal,
  };
}

/** Runs one tool call from the model against the student's own data. Unknown tools and bad input come back as errors the model can see. */
export function executeTool(name: string, input: unknown, env: AssistantEnv, toolUseId: string): ToolOutcome {
  try {
    const args = (input ?? {}) as Record<string, unknown>;
    switch (name) {
      case 'get_student_context':
        return getStudentContext(env);
      case 'search_fields':
        return searchFields(String(args.query ?? ''));
      case 'recommend_routes':
        return recommendRoutes(env, args as unknown as RecommendInput);
      case 'explore_options':
        return exploreOptions(env, (args.from_graph_node_id as string | null) ?? null);
      case 'check_chain':
        return checkChain(env, args as unknown as { starting_point_id: string | null; steps: ChainInputStep[] });
      case 'propose_pathway':
        return proposePathway(env, args as unknown as ProposeInput, toolUseId);
      default:
        return err(`Unknown tool "${name}".`);
    }
  } catch (error) {
    return err(
      `That tool failed (${error instanceof Error ? error.message : 'unknown error'}). Try different input or tell the student you could not look that up.`,
    );
  }
}
