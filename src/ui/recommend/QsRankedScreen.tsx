import { useMemo, useState } from 'react';
import fields from '../../pathway-data/fields.json';
import { FOS_GROUPS } from '../../data/recommendPlaceholders';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { GraphIndex } from '../../graph/traversal';
import { degreeProvidersFor, fieldHasOfferings, universitiesFor } from '../../graph/recommendCandidates';
import type { Dest } from '../../engines/recommendTypes';
import { compareByQs, listByUniversity } from '../../engines/recommendListicle';
import { QS_RANKING_ARTICLE } from '../../data/relatedArticles';
import { Chip, ChipGroup } from './controls';
import { RelatedArticleCard } from './RelatedArticleCard';
import { TopListShell } from './TopListShell';
import { UniList } from './UniList';
import type { UniListItem } from './UniList';
import { scopedFieldIds } from './fieldScope';
import { useAllFieldCandidates } from './useAllFieldCandidates';
import { DEST_IN_SENTENCE } from './recommendLabels';

type Sector = 'all' | 'private' | 'public';

interface Props {
  dest: Dest;
  /** Keep only the best `topN` ranked universities (after filters); all ranked ones when omitted. */
  topN?: number;
  index: GraphIndex;
  rootGraphNodeId: string;
  onBack: () => void;
  onClose: () => void;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
}

const fieldName = (id: string) => fields.find((f) => f.id === id)?.name ?? id;

/** "Top 10 universities in <Malaysia | the UK | Australia> with a QS ranking": the best-ranked universities in one
 * destination. Starts on every field of study, then narrows by area and specialisation (and, in Malaysia, private or
 * public); each university opens to its pathways from Malaysia. */
export function QsRankedScreen({ dest, topN, index, rootGraphNodeId, onBack, onClose, onApply, onPlaced }: Props) {
  const [sector, setSector] = useState<Sector>('all');
  const [groupId, setGroupId] = useState<string | null>(null);
  const [fieldId, setFieldId] = useState<string | null>(null);

  const ranked = useMemo(() => universitiesFor(index, dest).filter((u) => u.qsWorld !== null), [index, dest]);
  const groups = useMemo(
    () => FOS_GROUPS.map((g) => ({ ...g, fieldIds: g.fieldIds.filter((id) => fieldHasOfferings(index, id)) })).filter((g) => g.fieldIds.length > 0),
    [index],
  );
  const group = groups.find((g) => g.id === groupId) ?? null;
  const scoped = useMemo(() => scopedFieldIds(groups, groupId, fieldId), [groups, groupId, fieldId]);

  /** Universities that teach any chosen field (all of them when no field is chosen). */
  const providers = useMemo(() => {
    if (!scoped) return null;
    return new Set(scoped.flatMap((id) => degreeProvidersFor(index, dest, id)));
  }, [index, dest, scoped]);
  /** Which of the area's specialisations each university teaches: the fallback line while pathways load. */
  const offeredByUni = useMemo(() => {
    const map = new Map<string, string[]>();
    if (!group || fieldId) return map;
    for (const id of group.fieldIds) {
      for (const uniId of degreeProvidersFor(index, dest, id)) map.set(uniId, [...(map.get(uniId) ?? []), fieldName(id)]);
    }
    return map;
  }, [index, dest, group, fieldId]);

  const { data, supported, loading } = useAllFieldCandidates(index, rootGraphNodeId);
  const routesByUni = useMemo(() => {
    if (!data) return new Map<string, UniListItem['routes']>();
    const env = { uni: data.uni, now: new Date() };
    return new Map(listByUniversity(data.candidates.filter((c) => c.dest === dest), env, scoped).map((e) => [e.uniId, e.routes]));
  }, [data, dest, scoped]);

  const items = useMemo<UniListItem[]>(() => {
    const matching = ranked
      .filter((u) => sector === 'all' || u.sector === sector)
      .filter((u) => (providers ? providers.has(u.id) : true))
      .map((u) => ({ uniName: u.name, info: u }))
      .sort(compareByQs)
      .slice(0, topN ?? Infinity);
    return matching.map((m, i) => {
      const routes = routesByUni.get(m.info.id) ?? [];
      return { id: m.info.id, rank: i + 1, name: m.uniName, info: m.info, routes, offers: routes.length === 0 ? offeredByUni.get(m.info.id) : undefined };
    });
  }, [ranked, sector, providers, routesByUni, offeredByUni, topN]);

  const pickGroup = (id: string | null) => {
    setGroupId(id);
    setFieldId(null);
  };
  const mixesFields = scoped === null || scoped.length > 1;

  return (
    <TopListShell title={`${topN ? `Top ${topN} ` : 'Top '}Universities in ${DEST_IN_SENTENCE[dest]} with a QS Ranking`} onBack={onBack} onClose={onClose}>
      <p className="recommend-note">
        The best-ranked universities in {DEST_IN_SENTENCE[dest]} in the QS World University Rankings 2026. Narrow the list by field of study
        {dest === 'MY' ? ' and by private or public' : ''}; open a university to see its pathways from Malaysia.
      </p>

      {dest === 'MY' && (
      <ChipGroup label="Private or public">
        {(['all', 'private', 'public'] as const).map((v) => (
          <Chip key={v} active={sector === v} onClick={() => setSector(v)}>
            {v === 'all' ? 'Both' : v === 'private' ? 'Private' : 'Public'}
          </Chip>
        ))}
      </ChipGroup>
      )}

      <ChipGroup label="Field of study">
        <Chip active={groupId === null} onClick={() => pickGroup(null)}>
          All
        </Chip>
        {groups.map((g) => (
          // Tapping the chosen area again goes back to All.
          <Chip key={g.id} active={groupId === g.id} onClick={() => pickGroup(groupId === g.id ? null : g.id)}>
            {g.name}
          </Chip>
        ))}
      </ChipGroup>
      {group && group.fieldIds.length > 1 && (
        <ChipGroup label="Specialisation">
          <Chip active={fieldId === null} onClick={() => setFieldId(null)}>
            All
          </Chip>
          {group.fieldIds.map((id) => (
            <Chip key={id} active={fieldId === id} onClick={() => setFieldId(id)}>
              {fieldName(id)}
            </Chip>
          ))}
        </ChipGroup>
      )}

      <p className="recommend-toplist__count" role="status">
        {items.length} {items.length === 1 ? 'university' : 'universities'}
        {loading ? ' · loading pathways…' : ''}
      </p>
      {!supported && (
        <p className="recommend-note recommend-note--warn">Pathways aren't available yet for your starting point, so only the universities are listed.</p>
      )}
      <UniList
        items={items}
        showField={mixesFields}
        emptyText={`No QS-ranked university in ${DEST_IN_SENTENCE[dest]} matches these filters.`}
        after={<RelatedArticleCard article={QS_RANKING_ARTICLE} />}
        onApply={onApply}
        onPlaced={onPlaced}
      />
    </TopListShell>
  );
}
