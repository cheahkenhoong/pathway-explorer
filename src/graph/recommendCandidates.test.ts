import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { buildCandidateIndex, fieldHasOfferings, rootKindOf } from './recommendCandidates';
import type { CandidateIndex } from './recommendCandidates';
import { liveCount, rankCandidates } from '../engines/recommendRanking';
import { DEFAULT_PREFS } from '../engines/recommendTypes';
import type { RecommendProfile } from '../engines/recommendTypes';

const index = buildIndex(graph);

const SPM_SUBJECTS = ['Bahasa Melayu', 'English', 'Sejarah', 'Mathematics', 'Additional Mathematics', 'Physics', 'Chemistry', 'Biology', 'Science', 'Computer Science'];
const spm = (grade: string) => ({ spm: SPM_SUBJECTS.map((subject) => ({ subject, grade })) });

function build(fieldId: string, rootNodeId: string, results: object = {}, aggregates: object = {}): CandidateIndex {
  return buildCandidateIndex({
    index,
    fieldId,
    rootNodeId,
    resultsByLevel: results as never,
    aggregateResultsByLevel: aggregates as never,
  });
}

describe('Diploma + Degree at one Malaysian university', () => {
  const find = (includeUpgrades: boolean) =>
    buildCandidateIndex({ index, fieldId: 'business', rootNodeId: 'spm', resultsByLevel: {}, aggregateResultsByLevel: {}, includeUpgrades }).candidates.filter((c) => c.finalUniId === 'inst-taylors' && c.stages.some((st) => st.kind === 'diploma'));
  it("is listed for Find and Pick and Choose: the Diploma's years, then the degree less its credit", () => {
    const routes = find(true);
    expect(routes).toHaveLength(1);
    expect(routes[0].stages.map((st) => [st.kind, st.location, st.years])).toEqual([['diploma', 'MY', 2], ['degree', 'MY', 2]]);
    expect(routes[0].pathway).toBe('Diploma + Degree');
  });
  it('stays out of the curated recommendation screens', () => {
    expect(find(false)).toHaveLength(0);
  });
});

describe('rootKindOf', () => {
  it('classifies the supported starting qualifications', () => {
    expect(rootKindOf('spm')).toBe('secondary');
    expect(rootKindOf('ibmyp')).toBe('secondary');
    expect(rootKindOf('a_level')).toBe('preu');
    expect(rootKindOf('stpm')).toBe('preu');
    expect(rootKindOf('foundation-compsci')).toBe('foundation');
    expect(rootKindOf('diploma-compsci')).toBe('diploma');
    expect(rootKindOf('degree-compsci')).toBeNull();
  });
});

describe('buildCandidateIndex — SPM student, Computer Science', () => {
  const ci = build('compsci', 'spm', spm('A'));

  it('enumerates every destination with unique ids', () => {
    expect(ci.candidates.length).toBeGreaterThan(500);
    expect(new Set(ci.candidates.map((c) => c.id)).size).toBe(ci.candidates.length);
    for (const dest of ['MY', 'UK', 'AU'] as const) expect(ci.candidates.some((c) => c.dest === dest)).toBe(true);
  });

  it('prices each route as the sum of its stages and ends in the destination country', () => {
    for (const c of ci.candidates) {
      expect(c.grossMYR).toBe(c.stages.reduce((s, st) => s + st.costMYR, 0));
      expect(c.stages[c.stages.length - 1].location).toBe(c.dest);
      expect(c.stages[c.stages.length - 1].kind).toBe('degree');
      if (c.dest === 'MY') expect(c.stages.every((st) => st.location === 'MY')).toBe(true);
      expect(c.groupKey).toBe(`${c.dest}:${c.finalUniId}`);
      for (const st of c.stages) {
        expect(graph.nodes[st.graphNodeId], st.graphNodeId).toBeDefined();
      }
    }
  });

  it('gives every route a chain whose steps all exist in the graph', () => {
    for (const c of ci.candidates) {
      expect(c.chain.length, c.id).toBeGreaterThan(0);
      for (const step of c.chain) {
        expect(graph.nodes[step.graphNodeId], `${c.id} ${step.graphNodeId}`).toBeDefined();
        if (step.institution.kind === 'real') expect(graph.nodes[step.institution.instId], c.id).toBeDefined();
      }
    }
  });

  it('knows every university it references', () => {
    for (const c of ci.candidates) {
      expect(ci.uni[c.finalUniId]).toBeDefined();
      for (const st of c.stages) expect(ci.uni[st.providerId], st.providerId).toBeDefined();
    }
  });

  it('offers the three Malaysian pre-degree pathways and the overseas route kinds', () => {
    const kinds = new Set(ci.candidates.map((c) => `${c.dest}/${c.intent}/${c.pathway}`));
    for (const k of ['MY/local/Foundation + Degree', 'MY/local/International Pre-U + Degree', 'UK/overseas/Foundation + Degree', 'UK/local-pre+abroad/Foundation + Degree', 'UK/local-pre+abroad/Diploma + Degree', 'AU/local-pre+abroad/Foundation + Degree']) {
      expect(kinds.has(k), k).toBe(true);
    }
  });

  it('takes Pre-U at real Malaysian providers, never an overseas one', () => {
    const preu = ci.candidates.filter((c) => c.stages.some((st) => st.kind === 'preu'));
    expect(preu.length).toBeGreaterThan(0);
    for (const c of preu) {
      expect(c.stages[0].location).toBe('MY');
      expect(c.intent === 'local' || c.intent === 'local-pre+abroad' || c.intent === 'transfer').toBe(true);
    }
    const providers = new Set(preu.map((c) => c.stages[0].providerId));
    for (const id of ['inst-help', 'inst-sunway', 'inst-taylors']) expect(providers.has(id), id).toBe(true);
  });

  it('only offers a Diploma as the local leg of a UK top-up route', () => {
    const diplomas = ci.candidates.filter((c) => c.stages.some((st) => st.kind === 'diploma'));
    expect(diplomas.length).toBeGreaterThan(0);
    for (const c of diplomas) {
      expect(c.dest).toBe('UK');
      expect(c.intent).toBe('local-pre+abroad');
      expect(c.stages[0].location).toBe('MY');
    }
  });

  it('lists a Diploma only as the first leg of a UK top-up, never into an overseas degree on its own', () => {
    const withDiploma = ci.candidates.filter((c) => c.stages.some((st) => st.kind === 'diploma'));
    expect(withDiploma.length).toBeGreaterThan(0);
    for (const c of withDiploma) {
      expect(c.dest).toBe('UK');
      expect(c.topUp).toBe(true);
      expect(c.dataFlags.some((f) => /Diploma fee estimated/.test(f))).toBe(false);
    }
  });

  it('applies advanced standing to a Diploma + UK degree route', () => {
    const dip = ci.candidates.find((c) => c.dest === 'UK' && c.pathway === 'Diploma + Degree' && !c.dataFlags.some((f) => /simulated/.test(f)));
    expect(dip).toBeDefined();
    const degree = dip!.stages[1];
    const full = graph.edges.find((e) => e.from === 'uk-degree-compsci' && e.to === dip!.finalUniId)!.offeringDurationMonths! / 12;
    expect(degree.years).toBeLessThan(full);
  });

  it('keeps at most three Malaysian partners per overseas university, pathway, split and tier', () => {
    const counts = new Map<string, number>();
    for (const c of ci.candidates) {
      if (c.partnerScore === undefined) continue;
      const key = [c.groupKey, c.pathway, c.intent, JSON.stringify(c.split ?? null), c.tier].join('|');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(3);
  });

  it('only builds transfer routes from partners with some transfer evidence, placed as a transfer off the local degree', () => {
    const transfers = ci.candidates.filter((c) => c.intent === 'transfer');
    expect(transfers.length).toBeGreaterThan(0);
    for (const c of transfers) {
      expect(c.partnerScore).toBeGreaterThanOrEqual(1);
      expect(c.split).toBeDefined();
      const local = c.chain[c.chain.length - 1];
      expect(local.transfer).toEqual({ targetInstitutionId: c.finalUniId, targetCountry: c.dest, yearsAbroad: c.split!.abroadYears });
      expect(local.institution.kind).toBe('real');
      expect(c.chain).toHaveLength(c.stages.length - 1);
    }
  });

  it('adds a merit waiver at private universities but never at public ones', () => {
    const privateMy = ci.candidates.filter((c) => c.dest === 'MY' && ci.uni[c.finalUniId].sector === 'private');
    expect(privateMy.some((c) => (c.waiverPct ?? 0) > 0 && c.netMYR !== null && c.netMYR < c.grossMYR)).toBe(true);
    const publicMy = ci.candidates.filter((c) => c.dest === 'MY' && c.stages[0].location === 'MY' && ci.uni[c.stages[0].providerId].sector === 'public');
    for (const c of publicMy) expect(c.waiverPct ?? 0).toBe(0);
  });

  it('treats every UK university as public and gives most routes a budget tier', () => {
    for (const c of ci.candidates.filter((x) => x.dest === 'UK')) expect(ci.uni[c.finalUniId].sector).toBe('public');
    expect(ci.candidates.filter((c) => c.tier !== null).length / ci.candidates.length).toBeGreaterThan(0.95);
  });

  it('is deterministic', () => {
    const again = build('compsci', 'spm', spm('A'));
    expect(JSON.stringify(again.candidates)).toBe(JSON.stringify(ci.candidates));
  });
});

describe('buildCandidateIndex — other starting points', () => {
  it('Pre-U students go straight to a degree (no foundation/diploma stage)', () => {
    const al = { a_level: ['Mathematics', 'Physics', 'Chemistry', 'Biology'].map((subject) => ({ subject, grade: 'A' })) };
    const ci = build('compsci', 'a_level', al);
    expect(ci.candidates.length).toBeGreaterThan(50);
    for (const c of ci.candidates) {
      expect(c.pathway).toBe('Degree only');
      expect(c.stages.some((s) => s.kind === 'foundation' || s.kind === 'diploma' || s.kind === 'preu')).toBe(false);
    }
    expect(ci.candidates.some((c) => c.entry.label === 'comfortable')).toBe(true);
    expect(ci.candidates.some((c) => c.stages.some((st) => st.providerId.startsWith('mock-')))).toBe(false);
  });

  it('a weak Pre-U result fails Medicine entirely', () => {
    const al = { a_level: ['Mathematics', 'Physics', 'Chemistry', 'Biology'].map((subject) => ({ subject, grade: 'E' })) };
    const ci = build('medicine', 'a_level', al);
    expect(ci.candidates.length).toBeGreaterThan(0);
    expect(ci.candidates.every((c) => c.entry.label === 'fail')).toBe(true);
  });

  describe('a student already at a university', () => {
    const al = { a_level: ['Mathematics', 'Physics', 'Chemistry', 'Biology'].map((subject) => ({ subject, grade: 'A' })) };
    const withInst = (root: string, rootInstId: string | null, includeUpgrades = true) =>
      buildCandidateIndex({ index, fieldId: 'compsci', rootNodeId: root, resultsByLevel: al as never, aggregateResultsByLevel: {} as never, rootInstId, includeUpgrades });
    const origin = (c: { split?: unknown; stages: { providerId: string }[] }) => (c.split ? c.stages[c.stages.length - 2].providerId : c.stages[0].providerId);
    const apu = [...new Set(build('compsci', 'a_level', al).candidates.flatMap((c) => c.stages.map((s) => s.providerId)))].find((id) => /apu/i.test(id));

    it('keeps every Malaysian degree but starts each twinning or transfer route at that university only', () => {
      expect(apu).toBeDefined();
      const generic = withInst('a_level', null);
      const at = withInst('a_level', apu!);
      const transfers = (ci: typeof at) => ci.candidates.filter((c) => c.intent === 'transfer');
      expect(new Set(transfers(generic).map(origin)).size).toBeGreaterThan(1);
      expect(transfers(at).length).toBeGreaterThan(0);
      expect(new Set(transfers(at).map(origin))).toEqual(new Set([apu]));
      // All in Malaysia and going straight overseas are unchanged.
      const local = (ci: typeof at) => ci.candidates.filter((c) => c.intent === 'local').length;
      const overseas = (ci: typeof at) => ci.candidates.filter((c) => c.intent === 'overseas').length;
      expect(local(at)).toBe(local(generic));
      expect(overseas(at)).toBe(overseas(generic));
    });

    it('applies to Foundation and Diploma starts too, and never to a secondary-school start', () => {
      for (const root of ['foundation-compsci', 'diploma-compsci']) {
        const at = withInst(root, apu!);
        for (const c of at.candidates.filter((x) => x.intent === 'transfer')) expect(origin(c)).toBe(apu);
        expect(at.candidates.every((c) => !c.stages.slice(0, 1).some((s) => s.kind === 'foundation' && root.startsWith('foundation')))).toBe(true);
      }
      expect(withInst('spm', apu!).candidates.length).toBe(withInst('spm', null).candidates.length);
    });
  });

  it('returns nothing for an unsupported starting point', () => {
    expect(build('compsci', 'degree-compsci').candidates).toEqual([]);
  });
});

describe('end to end — build, rank, count', () => {
  const profile = (over: Partial<RecommendProfile> = {}): RecommendProfile => ({
    fieldId: 'compsci',
    dests: ['MY', 'UK'],
    tierByDest: { MY: 'standard', UK: 'standard' },
    prefs: { ...DEFAULT_PREFS, worldQs: 'ranked', campusType: 'city' },
    priorities: ['worldQs', 'campusType'],
    ...over,
  });

  it('ranks a strong SPM student into populated buckets whose entries are all in scope', () => {
    const ci = build('compsci', 'spm', spm('A'));
    const env = { uni: ci.uni, now: new Date('2026-10-07') };
    const report = rankCandidates(ci.candidates, profile(), env);
    expect(report.allFail).toBe(false);
    const my = report.byDest.MY!;
    expect(my.best.length + my.good.length + my.relevant.length).toBeGreaterThan(0);
    for (const dest of ['MY', 'UK'] as const) {
      for (const list of Object.values(report.byDest[dest] ?? {})) {
        for (const e of list) for (const r of e.routes) expect(r.candidate.tier).toBe('standard');
      }
    }
    const count = liveCount(ci.candidates, profile(), env);
    const groups = Object.values(report.byDest).flatMap((b) => Object.values(b!).flat());
    expect(count.inScope).toBe(groups.length);
    expect(count.courses).toBe(groups.reduce((n, g) => n + g.routes.length, 0));
  });

  it('blocks the report when every route fails the entry gate', () => {
    const ci = build('compsci', 'spm', spm('F'));
    const env = { uni: ci.uni, now: new Date('2026-10-07') };
    const report = rankCandidates(ci.candidates, profile(), env);
    expect(report.allFail).toBe(true);
    expect(Object.keys(report.byDest)).toHaveLength(0);
    expect(report.hiddenByEligibility).toBeGreaterThan(0);
  });
});

describe('fieldHasOfferings', () => {
  it('is true for fields with degree offerings and false for ACCA', () => {
    expect(fieldHasOfferings(index, 'compsci')).toBe(true);
    expect(fieldHasOfferings(index, 'acca')).toBe(false);
  });
});
