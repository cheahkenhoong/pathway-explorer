import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from '../graph/store';
import { buildIndex } from '../graph/traversal';
import { graph } from '../data/seed';
import { scholarships } from '../graph/pathwayData';
import { sampleEvaluator, sampleOutcome } from '../graph/sampleOutcome';
import { buildSample, enteringFor, samplePresetsFor } from './sampleResults';
import { resultInputKindFor } from './resultInputKind';

/**
 * A sample result must always record something for the qualification. The card's step 2 ("Enter … Results") only
 * completes once a qualification has a grade or an overall mark, and an open-entry route (a UK Foundation into a UK
 * degree) is only judged once any result exists. A "No scholarship" sample that saved nothing left Birmingham City's
 * Hospitality card red and "eligibility unknown" (2026-11-18).
 */
const index = buildIndex(graph);

function setup(level: string, next: string, edgeId: string) {
  let p = createPathway(level);
  p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: next, edgeId });
  const treeNodeId = p.nodes[p.rootId].childrenIds[0];
  const ctx = { pathway: p, index, treeNodeId, levelId: level, resultsByLevel: {}, aggregateResultsByLevel: {} };
  return { ctx, evaluate: sampleEvaluator(ctx), entering: enteringFor(level, next) };
}

// One route per (qualification, next stage) pair the graph offers, for qualifications that take results.
const routes = new Map<string, { level: string; next: string; edgeId: string }>();
for (const e of graph.edges) {
  const from = graph.nodes[e.from];
  const to = graph.nodes[e.to];
  if (!from || !to || to.type === 'institution' || from.type === 'institution') continue;
  if (resultInputKindFor(e.from) === 'none') continue;
  const key = `${e.from}>${e.to}`;
  if (!routes.has(key)) routes.set(key, { level: e.from, next: e.to, edgeId: e.id });
}

describe('every sample result records something', () => {
  it('covers a good number of routes', () => {
    expect(routes.size).toBeGreaterThan(50);
  });

  it('every preset on every route saves at least one grade or an overall mark', () => {
    const empty: string[] = [];
    for (const { level, next, edgeId } of routes.values()) {
      const { evaluate, entering } = setup(level, next, edgeId);
      // "Did not meet" is no longer offered by the picker; every other preset is.
      for (const def of samplePresetsFor(level, entering, scholarships).filter((d) => d.kind !== 'fail')) {
        const s = buildSample(level, entering, def, evaluate, scholarships);
        if (s.results.length === 0 && !s.aggregate) empty.push(`${level} → ${next}: ${def.label}`);
      }
    }
    expect(empty).toEqual([]);
    // It walks every route in the graph through the real engines, so allow it more than the default 5 s.
  }, 60_000);

  it('UK Foundation (Arts track) into Hospitality: the minimum sample now makes the degree eligible', () => {
    const level = 'uk-foundation-arts-track';
    const next = 'uk-degree-hospitality';
    const { ctx, evaluate, entering } = setup(level, next, `e-${level}-${next}`);
    const minimum = samplePresetsFor(level, entering, scholarships).find((d) => d.kind === 'minimum')!;
    const sample = buildSample(level, entering, minimum, evaluate, scholarships);
    // A UK Foundation takes a CGPA, like a Malaysian one, so "Just meets entry" is the Foundation row's CGPA 2.00.
    expect(sample.aggregate).toEqual({ kind: 'cgpa', value: 2 });
    expect(sampleOutcome(ctx, sample).eligibility).toBe('ELIGIBLE');
  });
});
