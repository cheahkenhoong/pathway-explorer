import { useState } from 'react';
import { useGraphIndex } from '../../hooks/useGraphState';
import { fieldIds } from '../../data/seed';
import { fields } from '../../graph/pathwayData';
import { FOUNDATION_TRACK_ROUTE_IDS, GENERIC_PREU_ROUTE_IDS } from '../../graph/generateFieldGraph';
import { SECONDARY_QUALIFICATION_IDS } from '../../eligibility/secondaryPrerequisite';
import { usePtptnSettings } from '../../hooks/usePtptn';
import type { PtptnOriginCountry } from '../../engines/ptptn';
import { ModalDoneFooter } from './ModalDoneFooter';

/** Dummy, illustrative-only alternatives to Malaysia — see PtptnOriginCountry's doc comment.
 * Picking any of these has no effect on the pathway graph itself, only on whether the PTPTN
 * panel (now in AppShell's top bar) appears. */
const ORIGIN_COUNTRY_OPTIONS: { value: PtptnOriginCountry; label: string }[] = [
  { value: 'MY', label: 'Malaysia' },
  { value: 'SG', label: 'Singapore' },
  { value: 'ID', label: 'Indonesia' },
  { value: 'CN', label: 'China' },
  { value: 'IN', label: 'India' },
  { value: 'OTHER', label: 'Other' },
];

type Tier = 'secondary' | 'preu' | 'foundation' | 'diploma' | 'degree' | 'master';

const TIER_ORDER: Tier[] = ['secondary', 'preu', 'foundation', 'diploma', 'degree', 'master'];

const TIER_LABEL: Record<Tier, string> = {
  secondary: 'Just finished secondary school',
  preu: 'Currently in Pre-University',
  foundation: 'Currently in Foundation',
  diploma: 'Currently in Diploma',
  degree: 'Currently in Degree',
  master: "Currently in Master's",
};

const FIELD_LEVEL_TIERS = new Set<Tier>(['foundation', 'diploma', 'degree', 'master']);

const FIELD_NAMES: Record<string, string> = Object.fromEntries(fields.map((f) => [f.id, f.name]));

interface StartingPointModalProps {
  currentRootGraphNodeId: string;
  /** Sets the pathway root (same effect as EntryPointSelector's old onChange — see App.tsx) and
   * closes the modal. Used directly by every tier/origin combination except the new fork below. */
  onChange: (graphNodeId: string) => void;
  /** Removes every card and returns the canvas to the empty "Start Here" state. */
  onClear: () => void;
  onClose: () => void;
}

/**
 * The popup triggered by clicking the pathway's root card (see StartHereCard.tsx / GraphCanvas.tsx's
 * root onSelect override) — replaces the old always-visible EntryPointSelector top bar. Adapts
 * that component's own tier/field-picking logic near-verbatim. Picking a starting point always sets it and closes, so a new
 * student lands on the canvas and builds from there; Recommended Pathways are offered later, at the bottom of the Add next
 * stage menu (see AddNextStepMenu), once they have seen how the canvas works.
 */
export function StartingPointModal({ currentRootGraphNodeId, onChange, onClear, onClose }: StartingPointModalProps) {
  const index = useGraphIndex();
  const { originCountry, setOriginCountry } = usePtptnSettings();
  const [tier, setTier] = useState<Tier | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const currentLabel = index.graph.nodes[currentRootGraphNodeId]?.name ?? null;

  const pick = (graphNodeId: string) => {
    onChange(graphNodeId);
  };

  const fieldCandidates = (level: Tier) =>
    fieldIds
      .filter((id) => index.graph.nodes[`${level}-${id}`])
      .map((id) => ({ id, name: FIELD_NAMES[id] ?? id }))
      .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-surface starting-point-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title">{currentLabel ? `Starting point: ${currentLabel}` : 'Choose your starting point'}</span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body">
            <label className="entry-point-selector__country">
              <span>From</span>
              <select value={originCountry ?? ''} onChange={(e) => setOriginCountry(e.target.value as PtptnOriginCountry)}>
                <option value="" disabled>
                  Choose country
                </option>
                {ORIGIN_COUNTRY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {tier === null && (
              <>
                {originCountry === null && <p className="entry-point-selector__gate-hint">Choose your country first, above.</p>}
                <div className={`entry-point-selector__tiers${originCountry === null ? ' entry-point-selector__tiers--disabled' : ''}`}>
                  {TIER_ORDER.map((t) => (
                    <button key={t} type="button" className="entry-point-selector__tier" disabled={originCountry === null} onClick={() => setTier(t)}>
                      {TIER_LABEL[t]}
                    </button>
                  ))}
                </div>
              </>
            )}

            {tier === 'secondary' && (
              <>
                <button type="button" className="entry-point-selector__back" onClick={() => setTier(null)}>
                  ← All stages
                </button>
                <div className="entry-point-selector__options">
                  {SECONDARY_QUALIFICATION_IDS.map((id) => (
                    <button key={id} type="button" className="entry-point-selector__option" onClick={() => pick(id)}>
                      {index.graph.nodes[id]?.name ?? id}
                    </button>
                  ))}
                </div>
              </>
            )}

            {tier === 'preu' && (
              <>
                <button type="button" className="entry-point-selector__back" onClick={() => setTier(null)}>
                  ← All stages
                </button>
                <div className="entry-point-selector__options">
                  {GENERIC_PREU_ROUTE_IDS.map((id) => (
                    <button key={id} type="button" className="entry-point-selector__option" onClick={() => pick(id)}>
                      {index.graph.nodes[id]?.name ?? id}
                    </button>
                  ))}
                </div>
              </>
            )}

            {tier !== null && FIELD_LEVEL_TIERS.has(tier) && (
              <>
                <button type="button" className="entry-point-selector__back" onClick={() => setTier(null)}>
                  ← All stages
                </button>
                <div className="entry-point-selector__options">
                  {tier === 'foundation' &&
                    FOUNDATION_TRACK_ROUTE_IDS.map((id) => (
                      <button key={id} type="button" className="entry-point-selector__option" onClick={() => pick(id)}>
                        {index.graph.nodes[id]?.name ?? id}
                      </button>
                    ))}
                  {fieldCandidates(tier).map((field) => (
                    <button
                      key={field.id}
                      type="button"
                      className="entry-point-selector__option"
                      onClick={() => pick(`${tier}-${field.id}`)}
                    >
                      {field.name}
                    </button>
                  ))}
                </div>
              </>
            )}
        </div>
        <ModalDoneFooter onClose={onClose} className="starting-point-modal__clear">
          {currentLabel && (
            <>
            {confirmingClear ? (
              <>
                <span className="starting-point-modal__clear-warning">Remove every card and go back to <u>Start Here</u>?</span>
                <span className="starting-point-modal__clear-actions">
                  <button type="button" className="starting-point-modal__clear-cancel" onClick={() => setConfirmingClear(false)}>
                    Cancel
                  </button>
                  <button type="button" className="starting-point-modal__clear-confirm" onClick={onClear}>
                    Yes, clear everything
                  </button>
                </span>
              </>
            ) : (
              <button type="button" className="starting-point-modal__clear-trigger" onClick={() => setConfirmingClear(true)}>
                ↺ Clear and go back to <u>Start Here</u>
              </button>
            )}
            </>
          )}
        </ModalDoneFooter>
      </div>
    </div>
  );
}
