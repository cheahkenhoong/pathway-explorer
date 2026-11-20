import { describe, expect, it } from 'vitest';
import { universities } from '../../graph/pathwayData';
import { ukUniversities } from '../../graph/ukPathwayData';
import { auUniversities } from '../../graph/auPathwayData';
import { generatedInstitutionIdForName } from './generated';
import { assemblePathway } from './assemblePathway';
import { institutions } from './institutions';
import { places } from './places';
import type { PathwayStage } from './types';

const ALL_NAMES = [...universities, ...ukUniversities, ...auUniversities].map((u) => u.name);

describe('generated university atoms', () => {
  it('gives every university in the Malaysia, UK and Australia lists an atom and a place to go with it', () => {
    expect(ALL_NAMES.length).toBeGreaterThan(100);
    for (const name of ALL_NAMES) {
      const id = generatedInstitutionIdForName(name);
      expect(id, name).not.toBeNull();
      const inst = institutions[id!];
      expect(inst.name).toBe(name);
      expect(places[inst.placeId], `${name} → ${inst.placeId}`).toBeDefined();
      expect(inst.confidence).toBe('low');
      expect(inst.mediaSlots.length).toBeGreaterThan(0);
    }
  });

  it('keeps invented quotes out: placeholders carry no real talk', () => {
    for (const name of ALL_NAMES) {
      const inst = institutions[generatedInstitutionIdForName(name)!];
      expect(inst.realTalk).toEqual([]);
    }
  });

  it('does not return an atom for a name that is not in the data', () => {
    expect(generatedInstitutionIdForName('Not A University')).toBeNull();
  });
});

describe('a pathway through several universities', () => {
  const id = (name: string) => generatedInstitutionIdForName(name);
  const stages: PathwayStage[] = [
    { institutionId: id('APU (Asia Pacific University)'), programmeCode: null, level: 'preU', startYear: 2026, years: 1 },
    { institutionId: id('APU (Asia Pacific University)'), programmeCode: 'CS', level: 'degree', startYear: 2027, years: 3 },
    { institutionId: id('University of Leeds'), programmeCode: 'CS', level: 'degree', startYear: 2030, years: 1 },
  ];

  it('lists each university once, in order, merging consecutive stages at the same one', () => {
    const { coldOpen, arriving } = assemblePathway(stages);
    expect(coldOpen.stops.map((s) => s.institutionAtom.name)).toEqual(['APU (Asia Pacific University)', 'University of Leeds']);
    expect(coldOpen.stops[0]).toMatchObject({ levels: ['preU', 'degree'], startYear: 2026, years: 4 });
    expect(arriving.stops).toHaveLength(2);
    expect(arriving.stops[1].placeAtom?.city).toBe('Leeds');
  });

  it('names every university in the headline', () => {
    const { coldOpen } = assemblePathway(stages);
    expect(coldOpen.title).toContain('APU (Asia Pacific University), then University of Leeds');
  });

  it('keeps a single-university pathway’s headline to that one university', () => {
    const { coldOpen } = assemblePathway([stages[1]]);
    expect(coldOpen.stops).toHaveLength(1);
    expect(coldOpen.title).toContain('APU (Asia Pacific University)');
    expect(coldOpen.title).not.toContain(', then');
  });
});
