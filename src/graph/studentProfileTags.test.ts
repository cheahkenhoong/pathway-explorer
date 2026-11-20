import { describe, expect, it } from 'vitest';
import type { PtptnSettings } from '../engines/ptptn';
import type { SavedPathwaySnapshot } from '../types/savedPathway';
import { DEFAULT_STUDENT_PROFILE_IDENTITY } from '../types/studentProfile';
import type { StudentProfileIdentity } from '../types/studentProfile';
import { computeStudentProfileTags } from './studentProfileTags';

function identity(overrides: Partial<StudentProfileIdentity> = {}): StudentProfileIdentity {
  return { ...DEFAULT_STUDENT_PROFILE_IDENTITY, ...overrides };
}

function ptptn(overrides: Partial<PtptnSettings> = {}): PtptnSettings {
  return { originCountry: 'MY', incomeCategory: null, ...overrides };
}

function snapshot(overrides: Partial<SavedPathwaySnapshot> = {}): SavedPathwaySnapshot {
  return {
    id: 'snap-1',
    name: 'My Pathway',
    savedAt: '2026-01-01T00:00:00.000Z',
    workspace: 'student',
    startingPointName: 'SPM',
    stages: [],
    finalProgrammeTypeLabel: "Bachelor's",
    finalStageName: 'Computer Science',
    finalUniversityName: 'APU',
    country: 'Malaysia',
    totalDurationMonths: { minMonths: 36, maxMonths: 36 },
    totalCostGrossMYR: { minMYR: 60_000, maxMYR: 60_000 },
    scholarshipValueMYR: { min: 0, max: 0 },
    eligibility: 'ELIGIBLE',
    preferenceRank: null,
    comparisonNote: '',
    verified: false,
    ...overrides,
  };
}

describe('computeStudentProfileTags — academic', () => {
  it('emits a tag per known highestQualification value', () => {
    expect(computeStudentProfileTags(identity({ highestQualification: 'Completed Degree' }), [], ptptn())).toContainEqual({
      category: 'academic',
      label: 'Undergraduate Level',
    });
  });

  it('emits nothing when highestQualification is unset', () => {
    const tags = computeStudentProfileTags(identity(), [], ptptn());
    expect(tags.find((t) => t.category === 'academic')).toBeUndefined();
  });

  it('emits a tag for the Malaysia-origin qualification options too', () => {
    expect(computeStudentProfileTags(identity({ highestQualification: 'STPM' }), [], ptptn())).toContainEqual({
      category: 'academic',
      label: 'Pre-University Level',
    });
  });

  it('uses the free-text fill-in as the label when highestQualification is Others', () => {
    expect(
      computeStudentProfileTags(identity({ highestQualification: 'Others', highestQualificationOther: 'UEC' }), [], ptptn()),
    ).toContainEqual({ category: 'academic', label: 'UEC' });
  });

  it('emits nothing when highestQualification is Others but the fill-in is blank', () => {
    const tags = computeStudentProfileTags(identity({ highestQualification: 'Others' }), [], ptptn());
    expect(tags.find((t) => t.category === 'academic')).toBeUndefined();
  });
});

describe('computeStudentProfileTags — field', () => {
  it('prefers identity.fieldOfStudy, resolved to a display name', () => {
    const tags = computeStudentProfileTags(identity({ fieldOfStudy: 'compsci' }), [], ptptn());
    expect(tags).toContainEqual({ category: 'field', label: 'Field Interest: Computer Science' });
  });

  it('falls back to the mode of saved snapshots when fieldOfStudy is unset', () => {
    const snapshots = [snapshot({ finalStageName: 'Psychology' }), snapshot({ finalStageName: 'Psychology' }), snapshot({ finalStageName: 'Law' })];
    const tags = computeStudentProfileTags(identity(), snapshots, ptptn());
    expect(tags).toContainEqual({ category: 'field', label: 'Field Interest: Psychology' });
  });

  it('emits nothing when neither fieldOfStudy nor snapshots exist', () => {
    const tags = computeStudentProfileTags(identity(), [], ptptn());
    expect(tags.find((t) => t.category === 'field')).toBeUndefined();
  });
});

describe('computeStudentProfileTags — country', () => {
  it('emits the mode country across snapshots', () => {
    const snapshots = [snapshot({ country: 'United Kingdom' }), snapshot({ country: 'United Kingdom' }), snapshot({ country: 'Malaysia' })];
    const tags = computeStudentProfileTags(identity(), snapshots, ptptn());
    expect(tags).toContainEqual({ category: 'country', label: 'Country Interest: United Kingdom' });
  });

  it('breaks ties Malaysia > UK > Australia', () => {
    const snapshots = [snapshot({ country: 'Australia' }), snapshot({ country: 'Malaysia' })];
    const tags = computeStudentProfileTags(identity(), snapshots, ptptn());
    expect(tags).toContainEqual({ category: 'country', label: 'Country Interest: Malaysia' });
  });

  it('emits nothing with no snapshots', () => {
    const tags = computeStudentProfileTags(identity(), [], ptptn());
    expect(tags.find((t) => t.category === 'country')).toBeUndefined();
  });
});

describe('computeStudentProfileTags — budget', () => {
  it('prefers the priorities signal over cost', () => {
    const tags = computeStudentProfileTags(identity({ priorities: ['budget', 'ranking'] }), [], ptptn());
    expect(tags).toContainEqual({ category: 'budget', label: 'Budget-Conscious' });
  });

  it('tags Premium Budget Tolerance when average net cost is at or above RM150,000', () => {
    const snapshots = [snapshot({ totalCostGrossMYR: { minMYR: 150_000, maxMYR: 150_000 }, scholarshipValueMYR: { min: 0, max: 0 } })];
    const tags = computeStudentProfileTags(identity(), snapshots, ptptn());
    expect(tags).toContainEqual({ category: 'budget', label: 'Premium Budget Tolerance' });
  });

  it('emits nothing just under the RM150,000 threshold', () => {
    const snapshots = [snapshot({ totalCostGrossMYR: { minMYR: 149_999, maxMYR: 149_999 }, scholarshipValueMYR: { min: 0, max: 0 } })];
    const tags = computeStudentProfileTags(identity(), snapshots, ptptn());
    expect(tags.find((t) => t.category === 'budget')).toBeUndefined();
  });

  it('emits nothing with no priority and no snapshots', () => {
    const tags = computeStudentProfileTags(identity(), [], ptptn());
    expect(tags.find((t) => t.category === 'budget')).toBeUndefined();
  });
});

describe('computeStudentProfileTags — aid', () => {
  it('maps each funding tier to its own label', () => {
    expect(computeStudentProfileTags(identity(), [], ptptn({ incomeCategory: 'str' }))).toContainEqual({
      category: 'aid',
      label: 'PTPTN Max Tier Eligible',
    });
    expect(computeStudentProfileTags(identity(), [], ptptn({ incomeCategory: 'below_8000' }))).toContainEqual({
      category: 'aid',
      label: 'PTPTN 75% Tier Eligible',
    });
    expect(computeStudentProfileTags(identity(), [], ptptn({ incomeCategory: 'at_or_above_8000' }))).toContainEqual({
      category: 'aid',
      label: 'PTPTN 50% Tier Eligible',
    });
  });

  it('flags an explicit income-ceiling exclusion distinctly from "not answered yet"', () => {
    const tags = computeStudentProfileTags(identity(), [], ptptn({ incomeCategory: 'above_ceiling' }));
    expect(tags).toContainEqual({ category: 'aid', label: 'Not PTPTN Eligible (Income Ceiling)' });
  });

  it('emits nothing when not yet answered', () => {
    const tags = computeStudentProfileTags(identity(), [], ptptn({ incomeCategory: null }));
    expect(tags.find((t) => t.category === 'aid')).toBeUndefined();
  });

  it('emits nothing for a non-Malaysian origin regardless of income category', () => {
    const tags = computeStudentProfileTags(identity(), [], ptptn({ originCountry: 'SG', incomeCategory: 'above_ceiling' }));
    expect(tags.find((t) => t.category === 'aid')).toBeUndefined();
  });
});

describe('computeStudentProfileTags — engagement', () => {
  it('has threshold boundaries at 2/3/5/6 snapshots', () => {
    const label = (count: number) =>
      computeStudentProfileTags(
        identity(),
        Array.from({ length: count }, () => snapshot()),
        ptptn(),
      ).find((t) => t.category === 'engagement')?.label;

    expect(label(0)).toBeUndefined();
    expect(label(1)).toBe('Exploring');
    expect(label(2)).toBe('Exploring');
    expect(label(3)).toBe('Actively Comparing');
    expect(label(5)).toBe('Actively Comparing');
    expect(label(6)).toBe('Power Planner');
  });
});

describe('computeStudentProfileTags — arrangement', () => {
  it('emits one tag per distinct special arrangement, capped at 2 by frequency', () => {
    const snapshots = [
      snapshot({ stages: [{ graphNodeId: 'g1', name: 'S1', programmeTypeLabel: 'Degree', universityName: null, courseName: null, note: '', specialArrangement: 'navitas' }] }),
      snapshot({ stages: [{ graphNodeId: 'g2', name: 'S2', programmeTypeLabel: 'Degree', universityName: null, courseName: null, note: '', specialArrangement: 'navitas' }] }),
      snapshot({ stages: [{ graphNodeId: 'g3', name: 'S3', programmeTypeLabel: 'Degree', universityName: null, courseName: null, note: '', specialArrangement: 'topup' }] }),
      snapshot({ stages: [{ graphNodeId: 'g4', name: 'S4', programmeTypeLabel: 'Degree', universityName: null, courseName: null, note: '', specialArrangement: 'transfer-official' }] }),
    ];
    const tags = computeStudentProfileTags(identity(), snapshots, ptptn()).filter((t) => t.category === 'arrangement');
    expect(tags).toHaveLength(2);
    expect(tags[0].label).toBe('Special Arrangement Interest: Navitas Pathway');
  });

  it('emits nothing when no stage has a special arrangement', () => {
    const snapshots = [snapshot()];
    const tags = computeStudentProfileTags(identity(), snapshots, ptptn());
    expect(tags.find((t) => t.category === 'arrangement')).toBeUndefined();
  });
});

describe('computeStudentProfileTags — combined', () => {
  it('assembles every category together when every signal is present', () => {
    const fullIdentity = identity({
      highestQualification: 'Completed Foundation / Pre-U Programme',
      fieldOfStudy: 'compsci',
      priorities: ['budget', 'location'],
    });
    const snapshots = [
      snapshot({
        country: 'United Kingdom',
        stages: [{ graphNodeId: 'g1', name: 'S1', programmeTypeLabel: 'Degree', universityName: null, courseName: null, note: '', specialArrangement: 'topup' }],
      }),
    ];
    const settings = ptptn({ incomeCategory: 'str' });
    const tags = computeStudentProfileTags(fullIdentity, snapshots, settings);
    const categories = tags.map((t) => t.category).sort();
    expect(categories).toEqual(['academic', 'aid', 'arrangement', 'budget', 'country', 'engagement', 'field'].sort());
  });
});
