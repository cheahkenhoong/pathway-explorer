import { useMemo, useState } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { validNextSteps } from '../../graph/traversal';
import { shortQualificationName } from '../../graph/qualificationLabel';
import { chainForOffering, courseOfferings } from '../../graph/programmeSearch';
import { programmeName } from '../../graph/browse';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import { CourseTickList } from './CourseTickList';
import { AddChainsFooter } from './AddChainsFooter';
import { TopListShell } from './TopListShell';

interface Props {
  /** The programme chosen: a graph node id such as 'a_level', or several joined by '+' (the same programme in different countries). */
  programmeId: string;
  /** Only this university's (when chosen from its screen). */
  uniId?: string;
  index: GraphIndex;
  rootGraphNodeId: string;
  onBack: () => void;
  onClose: () => void;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
  onChangeStart?: () => void;
}

/** A searched programme (A-Level, AUSMAT, ACCA, a Diploma…): the colleges offering it, to tick and add as a pathway's next stage. */
export function ProgrammeScreen({ programmeId, uniId, index, rootGraphNodeId, onBack, onClose, onApply, onPlaced, onChangeStart }: Props) {
  const ids = useMemo(() => programmeId.split('+'), [programmeId]);
  const first = index.graph.nodes[ids[0]]?.name ?? ids[0];
  const name = ids.length > 1 ? programmeName(first) : first;
  const startName = shortQualificationName(rootGraphNodeId, index.graph.nodes[rootGraphNodeId]);
  const offerings = useMemo(() => courseOfferings(index, validNextSteps(index, rootGraphNodeId).filter((s) => ids.includes(s.node.id))).filter((o) => !uniId || o.instId === uniId), [index, rootGraphNodeId, ids, uniId]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggle = (key: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const chains = offerings.filter((o) => selected.has(o.key)).map(chainForOffering);

  return (
    <TopListShell title={name} onBack={onBack} onClose={onClose}>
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
      {offerings.length === 0 ? (
        <p className="recommend-note recommend-note--warn">{name} is not a next step from {startName}.</p>
      ) : (
        <>
          <h3 className="field-steps__heading">Where do you want to take {name}?</h3>
          <CourseTickList offerings={offerings} selected={selected} onToggle={toggle} lead="college" />
          <AddChainsFooter chains={chains} idleText="Tick the ones you want to add" onApply={onApply} onPlaced={onPlaced} />
        </>
      )}
    </TopListShell>
  );
}
