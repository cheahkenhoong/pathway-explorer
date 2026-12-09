import { useMemo } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { validNextSteps } from '../../graph/traversal';
import { shortQualificationName } from '../../graph/qualificationLabel';
import { browseByField, browseLevels, browseUniversities, isViaLevel } from '../../graph/browse';
import { rootKindOf } from '../../graph/recommendCandidates';
import { stageReach } from '../../graph/stageReach';
import type { BrowseLevel, BrowseProgramme, FieldArea, UniSort } from '../../graph/browse';
import { COURSE_LEVEL_LABEL } from '../../graph/programmeSearch';
import type { Dest } from '../../engines/recommendTypes';
import { TopListShell } from './TopListShell';
import { useUniOffers } from './useUniOffers';
import { PathwayLogo } from './PathwayCard';
import { useStartInstitution } from './startInstitution';

const DESTS: Dest[] = ['MY', 'UK', 'AU'];
const COUNTRY: Record<Dest, string> = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' };
const FLAG: Record<Dest, string> = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' };
const LEVEL_LABEL: Record<BrowseLevel, string> = { ...COURSE_LEVEL_LABEL, preu: 'Pre-U', degree: 'Degree', 'preu-degree': 'Pre-U → Degree', 'foundation-degree': 'Foundation → Degree', 'diploma-degree': 'Diploma → Degree' };

/** What the student has narrowed Pick and Choose to; held by the pathways box so Back returns to the same view. */
export interface BrowseState {
  level: BrowseLevel;
  /** Under Pre-U → Degree: the one Pre-U programme chosen (a graph node id such as 'a_level'), or null for any. */
  preu: string | null;
  dest: Dest;
  uniQuery: string;
  uniSort: UniSort;
}

export const INITIAL_BROWSE_STATE: BrowseState = { level: 'degree', preu: null, dest: 'MY', uniQuery: '', uniSort: 'qs' };

interface ShellProps {
  onBack: () => void;
  onClose: () => void;
}

export function StartLine({ index, rootGraphNodeId, onChangeStart }: { index: GraphIndex; rootGraphNodeId: string; onChangeStart?: () => void }) {
  return (
    <p className="field-search__start">
      Starting from <strong>{shortQualificationName(rootGraphNodeId, index.graph.nodes[rootGraphNodeId])}</strong>
      {onChangeStart && (
        <>
          {' · '}
          <button type="button" className="recommend-link field-search__change" onClick={onChangeStart}>
            Change
          </button>
        </>
      )}
    </p>
  );
}

/** The two tracks. */
export function PickTrackScreen({ onBack, onClose, onTrack }: ShellProps & { onTrack: (track: 'field' | 'uni') => void }) {
  return (
    <TopListShell title="Pick and Choose" onBack={onBack} onClose={onClose}>
      <h3 className="field-steps__heading">How do you want to choose?</h3>
      <div className="field-options">
        <button type="button" className="field-option" onClick={() => onTrack('field')}>
          <span className="field-option__main">
            <span className="field-option__title">📚 By field of study</span>
            <span className="field-option__blurb">Browse every field and level, then see the ways to get there.</span>
          </span>
        </button>
        <button type="button" className="field-option" onClick={() => onTrack('uni')}>
          <span className="field-option__main">
            <span className="field-option__title">🏛️ By university</span>
            <span className="field-option__blurb">Browse universities by country, then narrow by field.</span>
          </span>
        </button>
      </div>
    </TopListShell>
  );
}

interface BrowseProps extends ShellProps {
  index: GraphIndex;
  rootGraphNodeId: string;
  state: BrowseState;
  onState: (next: Partial<BrowseState>) => void;
  onChangeStart?: () => void;
}

/** Every field of study at the chosen level (and the programmes at that level that belong to no one field). */
export function BrowseFieldScreen({ index, rootGraphNodeId, state, onState, onBack, onClose, onChangeStart, onPickField, onPickProgramme }: BrowseProps & { onPickField: (fieldId: string, level: BrowseLevel) => void; onPickProgramme: (nodeIds: string) => void }) {
  const options = useMemo(() => validNextSteps(index, rootGraphNodeId).filter((s) => s.node.type !== 'institution'), [index, rootGraphNodeId]);
  const reach = useMemo(() => stageReach(index, rootGraphNodeId), [index, rootGraphNodeId]);
  const levels = useMemo(() => browseLevels(options, reach.canDegree, rootKindOf(rootGraphNodeId) === 'secondary'), [options, reach, rootGraphNodeId]);
  const level = levels.includes(state.level) ? state.level : (levels[0] ?? 'degree');
  const preuProgrammes = useMemo(() => browseByField(index, options, 'preu').programmes, [index, options]);
  const preu = level === 'preu-degree' && preuProgrammes.some((p) => p.ids[0] === state.preu) ? state.preu : null;
  const { programmes, countries, areas } = useMemo(() => browseByField(index, options, level, reach.fields, preu), [index, options, level, reach, preu]);
  return (
    <TopListShell title="Choose by field of study" onBack={onBack} onClose={onClose}>
      <StartLine index={index} rootGraphNodeId={rootGraphNodeId} onChangeStart={onChangeStart} />
      <LevelChips levels={levels} level={level} onLevel={(l) => onState({ level: l })} />
      {level === 'preu-degree' && <PreuChips programmes={preuProgrammes} value={preu} onChange={(id) => onState({ preu: id })} />}
      {level !== 'degree' && !isViaLevel(level) && (
        <p className="browse-countries">
          Offered in{' '}
          {countries.map((c) => (
            <span key={c}>
              {FLAG[c]} {COUNTRY[c]}
            </span>
          ))}
        </p>
      )}
      <FieldChips level={level} programmes={programmes} areas={areas} onPickField={(fieldId) => onPickField(fieldId, level)} onPickProgramme={onPickProgramme} />
    </TopListShell>
  );
}

/** The level chips at the top of every "choose" screen (by field, by university, one university). */
export function LevelChips({ levels, level, onLevel }: { levels: BrowseLevel[]; level: BrowseLevel; onLevel: (l: BrowseLevel) => void }) {
  if (levels.length === 0) return null;
  return (
    <div className="start-chips level-chips" role="group" aria-label="Level">
      {levels.map((l) => (
        <button key={l} type="button" className="start-chip" aria-pressed={level === l} onClick={() => onLevel(l)}>
          {LEVEL_LABEL[l]}
        </button>
      ))}
    </div>
  );
}

/** Under Pre-U → Degree: which Pre-U programme (A-Level → Degree, AUSMAT → Degree…), or any of them. */
export function PreuChips({ programmes, value, onChange }: { programmes: BrowseProgramme[]; value: string | null; onChange: (nodeId: string | null) => void }) {
  if (programmes.length === 0) return null;
  return (
    <div className="start-chips level-chips level-chips--sub" role="group" aria-label="Pre-U programme">
      <button type="button" className="start-chip" aria-pressed={value === null} onClick={() => onChange(null)}>
        Any Pre-U
      </button>
      {programmes.map((p) => (
        <button key={p.name} type="button" className="start-chip" aria-pressed={value === p.ids[0]} onClick={() => onChange(p.ids[0])}>
          {p.name} → Degree
        </button>
      ))}
    </div>
  );
}

/** The programmes and the fields (by area) at a level, as chips: the same on "by field" and on one university's screen. */
export function FieldChips({ level, programmes, areas, mark, onPickField, onPickProgramme }: { level: BrowseLevel; programmes: BrowseProgramme[]; areas: FieldArea[]; mark?: (fieldId: string) => string; onPickField: (fieldId: string) => void; onPickProgramme: (nodeIds: string) => void }) {
  return (
    <section className="field-steps">
      {programmes.length > 0 && (
        <div className="uni-fields__area">
          <h4 className="uni-fields__area-name">{LEVEL_LABEL[level]} programmes</h4>
          <div className="uni-fields__chips">
            {programmes.map((p) => (
              <button key={p.name} type="button" className="uni-fields__chip" onClick={() => onPickProgramme(p.ids.join('+'))}>
                {p.name} <span aria-label={p.countries.map((c) => COUNTRY[c]).join(', ')}>{p.countries.map((c) => FLAG[c]).join('')}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {areas.map((area) => (
        <div key={area.name} className="uni-fields__area">
          <h4 className="uni-fields__area-name">{area.name}</h4>
          <div className="uni-fields__chips">
            {area.fields.map((f) => (
              <button key={f.id} type="button" className="uni-fields__chip" onClick={() => onPickField(f.id)}>
                {f.name}
                {mark?.(f.id)}
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Every university and college in a country, narrowed by field or name. The level is chosen after picking one (UniFieldsScreen). */
export function BrowseUniScreen({ index, rootGraphNodeId, state, onState, onBack, onClose, onPickUni }: BrowseProps & { onPickUni: (uniId: string, fieldId: string | null) => void }) {
  const { all } = useUniOffers(index, rootGraphNodeId);
  const countries = DESTS.filter((d) => all.some((u) => u.dest === d));
  const dest = countries.includes(state.dest) ? state.dest : (countries[0] ?? 'MY');
  const startInstId = useStartInstitution();
  const list = useMemo(() => {
    const found = browseUniversities(all, dest, null, state.uniQuery, state.uniSort);
    // The university the student already studies at comes first.
    return startInstId ? [...found.filter((u) => u.id === startInstId), ...found.filter((u) => u.id !== startInstId)] : found;
  }, [all, dest, state.uniQuery, state.uniSort, startInstId]);
  return (
    <TopListShell title="Choose by university" onBack={onBack} onClose={onClose}>
      <div className="start-chips" role="group" aria-label="Country">
        {countries.map((d) => (
          <button key={d} type="button" className="start-chip" aria-pressed={dest === d} onClick={() => onState({ dest: d })}>
            {FLAG[d]} {COUNTRY[d]}
          </button>
        ))}
      </div>
      <div className="sort-seg" role="group" aria-label="Sort">
        <span className="sort-seg__label">↕ Sort</span>
        <span className="sort-seg__options">
          <button type="button" className="sort-seg__btn" aria-pressed={state.uniSort === 'qs'} onClick={() => onState({ uniSort: 'qs' })}>
            QS ranking
          </button>
          <button type="button" className="sort-seg__btn" aria-pressed={state.uniSort === 'name'} onClick={() => onState({ uniSort: 'name' })}>
            A to Z
          </button>
        </span>
      </div>
      <label className="browse-search">
        <span className="browse-search__icon" aria-hidden="true">
          🔍
        </span>
        <input type="search" className="browse-search__input" placeholder="Search a university by name" aria-label="Search universities by name" value={state.uniQuery} onChange={(e) => onState({ uniQuery: e.target.value })} />
      </label>
      <p className="browse-count">
        {list.length} {list.length === 1 ? 'university' : 'universities'}
      </p>
      <div className="browse-unis">
        {list.length === 0 && <p className="add-next-step__empty">No university matches. Try another name or field.</p>}
        {list.map((u) => (
          <button key={u.id} type="button" className="browse-uni" onClick={() => onPickUni(u.id, null)}>
            <PathwayLogo name={u.name} size="md" />
            <span className="browse-uni__main">
              <strong>
                {u.name}
                {u.id === startInstId && <span className="route-opt__tag">Your university</span>}
              </strong>
              <small>
                {u.qsWorld ? `QS #${u.qsWorld}` : 'Not ranked'}
                {u.fieldIds.length > 0 && ` · ${u.fieldIds.length} ${u.fieldIds.length === 1 ? 'field' : 'fields'}`}
              </small>
            </span>
            <span className="browse-uni__chevron" aria-hidden="true">
              ›
            </span>
          </button>
        ))}
      </div>
    </TopListShell>
  );
}
