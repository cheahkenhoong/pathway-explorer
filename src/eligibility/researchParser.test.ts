import { describe, expect, it } from 'vitest';
import { parseSubjectRequirement, parseMinimumOverall } from './researchParser';
import { masterRuleFor } from '../graph/researchData';

describe('parseSubjectRequirement', () => {
  it('parses "A + B + C OR D" as A AND B AND (C OR D), per the confirmed OR-binds-to-tail convention', () => {
    const tree = parseSubjectRequirement('Biology + Chemistry + Physics OR Mathematics');
    expect(tree).toEqual({
      kind: 'and',
      children: [
        { kind: 'subject', subject: 'Biology' },
        { kind: 'subject', subject: 'Chemistry' },
        { kind: 'or', children: [{ kind: 'subject', subject: 'Physics' }, { kind: 'subject', subject: 'Mathematics' }] },
      ],
    });
  });

  it('truncates a trailing soft qualifier without discarding the real subjects before it', () => {
    // Regression case for the over-truncation bug: this used to null out the whole segment.
    const tree = parseSubjectRequirement('Mathematics + Biology/Physics/Chemistry/General Science/Applied Science where required');
    expect(tree).not.toBeNull();
    expect(tree?.kind).toBe('and');
  });

  it('drops unrecognised vague terms without turning them into an unpassable gate', () => {
    const tree = parseSubjectRequirement('No universal science prerequisite; language competency relevant');
    expect(tree).toBeNull();
  });

  it('drops portfolio/interview asides entirely, leaving real subjects intact', () => {
    const tree = parseSubjectRequirement('Mathematics; portfolio or interview may be required');
    expect(tree).toEqual({ kind: 'subject', subject: 'Mathematics' });
  });

  it('returns null for empty text', () => {
    expect(parseSubjectRequirement('')).toBeNull();
  });

  it('drops sentence-length prose mentioning a keyword instead of a real subject name (Business)', () => {
    // Regression case: this text used to become one garbled subject leaf whose "name" was the
    // whole sentence, rendering an unreadable checklist line.
    const row = masterRuleFor('business', 'SPM');
    expect(row?.prerequisiteSubjects).toBe('Mathematics and English may be required by specific business standards');
    const tree = parseSubjectRequirement(row!.prerequisiteSubjects);
    expect(tree).toBeNull();
  });
});

describe('parseMinimumOverall', () => {
  it('parses a real IBDP points threshold (Medicine, PROFESSIONAL / EXACT, Malaysian Medical Council)', () => {
    const row = masterRuleFor('medicine', 'IBDP');
    expect(row).toBeDefined();
    const condition = parseMinimumOverall('points', row!.minimumOverall);
    expect(condition).toEqual({ kind: 'aggregate', scoringKind: 'points', threshold: '33', label: '≥ 33 points' });
  });

  it('parses a real CGPA threshold (Architecture/STPM, the shared generic MQA floor)', () => {
    const row = masterRuleFor('architecture', 'STPM');
    expect(row).toBeDefined();
    const condition = parseMinimumOverall('cgpa', row!.minimumOverall);
    expect(condition).toEqual({ kind: 'aggregate', scoringKind: 'cgpa', threshold: '2.00', label: 'CGPA ≥ 2.00' });
  });

  it('parses a real count+grade threshold (Law/UEC, "STPM C/GP2.00 in 2 subjects")', () => {
    const row = masterRuleFor('law', 'UEC');
    expect(row).toBeDefined();
    const condition = parseMinimumOverall('count', row!.minimumOverall);
    expect(condition?.kind).toBe('aggregate');
    if (condition?.kind === 'aggregate') {
      expect(condition.scoringKind).toBe('count');
    }
  });

  it('parses an explicit ATAR figure when the source states one', () => {
    expect(parseMinimumOverall('atar', 'Minimum ATAR of 80 required')).toEqual({
      kind: 'aggregate',
      scoringKind: 'atar',
      threshold: '80',
      label: 'ATAR ≥ 80',
    });
    expect(parseMinimumOverall('atar', 'ATAR ≥ 90')).toEqual({
      kind: 'aggregate',
      scoringKind: 'atar',
      threshold: '90',
      label: 'ATAR ≥ 90',
    });
  });

  it('does not read a bare percentage as an ATAR threshold', () => {
    // AUSMAT/SACE rows are mostly "80%"-style prose with no ATAR keyword attached — this app
    // captures them natively as ATAR, so a bare percent must never be cross-converted into one.
    expect(parseMinimumOverall('atar', '80% / recognised equivalent route')).toBeNull();
  });

  it('returns null for empty text', () => {
    expect(parseMinimumOverall('cgpa', '')).toBeNull();
  });
});
