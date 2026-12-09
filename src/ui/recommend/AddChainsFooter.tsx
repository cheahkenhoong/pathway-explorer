import type { ChainStep } from '../../graph/resolveProviderInstitution';
import { TickToAddNote } from './TickToAddNote';

interface Props {
  /** One chain of stages per ticked pathway. */
  chains: ChainStep[][];
  /** What to say before anything is ticked. */
  idleText: string;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
  /** One pathway at most (the template): a centred "Add pathway to canvas" button, with no count, note or tick-to-add line. */
  single?: boolean;
}

/** The footer of the lists you tick from: how many pathways are ticked, and "Add N pathways to canvas". */
export function AddChainsFooter({ chains, idleText, onApply, onPlaced, single }: Props) {
  const apply = () => {
    if (chains.length > 0 && onApply(chains)) onPlaced();
  };
  if (single) {
    return (
      <div className="recommend-toplist__footer recommend-toplist__footer--single">
        <button type="button" className="recommended-pathways-modal__confirm" disabled={chains.length === 0} title={chains.length === 0 ? idleText : undefined} onClick={apply}>
          Add pathway to canvas
        </button>
      </div>
    );
  }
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
