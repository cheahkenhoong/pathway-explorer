import type { ConditionKey } from '../../engines/recommendTypes';
import type { RecommendForm } from '../../engines/recommendForm';
import { MAX_PRIORITIES } from '../../engines/recommendForm';
import { activePrefKeys } from '../../engines/recommendRanking';
import { PREF_LABEL, prefSummary } from './recommendLabels';
import { ChipGroup, SectionCard } from './controls';

interface Props {
  form: RecommendForm;
  onToggle: (key: ConditionKey) => void;
}

export function PrioritySection({ form, onToggle }: Props) {
  const keys = activePrefKeys(form.prefs);
  const needed = Math.min(MAX_PRIORITIES, keys.length);
  const full = form.priorities.length >= MAX_PRIORITIES;
  return (
    <SectionCard
      step={5}
      title="Top 3 priorities"
      done={keys.length > 0 && form.priorities.length >= needed}
      hint="Pick 3. They count equally. Meet all 3 for Best Fit."
    >
      {keys.length === 0 ? (
        <p className="recommend-note">Set a preference above first.</p>
      ) : (
        <ChipGroup label={`${form.priorities.length} of ${needed}`}>
          {keys.map((k) => {
            const active = form.priorities.includes(k);
            return (
              <button
                key={k}
                type="button"
                className={`recommend-chip${active ? ' recommend-chip--active' : ''}`}
                aria-pressed={active}
                disabled={!active && full}
                onClick={() => onToggle(k)}
              >
                <span className="recommend-chip__main">{PREF_LABEL[k]}</span>
                <span className="recommend-chip__sub">{prefSummary(k, form.prefs)}</span>
              </button>
            );
          })}
        </ChipGroup>
      )}
    </SectionCard>
  );
}
