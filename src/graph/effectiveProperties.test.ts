import { describe, expect, it } from 'vitest';
import { computeEffectiveOffering, computeEffectiveProperties } from './effectiveProperties';
import type { GraphNode } from '../types/graph';

const bachelorPsychology: GraphNode = {
  id: 'bachelor-psychology',
  type: 'programme',
  name: 'Bachelor of Psychology (Hons)',
  duration: { minMonths: 36, maxMonths: 48 },
  cost: { minMYR: 60000, maxMYR: 120000 },
  countryOrigin: 'MY',
  countryDestination: 'MY',
};

describe('graph/effectiveProperties', () => {
  it('leaves duration/cost untouched for a full-programme entrant (Foundation/STPM)', () => {
    const { duration, cost } = computeEffectiveProperties(bachelorPsychology, 0);
    expect(duration).toEqual({ minMonths: 36, maxMonths: 48 });
    expect(cost).toEqual({ minMYR: 60000, maxMYR: 120000 });
  });

  it('reduces a 3-year track to 2 years and prorates cost by the same 1-year exemption for a Diploma credit transfer', () => {
    const { duration, cost, advancedStandingNote } = computeEffectiveProperties(bachelorPsychology, 12);
    expect(duration).toEqual({ minMonths: 24, maxMonths: 36 });
    expect(cost).toEqual({ minMYR: 40000, maxMYR: 90000 });
    expect(advancedStandingNote).toBeTruthy();
  });

  it('never reduces duration below zero even with an exemption larger than the programme', () => {
    const shortProgramme: GraphNode = { ...bachelorPsychology, duration: { minMonths: 6, maxMonths: 6 } };
    const { duration } = computeEffectiveProperties(shortProgramme, 12);
    expect(duration?.minMonths).toBe(0);
    expect(duration?.maxMonths).toBe(0);
  });
});

describe('graph/effectiveProperties computeEffectiveOffering', () => {
  it('returns the institution-specific offering unchanged with no credit transfer', () => {
    const offering = computeEffectiveOffering(36, 80000, 0);
    expect(offering).toEqual({ durationMonths: 36, costMYR: 80000 });
  });

  it('prorates a specific institution offering by the credit-transfer exemption', () => {
    const sunway = computeEffectiveOffering(36, 80000, 12);
    expect(sunway).toEqual({ durationMonths: 24, costMYR: 53333 });

    const help = computeEffectiveOffering(48, 60000, 12);
    expect(help).toEqual({ durationMonths: 36, costMYR: 45000 });
  });
});
