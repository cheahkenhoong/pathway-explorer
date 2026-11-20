import { describe, expect, it } from 'vitest';
import { createPathway, pathwayReducer } from '../graph/store';
import { buildIndex } from '../graph/traversal';
import { graph } from '../data/seed';
import { scholarships } from '../graph/pathwayData';
import { sampleEvaluator, sampleOutcome } from '../graph/sampleOutcome';
import { resultsBehind, sampleLevelsFor } from '../graph/sampleFlag';
import { SUBJECT_MIXES, buildSample, canJudgeEligibility, enteringFor, gradesLowToHigh, ladderNameFor, samplePresetsFor } from './sampleResults';
import { subjectListFor } from './resultInputKind';
import type { EligibilityState } from '../types/eligibility';

const index = buildIndex(graph);

/** A card for `next`, entered from `level`, with the context the picker uses. */
function setup(level: string, next: string) {
  let p = createPathway(level);
  p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: next, edgeId: `e-${level}-${next}` });
  const treeNodeId = p.nodes[p.rootId].childrenIds[0];
  const ctx = { pathway: p, index, treeNodeId, levelId: level, resultsByLevel: {}, aggregateResultsByLevel: {} };
  return { ctx, evaluate: sampleEvaluator(ctx), entering: enteringFor(level, next), pathway: p, treeNodeId };
}

const RANK: Record<EligibilityState, number> = { INELIGIBLE: 0, UNKNOWN: 1, POTENTIAL: 2, CONDITIONALLY_ELIGIBLE: 3, ELIGIBLE: 4 };

/** Every kind of qualification, each into a course where the app has a merit scheme (UEC only has one into a Degree). */
const MERIT_CASES: [string, string][] = [
  ['spm', 'foundation-engineering'],
  ['spm', 'foundation-medicine'],
  ['spm', 'foundation-business'],
  ['spm', 'a_level'],
  ['igcse', 'foundation-compsci'],
  ['ibmyp', 'foundation-engineering'],
  ['a_level', 'degree-compsci'],
  ['stpm', 'degree-compsci'],
  ['matrikulasi', 'degree-compsci'],
  ['foundation-engineering', 'degree-engineering'],
  ['ibdp', 'degree-business'],
  ['ausmat', 'degree-business'],
  ['cimp', 'degree-business'],
  ['mufy', 'degree-business'],
  ['uec', 'degree-business'],
];

describe('sample result presets', () => {
  it('every scholarship ladder is reachable from some qualification, so none is left without samples', () => {
    const levels = ['spm', 'igcse', 'ibmyp', 'uec', 'a_level', 'ibdp', 'stpm', 'matrikulasi', 'ausmat', 'sace', 'cimp', 'mufy', 'foundation-engineering', 'degree-engineering'];
    const names = new Set(levels.flatMap((l) => (['foundation', 'degree'] as const).map((e) => ladderNameFor(l, e))));
    for (const name of [...Object.keys(scholarships.high_school_quals), ...Object.keys(scholarships.preu_quals)]) {
      expect(names.has(name), `no level reads the "${name}" ladder`).toBe(true);
    }
  });

  it('offers "Did not meet" and a minimum for every qualification, with SPM and IGCSE the most extensive', () => {
    const count = (level: string) => samplePresetsFor(level, enteringFor(level, undefined), scholarships);
    for (const level of ['spm', 'igcse', 'a_level', 'stpm', 'ibdp', 'ibmyp', 'uec', 'ausmat', 'cimp', 'mufy', 'matrikulasi', 'foundation-engineering', 'diploma-business']) {
      const ids = count(level).map((d) => d.id);
      expect(ids.slice(0, 2), level).toEqual(['fail', 'minimum']);
      expect(count(level).find((d) => d.id === 'fail')!.label).toBe('Did not meet');
    }
    expect(count('spm').map((d) => d.id)).toEqual(['fail', 'minimum', 'a3', 'a5', 'a6', 'a7', 'a8', 'a9']);
    expect(count('igcse').map((d) => d.id)).toEqual(['fail', 'minimum', 'a3', 'a5', 'a6', 'a7', 'a8', 'a9']);
    expect(count('a_level').length).toBeLessThan(count('spm').length);
  });

  it('every subject named in a mix exists in that qualification\'s own subject list', () => {
    for (const level of ['spm', 'igcse']) {
      const { evaluate, entering } = setup(level, level === 'spm' ? 'foundation-business' : 'foundation-compsci');
      const all = subjectListFor(level);
      for (const mix of SUBJECT_MIXES) {
        for (const def of samplePresetsFor(level, entering, scholarships).filter((d) => d.kind === 'count')) {
          for (const r of buildSample(level, entering, def, evaluate, scholarships, { mix: mix.id }).results) expect(all, `${level}/${mix.id}: ${r.subject}`).toContain(r.subject);
        }
      }
    }
  });

  it('a subject mix changes the extra subjects but never what the course needs', () => {
    const { evaluate, entering } = setup('spm', 'foundation-business');
    const def = samplePresetsFor('spm', entering, scholarships).find((d) => d.id === 'a8')!;
    const science = buildSample('spm', entering, def, evaluate, scholarships, { mix: 'science' }).results.map((r) => r.subject);
    const business = buildSample('spm', entering, def, evaluate, scholarships, { mix: 'business' }).results.map((r) => r.subject);
    expect(science).not.toEqual(business);
    for (const compulsory of ['Bahasa Melayu', 'English', 'Sejarah', 'Mathematics']) {
      expect(science).toContain(compulsory);
      expect(business).toContain(compulsory);
    }
  });
});

describe('each sample, run through the real engines', () => {
  for (const [level, next] of MERIT_CASES) {
    it(`${level} → ${next}: tier samples reach their tier, "Did not meet" stays below it`, () => {
      const { ctx, evaluate, entering } = setup(level, next);
      for (const def of samplePresetsFor(level, entering, scholarships)) {
        const outcome = sampleOutcome(ctx, buildSample(level, entering, def, evaluate, scholarships));
        const tier = outcome.merit?.tier ?? null;
        // UEC's lower tiers are prose in the data ("A1/A2 spread"), which the engine cannot tell apart: only 5×A1 is checked.
        if (level === 'uec' && def.tier !== 'T1') continue;
        if (def.tier) {
          expect(tier, `${def.label}`).toBe(def.tier);
        } else if (def.kind === 'fail') {
          expect(tier === null || tier === 'below', `${def.label} should be below the merit tiers`).toBe(true);
        }
      }
    });
  }

  it('where the app can judge entry, "Just meets entry" qualifies, tiers qualify, and "Did not meet" does not', () => {
    for (const [level, next] of [['spm', 'foundation-engineering'], ['spm', 'foundation-medicine'], ['spm', 'foundation-business'], ['igcse', 'foundation-compsci'], ['a_level', 'degree-compsci'], ['foundation-engineering', 'degree-engineering']] as [string, string][]) {
      const { ctx, evaluate, entering } = setup(level, next);
      expect(canJudgeEligibility(level, evaluate), `${level}→${next} can be judged`).toBe(true);
      const defs = samplePresetsFor(level, entering, scholarships);
      const verdict = (id: string) => sampleOutcome(ctx, buildSample(level, entering, defs.find((d) => d.id === id)!, evaluate, scholarships)).eligibility;
      expect(RANK[verdict('minimum')!], `${level}→${next} minimum`).toBeGreaterThanOrEqual(RANK.POTENTIAL);
      for (const def of defs.filter((d) => d.tier)) expect(RANK[verdict(def.id)!], `${level}→${next} ${def.label}`).toBeGreaterThanOrEqual(RANK.POTENTIAL);
      expect(RANK[verdict('fail')!], `${level}→${next} fail`).toBeLessThanOrEqual(RANK.POTENTIAL);
    }
  });

  it('a course\'s required subjects appear in its samples (Medicine needs Chemistry and Biology)', () => {
    const { evaluate, entering } = setup('spm', 'foundation-medicine');
    const defs = samplePresetsFor('spm', entering, scholarships);
    for (const id of ['minimum', 'a3', 'a5', 'a9']) {
      const subjects = buildSample('spm', entering, defs.find((d) => d.id === id)!, evaluate, scholarships).results.map((r) => r.subject);
      expect(subjects, id).toEqual(expect.arrayContaining(['Chemistry', 'Biology']));
    }
  });
});

describe('sampleLevelsFor', () => {
  it('flags a qualification on the path whose saved results are a sample, once the card is confirmed', () => {
    const { pathway, treeNodeId } = setup('spm', 'foundation-business');
    const confirmed = pathwayReducer(pathway, { type: 'CONFIRM_RESULTS', pathwayTreeNodeId: treeNodeId });
    const results = { spm: [{ subject: 'English', grade: 'A' }] };
    const sample = { spm: { kind: 'sample' as const, presetId: 'a8', label: 'Excellent: 8A' } };
    expect(sampleLevelsFor(confirmed, treeNodeId, results, {}, sample, {})).toEqual([{ levelId: 'spm', label: 'Excellent: 8A', hasTranscript: false }]);
    expect(sampleLevelsFor(confirmed, treeNodeId, results, {}, sample, { spm: { name: 'a.pdf', size: 10, addedAt: '' } })[0].hasTranscript).toBe(true);
  });

  it('says nothing for actual results, for a card that has not confirmed them, or for a sample on another path', () => {
    const { pathway, treeNodeId } = setup('spm', 'foundation-business');
    const confirmed = pathwayReducer(pathway, { type: 'CONFIRM_RESULTS', pathwayTreeNodeId: treeNodeId });
    const results = { spm: [{ subject: 'English', grade: 'A' }], igcse: [{ subject: 'English', grade: 'A' }] };
    const sample = { spm: { kind: 'sample' as const, presetId: 'a8', label: 'x' }, igcse: { kind: 'sample' as const, presetId: 'a8', label: 'y' } };
    expect(sampleLevelsFor(confirmed, treeNodeId, results, {}, { spm: { kind: 'actual' } }, {})).toEqual([]);
    expect(sampleLevelsFor(pathway, treeNodeId, results, {}, sample, {})).toEqual([]);
    expect(sampleLevelsFor(confirmed, treeNodeId, results, {}, sample, {}).map((l) => l.levelId)).toEqual(['spm']);
  });
});

describe('resultsBehind', () => {
  /** SPM -> Foundation -> Degree, with both courses' results confirmed. */
  function chain() {
    let p = createPathway('spm');
    p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: p.rootId, graphNodeId: 'foundation-engineering', edgeId: 'e-spm-foundation-engineering' });
    const foundationId = p.nodes[p.rootId].childrenIds[0];
    p = pathwayReducer(p, { type: 'ADD_CHILD', parentId: foundationId, graphNodeId: 'degree-engineering', edgeId: 'e-foundation-engineering-degree-engineering' });
    const degreeId = p.nodes[foundationId].childrenIds[0];
    p = pathwayReducer(p, { type: 'CONFIRM_RESULTS', pathwayTreeNodeId: foundationId });
    p = pathwayReducer(p, { type: 'CONFIRM_RESULTS', pathwayTreeNodeId: degreeId });
    return { p, foundationId, degreeId };
  }
  const results = { spm: [{ subject: 'English', grade: 'A' }], 'foundation-engineering': [{ subject: 'Mathematics', grade: 'A' }] };
  const sources = { spm: { kind: 'actual' as const }, 'foundation-engineering': { kind: 'sample' as const, presetId: 'value-T3', label: 'Strong: CGPA 3.50' } };

  it('tells a Foundation on actual SPM apart from the degree after it on a sample Foundation result', () => {
    const { p, foundationId, degreeId } = chain();
    const foundation = resultsBehind(p, foundationId, results, {}, sources, {});
    expect(foundation.map((l) => [l.levelId, l.isSample])).toEqual([['spm', false]]);
    const degree = resultsBehind(p, degreeId, results, {}, sources, {});
    expect(degree.map((l) => [l.levelId, l.isSample])).toEqual([['spm', false], ['foundation-engineering', true]]);
    expect(degree[1].label).toBe('Strong: CGPA 3.50');
  });

  it('still names the qualification a course is entered from when nothing has been entered', () => {
    const { p, foundationId } = chain();
    expect(resultsBehind(p, foundationId, {}, {}, {}, {}).map((l) => [l.levelId, l.isSample])).toEqual([['spm', false]]);
  });
});

describe('"just meets entry" samples fill in every requirement the checker can see', () => {
  const ROUTES: [string, string][] = [
    ['a_level', 'degree-accounting'],
    ['a_level', 'degree-business'],
    ['a_level', 'degree-compsci'],
    ['a_level', 'degree-engineering'],
    ['stpm', 'degree-accounting'],
    ['spm', 'foundation-accounting'],
    ['spm', 'foundation-engineering'],
    ['spm', 'a_level'],
    ['igcse', 'foundation-business'],
  ];

  it.each(ROUTES)('%s -> %s: the minimum sample is rated as well as the level\'s whole subject list', (level, next) => {
    const { evaluate, entering } = setup(level, next);
    const preset = samplePresetsFor(level, entering, scholarships).find((d) => d.kind === 'minimum')!;
    const sample = buildSample(level, entering, preset, evaluate, scholarships, { mix: 'best-fit' });
    const everything = subjectListFor(level).map((subject) => ({ subject, grade: gradesLowToHigh(level).slice(-1)[0] }));
    const best = evaluate({ results: everything, aggregate: sample.aggregate });
    expect(RANK[evaluate(sample) ?? 'UNKNOWN']).toBeGreaterThanOrEqual(RANK[best ?? 'UNKNOWN']);
  });

  it('A-Level into Accounting includes English and an Accounting/Economics subject, not just Mathematics', () => {
    const { evaluate, entering } = setup('a_level', 'degree-accounting');
    const preset = samplePresetsFor('a_level', entering, scholarships).find((d) => d.kind === 'minimum')!;
    const subjects = buildSample('a_level', entering, preset, evaluate, scholarships, { mix: 'best-fit' }).results.map((r) => r.subject);
    expect(subjects).toContain('Mathematics');
    expect(subjects.some((s) => s.startsWith('English'))).toBe(true);
    expect(subjects.some((s) => s === 'Accounting' || s === 'Economics')).toBe(true);
  });
});
