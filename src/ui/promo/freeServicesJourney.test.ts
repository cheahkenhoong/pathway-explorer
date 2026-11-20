import { describe, expect, it } from 'vitest';
import { PHASES, SCENARIOS, scenarioById } from './freeServicesJourney';

describe('free services journeys', () => {
  it('has the three scenarios, each running choose, then apply, then its own get-ready extras', () => {
    expect(SCENARIOS.map((s) => s.id)).toEqual(['my-local', 'my-overseas', 'intl-my']);
    const order = PHASES.map((p) => p.id);
    for (const s of SCENARIOS) {
      const phases = s.steps.map((x) => order.indexOf(x.phase));
      expect(phases.every((p) => p >= 0), s.id).toBe(true);
      expect([...phases].sort((x, y) => x - y), s.id).toEqual(phases);
      for (const phase of order) expect(s.steps.some((x) => x.phase === phase), `${s.id} ${phase}`).toBe(true);
      expect(s.steps.find((x) => x.title === 'University application')?.phase, s.id).toBe('apply');
    }
  });

  it('gives only students going abroad a visa step, and only local Malaysians the PTPTN one', () => {
    const titles = (id: Parameters<typeof scenarioById>[0]) => scenarioById(id).steps.map((s) => s.title.toLowerCase());
    expect(titles('my-local').some((t) => t.includes('visa'))).toBe(false);
    expect(titles('my-local').some((t) => t.includes('ptptn'))).toBe(true);
    expect(titles('my-overseas').some((t) => t.includes('visa'))).toBe(true);
    expect(titles('my-overseas').some((t) => t.includes('ptptn'))).toBe(false);
    expect(titles('intl-my').some((t) => t.includes('student pass'))).toBe(true);
  });

  it('explains every step with at least two points on how it works', () => {
    for (const s of SCENARIOS) {
      for (const step of s.steps) {
        expect(step.detail.length, `${s.id} ${step.title}`).toBeGreaterThan(0);
        expect(step.how.length, `${s.id} ${step.title}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('falls back to the first scenario for an unknown id', () => {
    expect(scenarioById('nope' as never).id).toBe('my-local');
  });
});
