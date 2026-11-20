import { describe, expect, it } from 'vitest';
import { MARGIN_CONFIG, toEntryEvaluation } from './entryMargin';
import type { EligibilityCheck } from './types';
import type { MarginUnit } from './recommendTypes';

const check = (value: number, unit: MarginUnit, extra: Partial<EligibilityCheck> = {}): EligibilityCheck => ({
  rule: `${unit} check`,
  passed: value >= 0,
  margin: { value, unit },
  ...extra,
});

describe('toEntryEvaluation', () => {
  it.each<[MarginUnit, number, number]>([
    ['gradeSteps', 2, 2],
    ['cgpa', 0.6, 2],
    ['points', 4, 2],
    ['percent', 10, 2],
    ['credits', 2, 2],
    ['atar', 10, 2],
  ])('normalises a %s margin of %d into %d steps', (unit, value, steps) => {
    const result = toEntryEvaluation([check(value, unit)]);
    expect(result.checks[0].steps).toBeCloseTo(steps, 9);
    expect(result.checks[0].margin).toBe(value);
    expect(result.checks[0].unit).toBe(unit);
    expect(result.minMarginSteps).toBeCloseTo(steps, 9);
  });

  it('exactly one step is Just Meets; just over is Comfortable', () => {
    expect(toEntryEvaluation([check(1, 'gradeSteps')]).label).toBe('just');
    expect(toEntryEvaluation([check(0.3, 'cgpa')]).label).toBe('just');
    expect(toEntryEvaluation([check(1.01, 'gradeSteps')]).label).toBe('comfortable');
    expect(toEntryEvaluation([check(0.31, 'cgpa')]).label).toBe('comfortable');
  });

  it('exactly meeting the bar (zero margin) is Just Meets', () => {
    expect(toEntryEvaluation([check(0, 'points')]).label).toBe('just');
  });

  it('the tightest numeric check decides the label', () => {
    const result = toEntryEvaluation([check(5, 'gradeSteps'), check(0.1, 'cgpa')]);
    expect(result.label).toBe('just');
    expect(result.minMarginSteps).toBeCloseTo(0.1 / 0.3, 9);
  });

  it('any failed check makes it a fail, even when other margins are large', () => {
    const result = toEntryEvaluation([check(6, 'gradeSteps'), { rule: 'Physics taken', passed: false, missing: true }]);
    expect(result.label).toBe('fail');
    expect(result.checks[1].steps).toBeNull();
  });

  it('a negative margin reports negative minMarginSteps and fails', () => {
    const result = toEntryEvaluation([check(-0.3, 'cgpa')]);
    expect(result.label).toBe('fail');
    expect(result.minMarginSteps).toBeCloseTo(-1, 9);
  });

  it('with no numeric margin it is Just Meets, basis none, with a caveat', () => {
    const result = toEntryEvaluation([{ rule: 'Biology taken', passed: true }]);
    expect(result.label).toBe('just');
    expect(result.basis).toBe('none');
    expect(result.minMarginSteps).toBeNull();
    expect(result.caveats).toContain('No numeric bar on file; treated as Just Meets');
  });

  it('an empty failing-free list is also Just Meets with no numeric basis', () => {
    const result = toEntryEvaluation([]);
    expect(result.label).toBe('just');
    expect(result.basis).toBe('none');
  });

  it('does not add the no-numeric caveat to a plain fail', () => {
    const result = toEntryEvaluation([{ rule: 'Biology taken', passed: false, missing: true }]);
    expect(result.label).toBe('fail');
    expect(result.caveats).toEqual([]);
  });

  it('reports sourced vs generic-floor basis', () => {
    expect(toEntryEvaluation([check(3, 'credits')]).basis).toBe('sourced');
    expect(toEntryEvaluation([check(3, 'credits', { genericFloor: true })]).basis).toBe('generic-floor');
    expect(toEntryEvaluation([check(3, 'credits', { genericFloor: true }), check(2, 'cgpa')]).basis).toBe('sourced');
  });

  it('admission gates become caveats and never fail', () => {
    const result = toEntryEvaluation([
      check(4, 'gradeSteps'),
      { rule: 'Interview (MMI)', passed: false },
      { rule: 'UCAT sat', passed: false },
    ]);
    expect(result.label).toBe('comfortable');
    expect(result.caveats).toEqual(expect.arrayContaining(['Interview (MMI)', 'UCAT sat']));
    expect(result.checks).toHaveLength(1);
  });

  it('merges caller-supplied caveats and flags assumed grade bars', () => {
    const result = toEntryEvaluation([{ rule: 'Biology taken', passed: true, margin: { value: 3, unit: 'gradeSteps', assumed: true } }], MARGIN_CONFIG, ['Portfolio may be required']);
    expect(result.caveats).toContain('Portfolio may be required');
    expect(result.caveats.some((c) => /assumed/i.test(c))).toBe(true);
  });

  it('honours a custom config', () => {
    const cfg = { justMeetsSteps: 3, stepSize: { ...MARGIN_CONFIG.stepSize } };
    expect(toEntryEvaluation([check(3, 'gradeSteps')], cfg).label).toBe('just');
    expect(toEntryEvaluation([check(3.5, 'gradeSteps')], cfg).label).toBe('comfortable');
  });

  it('never promotes a margin measured against a generic placeholder floor past Just Meets', () => {
    const result = toEntryEvaluation([check(7, 'credits', { genericFloor: true })]);
    expect(result.basis).toBe('generic-floor');
    expect(result.label).toBe('just');
    expect(result.caveats.some((c) => /placeholder entry bar/i.test(c))).toBe(true);
    expect(toEntryEvaluation([check(7, 'credits')]).label).toBe('comfortable');
  });
});
