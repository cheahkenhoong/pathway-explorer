import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { buildCandidateIndex, preuProgrammes, trackFieldIds, trackStartOptions } from './recommendCandidates';
import type { BuildInput } from './recommendCandidates';
import { EMPTY_PICK, degreeOf, moveOf, splitOf, templateView } from './templateBuilder';
import type { TemplatePick } from './templateBuilder';
import { customTransferRoute, degreeMonthsAt, transferTargets } from './templateTransfer';
import { transferSplitsFor } from './transferSplits';

const index = buildIndex(graph);
const data = (root: string, field = 'business') => buildCandidateIndex({ index, fieldId: field, rootNodeId: root, resultsByLevel: {}, aggregateResultsByLevel: {}, includeUpgrades: true, forTemplate: true } as BuildInput);
const view = (root: string, pick: Partial<TemplatePick>, needsPre: boolean, field = 'business') => {
  const d = data(root, field);
  return templateView(d.candidates, { ...EMPTY_PICK, field, ...pick }, needsPre, d.uni);
};

describe('template builder', () => {
  it('offers Foundation, Pre-U and a Diploma followed by the degree, all in Malaysia', () => {
    for (const pre of ['foundation', 'preu', 'diploma'] as const) {
      const v = view('spm', { pre }, true);
      expect(v.starts.length, pre).toBeGreaterThan(0);
      expect(v.moves.none, pre).toBeGreaterThan(0);
    }
  });
  it('waits for the kind of start, then narrows college by college', () => {
    expect(view('spm', {}, true).starts).toEqual([]);
    const all = view('spm', { pre: 'foundation' }, true);
    const sunway = all.starts.find((s) => s.name.includes('Sunway'))!;
    const v = view('spm', { pre: 'foundation', start: sunway.id }, true);
    expect(v.degrees.some((d) => d.id === sunway.id)).toBe(true);
    expect(v.degrees.some((d) => d.dest !== 'MY')).toBe(true);
  });
  it('finishes only when every part is chosen, with the years in each place and the university moved to', () => {
    const base = view('spm', { pre: 'foundation' }, true);
    const sunway = base.starts.find((s) => s.name.includes('Sunway'))!.id;
    const v1 = view('spm', { pre: 'foundation', start: sunway, degree: sunway, move: 'overseas' }, true);
    expect(v1.done).toBeNull();
    expect(v1.splits.length).toBeGreaterThan(0);
    expect(v1.dests.UK + v1.dests.AU).toBeGreaterThan(0);
    const v2 = view('spm', { pre: 'foundation', start: sunway, degree: sunway, move: 'overseas', dest: v1.targets[0].dest, split: v1.splits[0], target: v1.targets[0].id }, true);
    expect(v2.done).not.toBeNull();
    const c = v2.done!.candidate;
    expect(moveOf(c)).toBe('overseas');
    expect(splitOf(c)).toBe(v1.splits[0]);
    expect(c.finalUniId).toBe(v1.targets[0].id);
    expect(degreeOf(c)).toBe(sunway);
    // Foundation + the degree's own length.
    expect(c.stages.map((s) => s.kind)).toEqual(['foundation', 'degree', 'degree']);
  });
  it('counts the transfers to each country even while "no transfer" is the choice', () => {
    const base = view('spm', { pre: 'foundation' }, true);
    const sunway = base.starts.find((s) => s.name.includes('Sunway'))!.id;
    const v = view('spm', { pre: 'foundation', start: sunway, degree: sunway, move: 'none' }, true);
    expect(v.dests.UK + v.dests.AU + v.dests.MY).toBeGreaterThan(0);
  });
  it('a path with no transfer is finished once the degree university is chosen', () => {
    const base = view('spm', { pre: 'preu' }, true);
    const start = base.starts[0].id;
    const v = view('spm', { pre: 'preu', start, degree: start, move: 'none' }, true);
    expect(v.done?.candidate.stages.map((s) => s.kind)).toEqual(['preu', 'degree']);
  });
  it('drops a choice that no longer fits an earlier one', () => {
    const base = view('spm', { pre: 'foundation' }, true);
    const a = base.starts[0].id;
    const v = view('spm', { pre: 'foundation', start: a, degree: 'uk-inst-not-a-university' }, true);
    expect(v.pick.degree).toBeNull();
  });
  it('from a Foundation the degree starts straight away; a Malaysian Diploma can end locally or with a UK top-up', () => {
    const v = view('foundation-business', {}, false);
    expect(v.starts).toEqual([]);
    expect(v.degrees.length).toBeGreaterThan(0);
    const d = view('diploma-business', {}, false);
    expect(d.degrees.some((u) => u.dest === 'UK')).toBe(true);
  });
  it('shows the degree length a field gives, or its range', () => {
    expect(view('foundation-business', {}, false).degreeYears).toMatch(/yrs/);
    const med = view('spm', { pre: 'foundation' }, true, 'medicine');
    expect(med.degreeYears).toMatch(/5|4/);
  });
  it('pairs a Malaysian Foundation with a degree at a different Malaysian university too', () => {
    const d = data('spm');
    const other = d.candidates.filter((c) => c.dest === 'MY' && c.stages[0].kind === 'foundation' && c.stages[0].providerId !== c.stages[1].providerId);
    expect(other.length).toBeGreaterThan(0);
    // Every Foundation college can lead to Malaysia, so the Malaysia choice is always there for the degree.
    const v = view('spm', { pre: 'foundation' }, true);
    const college = v.starts.find((u) => u.dest === 'MY')!.id;
    expect(view('spm', { pre: 'foundation', start: college }, true).degrees.some((u) => u.dest === 'MY')).toBe(true);
  });
  it('offers a general Foundation (Arts or Science track) whose degree field is chosen afterwards', () => {
    const arts = 'foundation-arts-track';
    expect(trackStartOptions(index, arts).length).toBeGreaterThan(0);
    const fields = trackFieldIds(index, arts);
    expect(fields.has('business')).toBe(true);
    // The Arts track is closed to science, engineering and health degrees; the Science track is open to them.
    expect([...trackFieldIds(index, 'foundation-science-track')].length).toBeGreaterThan(fields.size);
    const d = buildCandidateIndex({ index, fieldId: 'business', rootNodeId: 'spm', resultsByLevel: {}, aggregateResultsByLevel: {}, includeUpgrades: true, forTemplate: true, trackNodeId: arts } as BuildInput);
    const first = d.candidates.filter((c) => c.stages[0].kind === 'foundation');
    expect(first.length).toBeGreaterThan(0);
    expect(first.every((c) => c.stages[0].graphNodeId === arts)).toBe(true);
    const v = templateView(d.candidates, { ...EMPTY_PICK, pre: 'foundation', track: 'arts', field: 'business' }, true, d.uni);
    expect(v.starts.length).toBeGreaterThan(0);
  });
  it('lists a track Foundation\'s colleges before any field is chosen', () => {
    const starts = trackStartOptions(index, 'foundation-science-track').map((t) => ({ id: t.id, name: t.name, dest: 'MY' as const }));
    const v = templateView([], { ...EMPTY_PICK, pre: 'foundation', track: 'science', start: starts[0].id }, true, {}, starts);
    expect(v.starts.length).toBe(starts.length);
    expect(v.pick.start).toBe(starts[0].id);
  });
  it('lists Pre-University programmes (not fields), then the colleges teaching one, before any field is chosen', () => {
    const programmes = preuProgrammes(index);
    expect(programmes.length).toBeGreaterThan(1);
    const a = programmes[0].id;
    const starts = trackStartOptions(index, a).map((t) => ({ id: t.id, name: t.name, dest: 'MY' as const }));
    expect(starts.length).toBeGreaterThan(0);
    const v = templateView([], { ...EMPTY_PICK, pre: 'preu', preu: a, start: starts[0].id }, true, {}, starts);
    expect(v.starts.length).toBe(starts.length);
    expect(v.pick.preu).toBe(a);
    // With a field chosen, every route starts with exactly that programme.
    const d = buildCandidateIndex({ index, fieldId: 'business', rootNodeId: 'spm', resultsByLevel: {}, aggregateResultsByLevel: {}, includeUpgrades: true, forTemplate: true, preuNodeId: a } as BuildInput);
    const pre = d.candidates.filter((c) => c.stages[0].kind === 'preu');
    expect(pre.length).toBeGreaterThan(0);
    expect(pre.every((c) => c.stages[0].graphNodeId === a)).toBe(true);
  });
  it('keeps "Diploma + UK Top-Up Degree" apart from a plain Diploma', () => {
    const plain = view('spm', { pre: 'diploma', topUp: false }, true);
    const topUp = view('spm', { pre: 'diploma', topUp: true }, true);
    expect(topUp.starts.length).toBeGreaterThan(0);
    expect(topUp.degrees.length).toBeGreaterThan(0);
    expect(topUp.degrees.every((d) => d.dest === 'UK')).toBe(true);
    expect(topUp.moves.local + topUp.moves.overseas).toBe(0);
    const college = topUp.starts[0].id;
    const done = view('spm', { pre: 'diploma', topUp: true, start: college, degree: topUp.degrees[0].id, move: 'none' }, true).done;
    expect(done?.candidate.topUp).toBe(true);
    // A plain Diploma never lists the top-up route.
    expect(plain.left.every((r) => !r.candidate.topUp)).toBe(true);
  });
  it('lets a Diploma move to another university part-way, splitting only the years the Diploma leaves', () => {
    const v = view('spm', { pre: 'diploma', topUp: false }, true);
    const moving = v.left.map((r) => r.candidate).filter((c) => c.stages[0].kind === 'diploma' && c.split);
    expect(moving.length).toBeGreaterThan(0);
    for (const c of moving) {
      expect(c.split!.localYears).toBeGreaterThanOrEqual(1);
      expect(c.split!.abroadYears).toBeGreaterThanOrEqual(1);
      expect(c.stages.map((s) => s.kind)).toEqual(['diploma', 'degree', 'degree']);
    }
    expect(view('spm', { pre: 'diploma', topUp: false }, true).moves.overseas + view('spm', { pre: 'diploma', topUp: false }, true).moves.local).toBeGreaterThan(0);
  });
  it('lets a branch campus degree reached from another college still move to its home university', () => {
    const sunway = view('spm', { pre: 'foundation' }, true).starts.find((s) => s.name.includes('Sunway'))!.id;
    const cases: [string, string, string, string][] = [
      ['inst-monash', 'au-inst-monash-university', 'business', 'AU'],
      ['inst-nottingham', 'uk-inst-university-of-nottingham', 'business', 'UK'],
      ['inst-curtin', 'au-inst-curtin-university', 'business', 'AU'],
    ];
    for (const [branch, home, field] of cases.map(([a, b, c]) => [a, b, c] as const)) {
      const v = view('spm', { pre: 'foundation', start: sunway, degree: branch, move: 'overseas' }, true, field);
      expect(v.targets.some((u) => u.id === home), branch).toBe(true);
      expect(v.splits.length, branch).toBeGreaterThan(0);
    }
  });
  it('builds any transfer from the plain route, listed or not, as Build a transfer does on the canvas', () => {
    const sunway = view('spm', { pre: 'foundation' }, true).starts.find((s) => s.name.includes('Sunway'))!.id;
    const base = view('spm', { pre: 'foundation', start: sunway, degree: sunway, move: 'none' }, true).done!;
    expect(base).not.toBeNull();
    const months = degreeMonthsAt(index, 'business', sunway)!;
    const splits = transferSplitsFor(months);
    expect(splits.length).toBeGreaterThan(1);
    for (const dest of ['MY', 'UK', 'AU'] as const) {
      const targets = transferTargets(index, 'business', dest, sunway);
      expect(targets.length, dest).toBeGreaterThan(0);
      expect(targets.some((t) => t.node.id === sunway)).toBe(false);
      // Every split with every university, including pairs the engine does not list.
      for (const sp of splits) {
        const c = customTransferRoute(base.candidate, index, 'business', dest, targets[0].node.id, sp.yearsAbroad)!;
        expect(c, `${dest} ${sp.label}`).not.toBeNull();
        expect(c.split!.abroadYears).toBe(sp.yearsAbroad);
        expect(c.stages[c.stages.length - 1].providerId).toBe(targets[0].node.id);
        expect(c.chain[c.chain.length - 1].transfer).toMatchObject({ targetInstitutionId: targets[0].node.id, targetCountry: dest, yearsAbroad: sp.yearsAbroad });
      }
    }
  });
});
