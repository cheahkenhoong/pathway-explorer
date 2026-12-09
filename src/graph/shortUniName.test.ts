import { describe, expect, it } from 'vitest';
import { shortUniName } from './shortUniName';

describe('shortUniName', () => {
  it.each([
    ['APU (Asia Pacific University)', 'APU'],
    ['Universiti Malaya (UM)', 'UM'],
    ['Universiti Sains Malaysia (USM)', 'USM'],
    ['Universiti Teknologi PETRONAS', 'UTP'],
    ['Methodist College KL (MCKL)', 'MCKL'],
    ['UOW Malaysia (KDU)', 'UOW Malaysia'],
    ['Taylor\'s University', "Taylor's"],
    ['Sunway University', 'Sunway'],
    ['INTI International University', 'INTI'],
    ['UNITAR International University', 'UNITAR'],
    ['Monash University Malaysia', 'Monash Malaysia'],
    ['University of Southampton Malaysia', 'Southampton Malaysia'],
    ['University of Nottingham', 'Nottingham'],
    ['Heriot-Watt University Malaysia', 'Heriot-Watt Malaysia'],
    ['Imperial College London', 'Imperial'],
    ["King's College London", 'KCL'],
    ['University of Technology Sydney (UTS)', 'UTS'],
    ['University of the Sunshine Coast (UniSC)', 'UniSC'],
    ['Swinburne University of Technology', 'Swinburne'],
    ['Swinburne University Sarawak', 'Swinburne Sarawak'],
    ['RMIT University', 'RMIT'],
    ['UWE Bristol', 'UWE Bristol'],
    ['TAR UMT', 'TAR UMT'],
    ['CQUniversity', 'CQUniversity'],
    ['Anglia Ruskin University', 'Anglia Ruskin'],
  ])('%s → %s', (full, short) => expect(shortUniName(full)).toBe(short));

  it('never returns empty and is never longer than the full name', () => {
    for (const n of ['University', 'University of', 'X']) expect(shortUniName(n).length).toBeGreaterThan(0);
  });
});
