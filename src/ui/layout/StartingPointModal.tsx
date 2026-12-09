import { useState } from 'react';
import { createPortal } from 'react-dom';
import { UNSET_ROOT_GRAPH_NODE_ID, useWorkingPathway } from '../../graph/store';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { useGraphIndex } from '../../hooks/useGraphState';
import { fieldIds } from '../../data/seed';
import { fields } from '../../graph/pathwayData';
import { FOUNDATION_TRACK_ROUTE_IDS, GENERIC_PREU_ROUTE_IDS } from '../../graph/generateFieldGraph';
import { SECONDARY_QUALIFICATION_IDS } from '../../eligibility/secondaryPrerequisite';
import { usePtptnSettings } from '../../hooks/usePtptn';
import { schoolStageTerms } from '../../data/schoolStageTerms';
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

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

type Tier = 'secondary' | 'preu' | 'foundation' | 'diploma' | 'degree' | 'master';

const TIER_ORDER: Tier[] = ['secondary', 'preu', 'foundation', 'diploma', 'degree', 'master'];

/** The stages, read after "I am currently in or just finished". The school word (and the Pre-University examples) follow the student's country. */
const TIER_LABEL: Record<Exclude<Tier, 'secondary'>, string> = {
  preu: 'Pre-University',
  foundation: 'Foundation',
  diploma: 'Diploma',
  degree: 'Degree',
  master: "Master's",
};

/** A picture for each stage, and the flag beside the country box (decoration only). */
const TIER_ICON: Record<Tier, string> = { secondary: '🏫', preu: '📘', foundation: '🌱', diploma: '📜', degree: '🎓', master: '🏅' };
const COUNTRY_FLAG: Record<PtptnOriginCountry, string> = { MY: '🇲🇾', SG: '🇸🇬', ID: '🇮🇩', CN: '🇨🇳', IN: '🇮🇳', OTHER: '🌏' };

const FIELD_LEVEL_TIERS = new Set<Tier>(['foundation', 'diploma', 'degree', 'master']);

const FIELD_NAMES: Record<string, string> = Object.fromEntries(fields.map((f) => [f.id, f.name]));

interface StartingPointModalProps {
  currentRootGraphNodeId: string;
  /** For a start at an institution (A-Level, a Diploma…): which one the student named, or null for "generic", and how to change it. */
  institution?: { name: string | null; /** Not answered yet: the canvas is still asking which institution. */ asking?: boolean; onChoose: () => void };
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
export function StartingPointModal({ currentRootGraphNodeId, institution, onChange, onClear, onClose }: StartingPointModalProps) {
  const index = useGraphIndex();
  const { originCountry, setOriginCountry } = usePtptnSettings();
  const terms = schoolStageTerms(originCountry);
  const [tier, setTier] = useState<Tier | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  /** A different starting point the student picked while pathways exist: waits for their yes, because switching clears them. */
  const [pendingPick, setPendingPick] = useState<string | null>(null);
  const pathway = useWorkingPathway();
  const pathwayCount = pathway.nodes[pathway.rootId]?.childrenIds.length ?? 0;

  const currentLabel = index.graph.nodes[currentRootGraphNodeId]?.name ?? null;
  // A start that is a programme or degree in a field (Degree in Computer Science): its field can be changed here without going back through the stages.
  const currentFieldTier = (['foundation', 'diploma', 'degree', 'master'] as const).find((t) => currentRootGraphNodeId.startsWith(`${t}-`)) ?? null;

  const pick = (graphNodeId: string) => {
    // Switching to a different starting point throws away every pathway built from the old one, so ask first.
    if (currentRootGraphNodeId !== UNSET_ROOT_GRAPH_NODE_ID && graphNodeId !== currentRootGraphNodeId && pathwayCount > 0) {
      setPendingPick(graphNodeId);
      return;
    }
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
        <div className="modal-surface__header starting-point-modal__header">
          <span className="modal-surface__title starting-point-modal__title">
            <span className="starting-point-modal__title-icon" aria-hidden="true">
              📍
            </span>
            {currentLabel ? `Starting point: ${currentLabel}` : 'Choose your starting point'}
          </span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body">
            {currentFieldTier && tier === null && (
              <div className="starting-point-modal__institution">
                <span className="starting-point-modal__institution-text">
                  <span className="starting-point-modal__institution-label">{currentFieldTier === 'foundation' ? 'Programme' : 'Field of study'}</span>
                  <strong>{currentLabel}</strong>
                </span>
                <button type="button" className="starting-point-modal__institution-change" onClick={() => setTier(currentFieldTier)}>
                  Change
                </button>
              </div>
            )}
            {institution && (
              <div className="starting-point-modal__institution">
                <span className="starting-point-modal__institution-text">
                  <span className="starting-point-modal__institution-label">Institution</span>
                  <strong>{institution.name ?? (institution.asking ? 'Not chosen yet' : 'Generic (none named)')}</strong>
                </span>
                <button type="button" className="starting-point-modal__institution-change" onClick={institution.onChoose}>
                  {institution.name ? 'Change' : 'Choose'}
                </button>
              </div>
            )}
            {/* Stays after a choice too: it heads the country box as "I am currently in or just finished" heads the stages. */}
            <p className="starting-point-modal__step">
              1. Choose your country first
            </p>
            <label className="entry-point-selector__country starting-point-modal__country">
              <span className="starting-point-modal__flag" aria-hidden="true">
                {originCountry ? COUNTRY_FLAG[originCountry] : '🌍'}
              </span>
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
                <p className="starting-point-modal__step">
                  2. I am currently in or just finished
                </p>
                <div className={`entry-point-selector__tiers${originCountry === null ? ' entry-point-selector__tiers--disabled' : ''}`}>
                  {TIER_ORDER.map((t) => (
                    <button key={t} type="button" className="entry-point-selector__tier" disabled={originCountry === null} onClick={() => setTier(t)}>
                      <span className="starting-point-modal__tier-icon" aria-hidden="true">
                        {TIER_ICON[t]}
                      </span>
                      <span className="starting-point-modal__tier-text">
                        {t === 'secondary' ? terms.secondary : TIER_LABEL[t]}
                        {t === 'preu' && <span className="entry-point-selector__tier-note"> (e.g. {terms.preuExamples})</span>}
                      </span>
                      <span className="starting-point-modal__chevron" aria-hidden="true">
                        ›
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {tier === 'secondary' && (
              <>
                <button type="button" className="entry-point-selector__back" onClick={() => setTier(null)}>
                  ← Back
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
                  ← Back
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
                  ← Back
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
      {pendingPick &&
        createPortal(
          <div className="modal-overlay" onClick={() => setPendingPick(null)} {...WALL_GARDEN_EXEMPT_PROPS}>
            <div className="modal-surface pathway-delete-confirm" role="alertdialog" aria-label="Change starting point" onClick={(e) => e.stopPropagation()}>
              <p className="pathway-delete-confirm__text">
                Changing your starting point clears the {pathwayCount === 1 ? 'pathway' : `${pathwayCount} pathways`} on your canvas. Change anyway?
              </p>
              <div className="pathway-delete-confirm__actions">
                <button type="button" className="pathway-delete-confirm__yes" onClick={() => onChange(pendingPick)}>
                  Yes, change
                </button>
                <button type="button" className="pathway-delete-confirm__no" autoFocus onClick={() => setPendingPick(null)}>
                  Keep mine
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
