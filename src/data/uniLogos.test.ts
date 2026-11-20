import { describe, expect, it } from 'vitest';
import { UNI_LOGO_ALIAS, UNI_LOGO_FILE, uniLogoUrl } from './uniLogos';
import myUniversities from '../pathway-data/universities.json';
import ukUniversities from '../pathway-data/uk/universities.json';
import auUniversities from '../pathway-data/au/universities.json';
import transferData from '../pathway-data/transfer/transfer_pathways.json';

const REAL_NAMES = new Set<string>([...myUniversities, ...ukUniversities, ...auUniversities].map((u: { name: string }) => u.name));

// Every university name the overseas-transfer data shows on a pathway card: the awarding university, the overseas
// university, and the Malaysian university (or pre-U provider) the student starts at.
const TRANSFER_NAMES = new Set<string>();
(function collect(node: unknown) {
  if (Array.isArray(node)) return node.forEach(collect);
  if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>;
    for (const key of ['awardedBy', 'homeUniversity', 'provider']) if (typeof o[key] === 'string') TRANSFER_NAMES.add(o[key] as string);
    const stage = o.overseasStage as { university?: string } | null | undefined;
    if (stage?.university) TRANSFER_NAMES.add(stage.university);
    Object.values(o).forEach(collect);
  }
})(transferData);
// The saved files, found by Vite at build/test time.
const SAVED = new Set(Object.keys(import.meta.glob('../../public/logos/*.png')).map((p) => p.split('/').pop()!.replace(/\.png$/, '')));

describe('university logos', () => {
  it('only names universities that exist in the data (a typo would silently show no logo)', () => {
    for (const name of Object.keys(UNI_LOGO_FILE)) expect(REAL_NAMES.has(name), name).toBe(true);
    for (const name of Object.keys(UNI_LOGO_ALIAS)) expect(REAL_NAMES.has(name) || TRANSFER_NAMES.has(name), name).toBe(true);
  });

  it('points every university at a saved file, and every saved file is used', () => {
    const used = new Set([...Object.values(UNI_LOGO_FILE), ...Object.values(UNI_LOGO_ALIAS)]);
    for (const file of used) expect(SAVED.has(file), file).toBe(true);
    for (const file of SAVED) expect(used.has(file), file).toBe(true);
  });

  it('gives a URL for a logo and null for a university without one or no name at all', () => {
    expect(uniLogoUrl('Sunway University')).toMatch(/logos\/my-sunway\.png$/);
    expect(uniLogoUrl('University of Nottingham')).toMatch(/logos\/my-nottingham\.png$/);
    expect(uniLogoUrl('University of Bristol')).toBeNull();
    expect(uniLogoUrl(null)).toBeNull();
  });
});
