import { useMemo } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { shortQualificationName } from '../../graph/qualificationLabel';
import { uniAtLevel } from '../../graph/browse';
import type { BrowseLevel } from '../../graph/browse';
import { UniLogo } from '../media/UniLogo';
import { TopListShell } from './TopListShell';
import { FieldChips, LevelChips } from './PickChooseScreens';
import { useUniOffers } from './useUniOffers';

const FLAG = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' } as const;
const COUNTRY = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' } as const;

interface Props {
  /** The university or college (a graph institution id). */
  uniId: string;
  index: GraphIndex;
  rootGraphNodeId: string;
  /** The level on show, shared with "Choose by field" and the university list so it carries across them. */
  level: BrowseLevel;
  onLevel: (level: BrowseLevel) => void;
  onBack: () => void;
  onClose: () => void;
  onPickField: (fieldId: string, level: BrowseLevel) => void;
  onPickProgramme: (nodeIds: string) => void;
  onChangeStart?: () => void;
}

/**
 * What you can study at one university or college, laid out like "Choose by field": the level chips first, then the programmes and fields
 * of study at that level. Choosing one goes on to its pathways there.
 */
export function UniFieldsScreen({ uniId, index, rootGraphNodeId, level: wanted, onLevel, onBack, onClose, onPickField, onPickProgramme, onChangeStart }: Props) {
  const { all, offers } = useUniOffers(index, rootGraphNodeId);
  const uni = all.find((u) => u.id === uniId) ?? null;
  const offer = offers.get(uniId);
  const levels = offer?.levels ?? [];
  const level = levels.includes(wanted) ? wanted : (levels[0] ?? 'degree');
  const shown = useMemo(() => (offer ? uniAtLevel(offer, level) : { areas: [], programmes: [] }), [offer, level]);
  const startName = shortQualificationName(rootGraphNodeId, index.graph.nodes[rootGraphNodeId]);
  const name = uni?.name ?? index.graph.nodes[uniId]?.name ?? 'this university';

  return (
    <TopListShell title={`Study at ${name}`} onBack={onBack} onClose={onClose}>
      <p className="field-search__start">
        Starting from <strong>{startName}</strong>
        {onChangeStart && (
          <>
            {' · '}
            <button type="button" className="recommend-link field-search__change" onClick={onChangeStart}>
              Change
            </button>
          </>
        )}
      </p>
      {!uni || levels.length === 0 ? (
        <p className="recommend-note recommend-note--warn">
          {name} has no course that follows {startName}.
        </p>
      ) : (
        <>
          <div className="uni-fields__who">
            <UniLogo name={uni.name} size="md" reserveSpace />
            <span>
              <strong>{uni.name}</strong>
              <small>
                {FLAG[uni.dest]} {COUNTRY[uni.dest]}
              </small>
            </span>
          </div>
          <p className="browse-step">1. Choose a path</p>
          <LevelChips levels={levels} level={level} onLevel={onLevel} />
          <p className="browse-step">{level === 'preu' ? '2. Choose a Pre-U programme' : '2. Choose a field of study'}</p>
          <FieldChips
            level={level}
            programmes={shown.programmes}
            areas={shown.areas}
            // A degree reached only by a Diploma here and a year in the UK is marked.
            mark={level === 'degree' ? (id) => (offer!.topUpFields.includes(id) ? ' ✈️🇬🇧' : '') : undefined}
            onPickField={(fieldId) => onPickField(fieldId, level)}
            onPickProgramme={onPickProgramme}
          />
        </>
      )}
    </TopListShell>
  );
}
