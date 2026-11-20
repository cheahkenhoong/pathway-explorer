import { describe, expect, it } from 'vitest';
import {
  bandRowFor,
  classifyTier,
  degreeTypeFor,
  feeBands,
  findBandRow,
  synthesiseBandRow,
  tierBoundaries,
} from './feeTiers';
import type { FeeBandRow } from './recommendTypes';

const rows = feeBands.rows;
const row = (over: Partial<FeeBandRow>): FeeBandRow => ({
  pathway: 'Foundation + Degree',
  degreeType: 'GEN',
  intent: 'local',
  country: 'MY',
  split: null,
  lowMYR: 40000,
  typicalMYR: 100000,
  highMYR: 200000,
  ...over,
});

describe('fee_bands.json', () => {
  it('has the expected row counts', () => {
    expect(rows).toHaveLength(103);
    const count = (p: string) => rows.filter((r) => r.pathway === p).length;
    expect(count('Foundation + Degree')).toBe(31);
    expect(count('International Pre-U + Degree')).toBe(31);
    expect(count('Diploma + Degree')).toBe(16);
    expect(count('Degree only')).toBe(25);
    expect(Object.keys(feeBands.assumptions)).toHaveLength(18);
  });

  it('has Low <= Typical <= High on every row', () => {
    for (const r of rows) {
      expect(r.lowMYR).toBeLessThanOrEqual(r.typicalMYR);
      expect(r.typicalMYR).toBeLessThanOrEqual(r.highMYR);
    }
  });
});

describe('synthesiseBandRow', () => {
  it('reproduces every stored matrix row within 2 RM', () => {
    for (const r of rows) {
      const s = synthesiseBandRow(r);
      const label = `${r.pathway}/${r.degreeType}/${r.intent}/${r.country}/${r.split}`;
      expect(s, label).not.toBeNull();
      expect(Math.abs(s!.lowMYR - r.lowMYR), `${label} low`).toBeLessThanOrEqual(2);
      expect(Math.abs(s!.typicalMYR - r.typicalMYR), `${label} typical`).toBeLessThanOrEqual(2);
      expect(Math.abs(s!.highMYR - r.highMYR), `${label} high`).toBeLessThanOrEqual(2);
    }
  });

  it('returns null for impossible combinations', () => {
    const base = { pathway: 'Diploma + Degree', degreeType: 'MED', intent: 'local', country: 'MY' } as const;
    expect(synthesiseBandRow(base)).toBeNull();
    expect(synthesiseBandRow({ ...base, degreeType: 'GEN', intent: 'transfer', country: 'AU' })).toBeNull();
    expect(synthesiseBandRow({ ...base, degreeType: 'GEN', intent: 'overseas', country: 'MY' })).toBeNull();
    expect(synthesiseBandRow({ ...base, degreeType: 'GEN', intent: 'local', country: 'UK' })).toBeNull();
  });

  it('fills a transfer split missing from the sheet', () => {
    const s = synthesiseBandRow({
      pathway: 'Foundation + Degree',
      degreeType: 'ENG',
      intent: 'transfer',
      country: 'AU',
      split: '2.5+1.5',
    });
    expect(s).not.toBeNull();
    const a = rows.find((r) => r.degreeType === 'ENG' && r.pathway === 'Foundation + Degree' && r.country === 'AU' && r.split === '2+2')!;
    const b = rows.find((r) => r.degreeType === 'ENG' && r.pathway === 'Foundation + Degree' && r.country === 'AU' && r.split === '3+1')!;
    expect(s!.typicalMYR).toBeGreaterThan(b.typicalMYR);
    expect(s!.typicalMYR).toBeLessThan(a.typicalMYR);
  });
});

describe('classifyTier', () => {
  const r = row({});
  const { valueMax, premiumMin } = tierBoundaries(r);

  it('computes boundaries as midpoints', () => {
    expect(valueMax).toBe(70000);
    expect(premiumMin).toBe(150000);
  });

  it('classifies at and around the boundaries', () => {
    expect(classifyTier(valueMax, r)).toBe('value');
    expect(classifyTier(valueMax - 1, r)).toBe('value');
    expect(classifyTier(valueMax + 1, r)).toBe('standard');
    expect(classifyTier(premiumMin - 1, r)).toBe('standard');
    expect(classifyTier(premiumMin, r)).toBe('premium');
    expect(classifyTier(premiumMin + 1, r)).toBe('premium');
    expect(classifyTier(100000, r)).toBe('standard');
  });
});

describe('findBandRow', () => {
  const q = { pathway: 'Foundation + Degree', degreeType: 'ENG', intent: 'transfer', country: 'AU' } as const;

  it('matches exactly, including split', () => {
    expect(findBandRow(rows, { ...q, split: '2+2' })?.split).toBe('2+2');
    expect(findBandRow(rows, { pathway: 'Degree only', degreeType: 'GEN', intent: 'local', country: 'MY' })?.typicalMYR).toBe(105000);
  });

  it('falls back to the nearest split by local years', () => {
    expect(findBandRow(rows, { ...q, split: '2.4+1.6' })?.split).toBe('2+2');
    expect(findBandRow(rows, { ...q, split: '2.6+1.4' })?.split).toBe('3+1');
    expect(findBandRow(rows, { ...q, split: '0+4' })?.split).toBe('1+3');
  });

  it('returns null when nothing matches', () => {
    expect(findBandRow(rows, { pathway: 'Diploma + Degree', degreeType: 'MED', intent: 'local', country: 'MY' })).toBeNull();
    expect(findBandRow(rows, { ...q, country: 'MY', split: '2+2' })).toBeNull();
    expect(findBandRow(rows, { ...q, split: null })).toBeNull();
  });
});

describe('bandRowFor', () => {
  it('prefers stored rows and flags synthesised ones', () => {
    const stored = bandRowFor({ pathway: 'Diploma + Degree', degreeType: 'GEN', intent: 'local', country: 'MY' });
    expect(stored?.synthesised).toBe(false);
    const synth = bandRowFor({ pathway: 'Degree only', degreeType: 'GEN', intent: 'local-pre+abroad', country: 'AU' });
    expect(synth?.synthesised).toBe(true);
    expect(bandRowFor({ pathway: 'Diploma + Degree', degreeType: 'MED', intent: 'local', country: 'MY' })).toBeNull();
  });
});

describe('degreeTypeFor', () => {
  it('maps medical fields to MED', () => {
    for (const f of ['medicine', 'dentistry', 'vetmed']) expect(degreeTypeFor(f, 5)).toBe('MED');
  });
  it('maps engineering fields to ENG regardless of years', () => {
    for (const f of ['engineering', 'mech_eng', 'ee_eng', 'civil_eng']) expect(degreeTypeFor(f, 3)).toBe('ENG');
  });
  it('otherwise uses degree years', () => {
    expect(degreeTypeFor('business', 3)).toBe('GEN');
    expect(degreeTypeFor('business', 3.5)).toBe('GEN');
    expect(degreeTypeFor('architecture', 4)).toBe('ENG');
  });
});
