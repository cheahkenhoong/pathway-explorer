import { describe, expect, it } from 'vitest';
import { buildCourseId, coursesFor, isCourseLevelGraphNodeId, resolveSelectedCourse } from './courses';
import { fields } from './pathwayData';

describe('isCourseLevelGraphNodeId', () => {
  it('accepts MY/UK/AU degree and master ids', () => {
    expect(isCourseLevelGraphNodeId('degree-business')).toBe(true);
    expect(isCourseLevelGraphNodeId('uk-degree-compsci')).toBe(true);
    expect(isCourseLevelGraphNodeId('au-degree-business')).toBe(true);
    expect(isCourseLevelGraphNodeId('master-business')).toBe(true);
    expect(isCourseLevelGraphNodeId('uk-master-compsci')).toBe(true);
    expect(isCourseLevelGraphNodeId('au-master-business')).toBe(true);
  });

  it('rejects Foundation/Diploma/Certificate/PhD ids', () => {
    expect(isCourseLevelGraphNodeId('foundation-business')).toBe(false);
    expect(isCourseLevelGraphNodeId('diploma-compsci')).toBe(false);
    expect(isCourseLevelGraphNodeId('certificate-vocational')).toBe(false);
    expect(isCourseLevelGraphNodeId('phd-business')).toBe(false);
  });
});

const params = {
  fieldId: 'compsci',
  fieldDisplayName: 'Computer Science',
  level: 'degree' as const,
  institutionGraphNodeId: 'inst-sunway',
  institutionName: 'Sunway University',
  offeringCourseName: null,
};

describe('coursesFor', () => {
  it('is deterministic across two identical calls', () => {
    expect(coursesFor(params)).toEqual(coursesFor(params));
  });

  it('always returns exactly 1 general + 3 distinct-name modifier entries', () => {
    const courses = coursesFor(params);
    expect(courses).toHaveLength(4);
    expect(courses[0].slot).toBe('general');
    const named = courses.slice(1);
    expect(named.map((c) => c.slot)).toEqual([0, 1, 2]);
    const names = new Set(named.map((c) => c.name));
    expect(names.size).toBe(3);
  });

  it('uses the real offeringCourseName for the general entry when provided', () => {
    const courses = coursesFor({ ...params, offeringCourseName: 'BSc (Hons) Computer Science' });
    expect(courses[0].name).toBe('BSc (Hons) Computer Science');
  });

  it('falls back to a templated name for the general entry when no offeringCourseName exists', () => {
    const courses = coursesFor(params);
    expect(courses[0].name).toBe('Bachelor of Computer Science');
  });

  it('differs between degree and master for the same field+institution', () => {
    const degree = coursesFor({ ...params, level: 'degree' });
    const master = coursesFor({ ...params, level: 'master' });
    expect(degree[1].name).not.toBe(master[1].name);
    expect(master[1].name).toContain('Master of');
  });

  it('spreads different institutions across the modifier pool', () => {
    const institutionIds = ['inst-sunway', 'inst-taylors', 'inst-monash', 'inst-imu', 'inst-help'];
    const combos = institutionIds.map((id) =>
      coursesFor({ ...params, institutionGraphNodeId: id })
        .slice(1)
        .map((c) => c.name)
        .join('|'),
    );
    expect(new Set(combos).size).toBeGreaterThan(1);
  });

  it('never throws and always returns 4 entries across every real field', () => {
    for (const field of fields) {
      for (const level of ['degree', 'master'] as const) {
        const courses = coursesFor({
          fieldId: field.id,
          fieldDisplayName: field.name,
          level,
          institutionGraphNodeId: 'inst-sunway',
          institutionName: 'Sunway University',
          offeringCourseName: null,
        });
        expect(courses).toHaveLength(4);
      }
    }
  });
});

describe('resolveSelectedCourse', () => {
  it('round-trips a coursesFor result back to the same name', () => {
    const courses = coursesFor(params);
    const courseId = buildCourseId('degree-compsci', 'inst-sunway', courses[2].slot);
    const resolved = resolveSelectedCourse(courseId, {
      graphNodeId: 'degree-compsci',
      fieldId: params.fieldId,
      fieldDisplayName: params.fieldDisplayName,
      institutionGraphNodeId: params.institutionGraphNodeId,
      institutionName: params.institutionName,
      offeringCourseName: null,
    });
    expect(resolved?.name).toBe(courses[2].name);
  });

  it('returns null for a malformed id', () => {
    expect(
      resolveSelectedCourse('not-a-valid-id', {
        graphNodeId: 'degree-compsci',
        fieldId: params.fieldId,
        fieldDisplayName: params.fieldDisplayName,
        institutionGraphNodeId: params.institutionGraphNodeId,
        institutionName: params.institutionName,
        offeringCourseName: null,
      }),
    ).toBeNull();
  });

  it('returns null when the embedded institution id no longer matches', () => {
    const courseId = buildCourseId('degree-compsci', 'inst-sunway', 0);
    const resolved = resolveSelectedCourse(courseId, {
      graphNodeId: 'degree-compsci',
      fieldId: params.fieldId,
      fieldDisplayName: params.fieldDisplayName,
      institutionGraphNodeId: 'inst-taylors',
      institutionName: 'Taylors University',
      offeringCourseName: null,
    });
    expect(resolved).toBeNull();
  });
});
