import { useMemo } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { isFieldSearch, searchFields } from '../../graph/fieldSearch';
import { searchableFieldsFor } from '../../graph/searchableFields';
import type { Dest } from '../../engines/recommendTypes';

const DEST_TAG: Record<Dest, string> = { MY: 'Malaysia', UK: 'UK', AU: 'Australia' };

/**
 * "What do you want to study?": a search box for fields of study at the top of Add next stage. Typing lists matching fields (by name,
 * plain-word aliases such as "coding" or "doctor", or area), each with the countries that teach it; picking one opens that field's routes.
 */
export function FieldSearchBox({ index, query, onQueryChange, onPick }: { index: GraphIndex; query: string; onQueryChange: (q: string) => void; onPick: (fieldId: string) => void }) {
  const fields = useMemo(() => searchableFieldsFor(index), [index]);
  const matches = useMemo(() => searchFields(query, fields), [query, fields]);
  const offered = useMemo(() => new Map(fields.map((f) => [f.id, f.offeredIn])), [fields]);
  const searching = isFieldSearch(query);
  return (
    <div className="field-search">
      <div className="field-search__head">
        <span className="field-search__title">Find your field of study</span>
      </div>
      <div className="field-search__input-wrap">
        <svg className="field-search__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
        <input
          type="text"
          className="add-next-step__filter field-search__input"
          placeholder="e.g. coding, doctor, zoology…"
          aria-label="Search a field of study"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
        />
        {query !== '' && (
          <button type="button" className="institution-controls__search-clear" aria-label="Clear search" onClick={() => onQueryChange('')}>
            ×
          </button>
        )}
      </div>
      {searching && (
        <div className="field-search__list" role="listbox" aria-label="Matching fields">
          {matches.length === 0 && <p className="add-next-step__empty">No matching field. Try a broader word, like “science” or “business”.</p>}
          {matches.map((m) => (
            <button key={m.fieldId} type="button" role="option" aria-selected={false} className="field-search__item" onClick={() => onPick(m.fieldId)}>
              <span className="field-search__item-main">
                <span className="field-search__item-name">{m.name}</span>
                <span className="field-search__item-sub">{m.matchedOn ? `matches “${m.matchedOn}”` : m.groupName}</span>
              </span>
              <span className="field-search__tags">
                {(offered.get(m.fieldId) ?? []).map((d) => (
                  <span key={d} className="field-search__tag">
                    {DEST_TAG[d]}
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
