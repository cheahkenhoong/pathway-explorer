import { useMemo, useState } from 'react';
import fields from '../../pathway-data/fields.json';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { GraphIndex } from '../../graph/traversal';
import type { Dest } from '../../engines/recommendTypes';
import { universitiesFor } from '../../graph/recommendCandidates';
import { listByUniversity } from '../../engines/recommendListicle';
import { QS_SUBJECTS, QS_SUBJECT_META, bestSubjectRanks, formatQsRank, rankLowerBound, subjectRanking } from '../../data/qsSubjects';
import { Chip, ChipGroup } from './controls';
import { DEST_IN_SENTENCE } from './recommendLabels';
import { TopListShell } from './TopListShell';
import { UniList } from './UniList';
import type { UniListItem } from './UniList';
import { useAllFieldCandidates } from './useAllFieldCandidates';

interface Props {
  index: GraphIndex;
  rootGraphNodeId: string;
  onBack: () => void;
  onClose: () => void;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
}

const DESTS: Dest[] = ['MY', 'UK', 'AU'];
const DEST_CHIP: Record<Dest, string> = { MY: '🇲🇾 Malaysia', UK: '🇬🇧 UK', AU: '🇦🇺 Australia' };
const fieldName = (id: string) => fields.find((f) => f.id === id)?.name ?? id;

/** "Universities on the QS Ranking by Subject": starts on every subject, then narrows to one QS subject and a country.
 * Lists the ranked universities, best first, each opening to its pathways for the matching field(s) of study.
 * Real QS 2026 subject data. */
export function QsSubjectScreen({ index, rootGraphNodeId, onBack, onClose, onApply, onPlaced }: Props) {
  /** null = All subjects. */
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [dest, setDest] = useState<Dest>('MY');
  const subject = QS_SUBJECTS.find((s) => s.id === subjectId) ?? null;
  /** null = every field the chosen subject(s) cover. */
  const [fieldId, setFieldId] = useState<string | null>(null);

  const pickSubject = (id: string | null) => {
    setSubjectId(id);
    setFieldId(null);
  };

  /** Ranked names -> the app's university records in that country. */
  const unisByName = useMemo(() => new Map(universitiesFor(index, dest).map((u) => [u.name, u])), [index, dest]);

  const scopedFields = useMemo(
    () => (fieldId ? [fieldId] : [...new Set((subject ? [subject] : QS_SUBJECTS).flatMap((q) => q.fieldIds))]),
    [fieldId, subject],
  );
  const { data, supported, loading } = useAllFieldCandidates(index, rootGraphNodeId);
  const routesByUni = useMemo(() => {
    if (!data) return new Map<string, UniListItem['routes']>();
    const env = { uni: data.uni, now: new Date() };
    return new Map(listByUniversity(data.candidates.filter((c) => c.dest === dest), env, scopedFields).map((e) => [e.uniId, e.routes]));
  }, [data, dest, scopedFields]);

  const items = useMemo<UniListItem[]>(() => {
    const ranking = subject
      ? subjectRanking(subject, dest).map((r) => ({ name: r.name, rank: r.rank, label: `QS ${subject.name} 2026: ${formatQsRank(r.rank)}` }))
      : [...bestSubjectRanks(dest, null)]
          .map(([name, r]) => ({ name, rank: r.rank, label: `Best QS subject ranking 2026: ${r.subject}, ${formatQsRank(r.rank)}` }))
          .sort((a, b) => rankLowerBound(a.rank) - rankLowerBound(b.rank) || a.name.localeCompare(b.name));
    return ranking.flatMap((r, i) => {
      const info = unisByName.get(r.name);
      if (!info) return [];
      return [{ id: info.id, rank: i + 1, name: r.name, info, routes: routesByUni.get(info.id) ?? [], reason: r.label }];
    });
  }, [subject, dest, unisByName, routesByUni]);
  const mixesFields = scopedFields.length > 1;

  return (
    <TopListShell title="Universities on the QS Ranking by Subject" onBack={onBack} onClose={onClose}>
      <p className="recommend-note">
        Real positions from the {QS_SUBJECT_META.edition} (published March 2026), for the universities in this tool. Choose a subject and a country; open a
        university to see its pathways from Malaysia.
      </p>

      <ChipGroup label="QS subject">
        <Chip active={subjectId === null} onClick={() => pickSubject(null)}>
          All
        </Chip>
        {QS_SUBJECTS.map((s) => (
          <Chip key={s.id} active={subjectId === s.id} onClick={() => pickSubject(subjectId === s.id ? null : s.id)}>
            {s.name}
          </Chip>
        ))}
      </ChipGroup>
      <ChipGroup label="Country">
        {DESTS.map((d) => (
          <Chip key={d} active={dest === d} onClick={() => setDest(d)}>
            {DEST_CHIP[d]}
          </Chip>
        ))}
      </ChipGroup>
      {subject && subject.fieldIds.length > 1 && (
        <ChipGroup label="Show pathways for">
          <Chip active={fieldId === null} onClick={() => setFieldId(null)}>
            All
          </Chip>
          {subject.fieldIds.map((id) => (
            <Chip key={id} active={fieldId === id} onClick={() => setFieldId(id)}>
              {fieldName(id)}
            </Chip>
          ))}
        </ChipGroup>
      )}

      <p className="recommend-toplist__count" role="status">
        {items.length} ranked {items.length === 1 ? 'university' : 'universities'} in {DEST_IN_SENTENCE[dest]}
        {loading ? ' · loading pathways…' : ''}
      </p>
      {!supported && <p className="recommend-note recommend-note--warn">Pathways aren't available yet for your starting point, so only the universities are listed.</p>}
      <UniList
        items={items}
        showField={mixesFields}
        emptyText={`No university in ${DEST_IN_SENTENCE[dest]} from this tool is ranked for ${subject ? subject.name : 'these subjects'}.`}
        after={
          <p className="recommend-note">
            Source: <a href={QS_SUBJECT_META.source} target="_blank" rel="noreferrer">{QS_SUBJECT_META.edition}</a>, topuniversities.com. Bands (e.g. 201–250)
            are QS's own. Malaysian branch campuses aren't ranked separately by QS, so they don't appear.
          </p>
        }
        onApply={onApply}
        onPlaced={onPlaced}
      />
    </TopListShell>
  );
}
