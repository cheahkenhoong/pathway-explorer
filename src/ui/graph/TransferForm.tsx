import { useState } from 'react';
import type { StepOption } from '../../graph/traversal';
import type { TransferSpec } from '../../types/pathway';
import { transferSplitsFor } from '../../graph/transferSplits';

export interface ForeignInstitutionGroup {
  country: 'MY' | 'UK' | 'AU';
  label: string;
  institutions: StepOption[];
}

export interface TransferFormInitial {
  yearsAbroad: number;
  country: ForeignInstitutionGroup['country'];
  institutionId: string;
}

interface TransferFormProps {
  /** The home institution's own full programme duration: decides which "home + abroad" splits are offered (see transferSplitsFor). */
  sourceOfferingDurationMonths: number;
  /** Institutions (Malaysian, UK, AU) offering this field's degree, grouped by country (graph/traversal.ts's foreignDegreeInstitutionsFor). */
  foreignGroups: ForeignInstitutionGroup[];
  /** Pre-fills the form when an existing transfer is being changed. */
  initial?: TransferFormInitial;
  submitLabel: string;
  onSubmit: (transfer: TransferSpec) => void;
  onCancel: () => void;
}

/**
 * The transfer form: years at home + abroad, the country and the university to move to. Used by "+ Build a transfer" (see
 * TransferBuilder.tsx) and by the transfer card's step 1 to change an existing one (see TransferStepButton.tsx).
 */
export function TransferForm({ sourceOfferingDurationMonths, foreignGroups, initial, submitLabel, onSubmit, onCancel }: TransferFormProps) {
  const splits = transferSplitsFor(sourceOfferingDurationMonths);
  const [split, setSplit] = useState(() => splits.find((s) => s.yearsAbroad === initial?.yearsAbroad)?.label ?? '');
  const [country, setCountry] = useState<ForeignInstitutionGroup['country'] | ''>(initial?.country ?? '');
  const [targetInstitutionId, setTargetInstitutionId] = useState(initial?.institutionId ?? '');

  const nonEmptyGroups = foreignGroups.filter((group) => group.institutions.length > 0);
  if (nonEmptyGroups.length === 0) return null;

  const chosenSplit = splits.find((option) => option.label === split);
  const chosenGroup = nonEmptyGroups.find((group) => group.country === country);

  const submit = () => {
    if (!chosenSplit || !targetInstitutionId || !chosenGroup) return;
    onSubmit({ origin: 'custom', targetInstitutionId, targetCountry: chosenGroup.country, yearsAbroad: chosenSplit.yearsAbroad });
  };

  return (
    <>
      <div className="transfer-builder__field" role="radiogroup" aria-label="Years at home and at the new university">
        Years at home + years at the new university
        <div className="transfer-builder__splits">
          {splits.map((option) => (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={split === option.label}
              className={`transfer-builder__split${split === option.label ? ' transfer-builder__split--selected' : ''}`}
              onClick={() => setSplit(option.label)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <label className="transfer-builder__field">
        Transfer Country
        <select
          value={country}
          onChange={(e) => {
            setCountry(e.target.value as ForeignInstitutionGroup['country'] | '');
            setTargetInstitutionId('');
          }}
          className="transfer-builder__select"
        >
          <option value="">Select a country…</option>
          {nonEmptyGroups.map((group) => (
            <option key={group.country} value={group.country}>
              {group.label}
            </option>
          ))}
        </select>
      </label>
      <label className="transfer-builder__field">
        Transfer to
        <select
          value={targetInstitutionId}
          onChange={(e) => setTargetInstitutionId(e.target.value)}
          className="transfer-builder__select"
          disabled={!chosenGroup}
        >
          <option value="">{chosenGroup ? 'Select a university…' : 'Choose a country first'}</option>
          {chosenGroup?.institutions.map(({ node }) => (
            <option key={node.id} value={node.id}>
              {node.name}
            </option>
          ))}
        </select>
      </label>
      <div className="transfer-builder__actions">
        <button type="button" className="transfer-builder__cancel" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="transfer-builder__confirm" onClick={submit} disabled={!split || !country || !targetInstitutionId}>
          {submitLabel}
        </button>
      </div>
    </>
  );
}
