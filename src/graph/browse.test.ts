import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex, validNextSteps } from './traversal';
import { allUniversities, browseByField, browseLevels, browseUniversities, uniAtLevel, uniOffers } from './browse';

const index = buildIndex(graph);
const fromSpm = validNextSteps(index, 'spm').filter((s) => s.node.type !== 'institution');
const all = allUniversities(index);
const fieldIds = (level: Parameters<typeof browseByField>[2]) => browseByField(index, fromSpm, level).areas.flatMap((a) => a.fields.map((f) => f.id));

describe('Pick and Choose', () => {
  it('offers a degree and the shorter levels that follow the starting point', () => {
    // Without the school ladder, Certificate and Professional are left to Build.
    expect(browseLevels(fromSpm)).toEqual(['degree', 'preu', 'foundation', 'diploma']);
    expect(browseLevels(validNextSteps(index, 'a_level').filter((s) => s.node.type !== 'institution'))).toEqual(['degree']);
  });
  it('reads as pathways from a school start', () => {
    expect(browseLevels(fromSpm, true, true)).toEqual(['foundation-degree', 'diploma-degree', 'diploma', 'preu']);
    // A start that is already past school keeps its plain levels.
    expect(browseLevels(validNextSteps(index, 'a_level').filter((s) => s.node.type !== 'institution'), true, false)).toEqual(['degree']);
  });
  it('a degree through a Diploma lists only the fields a Diploma leads to, and puts ACCA next to Accounting', () => {
    const via = (l: Parameters<typeof browseByField>[2]) => browseByField(index, fromSpm, l);
    const diplomaDegree = via('diploma-degree');
    expect(diplomaDegree.areas.flatMap((a) => a.fields).length).toBeLessThan(via('foundation-degree').areas.flatMap((a) => a.fields).length);
    for (const level of ['degree', 'foundation-degree', 'diploma-degree'] as const) {
      const business = via(level).areas.find((a) => a.name === 'Business, Finance & Accounting')!;
      const ids = business.fields.map((f) => f.id);
      expect(ids.indexOf('acca')).toBe(ids.indexOf('accounting') + 1);
    }
    // Not under Professional (gone), nor in the Pre-U list.
    expect(fieldIds('preu')).not.toContain('acca');
  });
  it('lists every field at a level, and Pre-University as programmes', () => {
    expect(fieldIds('degree').length).toBeGreaterThan(30);
    expect(fieldIds('diploma')).toContain('business');
    expect(fieldIds('diploma').length).toBeLessThan(fieldIds('degree').length);
    const preu = browseByField(index, fromSpm, 'preu');
    const preuIds = preu.programmes.flatMap((p) => p.ids);
    expect(preuIds).toEqual(expect.arrayContaining(['a_level', 'ausmat', 'mufy']));
    for (const id of ['stpm', 'matrikulasi', 'uec']) expect(preuIds).not.toContain(id);
    expect(preu.countries).toEqual(['MY']);
    expect(preu.areas).toEqual([]);
  });
  it('lists a Foundation track once, whatever the country', () => {
    const foundation = browseByField(index, fromSpm, 'foundation');
    const arts = foundation.programmes.filter((p) => p.name === 'Foundation (Arts track)');
    expect(arts).toHaveLength(1);
    expect(arts[0].countries).toEqual(['MY', 'UK', 'AU']);
    expect(foundation.programmes.every((p) => !/^(UK|AU) | — (UK|AU|Australia)$/.test(p.name))).toBe(true);
    expect(foundation.programmes.filter((p) => p.name === 'Navitas Pathway Programme').map((p) => p.countries)).toEqual([['UK', 'AU']]);
  });

  it('offers Diploma → Degree only where a Diploma route really leads: a Malaysian university with its own Diploma, or a UK top-up', () => {
    const offers = uniOffers(index, fromSpm, all, true, true);
    const levels = (id: string) => offers.get(id)?.levels ?? [];
    // No route begins with a Diploma and ends in Malaysia or Australia, so those universities do not offer the chip.
    expect(levels('inst-heriot')).not.toContain('diploma-degree');
    expect(levels('au-inst-university-of-melbourne')).not.toContain('diploma-degree');
    expect(levels('inst-heriot')).toContain('foundation-degree');
    // A Malaysian university offers it for the fields where it teaches both the Diploma and the degree.
    expect(levels('inst-taylors')).toContain('diploma-degree');
    expect(uniAtLevel(offers.get('inst-taylors')!, 'diploma-degree').areas.flatMap((a) => a.fields.map((f) => f.id))).toContain('business');
    // A UK university offers it only where a top-up year ends.
    const topUpUni = index.outgoing['uk-degree-topup-business'][0].to;
    expect(levels(topUpUni)).toContain('diploma-degree');
    expect(levels('uk-inst-university-of-oxford')).not.toContain('diploma-degree');
    // A college with no degree of its own still shows it: its Diploma is the first leg of a UK top-up.
    expect(levels('inst-inti')).toContain('diploma-degree');
  });

  it("lists a country's universities by QS ranking, unranked last", () => {
    const my = browseUniversities(all, 'MY', null, '', 'qs');
    expect(my.map((u) => u.id)).toContain('inst-mckl');
    const ranks = my.map((u) => u.qsWorld ?? Infinity);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(browseUniversities(all, 'UK', null, '', 'name').length).toBeGreaterThan(40);
  });
  it('narrows by field and by name', () => {
    const med = browseUniversities(all, 'MY', 'medicine', '', 'name');
    expect(med.every((u) => u.fieldIds.includes('medicine'))).toBe(true);
    expect(med.map((u) => u.id)).not.toContain('inst-mckl');
    expect(browseUniversities(all, 'AU', null, 'monash', 'name').map((u) => u.id)).toEqual(['au-inst-monash-university']);
  });
});
