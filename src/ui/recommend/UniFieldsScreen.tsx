import { useMemo, useState } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { shortQualificationName } from '../../graph/qualificationLabel';
import { FIELD_CATALOG } from '../../graph/fieldCatalog';
import { searchFields } from '../../graph/fieldSearch';
import { searchableUniversitiesFor } from '../../graph/universitySearch';
import { FOS_GROUPS } from '../../data/recommendPlaceholders';
import { FIELD_SEARCH_ALIASES } from '../../data/fieldSearchAliases';
import { UniLogo } from '../media/UniLogo';
import { TopListShell } from './TopListShell';

const GROUP_NAME_BY_FIELD = new Map(FOS_GROUPS.flatMap((g) => g.fieldIds.map((id) => [id, g.name] as const)));
const FLAG = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' } as const;
const COUNTRY = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' } as const;

interface Props {
  /** The university the student searched for (a graph institution id): the place they want to graduate from. */
  uniId: string;
  index: GraphIndex;
  rootGraphNodeId: string;
  onBack: () => void;
  onClose: () => void;
  /** A field was chosen: the box goes on to the routes to this university for that field. */
  onPickField: (fieldId: string) => void;
  onChangeStart?: () => void;
}

/**
 * The step between searching a university and seeing routes: a university alone is not a pathway (the route depends on the field), so the
 * student picks one of the fields it teaches. Stepping-stone colleges are not asked about: they come with the field's routes.
 */
export function UniFieldsScreen({ uniId, index, rootGraphNodeId, onBack, onClose, onPickField, onChangeStart }: Props) {
  const [query, setQuery] = useState('');
  const uni = useMemo(() => searchableUniversitiesFor(index).find((u) => u.id === uniId) ?? null, [index, uniId]);
  const startName = shortQualificationName(rootGraphNodeId, index.graph.nodes[rootGraphNodeId]);
  const fields = useMemo(
    () =>
      (uni?.fieldIds ?? []).map((id) => ({
        id,
        name: FIELD_CATALOG.find((f) => f.id === id)?.name ?? id,
        groupName: GROUP_NAME_BY_FIELD.get(id) ?? '',
        aliases: FIELD_SEARCH_ALIASES[id] ?? [],
      })),
    [uni],
  );
  const shown = useMemo(() => {
    if (query.trim().length < 2) return fields;
    const hit = new Set(searchFields(query, fields, fields.length).map((m) => m.fieldId));
    return fields.filter((f) => hit.has(f.id));
  }, [fields, query]);
  // Grouped by area, in the area order used everywhere else.
  const areas = useMemo(
    () =>
      FOS_GROUPS.map((g) => ({ name: g.name, items: shown.filter((f) => g.fieldIds.includes(f.id)) })).filter((g) => g.items.length > 0),
    [shown],
  );

  return (
    <TopListShell title={uni ? `Study at ${uni.name}` : 'Choose a field'} onBack={onBack} onClose={onClose}>
      <p className="field-search__start">
        Routes from <strong>{startName}</strong>
        {onChangeStart && (
          <>
            {' · '}
            <button type="button" className="recommend-link field-search__change" onClick={onChangeStart}>
              Change
            </button>
          </>
        )}
      </p>
      {!uni ? (
        <p className="recommend-note recommend-note--warn">This university isn't available. Go back and search again.</p>
      ) : (
        <section className="field-steps">
          <div className="uni-fields__who">
            <UniLogo name={uni.name} size="md" reserveSpace />
            <span>
              <strong>{uni.name}</strong>
              <small>
                {FLAG[uni.dest]} {COUNTRY[uni.dest]} · {uni.fieldIds.length} {uni.fieldIds.length === 1 ? 'field' : 'fields'}
              </small>
            </span>
          </div>
          <h3 className="field-steps__heading">What do you want to study there?</h3>
          <p className="field-steps__hint">Pick a field of study. Next you will see the ways to get to {uni.name} for it.</p>
          {fields.length > 8 && (
            <input type="text" className="add-next-step__filter" placeholder="Search these fields…" aria-label={`Search fields at ${uni.name}`} value={query} onChange={(e) => setQuery(e.target.value)} />
          )}
          {areas.length === 0 && <p className="add-next-step__empty">No matching field at {uni.name}.</p>}
          {areas.map((g) => (
            <div key={g.name} className="uni-fields__area">
              <h4 className="uni-fields__area-name">{g.name}</h4>
              <div className="uni-fields__chips">
                {g.items.map((f) => (
                  <button key={f.id} type="button" className="uni-fields__chip" onClick={() => onPickField(f.id)}>
                    {f.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
    </TopListShell>
  );
}
