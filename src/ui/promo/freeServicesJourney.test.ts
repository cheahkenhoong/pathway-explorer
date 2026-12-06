import { describe, expect, it } from 'vitest';
import { FREE_SERVICES, PHASES } from './freeServicesJourney';

describe('free services list', () => {
  it('lists each service once, from counselling to the pre-departure briefing', () => {
    const titles = FREE_SERVICES.map((s) => s.title);
    expect(new Set(titles).size).toBe(titles.length);
    expect(titles[0]).toBe('Counselling & pathway match');
    expect(titles.indexOf('University application')).toBeLessThan(titles.indexOf('Offer & acceptance'));
  });

  it('describes every service and explains how it works in at least two points', () => {
    for (const s of FREE_SERVICES) {
      expect(s.detail.length, s.title).toBeGreaterThan(0);
      expect(s.how.length, s.title).toBeGreaterThanOrEqual(2);
    }
  });

  it('groups the services into three stages that run in order, each with at least one service', () => {
    const order = PHASES.map((p) => p.id);
    const phases = FREE_SERVICES.map((s) => order.indexOf(s.phase));
    expect(phases.every((p) => p >= 0)).toBe(true);
    expect([...phases].sort((a, b) => a - b)).toEqual(phases);
    for (const p of order) expect(FREE_SERVICES.some((s) => s.phase === p), p).toBe(true);
    const phaseOf = (title: string) => FREE_SERVICES.find((s) => s.title === title)?.phase;
    expect(phaseOf('University application')).toBe('apply');
    expect(phaseOf('Offer & acceptance')).toBe('apply');
    expect(phaseOf('Accommodation')).toBe('ready');
  });
});
