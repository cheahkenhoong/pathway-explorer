import { describe, expect, it } from 'vitest';
import type { AcademicResult } from '../types/eligibility';
import { summarizeResults } from './resultsSummary';

const grades = (...gs: string[]): AcademicResult[] => gs.map((grade, i) => ({ subject: `S${i}`, grade }));

describe('summarizeResults', () => {
  it('counts SPM grades best first', () => {
    expect(summarizeResults('spm', grades('B', 'A', 'A', 'A+', 'A', 'B', 'A', 'A'), undefined)).toBe('1A+ 5A 2B');
  });
  it('puts A* before A for A-Level', () => {
    expect(summarizeResults('a_level', grades('B', 'A*', 'B', 'A*'), undefined)).toBe('2A* 2B');
  });
  it('reads numeric IB grades with a times sign', () => {
    expect(summarizeResults('ibmyp', grades('6', '7', '7', '6', '7'), undefined)).toBe('3×7 2×6');
  });
  it('shows an overall score the way students say it', () => {
    expect(summarizeResults('diploma-business', undefined, { kind: 'cgpa', value: 3.5 })).toBe('CGPA 3.50');
    expect(summarizeResults('ausmat', undefined, { kind: 'atar', value: 95 })).toBe('ATAR 95');
    expect(summarizeResults('ibdp', undefined, { kind: 'points', value: 38 })).toBe('IB 38 points');
  });
  it('gives the average for percentage subjects', () => {
    expect(summarizeResults('cimp', grades('80', '90'), undefined)).toBe('85% average');
  });
  it('joins an overall score and subject grades', () => {
    expect(summarizeResults('diploma-business', grades('A', 'B'), { kind: 'cgpa', value: 3.2 })).toBe('CGPA 3.20 · 1A 1B');
  });
  it('is null when nothing is saved', () => {
    expect(summarizeResults('spm', [], undefined)).toBeNull();
  });
});
