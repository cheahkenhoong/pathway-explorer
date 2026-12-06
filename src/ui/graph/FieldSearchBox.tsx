import { useMemo } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { isFieldSearch, searchFields } from '../../graph/fieldSearch';
import { searchableFieldsFor } from '../../graph/searchableFields';
import { searchUniversities, searchableUniversitiesFor } from '../../graph/universitySearch';
import type { Dest } from '../../engines/recommendTypes';
import type { RecommendTarget } from '../recommend/recommendMenu';
import { UniLogo } from '../media/UniLogo';

const DEST_TAG: Record<Dest, string> = { MY: 'Malaysia', UK: 'UK', AU: 'Australia' };
const FLAG: Record<Dest, string> = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' };

/**
 * "Find your field or university": one search box at the top of Add next stage that recognises both. Typing lists matching fields of study
 * (by name, plain-word aliases such as "coding" or "doctor", or area) and matching universities (as the place you will graduate from, by
 * name, initials or short name), best group first. A field opens that field's routes; a university opens the fields it teaches, to narrow
 * down next.
 */
export function FieldSearchBox({ index, query, onQueryChange, onPick }: { index: GraphIndex; query: string; onQueryChange: (q: string) => void; onPick: (target: RecommendTarget) => void }) {
  const fields = useMemo(() => searchableFieldsFor(index), [index]);
  const universities = useMemo(() => searchableUniversitiesFor(index), [index]);
  const fieldMatches = useMemo(() => searchFields(query, fields, 6), [query, fields]);
  const uniMatches = useMemo(() => searchUniversities(query, universities), [query, universities]);
  const offered = useMemo(() => new Map(fields.map((f) => [f.id, f.offeredIn])), [fields]);
  const searching = isFieldSearch(query);
  const none = fieldMatches.length === 0 && uniMatches.length === 0;
  // Whichever kind matches best comes first.
  const uniFirst = uniMatches.length > 0 && (fieldMatches.length === 0 || uniMatches[0].score > fieldMatches[0].score);

  const fieldGroup = fieldMatches.length > 0 && (
    <div key="fields" role="group" aria-label="Fields of study">
      <div className="field-search__group">Fields of study</div>
      {fieldMatches.map((m) => (
        <button key={m.fieldId} type="button" role="option" aria-selected={false} className="field-search__item" onClick={() => onPick({ fieldId: m.fieldId })}>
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
  );
  const uniGroup = uniMatches.length > 0 && (
    <div key="unis" role="group" aria-label="Universities">
      <div className="field-search__group">Universities</div>
      {uniMatches.map((m) => (
        <button key={m.uniId} type="button" role="option" aria-selected={false} className="field-search__item field-search__item--uni" onClick={() => onPick({ uniId: m.uniId })}>
          <UniLogo name={m.name} size="sm" reserveSpace />
          <span className="field-search__item-main">
            <span className="field-search__item-name">{m.name}</span>
            <span className="field-search__item-sub">
              {m.matchedOn ? `matches “${m.matchedOn}” · ` : ''}
              {m.fieldCount} {m.fieldCount === 1 ? 'field' : 'fields'}
            </span>
          </span>
          <span className="field-search__tags">
            <span className="field-search__tag">
              {FLAG[m.dest]} {DEST_TAG[m.dest]}
            </span>
          </span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="field-search">
      <div className="field-search__head">
        <span className="field-search__title">Find your field or university</span>
      </div>
      <div className="field-search__input-wrap">
        <svg className="field-search__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
        <input
          type="text"
          className="add-next-step__filter field-search__input"
          placeholder="e.g. coding, doctor, Monash…"
          aria-label="Search a field of study or a university"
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
        <div className="field-search__list" role="listbox" aria-label="Matching fields and universities">
          {none && <p className="add-next-step__empty">No match. Try a broader word, like “science” or “business”, or a university's short name.</p>}
          {uniFirst ? [uniGroup, fieldGroup] : [fieldGroup, uniGroup]}
        </div>
      )}
    </div>
  );
}
