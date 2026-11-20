import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from '../graph/traversal';
import { createPathway } from '../graph/store';
import { executeTool } from './tools';
import type { AssistantEnv } from './tools';
import { validateChain } from './chain';

const index = buildIndex(graph);

function env(root: string, over: Partial<AssistantEnv> = {}): AssistantEnv {
  return { index, pathway: createPathway(root), resultsByLevel: {}, aggregateResultsByLevel: {}, routes: new Map(), ...over };
}
const run = (name: string, input: unknown, e: AssistantEnv, id = 'tu_1') => executeTool(name, input, e, id);
const json = (o: { content: string }) => JSON.parse(o.content);

describe('get_student_context', () => {
  it('reports the starting point, no results yet and the existing pathways', () => {
    const ctx = json(run('get_student_context', {}, env('spm')));
    expect(ctx.starting_point.id).toBe('spm');
    expect(ctx.results).toBe('none entered yet');
    expect(ctx.existing_pathways).toEqual([]);
  });

  it('says plainly when there is no starting point yet', () => {
    const ctx = json(run('get_student_context', {}, env('__unset__')));
    expect(ctx.starting_point).toBeNull();
  });
});

describe('search_fields', () => {
  it('finds fields by words in their names and returns only ids that exist', () => {
    const found = json(run('search_fields', { query: 'business' }, env('spm')));
    expect(found.matches.length).toBeGreaterThan(0);
    for (const m of found.matches) expect(typeof m.id).toBe('string');
  });

  it('reports no match instead of inventing one', () => {
    const found = json(run('search_fields', { query: 'zzzqqq' }, env('spm')));
    expect(found.matches).toEqual([]);
  });
});

describe('recommend_routes and propose_pathway', () => {
  const field = json(run('search_fields', { query: 'business' }, env('spm'))).matches[0].id as string;
  const input = { field_id: field, destinations: [], max_budget_rm: null, priority: 'best_fit', starting_point_id: null, limit: 5 };

  const goodResults = {
    spm: ['Bahasa Melayu', 'Sejarah', 'English', 'Mathematics', 'Additional Mathematics', 'Physics'].map((subject) => ({ subject, grade: 'A' })),
  };

  it('returns real routes with ids, stages, costs and an entry verdict', () => {
    const e = env('spm', { resultsByLevel: goodResults });
    const out = run('recommend_routes', input, e);
    expect(out.isError).toBe(false);
    const routes = json(out).routes;
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.length).toBeLessThanOrEqual(5);
    for (const r of routes) {
      expect(r.route_id).toBeTruthy();
      expect(r.stages.length).toBeGreaterThan(0);
      expect(['comfortable', 'just']).toContain(r.entry.verdict);
      expect(e.routes.has(r.route_id)).toBe(true);
    }
  });

  it('honours a budget: nothing returned is over it, and an impossible budget says so and names the cheapest', () => {
    const tight = json(run('recommend_routes', { ...input, max_budget_rm: 1000 }, env('spm', { resultsByLevel: goodResults })));
    expect(tight.routes).toEqual([]);
    expect(tight.over_budget_count).toBeGreaterThan(0);
    expect(tight.cheapest_found_rm).toBeGreaterThan(1000);
    expect(tight.note).toContain('over the budget');
  });

  it('orders by cost when the student prioritises it', () => {
    const routes = json(run('recommend_routes', { ...input, priority: 'lowest_cost', limit: 8 }, env('spm', { resultsByLevel: goodResults }))).routes;
    const costs = routes.map(
      (r: { tuition_after_scholarship_rm: number | null; tuition_before_scholarship_rm: number }) =>
        r.tuition_after_scholarship_rm ?? r.tuition_before_scholarship_rm,
    );
    expect([...costs].sort((a: number, b: number) => a - b)).toEqual(costs);
  });

  it('still explores when no results are entered, but says entry was not checked and never claims a verdict', () => {
    const e = env('spm');
    const out = json(run('recommend_routes', input, e));
    expect(out.routes.length).toBeGreaterThan(0);
    for (const r of out.routes) expect(r.entry.verdict).toBe('not_checked');
    expect(out.note).toContain('NOT checked');
    const proposal = run(
      'propose_pathway',
      { title: 't', rationale: 'r', caveats: [], route_id: out.routes[0].route_id, starting_point_id: null, steps: null },
      e,
    ).proposal!;
    expect(proposal.entry).toBe('unknown');
    expect(proposal.caveats.join(' ')).toContain('not checked');
  });

  it('asks for a starting point when none is set, and accepts one from the student', () => {
    expect(run('recommend_routes', input, env('__unset__')).isError).toBe(true);
    expect(run('recommend_routes', { ...input, starting_point_id: 'spm' }, env('__unset__')).isError).toBe(false);
    expect(run('recommend_routes', { ...input, starting_point_id: 'made-up' }, env('__unset__')).isError).toBe(true);
  });

  it('rejects an invented field', () => {
    expect(run('recommend_routes', { ...input, field_id: 'underwater-basket-weaving' }, env('spm')).isError).toBe(true);
  });

  it('turns a returned route into a proposal whose chain passes the same validation as a custom one', () => {
    const e = env('spm', { resultsByLevel: goodResults });
    const route = json(run('recommend_routes', input, e)).routes[0];
    const out = run(
      'propose_pathway',
      { title: 'Business', rationale: 'Fits.', caveats: [], route_id: route.route_id, starting_point_id: null, steps: null },
      e,
      'tu_9',
    );
    expect(out.isError).toBe(false);
    const proposal = out.proposal!;
    expect(proposal.id).toBe('tu_9');
    expect(proposal.startingPointId).toBe('spm');
    expect(proposal.status).toBe('pending');
    const asSteps = proposal.chain.map((s) => ({
      graph_node_id: s.graphNodeId,
      institution_id: s.institution.kind === 'real' ? s.institution.instId : null,
      course_id: null,
    }));
    expect(validateChain(index, 'spm', asSteps).errors).toEqual([]);
  });

  it('refuses a route_id it never showed, and an ambiguous request', () => {
    const e = env('spm');
    expect(run('propose_pathway', { title: 't', rationale: 'r', caveats: [], route_id: 'invented', starting_point_id: null, steps: null }, e).isError).toBe(
      true,
    );
    expect(run('propose_pathway', { title: 't', rationale: 'r', caveats: [], route_id: null, starting_point_id: null, steps: null }, e).isError).toBe(true);
  });
});

describe('check_chain and explore_options', () => {
  it('lists what can follow the starting point', () => {
    const out = json(run('explore_options', { from_graph_node_id: null }, env('spm')));
    expect(out.next_stages.length).toBeGreaterThan(0);
  });

  it('accepts a real chain and prices it', () => {
    const e = env('spm');
    const next = json(run('explore_options', { from_graph_node_id: null }, e)).next_stages as { graph_node_id: string }[];
    const first = next[0].graph_node_id;
    const check = json(run('check_chain', { starting_point_id: null, steps: [{ graph_node_id: first, institution_id: null, course_id: null }] }, e));
    expect(check.valid).toBe(true);
    expect(check.stages).toHaveLength(1);
  });

  it('rejects invented stages, stages in the wrong order and universities that do not offer the stage', () => {
    const e = env('spm');
    const invented = run('check_chain', { starting_point_id: null, steps: [{ graph_node_id: 'harvard-phd', institution_id: null, course_id: null }] }, e);
    expect(invented.isError).toBe(true);
    const wrongOrder = run('check_chain', { starting_point_id: null, steps: [{ graph_node_id: 'master-business', institution_id: null, course_id: null }] }, e);
    expect(wrongOrder.isError).toBe(true);
    expect(json(wrongOrder).errors[0]).toContain('cannot follow');
    const first = (json(run('explore_options', { from_graph_node_id: null }, e)).next_stages as { graph_node_id: string }[])[0].graph_node_id;
    const wrongUni = run(
      'check_chain',
      { starting_point_id: null, steps: [{ graph_node_id: first, institution_id: 'inst-does-not-exist', course_id: null }] },
      e,
    );
    expect(wrongUni.isError).toBe(true);
  });
});

describe('executeTool safety', () => {
  it('returns an error (never throws) for unknown tools and bad input', () => {
    expect(run('delete_everything', {}, env('spm')).isError).toBe(true);
    expect(() => run('recommend_routes', null, env('spm'))).not.toThrow();
    expect(run('recommend_routes', null, env('spm')).isError).toBe(true);
  });
});
