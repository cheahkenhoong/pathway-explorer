import { describe, expect, it } from 'vitest';
import { matchesSubject } from './eligibility';

describe('matchesSubject', () => {
  it('matches a plain-named subject case-insensitively', () => {
    expect(matchesSubject('biology', 'Biology')).toBe(true);
    expect(matchesSubject('Chemistry', 'chemistry')).toBe(true);
  });

  it('matches the real Cambridge IGCSE "Mathematics – Additional" syllabus name against an "Additional Mathematics" requirement', () => {
    // Regression: IGCSE_SUBJECTS (data/subjects.ts) uses Cambridge's real word order
    // ("Mathematics – Additional"), which shares no substring with "Additional Mathematics" —
    // without the alias, a real IGCSE student taking this subject would silently fail any field
    // gate that requires "Additional Mathematics".
    expect(matchesSubject('Mathematics – Additional', 'Additional Mathematics')).toBe(true);
    expect(matchesSubject('Mathematics – Additional', 'Maths')).toBe(true);
    expect(matchesSubject('Mathematics – Additional', 'Add Maths')).toBe(true);
  });

  it('matches English syllabus variants against a plain "English" requirement', () => {
    expect(matchesSubject('English – First Language', 'English')).toBe(true);
    expect(matchesSubject('English as a Second Language', 'English')).toBe(true);
  });

  it('does not match unrelated subjects', () => {
    expect(matchesSubject('Geography', 'Biology')).toBe(false);
  });
});
