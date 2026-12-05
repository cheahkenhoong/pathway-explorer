import type { GraphIndex } from './traversal';
import { FIELD_CATALOG } from './fieldCatalog';
import { degreeProvidersFor } from './recommendCandidates';
import type { SearchableField } from './fieldSearch';
import type { Dest } from '../engines/recommendTypes';
import { DESTS } from '../engines/recommendTypes';
import { FOS_GROUPS } from '../data/recommendPlaceholders';
import { FIELD_SEARCH_ALIASES } from '../data/fieldSearchAliases';

export interface SearchableFieldInfo extends SearchableField {
  /** The countries with at least one university teaching this field as a degree. */
  offeredIn: Dest[];
}

const GROUP_NAME_BY_FIELD = new Map(FOS_GROUPS.flatMap((g) => g.fieldIds.map((id) => [id, g.name] as const)));

/** The fields a student can search for: every field some country teaches (ACCA, with no routes, is left out), with its area, aliases and where it is offered. */
export function searchableFieldsFor(index: GraphIndex): SearchableFieldInfo[] {
  const out: SearchableFieldInfo[] = [];
  for (const f of FIELD_CATALOG) {
    const offeredIn = DESTS.filter((d) => degreeProvidersFor(index, d, f.id).length > 0);
    if (offeredIn.length === 0) continue;
    out.push({ id: f.id, name: f.name, groupName: GROUP_NAME_BY_FIELD.get(f.id) ?? '', aliases: FIELD_SEARCH_ALIASES[f.id] ?? [], offeredIn });
  }
  return out;
}
