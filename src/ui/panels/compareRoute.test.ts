import { describe, expect, it } from 'vitest';
import type { SavedPathwaySnapshot, SavedPathwayStage } from '../../types/savedPathway';
import { levelOf, levelsInUse, stagesAtLevel, studyStages } from './compareRoute';

const stage = (programmeTypeLabel: string, name = programmeTypeLabel): SavedPathwayStage => ({
  graphNodeId: name,
  name,
  programmeTypeLabel,
  universityName: null,
  courseName: null,
  note: '',
  specialArrangement: null,
});

const snapshot = (...labels: string[]): SavedPathwaySnapshot =>
  ({ stages: [stage('Qualification', 'SPM'), ...labels.map((l) => stage(l))] }) as unknown as SavedPathwaySnapshot;

describe('compare route levels', () => {
  it('sorts programme types into levels', () => {
    expect(levelOf({ programmeTypeLabel: 'Foundation' })).toBe('preu');
    expect(levelOf({ programmeTypeLabel: 'Navitas Pathway Programme' })).toBe('preu');
    expect(levelOf({ programmeTypeLabel: 'Diploma' })).toBe('diploma');
    expect(levelOf({ programmeTypeLabel: "Bachelor's" })).toBe('degree');
    expect(levelOf({ programmeTypeLabel: "Master's" })).toBe('master');
    expect(levelOf({ programmeTypeLabel: 'Professional Qualification' })).toBe('other');
  });

  it('leaves the starting card out of the studies', () => {
    expect(studyStages(snapshot('Foundation', "Bachelor's")).map((s) => s.name)).toEqual(['Foundation', "Bachelor's"]);
  });

  it('lists only the levels some pathway uses, in order, across several pathways', () => {
    const a = snapshot('Foundation', "Bachelor's");
    const b = snapshot('Diploma', "Bachelor's", "Master's");
    expect(levelsInUse([a, b]).map((l) => l.key)).toEqual(['preu', 'diploma', 'degree', 'master']);
    expect(levelsInUse([b]).map((l) => l.key)).toEqual(['diploma', 'degree', 'master']);
  });

  it('finds a pathway’s stages at a level, none when it skips it', () => {
    const a = snapshot('Foundation', "Bachelor's");
    expect(stagesAtLevel(a, 'degree')).toHaveLength(1);
    expect(stagesAtLevel(a, 'diploma')).toEqual([]);
  });
});
