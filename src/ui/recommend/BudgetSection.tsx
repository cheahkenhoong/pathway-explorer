import type { BudgetTier, Dest } from '../../engines/recommendTypes';
import { BUDGET_TIERS, DESTS } from '../../engines/recommendTypes';
import type { RecommendForm, TierHint } from '../../engines/recommendForm';
import { toggleInList } from '../../engines/recommendForm';
import { formatMYR } from '../../utils/format';
import { DEST_LABEL, TIER_LABEL } from './recommendLabels';
import { Chip, ChipGroup, SectionCard } from './controls';

interface Props {
  form: RecommendForm;
  hints: Record<Dest, Record<BudgetTier, TierHint | null>>;
  onChange: (patch: Partial<RecommendForm>) => void;
}

function hintText(h: TierHint | null, tier: BudgetTier): string {
  if (!h) return 'No routes';
  // Premium has no upper limit: the most expensive route on file is just where today's data stops.
  const range = tier === 'premium' ? `${formatMYR(h.min)}+` : h.min === h.max ? formatMYR(h.min) : `${formatMYR(h.min)}–${formatMYR(h.max)}`;
  return `${range} · ${h.universities} ${h.universities === 1 ? 'uni' : 'unis'}`;
}

export function BudgetSection({ form, hints, onChange }: Props) {
  const allSet = form.dests.length > 0 && form.dests.every((d) => form.tierByDest[d]);
  return (
    <SectionCard step={3} title="Destination & budget" done={allSet}>
      <ChipGroup label="Graduate in">
        {DESTS.map((d) => (
          <Chip key={d} active={form.dests.includes(d)} onClick={() => onChange({ dests: toggleInList(form.dests, d) })}>
            {DEST_LABEL[d]}
          </Chip>
        ))}
      </ChipGroup>
      {form.dests.map((d) => (
        <ChipGroup key={d} label={`${DEST_LABEL[d]} budget`} hint="Total tuition, before scholarships">
          {BUDGET_TIERS.map((t) => (
            <Chip key={t} active={form.tierByDest[d] === t} onClick={() => onChange({ tierByDest: { ...form.tierByDest, [d]: t } })}>
              <span className="recommend-chip__main">{TIER_LABEL[t]}</span>
              <span className="recommend-chip__sub">{form.fieldId ? hintText(hints[d][t], t) : ''}</span>
            </Chip>
          ))}
        </ChipGroup>
      ))}
      {form.dests.some((d) => d !== 'MY') && (
        <p className="recommend-note">Starting locally, then going overseas usually costs more, and your local university must be recognised abroad.</p>
      )}
    </SectionCard>
  );
}
