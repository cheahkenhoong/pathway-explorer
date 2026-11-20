import { usePtptnSettings } from '../../hooks/usePtptn';
import type { PtptnIncomeCategory } from '../../engines/ptptn';

const INCOME_CATEGORY_OPTIONS: { value: PtptnIncomeCategory; label: string; hint: string }[] = [
  {
    value: 'str',
    label: 'STR recipient',
    hint: 'Student or parent/guardian recorded as a Sumbangan Tunai Rahmah (STR) recipient — maximum (100%) funding tier.',
  },
  {
    value: 'below_8000',
    label: 'Household income below RM8,000/month',
    hint: 'Not an STR recipient — 75% funding tier.',
  },
  {
    value: 'at_or_above_8000',
    label: 'Household income RM8,000/month or more (up to RM50,000)',
    hint: 'Not an STR recipient — 50% funding tier.',
  },
  {
    value: 'above_ceiling',
    label: 'Adjusted household income above RM50,000/month',
    hint: 'Above the PTPTN income ceiling (gross income minus RM250 per dependant) — not eligible for a PTPTN loan.',
  },
];

/**
 * PTPTN's family-income question — the picker body only (no trigger, no dropdown chrome), meant
 * to be dropped into whatever popup opens it (see FeesScholarshipsButton.tsx's PtptnLoanRows,
 * which owns the actual modal shell around this). Global, not per-card, since it describes the
 * student rather than any one programme — choosing an answer from one programme card's Fees &
 * Scholarships popup updates the same usePtptnSettings() context every other card reads, per
 * explicit user request.
 */
export function PtptnStatusPicker() {
  const { incomeCategory, setIncomeCategory } = usePtptnSettings();

  return (
    <div className="ptptn-status-picker">
      <p className="ptptn-panel__intro">
        This estimates your PTPTN funding tier only. It doesn't check citizenship, age, SSPN, or other requirements —
        confirm those with PTPTN directly.
      </p>
      <div className="ptptn-panel__options" role="radiogroup" aria-label="Family income category">
        {INCOME_CATEGORY_OPTIONS.map((option) => (
          <label key={option.value} className="ptptn-panel__option">
            <input
              type="radio"
              name="ptptn-income-category"
              checked={incomeCategory === option.value}
              // A radio only fires change when it becomes checked, so the click itself picks the option or, on the option
              // that is already chosen, clears it again.
              onChange={() => {}}
              onClick={() => setIncomeCategory(incomeCategory === option.value ? null : option.value)}
            />
            <span>
              <strong>{option.label}</strong>
              <span className="ptptn-panel__option-hint">{option.hint}</span>
            </span>
          </label>
        ))}
      </div>
      {incomeCategory && (
        <button type="button" className="ptptn-panel__clear" onClick={() => setIncomeCategory(null)}>
          Clear answer
        </button>
      )}
    </div>
  );
}
