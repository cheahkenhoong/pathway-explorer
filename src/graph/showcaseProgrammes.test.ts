import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { showcaseFieldIds, showcaseLevelsFor, showcaseListingFor, SHOWCASE_LEVELS } from './showcaseProgrammes';
import { showcaseRoutesFor } from './showcaseRoutes';
import { UNI_SHOWCASES, showcaseById } from '../data/uniShowcases';
import { uniLogoUrl } from '../data/uniLogos';
import { buildCandidateIndex } from './recommendCandidates';
import { FOS_GROUPS } from '../data/recommendPlaceholders';

const index = buildIndex(graph);
const APU = showcaseById('apu')!;
const apuFieldIds = (i: typeof index) => showcaseFieldIds(i, APU.instId);
const apuLevelsFor = (i: typeof index, f: string) => showcaseLevelsFor(i, APU.instId, f);
const apuListingFor = (i: typeof index, f: string, l: (typeof SHOWCASE_LEVELS)[number]) => showcaseListingFor(i, APU, f, l);
const apuRoutesFor = (i: typeof index, c: Parameters<typeof showcaseRoutesFor>[2], f: string, l: (typeof SHOWCASE_LEVELS)[number], r: string) => showcaseRoutesFor(i, APU.instId, c, f, l, r);
const APU_LEVELS = SHOWCASE_LEVELS;

describe('showcase programmes (APU)', () => {
  it('lists the fields APU offers, at one or more levels', () => {
    expect(apuFieldIds(index)).toContain('compsci');
    expect(apuLevelsFor(index, 'compsci')).toEqual(['foundation', 'diploma', 'degree', 'master']);
    expect(apuLevelsFor(index, 'no-such-field')).toEqual([]);
  });

  it('gives every offered level real programmes with fees and details', () => {
    for (const id of apuFieldIds(index)) {
      for (const level of apuLevelsFor(index, id)) {
        const listing = apuListingFor(index, id, level)!;
        const names = listing.programmes.map((p) => p.name);
        expect(names.length, `${level} ${id}`).toBeGreaterThanOrEqual(1);
        expect(new Set(names).size, `${level} ${id}`).toBe(names.length);
        if (level === 'degree' || level === 'master') expect(names.length, `${level} ${id}`).toBe(3);
        for (const p of listing.programmes) {
          expect(p.feeMYR).toBeGreaterThan(0);
          expect(p.months).toBeGreaterThan(0);
          expect(p.intakes).not.toBe('');
          expect(p.entry).not.toBe('');
        }
      }
    }
  });

  it('gives Degree and Master programmes a course id the canvas can resolve, with APU recorded fee', () => {
    for (const id of apuFieldIds(index)) {
      for (const level of ['degree', 'master'] as const) {
        const listing = apuListingFor(index, id, level);
        if (!listing) continue;
        expect(new Set(listing.programmes.map((p) => p.feeMYR)).size).toBe(1);
        for (const p of listing.programmes) {
          expect(p.courseId!.startsWith(`${level}-${id}:inst-apu:`), p.courseId!).toBe(true);
        }
      }
    }
  });

  it('is deterministic and returns null for a level APU does not teach', () => {
    expect(apuListingFor(index, 'compsci', 'degree')).toEqual(apuListingFor(index, 'compsci', 'degree'));
    expect(apuListingFor(index, 'medicine', 'degree')).toBeNull();
  });

  it('every offered field belongs to a field-of-study group', () => {
    const grouped = new Set(FOS_GROUPS.flatMap((g) => g.fieldIds));
    for (const id of apuFieldIds(index)) expect(grouped.has(id), id).toBe(true);
  });
});

describe('showcase routes (APU)', () => {
  const data = buildCandidateIndex({ index, fieldId: 'compsci', rootNodeId: 'spm', resultsByLevel: {}, aggregateResultsByLevel: {} });

  it('builds a route for every level from an SPM start', () => {
    for (const level of APU_LEVELS) {
      const routes = apuRoutesFor(index, data.candidates, 'compsci', level, 'spm');
      expect(routes.length, level).toBeGreaterThan(0);
      for (const r of routes) {
        expect(r.chain.length).toBe(r.stages.length);
        expect(r.grossMYR).toBe(r.stages.reduce((s, st) => s + st.costMYR, 0));
      }
    }
  });

  it('ends each route at the chosen level at APU', () => {
    const last = (level: (typeof APU_LEVELS)[number]) => apuRoutesFor(index, data.candidates, 'compsci', level, 'spm')[0].chain.at(-1)!;
    expect(last('foundation').graphNodeId).toBe('foundation-compsci');
    expect(last('diploma').graphNodeId).toBe('diploma-compsci');
    expect(last('degree').graphNodeId).toBe('degree-compsci');
    expect(last('master').graphNodeId).toBe('master-compsci');
    expect(last('master').institution).toEqual({ kind: 'real', instId: 'inst-apu' });
  });

  it('offers no direct Diploma route to a student already past school', () => {
    const fd = buildCandidateIndex({ index, fieldId: 'compsci', rootNodeId: 'foundation-compsci', resultsByLevel: {}, aggregateResultsByLevel: {} });
    expect(apuRoutesFor(index, fd.candidates, 'compsci', 'diploma', 'foundation-compsci')).toEqual([]);
  });

  it('adds the Master stage fee and years on top of the degree route', () => {
    const degree = apuRoutesFor(index, data.candidates, 'compsci', 'degree', 'spm')[0];
    const master = apuRoutesFor(index, data.candidates, 'compsci', 'master', 'spm').find((m) => m.id.startsWith(degree.id));
    expect(master).toBeDefined();
    expect(master!.grossMYR).toBeGreaterThan(degree.grossMYR);
    expect(master!.totalYears).toBeGreaterThan(degree.totalYears);
  });
});

describe('university showcases', () => {
  it('every showcased university is a graph institution that teaches at least one field, with a logo', () => {
    for (const uni of UNI_SHOWCASES) {
      const node = index.graph.nodes[uni.instId];
      expect(node, uni.id).toBeDefined();
      expect(showcaseFieldIds(index, uni.instId).length, uni.id).toBeGreaterThan(0);
      expect(uni.wordmarkUrl ?? uniLogoUrl(node!.name), uni.id).toBeTruthy();
    }
  });

  it('builds programmes and routes for a non-sponsored university too (Taylor\'s Computer Science degree)', () => {
    const taylors = showcaseById('taylors')!;
    const listing = showcaseListingFor(index, taylors, 'compsci', 'degree')!;
    expect(listing.programmes.length).toBe(3);
    expect(listing.programmes[0].courseId!.startsWith('degree-compsci:inst-taylors:')).toBe(true);
    const data = buildCandidateIndex({ index, fieldId: 'compsci', rootNodeId: 'spm', resultsByLevel: {}, aggregateResultsByLevel: {} });
    const routes = showcaseRoutesFor(index, taylors.instId, data.candidates, 'compsci', 'degree', 'spm');
    expect(routes.length).toBeGreaterThan(0);
    for (const r of routes) expect(r.chain.at(-1)!.institution).toEqual({ kind: 'real', instId: 'inst-taylors' });
  });

  it('shows only the levels a college offers (MCKL has Foundation and Diploma, no degree)', () => {
    const mckl = showcaseById('mckl')!;
    for (const id of showcaseFieldIds(index, mckl.instId)) {
      for (const level of showcaseLevelsFor(index, mckl.instId, id)) expect(['foundation', 'diploma']).toContain(level);
    }
  });
});
