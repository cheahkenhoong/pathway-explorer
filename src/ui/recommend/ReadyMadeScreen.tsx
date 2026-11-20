import { useMemo, useState } from 'react';
import fields from '../../pathway-data/fields.json';
import { FOS_GROUPS } from '../../data/recommendPlaceholders';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { GraphIndex } from '../../graph/traversal';
import { fieldHasOfferings } from '../../graph/recommendCandidates';
import { listByUniversity } from '../../engines/recommendListicle';
import { BUCKETS, BUCKET_GROUP_LABEL, computeStacked } from '../../engines/readyMadeBuckets';
import type { BucketGroup, BudgetLens, RankingLens } from '../../engines/readyMadeBuckets';
import { bestSubjectRanks, formatQsRank, rankLowerBound } from '../../data/qsSubjects';
import type { Dest } from '../../engines/recommendTypes';
import { DESTS } from '../../engines/recommendTypes';
import { DEST_LABEL } from './recommendLabels';
import { Chip, ChipGroup } from './controls';
import { TopListShell } from './TopListShell';
import { UniList } from './UniList';
import type { UniListItem } from './UniList';
import { scopedFieldIds } from './fieldScope';
import { useAllFieldCandidates } from './useAllFieldCandidates';

/** The recommendation lenses offered here: by budget, and by QS ranking. */
const GROUP_ORDER: BucketGroup[] = ['budget', 'ranking'];
const fieldName = (id: string) => fields.find((f) => f.id === id)?.name ?? id;

interface Props {
  index: GraphIndex;
  rootGraphNodeId: string;
  onBack: () => void;
  onClose: () => void;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
}

/** Browse by field of study: starts on every field, then narrows to an area and a specialisation, and a destination;
 * the universities teaching it there are ranked by budget or by QS ranking, each opening to its pathways. */
export function ReadyMadeScreen({ index, rootGraphNodeId, onBack, onClose, onApply, onPlaced }: Props) {
  const [groupId, setGroupId] = useState<string | null>(null);
  const [fieldId, setFieldId] = useState<string | null>(null);
  const [dest, setDest] = useState<Dest>('MY');
  const [budget, setBudget] = useState<BudgetLens | null>(null);
  const [ranking, setRanking] = useState<RankingLens | null>('worldOverall');

  const groups = useMemo(
    () => FOS_GROUPS.map((g) => ({ ...g, fieldIds: g.fieldIds.filter((id) => fieldHasOfferings(index, id)) })).filter((g) => g.fieldIds.length > 0),
    [index],
  );
  const group = groups.find((g) => g.id === groupId) ?? null;
  const scoped = useMemo(() => scopedFieldIds(groups, groupId, fieldId), [groups, groupId, fieldId]);

  const pickGroup = (id: string | null) => {
    setGroupId(id);
    setFieldId(null);
  };

  const { data, supported, loading } = useAllFieldCandidates(index, rootGraphNodeId);

  const entries = useMemo(() => {
    if (!data) return [];
    return listByUniversity(data.candidates.filter((c) => c.dest === dest), { uni: data.uni, now: new Date() }, scoped);
  }, [data, scoped, dest]);

  const lenses = useMemo(() => BUCKETS.filter((b) => GROUP_ORDER.includes(b.group)), []);

  const items = useMemo<UniListItem[]>(() => {
    // Real QS subject positions: the best one among the subjects that cover the chosen fields.
    const published = bestSubjectRanks(dest, scoped);
    const mixed = published.size > 0 && new Set([...published.values()].map((v) => v.subject)).size > 1;
    const ctx = {
      fieldId: scoped?.[0] ?? '',
      isPopular: () => false,
      subjectRank: (u: { name: string }) => {
        const r = published.get(u.name);
        return r ? rankLowerBound(r.rank) : null;
      },
      subjectRankLabel: (u: { name: string }) => {
        const r = published.get(u.name);
        return r ? `${formatQsRank(r.rank).slice(1)}${mixed ? `, ${r.subject}` : ''}` : null;
      },
      openDests: () => [] as Dest[],
    };
    return computeStacked(budget, ranking, entries, ctx).map((i) => ({ id: i.entry.uniId, rank: i.rank, name: i.entry.uniName, info: i.entry.info, routes: i.entry.routes, reason: i.reason }));
  }, [entries, scoped, dest, budget, ranking]);

  const picked = [budget, ranking].flatMap((id) => (id ? [lenses.find((b) => b.id === id)!] : []));
  const mixesFields = scoped === null || scoped.length > 1;

  return (
    <TopListShell title="Recommendations by Field of Study" onBack={onBack} onClose={onClose}>
      <section className="recommend-readymade__block">
        <h3 className="recommend-readymade__heading">Field of study</h3>
        <div className="recommend-chips">
          <Chip active={groupId === null} onClick={() => pickGroup(null)}>
            All
          </Chip>
          {groups.map((g) => (
            <Chip key={g.id} active={groupId === g.id} onClick={() => pickGroup(groupId === g.id ? null : g.id)}>
              {g.name}
            </Chip>
          ))}
        </div>
      </section>
      {group && group.fieldIds.length > 1 && (
        <section className="recommend-readymade__block">
          <h3 className="recommend-readymade__heading">Specialisation</h3>
          <div className="recommend-chips">
            <Chip active={fieldId === null} onClick={() => setFieldId(null)}>
              All
            </Chip>
            {group.fieldIds.map((id) => (
              <Chip key={id} active={fieldId === id} onClick={() => setFieldId(id)}>
                {fieldName(id)}
              </Chip>
            ))}
          </div>
        </section>
      )}
      <section className="recommend-readymade__block">
        <h3 className="recommend-readymade__heading">Study in</h3>
        <div className="recommend-chips">
          {DESTS.map((d) => (
            <Chip key={d} active={dest === d} onClick={() => setDest(d)}>
              {DEST_LABEL[d]}
            </Chip>
          ))}
        </div>
      </section>

      {!supported && <p className="recommend-note recommend-note--warn">Not available yet for your starting point. Choose another on the canvas.</p>}

      {supported && (
        <>
          <section className="recommend-readymade__block">
            <h3 className="recommend-readymade__heading">Recommendation by</h3>
            <p className="recommend-field__hint">Pick one from each group to combine them. Tap a chosen one again to clear it.</p>
            <ChipGroup label={BUCKET_GROUP_LABEL.budget}>
              {lenses
                .filter((b) => b.group === 'budget')
                .map((b) => (
                  <Chip key={b.id} active={budget === b.id} onClick={() => setBudget(budget === b.id ? null : (b.id as BudgetLens))}>
                    {b.label}
                  </Chip>
                ))}
            </ChipGroup>
            <ChipGroup label={BUCKET_GROUP_LABEL.ranking}>
              {lenses
                .filter((b) => b.group === 'ranking')
                .map((b) => (
                  <Chip key={b.id} active={ranking === b.id} onClick={() => setRanking(ranking === b.id ? null : (b.id as RankingLens))}>
                    {b.label}
                  </Chip>
                ))}
            </ChipGroup>
          </section>
          {picked.length > 0 && (
            <p className="recommend-note">
              {picked.map((b, i) => (
                <span key={b.id}>
                  {i > 0 && ' '}
                  <strong>{b.label}.</strong> {b.blurb}
                </span>
              ))}
            </p>
          )}
          <p className="recommend-toplist__count" role="status">
            {loading ? 'Loading pathways…' : `${items.length} ${items.length === 1 ? 'university' : 'universities'}`}
          </p>
          <UniList
            items={items}
            showField={mixesFields}
            emptyText={ranking === 'worldSubject' ? 'No university here has a QS subject ranking for this field and budget. Try World Ranking: Overall or clear the budget.' : 'No university matches these choices for this field and destination yet.'}
            onApply={onApply}
            onPlaced={onPlaced}
          />
        </>
      )}
    </TopListShell>
  );
}
