import { useMemo } from 'react';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { RankedRoute } from '../../engines/recommendTypes';
import { chainsFor } from '../../engines/recommendReportView';
import { AddChainsFooter } from './AddChainsFooter';

interface Props {
  /** The routes the student has ticked, by candidate id. */
  selected: Map<string, RankedRoute>;
  /** What to say before anything is ticked. */
  idleText: string;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
  single?: boolean;
}

/** The footer of the recommendation lists: how many ticked pathways there are, and "Add N pathways to canvas". */
export function AddToCanvasFooter({ selected, idleText, onApply, onPlaced, single }: Props) {
  const chains = useMemo(() => chainsFor([...selected.values()]), [selected]);
  return <AddChainsFooter chains={chains as ChainStep[][]} idleText={idleText} onApply={onApply} onPlaced={onPlaced} single={single} />;
}
