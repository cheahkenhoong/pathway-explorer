import { describe, expect, it } from 'vitest';
import { graph } from '../data/seed';
import { buildIndex } from './traversal';
import { FOS_GROUPS } from '../data/recommendPlaceholders';
import { FIELD_SEARCH_ALIASES } from '../data/fieldSearchAliases';
import { FIELD_CATALOG } from './fieldCatalog';
import { MAX_RESULTS, normalise, searchFields } from './fieldSearch';
import type { SearchableField } from './fieldSearch';
import { searchableFieldsFor } from './searchableFields';

const index = buildIndex(graph);
const fields: SearchableField[] = searchableFieldsFor(index);
const top = (q: string) => searchFields(q, fields).map((m) => m.fieldId);

describe('normalise', () => {
  it('lowercases, drops punctuation and accents, and reads & as "and"', () => {
    expect(normalise('  Early-Childhood  Ed. ')).toBe('early childhood ed');
    expect(normalise('Café & Bar')).toBe('cafe and bar');
  });
});

describe('searchFields', () => {
  it('finds a field by its name, best match first', () => {
    expect(top('computer science')[0]).toBe('compsci');
    expect(top('nursing')[0]).toBe('nursing');
  });

  it('finds a field by a plain-word alias and says which alias matched', () => {
    expect(top('coding')[0]).toBe('compsci');
    expect(top('doctor')[0]).toBe('medicine');
    expect(searchFields('doctor', fields)[0].matchedOn).toBe('doctor');
    expect(searchFields('medicine', fields)[0].matchedOn).toBeNull();
  });

  it('matches word beginnings across several typed words', () => {
    expect(top('comp sci')).toContain('compsci');
    expect(top('hotel')).toContain('hospitality');
  });

  it('lists every field of an area for the area name, behind a name match', () => {
    const ids = top('computing');
    expect(ids).toEqual(expect.arrayContaining(['compsci', 'cyber', 'ai', 'datasci']));
  });

  it('needs two characters, and finds nothing for nonsense', () => {
    expect(searchFields('c', fields)).toEqual([]);
    expect(searchFields('   ', fields)).toEqual([]);
    expect(searchFields('qzxwv', fields)).toEqual([]);
  });

  it('never returns more than the limit', () => {
    expect(searchFields('a', fields)).toHaveLength(0);
    expect(searchFields('ing', fields).length).toBeLessThanOrEqual(MAX_RESULTS);
  });
});

describe('overseas-only fields', () => {
  it('are found by name and by everyday words', () => {
    expect(top('zoology')[0]).toBe('zoology');
    expect(top('csi')[0]).toBe('forensic');
    expect(top('mining')[0]).toBe('mining_eng');
    expect(top('brain')[0]).toBe('neuroscience');
    expect(top('space')).toContain('astrophysics');
    expect(top('farming')[0]).toBe('agri_sci');
    expect(top('police')).toContain('criminology');
  });
  it('say they are not taught in Malaysia', () => {
    const byId = new Map(searchableFieldsFor(index).map((f) => [f.id, f.offeredIn]));
    expect(byId.get('zoology')).toEqual(['AU', 'UK']);
    expect(byId.get('mining_eng')).toEqual(['AU']);
    expect(byId.get('speech_path')).toEqual(['AU']);
    expect(byId.get('compsci')).toContain('MY');
  });
});

describe('searchableFieldsFor', () => {
  it('leaves out ACCA (no routes) and tags each field with the countries that teach it', () => {
    expect(fields.find((f) => f.id === 'acca')).toBeUndefined();
    const compsci = searchableFieldsFor(index).find((f) => f.id === 'compsci');
    expect(compsci?.offeredIn).toEqual(['MY', 'AU', 'UK']);
  });
});

describe('the hand-reviewed tables', () => {
  const ids = FIELD_CATALOG.map((f) => f.id);
  it('give every field an alias entry and every area membership', () => {
    expect(ids.filter((id) => !(id in FIELD_SEARCH_ALIASES))).toEqual([]);
    const grouped = FOS_GROUPS.flatMap((g) => g.fieldIds);
    expect(ids.filter((id) => !grouped.includes(id))).toEqual([]);
  });
  it('have no entry for a field that does not exist', () => {
    expect(Object.keys(FIELD_SEARCH_ALIASES).filter((id) => !ids.includes(id))).toEqual([]);
    expect(FOS_GROUPS.flatMap((g) => g.fieldIds).filter((id) => !ids.includes(id))).toEqual([]);
  });
  it('list each field in exactly one area', () => {
    const all = FOS_GROUPS.flatMap((g) => g.fieldIds);
    expect(new Set(all).size).toBe(all.length);
  });
});
