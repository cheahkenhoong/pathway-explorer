import { useMemo } from 'react';
import type { GraphIndex, StepOption } from '../../graph/traversal';
import { isFieldSearch, searchFields } from '../../graph/fieldSearch';
import { searchableFieldsFor } from '../../graph/searchableFields';
import type { StageReach } from '../../graph/stageReach';
import { searchUniversities, searchableUniversitiesFor } from '../../graph/universitySearch';
import { COURSE_LEVEL_LABEL, searchProgrammes } from '../../graph/programmeSearch';
import type { Dest } from '../../engines/recommendTypes';
import type { RecommendTarget } from '../recommend/recommendMenu';
import { UniLogo } from '../media/UniLogo';

const DEST_TAG: Record<Dest, string> = { MY: 'Malaysia', UK: 'UK', AU: 'Australia' };
const FLAG: Record<Dest, string> = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' };

/**
 * "Find your path by field or university": one search box at the top of Add next stage that recognises all three. Typing lists matching fields of study
 * (by name, plain-word aliases such as "coding" or "doctor", or area) and matching universities (as the place you will graduate from, by
 * name, initials or short name), best group first. A field opens that field's routes; a university opens the fields it teaches, to narrow
 * down next.
 */
export function FieldSearchBox({ index, options, reach, query, onQueryChange, onPick }: { index: GraphIndex; options: StepOption[]; reach: StageReach; query: string; onQueryChange: (q: string) => void; onPick: (target: RecommendTarget) => void }) {
  const fields = useMemo(() => searchableFieldsFor(index).filter((f) => reach.canDegree && (!reach.fields || reach.fields.has(f.id))), [index, reach]);
  const universities = useMemo(
    () =>
      searchableUniversitiesFor(index)
        .filter((u) => !reach.unis || reach.unis.has(u.id))
        .map((u) => (reach.fields ? { ...u, fieldIds: reach.canDegree ? u.fieldIds.filter((f) => reach.fields!.has(f)) : [] } : u)),
    [index, reach],
  );
  const fieldMatches = useMemo(() => searchFields(query, fields, 6), [query, fields]);
  const uniMatches = useMemo(() => searchUniversities(query, universities), [query, universities]);
  const courseMatches = useMemo(() => searchProgrammes(query, index, options), [query, index, options]);
  const offered = useMemo(() => new Map(fields.map((f) => [f.id, f.offeredIn])), [fields]);
  const searching = isFieldSearch(query);
  const none = fieldMatches.length === 0 && uniMatches.length === 0 && courseMatches.length === 0;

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
      <div className="field-search__group">Universities & colleges</div>
      {uniMatches.map((m) => (
        <button key={m.uniId} type="button" role="option" aria-selected={false} className="field-search__item field-search__item--uni" onClick={() => onPick({ uniId: m.uniId })}>
          <UniLogo name={m.name} size="sm" reserveSpace />
          <span className="field-search__item-main">
            <span className="field-search__item-name">{m.name}</span>
            <span className="field-search__item-sub">
              {m.matchedOn ? `matches “${m.matchedOn}” · ` : ''}
              {m.fieldCount > 0 ? `${m.fieldCount} ${m.fieldCount === 1 ? 'field' : 'fields'}` : reach.fields ? 'See courses' : 'College: Pre-U, Foundation, Diploma'}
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

  const courseGroup = courseMatches.length > 0 && (
    <div key="courses" role="group" aria-label="Courses">
      <div className="field-search__group">Pre-U, Diploma & other courses</div>
      {courseMatches.map((m) => (
        <button key={m.nodeId} type="button" role="option" aria-selected={false} className="field-search__item" onClick={() => onPick({ programmeId: m.nodeId })}>
          <span className="field-search__item-main">
            <span className="field-search__item-name">{m.name}</span>
            <span className="field-search__item-sub">
              {m.matchedOn ? `matches “${m.matchedOn}” · ` : ''}
              {COURSE_LEVEL_LABEL[m.level]}
              {m.providers > 0 ? ` · ${m.providers} ${m.providers === 1 ? 'college' : 'colleges'}` : ''}
            </span>
          </span>
          <span className="field-search__tags">
            <span className="field-search__tag">
              {FLAG[m.country]} {DEST_TAG[m.country]}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
  // Whichever kind matches best comes first (courses, then fields, then universities when they tie).
  const groups = [
    { node: courseGroup, score: courseMatches[0]?.score ?? 0 },
    { node: fieldGroup, score: fieldMatches[0]?.score ?? 0 },
    { node: uniGroup, score: uniMatches[0]?.score ?? 0 },
  ].sort((a, b) => b.score - a.score);

  return (
    <div className="field-search">
      <div className="field-search__head">
        <span className="field-search__title">Find your path by field or university</span>
      </div>
      <div className="field-search__input-wrap">
        <svg className="field-search__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
        <input
          type="text"
          className="add-next-step__filter field-search__input"
          placeholder="e.g. coding, A-Level, Monash…"
          aria-label="Search a field of study, a university or a course"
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
          {groups.map((g) => g.node)}
        </div>
      )}
    </div>
  );
}
