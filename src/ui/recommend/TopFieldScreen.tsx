import { useMemo } from 'react';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { GraphIndex } from '../../graph/traversal';
import type { TopFieldList } from '../../data/topLists';
import { RelatedArticleCard } from './RelatedArticleCard';
import { listByUniversity, topEntries } from '../../engines/recommendListicle';
import { TopListShell } from './TopListShell';
import { UniList } from './UniList';
import type { UniListItem } from './UniList';
import { useStudentCandidates } from './useStudentCandidates';

const TOP_N = 10;

interface Props {
  list: TopFieldList;
  index: GraphIndex;
  rootGraphNodeId: string;
  onBack: () => void;
  onClose: () => void;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
}

/** "Top 10 Universities in Malaysia to Study <field>": the field is fixed by the list, destination Malaysia. */
export function TopFieldScreen({ list, index, rootGraphNodeId, onBack, onClose, onApply, onPlaced }: Props) {
  const { data, supported } = useStudentCandidates(index, rootGraphNodeId, list.fieldId);
  const items = useMemo<UniListItem[]>(() => {
    if (!data) return [];
    const env = { uni: data.uni, now: new Date() };
    const entries = listByUniversity(
      data.candidates.filter((c) => c.dest === 'MY'),
      env,
      list.fieldId,
    );
    return topEntries(entries, TOP_N, list.uniIds).map((e, i) => ({ id: e.uniId, rank: i + 1, name: e.uniName, info: e.info, routes: e.routes }));
  }, [data, list]);

  return (
    <TopListShell title={`Top 10 Universities in Malaysia to Study ${list.subject}`} onBack={onBack} onClose={onClose}>
      <p className="recommend-note">
        {list.uniIds ? 'A shortlist ordered' : 'Malaysian universities teaching this field, ordered'} by QS World University Rankings 2026 (universities without a
        QS position come last). Open a university to see every pathway to finish the degree there, with the programme names and fees.
      </p>
      {!supported && <p className="recommend-note recommend-note--warn">This list isn't available yet for your starting point. Choose a different one on the canvas.</p>}
      {supported && (
        <UniList
          items={items}
          emptyText="No Malaysian university offering this field was found."
          after={list.article ? <RelatedArticleCard article={list.article} /> : undefined}
          onApply={onApply}
          onPlaced={onPlaced}
        />
      )}
    </TopListShell>
  );
}
