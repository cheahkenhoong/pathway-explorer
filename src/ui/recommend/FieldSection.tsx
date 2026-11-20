import { useMemo } from 'react';
import fields from '../../pathway-data/fields.json';
import { FOS_GROUPS } from '../../data/recommendPlaceholders';
import type { GraphIndex } from '../../graph/traversal';
import { fieldHasOfferings } from '../../graph/recommendCandidates';
import type { RecommendForm } from '../../engines/recommendForm';
import { Chip, ChipGroup, SectionCard } from './controls';

interface Props {
  index: GraphIndex;
  form: RecommendForm;
  onChange: (patch: Partial<RecommendForm>) => void;
}

export function FieldSection({ index, form, onChange }: Props) {
  const groups = useMemo(() => {
    const nameOf = (id: string) => fields.find((f) => f.id === id)?.name ?? id;
    return FOS_GROUPS.map((g) => ({
      ...g,
      fields: g.fieldIds.filter((id) => fieldHasOfferings(index, id)).map((id) => ({ id, name: nameOf(id) })),
    })).filter((g) => g.fields.length > 0);
  }, [index]);

  const group = groups.find((g) => g.id === form.groupId);

  const pickGroup = (id: string) => {
    const g = groups.find((x) => x.id === id);
    onChange({ groupId: id, fieldId: g && g.fields.length === 1 ? g.fields[0].id : null });
  };

  return (
    <SectionCard step={1} title="Field of study" done={!!form.fieldId}>
      <ChipGroup label="Area">
        {groups.map((g) => (
          <Chip key={g.id} active={form.groupId === g.id} onClick={() => pickGroup(g.id)}>
            {g.name}
          </Chip>
        ))}
      </ChipGroup>
      {group && group.fields.length > 1 && (
        <ChipGroup label="Specialisation">
          {group.fields.map((f) => (
            <Chip key={f.id} active={form.fieldId === f.id} onClick={() => onChange({ fieldId: f.id })}>
              {f.name}
            </Chip>
          ))}
        </ChipGroup>
      )}
    </SectionCard>
  );
}
