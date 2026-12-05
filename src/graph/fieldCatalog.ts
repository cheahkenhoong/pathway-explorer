import { fields } from './pathwayData';
import { ukFields } from './ukPathwayData';
import { auFields } from './auPathwayData';

export interface CatalogField {
  id: string;
  name: string;
}

/**
 * Every field of study in the app, whichever country teaches it: the Malaysian list first, then any field only the UK or Australia
 * has (a field keeps the name of the first list that has it). Search and the field results screen work from this, so a field that
 * is offered only overseas is found like any other.
 */
export const FIELD_CATALOG: CatalogField[] = (() => {
  const seen = new Map<string, CatalogField>();
  for (const list of [fields, ukFields, auFields]) {
    for (const f of list) if (!seen.has(f.id)) seen.set(f.id, { id: f.id, name: f.name });
  }
  return [...seen.values()];
})();

const NAME_BY_ID = new Map(FIELD_CATALOG.map((f) => [f.id, f.name]));

/** A field's display name (its id when unknown). */
export const fieldNameFor = (id: string): string => NAME_BY_ID.get(id) ?? id;
