import { describe, expect, it } from 'vitest';
import myUnis from '../pathway-data/universities.json';
import ukUnis from '../pathway-data/uk/universities.json';
import auUnis from '../pathway-data/au/universities.json';
import { FIELD_CATALOG } from '../graph/fieldCatalog';
import {
  CITY_COORDS,
  FOS_GROUPS,
  HOME_CITY_OPTIONS,
  MY_STATES,
  PUBLIC_UNI_CAMPUSES,
  campusTypeFor,
  intakeMonthsFor,
  onCampusHousingFor,
  subjectQsFor,
} from './recommendPlaceholders';

type Campus = { city: string; state: string };
type Uni = { id?: string; name: string; sector?: string; campuses?: Campus[] };

const keyOf = (c: Campus) => `${c.city}|${c.state}`;

describe('CITY_COORDS', () => {
  it('covers every campus city in the three university lists and the public-uni additions', () => {
    const needed = new Set<string>();
    for (const list of [myUnis, ukUnis, auUnis] as Uni[][]) {
      for (const u of list) for (const c of u.campuses ?? []) needed.add(keyOf(c));
    }
    for (const campuses of Object.values(PUBLIC_UNI_CAMPUSES)) for (const c of campuses) needed.add(keyOf(c));
    const missing = [...needed].filter((k) => !CITY_COORDS[k]);
    expect(missing, `missing coords: ${missing.join('; ')}`).toEqual([]);
  });

  it('keeps coordinates in plausible ranges', () => {
    for (const [k, c] of Object.entries(CITY_COORDS)) {
      expect(Math.abs(c.lat), k).toBeLessThanOrEqual(90);
      expect(Math.abs(c.lng), k).toBeLessThanOrEqual(180);
    }
  });

  it('PUBLIC_UNI_CAMPUSES covers exactly the 5 public universities with no campuses', () => {
    const empty = (myUnis as Uni[]).filter((u) => !u.campuses?.length).map((u) => u.id);
    expect(Object.keys(PUBLIC_UNI_CAMPUSES).sort()).toEqual([...empty].sort());
    expect(empty).toHaveLength(5);
  });
});

describe('HOME_CITY_OPTIONS / MY_STATES', () => {
  it('every home option has coordinates and a known state', () => {
    expect(HOME_CITY_OPTIONS.length).toBeGreaterThanOrEqual(60);
    for (const o of HOME_CITY_OPTIONS) {
      expect(CITY_COORDS[keyOf(o)], keyOf(o)).toBeDefined();
      expect(MY_STATES, keyOf(o)).toContain(o.state);
    }
  });

  it('covers every state and is sorted by state then city', () => {
    expect(new Set(HOME_CITY_OPTIONS.map((o) => o.state))).toEqual(new Set(MY_STATES));
    const sorted = [...HOME_CITY_OPTIONS].sort((a, b) => a.state.localeCompare(b.state) || a.city.localeCompare(b.city));
    expect(HOME_CITY_OPTIONS).toEqual(sorted);
  });

  it('has 16 unique states, including every state used by MY campuses', () => {
    expect(MY_STATES).toHaveLength(16);
    expect(new Set(MY_STATES).size).toBe(16);
    for (const u of myUnis as Uni[]) for (const c of u.campuses ?? []) expect(MY_STATES).toContain(c.state);
  });
});

describe('FOS_GROUPS', () => {
  it('covers all field ids exactly once with no unknown ids', () => {
    const all = FOS_GROUPS.flatMap((g) => g.fieldIds);
    // Every field in any country: the Malaysian list plus the fields only the UK and Australia teach.
    const known = new Set(FIELD_CATALOG.map((f) => f.id));
    expect(all.filter((id) => !known.has(id))).toEqual([]);
    expect([...known].filter((id) => !all.includes(id))).toEqual([]);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(49);
  });

  it('has unique group ids and non-empty groups', () => {
    expect(new Set(FOS_GROUPS.map((g) => g.id)).size).toBe(FOS_GROUPS.length);
    for (const g of FOS_GROUPS) expect(g.fieldIds.length).toBeGreaterThan(0);
  });
});

describe('campusTypeFor / onCampusHousingFor / intakeMonthsFor / subjectQsFor', () => {
  it('classifies well-known campuses', () => {
    expect(campusTypeFor('MY', 'utar', 'Kampar')).toBe('outOfTown');
    expect(campusTypeFor('MY', 'utp', 'Seri Iskandar')).toBe('outOfTown');
    expect(campusTypeFor('MY', 'nottingham', 'Semenyih')).toBe('outOfTown');
    expect(campusTypeFor('MY', 'monash', 'Bandar Sunway')).toBe('city');
    expect(campusTypeFor('MY', 'um', 'Kuala Lumpur')).toBe('city');
    expect(campusTypeFor('UK', 'University of Oxford', 'Oxford')).toBe('city');
    expect(campusTypeFor('AU', 'University of Melbourne', 'Melbourne')).toBe('city');
    expect(campusTypeFor('AU', 'University of New England (UNE)', 'Armidale')).toBe('outOfTown');
  });

  it('is deterministic and yields valid values for every university', () => {
    const rows: [Parameters<typeof campusTypeFor>[0], string, string, 'public' | 'private' | null, Campus[]][] = [
      ...(myUnis as Uni[]).map((u) => {
        const campuses = u.campuses?.length ? u.campuses : (PUBLIC_UNI_CAMPUSES[u.id!] ?? []);
        return ['MY', u.id!, u.name, u.sector === 'Public' ? ('public' as const) : ('private' as const), campuses] as [
          'MY', string, string, 'public' | 'private' | null, Campus[],
        ];
      }),
      ...(ukUnis as Uni[]).map((u) => ['UK', u.name, u.name, null, u.campuses ?? []] as ['UK', string, string, null, Campus[]]),
      ...(auUnis as Uni[]).map(
        (u) => ['AU', u.name, u.name, u.sector === 'Public' ? 'public' : 'private', u.campuses ?? []] as ['AU', string, string, 'public' | 'private', Campus[]],
      ),
    ];
    for (const [dest, key, , sector, campuses] of rows) {
      const months = intakeMonthsFor(dest, key, sector);
      expect(months).toEqual(intakeMonthsFor(dest, key, sector));
      expect(months.length).toBeGreaterThan(0);
      for (const m of months) {
        expect(Number.isInteger(m)).toBe(true);
        expect(m).toBeGreaterThanOrEqual(1);
        expect(m).toBeLessThanOrEqual(12);
      }
      expect(typeof onCampusHousingFor(dest, key)).toBe('boolean');
      for (const c of campuses) {
        const t = campusTypeFor(dest, key, c.city);
        expect(['city', 'outOfTown']).toContain(t);
        expect(campusTypeFor(dest, key, c.city)).toBe(t);
      }
    }
  });

  it('applies the documented intake rules', () => {
    expect(intakeMonthsFor('MY', 'um', 'public')).toEqual([9]);
    expect(intakeMonthsFor('AU', 'University of Sydney', 'public')).toEqual([2, 7]);
    expect(intakeMonthsFor('UK', 'University of Oxford', null).every((m) => m === 1 || m === 9)).toBe(true);
  });

  it('does not let callers mutate the shared intake overrides', () => {
    intakeMonthsFor('MY', 'monash', 'private').push(99);
    expect(intakeMonthsFor('MY', 'monash', 'private')).toEqual([2, 7]);
  });

  it('subjectQsFor wraps the simulated rankings and returns {} when absent', () => {
    expect(subjectQsFor('MY', 'apu').accounting).toBe(229);
    expect(subjectQsFor('MY', 'no-such-uni')).toEqual({});
    expect(subjectQsFor('UK', 'No Such University')).toEqual({});
  });
});
