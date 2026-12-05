import { useMemo } from 'react';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { RankedRoute } from '../../engines/recommendTypes';
import { chainsFor } from '../../engines/recommendReportView';
import { TickToAddNote } from './TickToAddNote';

interface Props {
  /** The routes the student has ticked, by candidate id. */
  selected: Map<string, RankedRoute>;
  /** What to say before anything is ticked. */
  idleText: string;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
}

/** The footer of the recommendation lists: how many ticked pathways there are, and "Add N pathways to canvas". */
export function AddToCanvasFooter({ selected, idleText, onApply, onPlaced }: Props) {
  const chains = useMemo(() => chainsFor([...selected.values()]), [selected]);
  const apply = () => {
    if (chains.length > 0 && onApply(chains as ChainStep[][])) onPlaced();
  };
  return (
    <div className="recommend-toplist__footer">
      <span className="recommend-dashboard__problems">{chains.length === 0 ? idleText : 'Adds to your canvas; nothing already there is removed'}</span>
      <div className="recommend-add-group">
        <button type="button" className="recommended-pathways-modal__confirm" disabled={chains.length === 0} onClick={apply}>
          Add {chains.length || ''} pathway{chains.length === 1 ? '' : 's'} to canvas
        </button>
        <TickToAddNote />
      </div>
    </div>
  );
}
