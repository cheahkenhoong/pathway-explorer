import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { searchUniversities, searchableUniversitiesFor } from './universitySearch';
import { UNIVERSITY_SEARCH_ALIASES } from '../data/universitySearchAliases';

const index = buildIndex(graph);
const unis = searchableUniversitiesFor(index);
const top = (q: string) => searchUniversities(q, unis).map((m) => m.uniId);

describe('university search', () => {
  it('lists every university and college once, with the degree fields it teaches', () => {
    expect(unis.length).toBeGreaterThan(100);
    expect(new Set(unis.map((u) => u.id)).size).toBe(unis.length);
    // A college with no degree of its own is still there to be found.
    expect(top('mckl')[0]).toBe('inst-mckl');
    expect(unis.find((u) => u.id === 'inst-mckl')?.fieldIds).toEqual([]);
    expect(unis.find((u) => u.id === 'au-inst-monash-university')?.fieldIds).toContain('compsci');
  });

  it('only aliases real universities', () => {
    const ids = new Set(unis.map((u) => u.id));
    for (const id of Object.keys(UNIVERSITY_SEARCH_ALIASES)) expect(ids.has(id), id).toBe(true);
  });

  it('finds a university by name, by initials and by a short name', () => {
    expect(top('monash')).toEqual(expect.arrayContaining(['au-inst-monash-university', 'inst-monash']));
    expect(top('imperial')[0]).toBe('uk-inst-imperial-college-london');
    expect(top('UCL')[0]).toBe('uk-inst-university-college-london');
    expect(top('lse')[0]).toBe('uk-inst-london-school-of-economics');
    expect(top('kcl')[0]).toBe('uk-inst-king-s-college-london');
    expect(top('unimelb')[0]).toBe('au-inst-university-of-melbourne');
    expect(top('sunway')).toContain('inst-sunway');
    expect(top('um')).toContain('inst-um');
  });

  it('keeps the same name in two countries as two results', () => {
    const monash = searchUniversities('monash', unis);
    expect(monash.map((m) => m.dest).sort()).toEqual(['AU', 'MY']);
  });

  it('says what matched when it was not the name, and ignores a one-letter query', () => {
    expect(searchUniversities('kcl', unis)[0].matchedOn).toBe('kcl');
    expect(searchUniversities('imperial', unis)[0].matchedOn).toBeNull();
    expect(searchUniversities('m', unis)).toEqual([]);
  });

  it('does not treat a field word as a university', () => {
    expect(top('coding')).toEqual([]);
  });
});
