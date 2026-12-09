import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex, validNextSteps } from './traversal';
import { allUniversities, browseByField, browseLevels, browseUniversities, preuDegreeFields } from './browse';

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
    expect(browseLevels(fromSpm, true, true)).toEqual(['preu-degree', 'foundation-degree', 'diploma-degree', 'diploma', 'preu']);
    // A start that is already past school keeps its plain levels.
    expect(browseLevels(validNextSteps(index, 'a_level').filter((s) => s.node.type !== 'institution'), true, false)).toEqual(['degree']);
  });
  it('a degree through a Diploma lists only the fields a Diploma leads to, and puts ACCA next to Accounting', () => {
    const via = (l: Parameters<typeof browseByField>[2]) => browseByField(index, fromSpm, l);
    const diplomaDegree = via('diploma-degree');
    expect(diplomaDegree.areas.flatMap((a) => a.fields).length).toBeLessThan(via('preu-degree').areas.flatMap((a) => a.fields).length);
    for (const level of ['degree', 'preu-degree', 'foundation-degree', 'diploma-degree'] as const) {
      const business = via(level).areas.find((a) => a.name === 'Business, Finance & Accounting')!;
      const ids = business.fields.map((f) => f.id);
      expect(ids.indexOf('acca')).toBe(ids.indexOf('accounting') + 1);
    }
    // Not under Professional (gone), nor in the Pre-U list.
    expect(fieldIds('preu')).not.toContain('acca');
  });
  it('Pre-U → Degree can be narrowed to one Pre-U programme', () => {
    const programmes = browseByField(index, fromSpm, 'preu').programmes.map((p) => p.ids[0]);
    expect(programmes).toEqual(expect.arrayContaining(['a_level', 'ausmat', 'mufy', 'cimp']));
    for (const id of programmes) {
      const reached = preuDegreeFields(index, fromSpm, id);
      expect(reached.size).toBeGreaterThan(0);
      const shown = browseByField(index, fromSpm, 'preu-degree', null, id).areas.flatMap((a) => a.fields.map((f) => f.id)).filter((f) => f !== 'acca');
      expect(shown.every((f) => reached.has(f))).toBe(true);
    }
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
