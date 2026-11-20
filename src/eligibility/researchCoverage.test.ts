/**
 * Coverage guard for researchParser.ts against the full 616-row research workbook — not a
 * per-row correctness test (see researchParser.test.ts for that), but a regression floor: if a
 * future data refresh or parser change silently drops coverage, this fails loudly instead of
 * quietly degrading requirement text back to descriptive-only across the board.
 */
import { describe, expect, it } from 'vitest';
import { masterRules } from '../graph/researchData';
import { parseSubjectRequirement, parseMinimumOverall } from './researchParser';
import { AGGREGATE_SCALE_BY_PROGRAMME } from './rules.research';

/** Fields with no science/subject prerequisite at all (Hospitality, Culinary Arts, Early
 * Childhood Education) — the workbook itself says so ("No universal science prerequisite"), so
 * their rows are legitimately, permanently descriptive-only. Business is the same in substance:
 * its text ("Mathematics and English may be required by specific business standards") is soft,
 * conditional advisory language, not a hard subject bar — parseSubjectRequirement's word-count
 * guard (researchParser.ts) correctly nulls it out rather than turning the whole sentence into
 * one garbled, permanently-unmatchable subject leaf. Everything else should parse. */
const NO_SUBJECT_PREREQUISITE_FIELDS = new Set(['Hospitality', 'Culinary Arts', 'Early Childhood Education', 'Business']);

describe('research workbook parser coverage', () => {
  it('extracted exactly 616 rows (44 fields x 14 programmes)', () => {
    expect(masterRules.length).toBe(616);
  });

  it('parses a structured subject condition for every row outside the known subject-free fields', () => {
    const unexpectedNulls: string[] = [];
    for (const row of masterRules) {
      const parsed = parseSubjectRequirement(row.prerequisiteSubjects);
      if (!parsed && !NO_SUBJECT_PREREQUISITE_FIELDS.has(row.field)) {
        unexpectedNulls.push(`${row.field} / ${row.programme}: "${row.prerequisiteSubjects}"`);
      }
    }
    expect(unexpectedNulls).toEqual([]);
  });

  it('parses a structured aggregate condition for at least 38% of scale-applicable rows', () => {
    // AUSMAT/SACE are scale-applicable ('atar') but structure much less often than other
    // programmes: parseMinimumOverall's 'atar' branch only fires when the source text states an
    // explicit ATAR figure, and most AUSMAT/SACE rows are "80%"-style prose with no ATAR keyword
    // attached (deliberately left descriptive-only rather than cross-converting a mismatched
    // scale) — so adding these 88 rows to the denominator pulls the overall ratio down from the
    // pre-ATAR-support baseline (~62%) to ~41%, honestly reflecting the source data rather than a
    // parser regression.
    let scaleApplicable = 0;
    let structured = 0;
    for (const row of masterRules) {
      const scale = AGGREGATE_SCALE_BY_PROGRAMME[row.programme];
      if (!scale) continue; // SPM/IGCSE/IB MYP have no aggregate stage at all
      scaleApplicable++;
      if (parseMinimumOverall(scale, row.minimumOverall)) structured++;
    }
    expect(scaleApplicable).toBeGreaterThan(0);
    expect(structured / scaleApplicable).toBeGreaterThanOrEqual(0.38);
  });

  it('never throws while parsing any row', () => {
    for (const row of masterRules) {
      expect(() => parseSubjectRequirement(row.prerequisiteSubjects)).not.toThrow();
      const scale = AGGREGATE_SCALE_BY_PROGRAMME[row.programme];
      if (scale) expect(() => parseMinimumOverall(scale, row.minimumOverall)).not.toThrow();
    }
  });
});
