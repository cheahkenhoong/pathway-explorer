import { SampleResultsNote } from '../panels/SampleResultsNote';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { GraphNode } from '../../types/graph';
import type { StepOption } from '../../graph/traversal';
import type { Pathway, PathwayTreeNode } from '../../types/pathway';
import type { GraphIndex } from '../../graph/traversal';
import type { SpecialScholarship, SpecialScholarshipCategory } from '../../types/scholarship';
import type { MeritTierInfo } from '../../graph/meritTier';
import type { PathwayActions } from '../../hooks/useGraphState';
import { formatCost, formatExactCost, formatMYR, formatSmallMYR } from '../../utils/format';
import { computeEffectiveOffering } from '../../graph/effectiveProperties';
import type { PercentRange } from '../../engines/scholarships';
import { computeFeeBreakdown, rangeOf, waiverRangeAcrossTiers, widestWaiverRange } from '../../engines/scholarships';
import { scholarships as meritScholarshipData, universities } from '../../graph/pathwayData';
import { specialScholarshipsForNode } from '../../graph/specialScholarships';
import { evaluateInstantWaivers, instantWaiverContextFor, instantWaiverTotalMYR } from '../../graph/instantWaivers';
import type { InstantWaiverEntry, InstantWaiverStudent } from '../../graph/instantWaivers';
import { nearestRealAncestor } from '../../graph/summary';
import { shortQualificationName } from '../../graph/qualificationLabel';
import { MeritScholarshipQualified } from './MeritScholarshipQualified';
import { usePtptnSettings } from '../../hooks/usePtptn';
import { useSampleLevels } from '../../hooks/useSampleLevels';
import type { PtptnInstitutionType } from '../../engines/ptptn';
import type { PtptnStudyLevelKey } from '../../engines/types';
import {
  PTPTN_STUDY_LEVEL_LABEL,
  PTPTN_STUDY_LEVEL_ORDER,
  ptptnAnnualAmount,
  ptptnFundingTier,
  ptptnInstitutionType,
  ptptnLoanRowFor,
  ptptnLoanRowForType,
  ptptnLoanUnavailableNotes,
  ptptnProgrammeYears,
  ptptnStudyLevelForNode,
} from '../../engines/ptptn';
import { OPEN_FEES_SCHOLARSHIPS_EVENT, openEntryRequirementPopup, openUniversitiesCoursesPopup, takeReturnAfterPopup } from './scrollToCard';
import type { FeesScholarshipsTarget } from './scrollToCard';
import { PtptnStatusPicker } from '../layout/PtptnStatusPicker';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';

/** Fill-completion state for a card-popup-button's tile tint/badge — independent duplicate of
 * EntryRequirementButton.tsx's / UniversitiesCoursesButton.tsx's own identical fillState (see this
 * codebase's "independent literal copies over coupling" convention). */
function fillState(filled: number, total: number): 'empty' | 'partial' | 'full' {
  if (filled <= 0) return 'empty';
  if (filled >= total) return 'full';
  return 'partial';
}

const SPECIAL_SCHOLARSHIP_CATEGORY_LABEL: Record<SpecialScholarshipCategory, string> = {
  sports: 'Sports',
  community: 'Community',
  waiver: 'Conditional waiver',
};

/** The tickable list behind either the "Other scholarships" or "Fee waivers" row — same list UI,
 * reused for both categories (see types/scholarship.ts's own doc comment for what distinguishes
 * them), just pointed at a different `items` slice. */
function SpecialScholarshipListModal({
  title,
  items,
  selections,
  hasSelectedInstitution,
  stackedMYR,
  onToggle,
  onClose,
}: {
  title: string;
  items: SpecialScholarship[];
  selections: Record<string, { selected: boolean; amountMYR: number }>;
  hasSelectedInstitution: boolean;
  stackedMYR: number;
  onToggle: (id: string, amountRangeMYR: { min: number; max: number }) => void;
  onClose: () => void;
}) {
  return (
    <FeeBoxModal title={title} onClose={onClose}>
      <div className="scholarship-reminder" role="note">
        <strong>Choose freely, but read the criteria first.</strong> These are not automatic: the university must confirm, and some need an interview. Tick what you like and our counsellors will check.
      </div>
      {!hasSelectedInstitution && <p className="detail-panel__hint">Select a university first to tick these.</p>}
      <ul className="scholarship-list scholarship-list--special">
        {items.map((s) => {
          const selection = selections[s.id];
          const checked = selection?.selected ?? false;
          return (
            <li key={s.id} className={`scholarship-list__item${hasSelectedInstitution ? '' : ' scholarship-list__item--locked'}`}>
              <label className="scholarship-list__checkbox-row">
                <input
                  type="checkbox"
                  className="tick-checkbox"
                  checked={checked}
                  disabled={!s.indicativeAmountMYR || !hasSelectedInstitution}
                  onChange={() => s.indicativeAmountMYR && onToggle(s.id, s.indicativeAmountMYR)}
                />
                <span className="scholarship-list__category-badge">{SPECIAL_SCHOLARSHIP_CATEGORY_LABEL[s.category]}</span>
                <span className="scholarship-list__name">{s.name}</span>
                {s.indicativeAmountMYR && (
                  <span className="scholarship-list__amount">
                    {checked
                      ? formatExactCost(selection.amountMYR)
                      : formatCost({ minMYR: s.indicativeAmountMYR.min, maxMYR: s.indicativeAmountMYR.max })}
                  </span>
                )}
              </label>
              <p className="scholarship-list__description">{s.description}</p>
              <p className="scholarship-list__criteria">
                <strong>Criteria:</strong> {s.criteria}
              </p>
            </li>
          );
        })}
      </ul>
      {stackedMYR > 0 && (
        <p className="detail-panel__hint scholarship-list__stacked-total">
          Selected: <strong>{formatExactCost(stackedMYR)}</strong> — see the Fees Breakdown & Scholarships section for your net fee.
        </p>
      )}
    </FeeBoxModal>
  );
}

/** The small box a receipt line opens: same chrome as the other pop-ups, stacked over the receipt, closed with Done. */
function FeeBoxModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-surface other-scholarships-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title">{title}</span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body">{children}</div>
        <ModalDoneFooter onClose={onClose} />
      </div>
    </div>
  );
}

/** The university's instant waivers: the ones that apply to this student are ticked for them (untick one you won't use), the
 * rest are greyed out with the reason, and cannot be ticked. */
function InstantWaiversModal({
  entries,
  optOuts,
  onToggle,
  onClose,
}: {
  entries: InstantWaiverEntry[];
  optOuts: readonly string[];
  onToggle: (waiverId: string) => void;
  onClose: () => void;
}) {
  const applying = entries.filter((e) => e.applies);
  return (
    <FeeBoxModal title="Instant waivers" onClose={onClose}>
      <div className="scholarship-reminder scholarship-reminder--instant" role="note">
        <strong>These apply automatically</strong> when your situation matches. Indicative amounts.
      </div>
      {entries.length === 0 && <p className="detail-panel__hint">This university has no instant waivers.</p>}
      <ul className="scholarship-list scholarship-list--special">
        {entries.map((e) => {
          const on = e.applies && !optOuts.includes(e.rule.id);
          return (
            <li key={e.rule.id} className={`scholarship-list__item${e.applies ? '' : ' scholarship-list__item--locked scholarship-list__item--not-applicable'}`}>
              <label className="scholarship-list__checkbox-row">
                <input type="checkbox" className="tick-checkbox" checked={on} disabled={!e.applies} onChange={() => onToggle(e.rule.id)} />
                <span className="scholarship-list__category-badge scholarship-list__category-badge--instant">Instant</span>
                <span className="scholarship-list__name">{e.rule.label}</span>
                <span className="scholarship-list__amount">
                  {e.amountLabel}
                  {e.rule.amount.currency !== 'MYR' && <small> ≈ {formatSmallMYR(e.amountMYR)}</small>}
                </span>
              </label>
              <p className="scholarship-list__criteria">
                <strong>Who gets it:</strong> {e.condition}
              </p>
              {!e.applies && e.reason && <p className="scholarship-list__why-not">{e.reason}</p>}
            </li>
          );
        })}
      </ul>
      {applying.length > 0 && (
        <p className="detail-panel__hint scholarship-list__stacked-total">
          {instantWaiverTotalMYR(entries, optOuts) > 0 ? (
            <>
              Counted toward your fees: <strong>{formatSmallMYR(instantWaiverTotalMYR(entries, optOuts))}</strong>
            </>
          ) : (
            'All switched off, so nothing is counted. Tick one to count it again.'
          )}
        </p>
      )}
    </FeeBoxModal>
  );
}

type BoxKey = 'merit' | 'instantWaivers' | 'feeWaivers' | 'otherScholarships' | 'ptptn';

/** One line of the fee receipt below the gross fee: an include box (where the line can be switched off), its name and a chip that
 * opens the box where it is set, and its amount. Each line is its own tinted band so it reads as something to open. */
function FeeLine({
  shade,
  checkbox,
  name,
  chip,
  chipTone,
  amount,
  onOpen,
}: {
  shade: 'a' | 'b';
  checkbox?: ReactNode;
  name: string;
  chip: string;
  chipTone: 'todo' | 'done' | 'view';
  amount: string;
  onOpen: () => void;
}) {
  // A fixed grid (tick box | name | chip | amount) so the chips line up in one column down the receipt.
  return (
    <div className={`fee-line fee-line--${shade}`}>
      <span className="fee-line__check">{checkbox}</span>
      <button type="button" className="fee-line__name" onClick={onOpen}>
        {name}
      </button>
      <button type="button" className={`fee-line__chip fee-line__chip--${chipTone}`} onClick={onOpen}>
        {chip} ›
      </button>
      <span className="fee-line__amount">{amount}</span>
    </div>
  );
}

type PtptnFundingTierKey = 'max' | 'tier75' | 'tier50';

/** Same three household-income categories as PtptnStatusPicker.tsx's own INCOME_CATEGORY_OPTIONS
 * (independent copy, tier-keyed instead of category-keyed since 'above_ceiling' has no tier at
 * all — see this codebase's "independent literal copies over coupling" convention). Short labels
 * since these head a table column here, unlike the picker's own full-sentence radio labels. */
const PTPTN_TIER_LABEL: Record<PtptnFundingTierKey, string> = {
  max: 'STR recipient',
  tier75: 'Below RM8,000/mth',
  tier50: 'RM8,000+ (to RM50,000)',
};

const PTPTN_TIER_ORDER: readonly PtptnFundingTierKey[] = ['max', 'tier75', 'tier50'];

const PTPTN_INSTITUTION_TYPE_LABEL: Record<PtptnInstitutionType, string> = {
  IPTA: 'Public universities (IPTA)',
  IPTS: 'Private institutions (IPTS)',
};

/** The FULL PTPTN loan-amount structure — every study level, at both institution types, across
 * every income tier — per explicit user request to see the whole table rather than just this
 * card's own row. Annual RM figures (the sourced table's own unit, undistorted by however many
 * years this specific programme happens to run — the fee row above already shows that totalled
 * estimate). Highlights this card's own study-level row, and within it the exact cell matching
 * the student's own resolved institution type + income tier, so "why this card got this figure"
 * is visible at a glance against the full structure around it. */
function PtptnFullStructureDisclosure({
  currentStudyLevel,
  currentInstitutionType,
  currentTier,
}: {
  currentStudyLevel: PtptnStudyLevelKey | null;
  currentInstitutionType: PtptnInstitutionType | null;
  currentTier: PtptnFundingTierKey | null;
}) {
  return (
    <details className="tier-ladder-disclosure" open>
      <summary>See the full PTPTN loan amount structure</summary>
      {(['IPTA', 'IPTS'] as const).map((institutionType) => (
        <table key={institutionType} className="tier-ladder ptptn-structure-table">
          <caption>{PTPTN_INSTITUTION_TYPE_LABEL[institutionType]}</caption>
          <thead>
            <tr>
              <th>Study level</th>
              {PTPTN_TIER_ORDER.map((tier) => (
                <th key={tier} className={tier === currentTier ? 'tier-ladder__row--current' : undefined}>
                  {PTPTN_TIER_LABEL[tier]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PTPTN_STUDY_LEVEL_ORDER.map((level) => {
              const row = ptptnLoanRowForType(level, institutionType);
              const isCurrentRow =
                level === currentStudyLevel && (currentInstitutionType === null || currentInstitutionType === institutionType);
              return (
                <tr key={level} className={isCurrentRow ? 'tier-ladder__row--current' : undefined}>
                  <td>{PTPTN_STUDY_LEVEL_LABEL[level]}</td>
                  {PTPTN_TIER_ORDER.map((tier) => (
                    <td key={tier}>{row ? formatMYR(ptptnAnnualAmount(row, tier)) : '—'}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
    </details>
  );
}

interface PtptnLoanInfo {
  studyLevelLabel: string;
  amountMYR: { min: number; max: number } | null;
  years: { min: number; max: number } | null;
  /** Why PTPTN gives no amount here, as short bullet points. */
  notes: string[] | null;
  /** True when this study level/institution IS PTPTN-funded and only the funding tier itself is
   * missing (student hasn't answered the family-income question) — distinct from `reason`, which
   * covers every case where PTPTN genuinely doesn't fund this combination at all. Drives the
   * "RM??" amount display and the purple hyperlink box below, instead of a plain hint. */
  tierUnknown: boolean;
  includeToggle: { checked: boolean; onChange: (checked: boolean) => void };
  /** The raw study-level key `studyLevelLabel` is the display name for — feeds
   * PtptnFullStructureDisclosure below, which highlights this row within the full structure. */
  studyLevel: PtptnStudyLevelKey;
  /** Resolved once an institution is selected (from its scholarship_profile) — null (both
   * IPTA/IPTS shown, neither highlighted) while none is picked yet. */
  institutionType: PtptnInstitutionType | null;
  /** Which income tier is the student's own — null before they've answered the income question
   * (or if their income is above the ceiling, which has no tier at all). */
  currentTier: PtptnFundingTierKey | null;
}

interface FeesScholarshipsButtonProps {
  treeNodeId: string;
  actions: PathwayActions;
  treeNode: PathwayTreeNode;
  /** The credit-transfer-adjusted display node (see graph/effectiveProperties.ts) — same node
   * GraphCanvas already computes as `displayNode`, used for its cost/duration/field/countryDestination. */
  node: GraphNode;
  institutions: StepOption[];
  creditTransferMonths: number;
  meritTier: MeritTierInfo | null;
  /** Where to draw the "You Saved" / "Potential Savings" banner. Undefined: under this button. null: the slot
   * isn't mounted yet (draw nothing for now). An element: draw it there. */
  savingsSlot?: HTMLElement | null;
  /** True until step 1 (Enter Results) and step 2 (Choose Uni & Course) are both complete: the button shows a lock and does not open. */
  locked?: boolean;
  /** For the merit scheme box and the instant waivers: the pathway, the graph, the card's own graph node and the student facts. */
  pathway: Pathway;
  index: GraphIndex;
  graphNode: GraphNode;
  instantStudent: InstantWaiverStudent;
}

/**
 * Floating pill below the Entry Requirement button — opens the full "Fees Breakdown &
 * Scholarships" + "PTPTN loan" content in a popup, moved verbatim out of the old side panel. Shows
 * "?" while the merit scholarship is still pending prior-programme results, "✓" once any resolved
 * fee outcome exists (including a genuine "no scholarship" result). Always mounted per card;
 * returns null internally when this node has no fee-related content at all.
 */
export function FeesScholarshipsButton({ treeNodeId, actions, treeNode, node, institutions, creditTransferMonths, meritTier, savingsSlot, locked = false, pathway, index, graphNode, instantStudent }: FeesScholarshipsButtonProps) {
  const [open, setOpen] = useState(false);
  // The small box on top of the receipt (merit scheme, instant waivers, conditional waivers, other scholarships, PTPTN status).
  const [activeBox, setActiveBox] = useState<BoxKey | null>(null);
  // Set when the Cost Summary opened one of this card's boxes: closing THAT box brings the Cost Summary back (see scrollToCard.ts).
  const returnAfterClose = useRef<(() => void) | null>(null);
  const closeBox = () => {
    setActiveBox(null);
    const returnTo = returnAfterClose.current;
    returnAfterClose.current = null;
    returnTo?.();
  };
  const closeReceipt = () => {
    setOpen(false);
    returnAfterClose.current = null;
  };
  const ptptnSettings = usePtptnSettings();
  const sampleLevels = useSampleLevels(treeNodeId);

  // Lets the Cost Summary's links open these pop-ups for this card (see scrollToCard.ts). While step 3 is still locked,
  // the click goes to the step that unlocks it: the results box while results are missing, else the university list.
  useEffect(() => {
    const handleOpenRequest = (event: Event) => {
      const { treeNodeId: requested, target } = (event as CustomEvent<{ treeNodeId: string; target: FeesScholarshipsTarget }>).detail;
      if (requested !== treeNodeId) return;
      if (locked) {
        if (meritTier?.resultsPending) openEntryRequirementPopup(treeNodeId);
        else openUniversitiesCoursesPopup(treeNodeId);
        return;
      }
      // The Cost Summary link opens just that line's box (the receipt stays closed behind it); Done goes back to the Cost Summary.
      returnAfterClose.current = takeReturnAfterPopup();
      setActiveBox(target);
    };
    window.addEventListener(OPEN_FEES_SCHOLARSHIPS_EVENT, handleOpenRequest);
    return () => window.removeEventListener(OPEN_FEES_SCHOLARSHIPS_EVENT, handleOpenRequest);
  }, [treeNodeId, locked]);

  const selectedInstitutionId = treeNode.selectedInstitutionId;
  const customInstitutionName = treeNode.customInstitutionName;
  const selectedOption = institutions.find(({ node: i }) => i.id === selectedInstitutionId);
  const selectedOffering =
    selectedOption?.edge.offeringDurationMonths !== undefined && selectedOption?.edge.offeringCostMYR !== undefined
      ? computeEffectiveOffering(selectedOption.edge.offeringDurationMonths, selectedOption.edge.offeringCostMYR, creditTransferMonths)
      : null;
  const grossFeeRange = selectedOffering
    ? { min: selectedOffering.costMYR, max: selectedOffering.costMYR }
    : node.cost
      ? { min: node.cost.minMYR, max: node.cost.maxMYR }
      : null;
  const feeBreakdown =
    meritTier?.waiverPercent && grossFeeRange ? computeFeeBreakdown(grossFeeRange, meritTier.waiverPercent) : null;

  const ukAuScholarshipPercent: PercentRange | null =
    node.countryDestination === 'UK' || node.countryDestination === 'AU'
      ? selectedOption?.edge.offeringScholarshipPct !== undefined
        ? { min: selectedOption.edge.offeringScholarshipPct, max: selectedOption.edge.offeringScholarshipPct }
        : rangeOf(institutions.map((i) => i.edge.offeringScholarshipPct))
      : null;
  const ukAuFeeBreakdown =
    ukAuScholarshipPercent && grossFeeRange ? computeFeeBreakdown(grossFeeRange, ukAuScholarshipPercent) : null;
  const selectedUniForLadder = selectedInstitutionId
    ? universities.find((u) => `inst-${u.id}` === selectedInstitutionId)
    : undefined;

  const hasSelectedInstitution = selectedInstitutionId !== null || customInstitutionName !== null;
  // Split by category: "Other Scholarships" (sports/community — competitive, needs a trial or
  // documentation) vs "Fee Waivers" (category 'waiver' — administrative, meet a plain condition
  // and it applies) — per explicit user request, these are now two separate rows/popups instead
  // of one combined "Other scholarships" list. See types/scholarship.ts's own doc comment.
  const allSpecialScholarships: SpecialScholarship[] = specialScholarshipsForNode(node);
  const otherScholarships = allSpecialScholarships.filter((s) => s.category !== 'waiver');
  const feeWaivers = allSpecialScholarships.filter((s) => s.category === 'waiver');
  const hasOtherScholarships = otherScholarships.length > 0;
  const hasFeeWaivers = feeWaivers.length > 0;
  const specialScholarshipSelections = treeNode.specialScholarshipSelections ?? {};
  function stackedFor(items: SpecialScholarship[]): number {
    return items.reduce((sum, s) => sum + (specialScholarshipSelections[s.id]?.selected ? specialScholarshipSelections[s.id].amountMYR : 0), 0);
  }
  // Raw ticked totals — what's actually checked inside each category's own popup, unaffected by
  // the category-wide include checkbox below. , and it deliberately keeps its value even while the outer checkbox is
  // off, so re-ticking it back on doesn't lose anything.
  const stackedOtherScholarshipsMYR = stackedFor(otherScholarships);
  const stackedFeeWaiversMYR = stackedFor(feeWaivers);
  // The category-wide "count this toward my net fee" checkbox on each row — see
  // PathwayTreeNode.otherScholarshipsIncluded/feeWaiversIncluded's doc comment. Independent of
  // which individual items are ticked inside the popup (stackedOtherScholarshipsMYR/
  // stackedFeeWaiversMYR above stay untouched when this is off).
  const otherScholarshipsIncluded = treeNode.otherScholarshipsIncluded !== false;
  const feeWaiversIncluded = treeNode.feeWaiversIncluded !== false;
  const effectiveOtherScholarshipsMYR = otherScholarshipsIncluded ? stackedOtherScholarshipsMYR : 0;
  const effectiveFeeWaiversMYR = feeWaiversIncluded ? stackedFeeWaiversMYR : 0;
  // Combined total — every downstream consumer that doesn't care about the other-scholarships-vs-
  // fee-waivers distinction (total saved banner, PTPTN's starting fee, potential-savings range)
  // just wants the grand total actually counting toward net fee right now.
  const stackedDiscount = effectiveOtherScholarshipsMYR + effectiveFeeWaiversMYR;

  const chosenCount = (items: SpecialScholarship[]) => items.filter((s) => specialScholarshipSelections[s.id]?.selected).length;
  const ancestorTreeNode = nearestRealAncestor(pathway, treeNodeId);
  const qualificationName = ancestorTreeNode ? shortQualificationName(ancestorTreeNode.graphNodeId, index.graph.nodes[ancestorTreeNode.graphNodeId]) : 'previous';

  const ptptnStudyLevel = ptptnSettings.originCountry === 'MY' ? ptptnStudyLevelForNode(node) : null;
  const ptptnTier = ptptnFundingTier(ptptnSettings);

  function ptptnAnnualForOptionAtTier(opt: StepOption, tier: PtptnFundingTierKey): number | null {
    if (!ptptnStudyLevel) return null;
    const uni = universities.find((u) => `inst-${u.id}` === opt.node.id);
    if (!uni) return null;
    const row = ptptnLoanRowFor(ptptnStudyLevel, uni);
    return row ? ptptnAnnualAmount(row, tier) : null;
  }

  const ptptnSelectedUni = selectedOption ? universities.find((u) => `inst-${u.id}` === selectedOption.node.id) : undefined;
  const ptptnAnnualRange: PercentRange | null = ptptnStudyLevel && ptptnTier
    ? selectedOption
      ? (() => {
          const amt = ptptnAnnualForOptionAtTier(selectedOption, ptptnTier);
          return amt !== null ? { min: amt, max: amt } : null;
        })()
      : rangeOf(institutions.map((opt) => ptptnAnnualForOptionAtTier(opt, ptptnTier) ?? undefined))
    : null;
  const ptptnYearsRange: PercentRange | null = ptptnStudyLevel
    ? selectedOffering
      ? { min: ptptnProgrammeYears(selectedOffering.durationMonths), max: ptptnProgrammeYears(selectedOffering.durationMonths) }
      : node.duration
        ? { min: ptptnProgrammeYears(node.duration.minMonths), max: ptptnProgrammeYears(node.duration.maxMonths) }
        : null
    : null;
  const ptptnTotalRange =
    ptptnAnnualRange && ptptnYearsRange
      ? { min: ptptnAnnualRange.min * ptptnYearsRange.min, max: ptptnAnnualRange.max * ptptnYearsRange.max }
      : null;

  // Distinct from every other reason below: the loan IS funded here, PTPTN just hasn't been told
  // the student's income tier yet — this is the one case that gets the "RM??" + purple hyperlink
  // treatment (mirroring Merit Scholarship's own pending-state box) rather than a plain hint.
  const ptptnTierUnknown = ptptnStudyLevel !== null && ptptnSettings.incomeCategory === null;

  const ptptnNotes: string[] | null = !ptptnStudyLevel
    ? null
    : ptptnTierUnknown
      ? null
      : ptptnSettings.incomeCategory === 'above_ceiling'
        ? ['Adjusted household income is above the RM50,000/month PTPTN ceiling, so not eligible for a PTPTN loan.']
        : ptptnTotalRange
          ? null
          : selectedOption && ptptnSelectedUni
            ? ptptnLoanUnavailableNotes(ptptnStudyLevel, ptptnSelectedUni)
            : (institutions
                .map((opt) => {
                  const uni = universities.find((u) => `inst-${u.id}` === opt.node.id);
                  return uni ? ptptnLoanUnavailableNotes(ptptnStudyLevel, uni) : null;
                })
                .find((r) => r !== null) ?? ['PTPTN loan data is not available for this offering.']);

  const ptptnInfo: PtptnLoanInfo | null = ptptnStudyLevel
    ? {
        studyLevelLabel: PTPTN_STUDY_LEVEL_LABEL[ptptnStudyLevel],
        amountMYR: ptptnTotalRange,
        years: ptptnYearsRange,
        notes: ptptnNotes,
        tierUnknown: ptptnTierUnknown,
        includeToggle: {
          checked: treeNode.ptptnLoanIncluded !== false,
          onChange: (included) => actions.setPtptnLoanIncluded(treeNodeId, included),
        },
        studyLevel: ptptnStudyLevel,
        institutionType: ptptnSelectedUni ? ptptnInstitutionType(ptptnSelectedUni) : null,
        currentTier: ptptnTier,
      }
    : null;
  const meritScholarshipIncluded = treeNode.meritScholarshipIncluded !== false;
  // Instant waivers: automatic, worked out from this university, course field, starting qualification and country. Opt-outs are
  // the only thing stored. A hand-typed university has none.
  const instantEntries: InstantWaiverEntry[] =
    selectedInstitutionId && customInstitutionName === null ? evaluateInstantWaivers(instantWaiverContextFor(graphNode, selectedInstitutionId, instantStudent)) : [];
  const instantOptOuts = treeNode.instantWaiverOptOuts ?? [];
  const hasInstantWaivers = instantEntries.length > 0;
  const instantAppliedCount = instantEntries.filter((e) => e.applies && !instantOptOuts.includes(e.rule.id)).length;
  const instantMYR = instantWaiverTotalMYR(instantEntries, instantOptOuts);
  // The fee lines, all automatic: gross, less the merit scholarship, fee waivers and other scholarships (each only while its
  // include box is ticked), the net fee, then less the PTPTN loan.
  const meritScholarshipApplies = meritTier !== null || ukAuFeeBreakdown !== null;
  const meritPending = meritTier?.resultsPending === true;
  const activeFeeBreakdown = feeBreakdown ?? ukAuFeeBreakdown;
  const afterMerit = grossFeeRange ? (activeFeeBreakdown && meritScholarshipIncluded ? activeFeeBreakdown.netMYR : grossFeeRange) : null;
  const netFees = afterMerit ? { min: Math.max(0, afterMerit.min - instantMYR - stackedDiscount), max: Math.max(0, afterMerit.max - instantMYR - stackedDiscount) } : null;
  const ptptnIncluded = ptptnInfo !== null && ptptnInfo.amountMYR !== null && ptptnInfo.includeToggle.checked;
  const netAfterPtptn =
    netFees && ptptnInfo
      ? ptptnIncluded && ptptnInfo.amountMYR
        ? { min: Math.max(0, netFees.min - ptptnInfo.amountMYR.min), max: Math.max(0, netFees.max - ptptnInfo.amountMYR.max) }
        : netFees
      : null;

  if (meritTier === null && ukAuFeeBreakdown === null && ptptnInfo === null) return null;

  // Green only once "2. Choose Uni & Course" is also fulfilled (an institution picked) — the fee
  // figures shown before that are still an indicative range across every institution, not the
  // resolved numbers picking one produces, so a tick here would read as more "done" than it is.
  const status: 'pending' | 'done' = !hasSelectedInstitution || meritTier?.resultsPending ? 'pending' : 'done';

  // Fill-completion count for the tile's N/M badge and background tint — one item per applicable
  // section shown below (Merit/Tuition Scholarship, Other Scholarships, Fee Waivers, PTPTN loan),
  // per explicit user request, rather than the generic "results entered + university chosen" duo
  // this used to track. A section that doesn't apply to this node (e.g. no special scholarships
  // here, or PTPTN outside Malaysia) is left out of the denominator entirely, not counted as
  // unfulfilled.
  const meritScholarshipFulfilled = meritTier
    ? hasSelectedInstitution && !meritTier.resultsPending
    : hasSelectedInstitution; // ukAuFeeBreakdown path — never results-gated, only needs a university
  const otherScholarshipFulfilled = hasSelectedInstitution;
  const feeWaiverFulfilled = hasSelectedInstitution;
  const ptptnFulfilled = ptptnInfo !== null && !ptptnInfo.tierUnknown;
  const feesItems = [
    meritScholarshipApplies ? meritScholarshipFulfilled : null,
    hasOtherScholarships ? otherScholarshipFulfilled : null,
    hasFeeWaivers ? feeWaiverFulfilled : null,
    ptptnInfo ? ptptnFulfilled : null,
  ].filter((item): item is boolean => item !== null);
  const feesCounts = {
    filled: feesItems.filter(Boolean).length,
    total: feesItems.length,
  };
  const feesFillState = fillState(feesCounts.filled, feesCounts.total);

  // The crystallized scholarship total — real deduction only (feeBreakdown/ukAuFeeBreakdown are
  // both null during meritTier.resultsPending and for the excluded/below-tier synthetic-zero
  // cases built inline further down, so this is naturally 0 until a real waiver is known), plus
  // any ticked "Other scholarships". Deliberately excludes the PTPTN loan — that's borrowed money,
  // not a scholarship saving. Respects the include-toggle the same way the fee rows below do, so
  // this always matches what's actually being subtracted from the net fee right now.
  const meritDeductionMYR = activeFeeBreakdown && meritScholarshipIncluded ? activeFeeBreakdown.deductionMYR.min : 0;
  const totalSavedMYR = hasSelectedInstitution ? meritDeductionMYR + instantMYR + stackedDiscount : 0;

  // "Potential Savings" — the not-yet-crystallized counterpart to totalSavedMYR above, shown
  // instead of it in any of the three states status:'pending' covers (neither ① nor ② done, only
  // ①, or only ②). Tier-based merit fields only — diplomaProgressionNote's flat CGPA-based path
  // has no tier ladder to range across, so it's left showing nothing extra here, same as before.
  // Naturally null (nothing shown) wherever waiverRangeAcrossTiers/widestWaiverRange already
  // return null for the same reasons waiverFor would exclude a resolved figure (Medicine/
  // Dentistry, a PUBLIC-profile university) — per explicit user direction not to show a range
  // that's genuinely always going to be zero.
  const isTierBasedMerit = meritTier !== null && meritTier.diplomaProgressionNote === undefined;
  // Same Foundation-level Medicine/Dentistry carve-out as computeMeritTierForNode.ts's own
  // identical line — independent copy per this codebase's "independent literal copies over
  // coupling" convention (see UniversitiesCoursesButton.tsx's netFeeForRow for a third copy).
  const applyMedDentExclusion = !node.id.startsWith('foundation-');
  let potentialSavingsRange: { min: number; max: number } | null = null;
  let needsResults = false;
  let needsUniversity = false;

  if (status === 'pending' && grossFeeRange) {
    if (ukAuFeeBreakdown) {
      // UK/AU tuition scholarships are a fixed per-offering percentage, never gated on results —
      // so the only "not yet done" state for them is university-not-chosen (① never applies).
      potentialSavingsRange = ukAuFeeBreakdown.deductionMYR;
      needsUniversity = true;
    } else if (isTierBasedMerit && hasSelectedInstitution && meritTier?.resultsPending && selectedUniForLadder) {
      const tierRange = waiverRangeAcrossTiers(selectedUniForLadder, node.field, meritScholarshipData, applyMedDentExclusion);
      if (tierRange) {
        const breakdown = computeFeeBreakdown(grossFeeRange, tierRange);
        potentialSavingsRange = { min: breakdown.deductionMYR.min + instantMYR + stackedDiscount, max: breakdown.deductionMYR.max + instantMYR + stackedDiscount };
        needsResults = true;
      }
    } else if (isTierBasedMerit && !hasSelectedInstitution && feeBreakdown) {
      potentialSavingsRange = feeBreakdown.deductionMYR;
      needsUniversity = true;
    } else if (isTierBasedMerit && !hasSelectedInstitution) {
      const widestRange = widestWaiverRange(node.field, meritScholarshipData, applyMedDentExclusion);
      if (widestRange) {
        potentialSavingsRange = computeFeeBreakdown(grossFeeRange, widestRange).deductionMYR;
        needsResults = true;
        needsUniversity = true;
      }
    }
  }

  const onSetMeritScholarshipIncluded = (included: boolean) => actions.setMeritScholarshipIncluded(treeNodeId, included);
  const onSetOtherScholarshipsIncluded = (included: boolean) => actions.setOtherScholarshipsIncluded(treeNodeId, included);
  const onSetFeeWaiversIncluded = (included: boolean) => actions.setFeeWaiversIncluded(treeNodeId, included);
  const onToggleSpecialScholarship = (scholarshipId: string, amountRangeMYR: { min: number; max: number }) =>
    actions.toggleSpecialScholarship(treeNodeId, scholarshipId, amountRangeMYR);

  // The ancestor's results are entered on THIS SAME card's own "Enter … Results" popup
  // now (see EntryRequirementButton.tsx), not on the ancestor's own card — so this just opens that
  // sibling button's popup rather than navigating anywhere. Close this popup first — both are
  // fixed-position overlays at the same z-index, so leaving this one open would hide the other.
  const openMyEntryRequirements = () => {
    returnAfterClose.current = null;
    setActiveBox(null);
    setOpen(false);
    openEntryRequirementPopup(treeNodeId);
  };

  // Rendered into the slot GraphCanvas leaves between the programme card and the first button, so the
  // savings read as part of the card itself; with no slot given it stays under this button as before.
  const savingsBanner = (
    <>
      {totalSavedMYR > 0 ? (
        <p className="fees-savings-banner">You Saved {formatMYR(totalSavedMYR)}!</p>
      ) : (
        potentialSavingsRange && (
          <div className="fees-savings-banner fees-savings-banner--potential">
            <p className="fees-savings-banner__label">Potential Savings</p>
            <p className="fees-savings-banner__amount">
              {formatCost({ minMYR: potentialSavingsRange.min, maxMYR: potentialSavingsRange.max })}
            </p>
            <p className="fees-savings-banner__hint">
              Fill in
              {needsResults && (
                <span className="fees-savings-banner__icon" title="1. Enter your results">
                  ①
                </span>
              )}
              {needsResults && needsUniversity && ' &'}
              {needsUniversity && (
                <span className="fees-savings-banner__icon" title="2. Choose Uni & Course">
                  ②
                </span>
              )}
            </p>
          </div>
        )
      )}
    </>
  );

  return (
    <div className="card-popup-button">
      <button
        type="button"
        className={`card-popup-button__trigger card-popup-button__trigger--${locked ? 'locked' : feesFillState}`}
        disabled={locked}
        title={locked ? 'Complete 1. Enter Results and 2. Choose Uni & Course first' : undefined}
        onClick={() => setOpen(true)}
      >
        <span className="card-popup-button__label">
          <span>3. See Fees & Scholarships</span>
          {/* The scholarships and waivers counted so far (not the PTPTN loan, which is borrowed). */}
          {!locked && totalSavedMYR > 0 && <span className="card-popup-button__summary">{formatSmallMYR(totalSavedMYR)} in scholarships</span>}
        </span>
        <span className={`card-popup-button__status card-popup-button__status--${locked ? 'locked' : feesFillState}`}>
          {locked ? '🔒' : `${feesCounts.filled}/${feesCounts.total}`}
        </span>
      </button>
      {savingsSlot === undefined ? savingsBanner : savingsSlot && createPortal(savingsBanner, savingsSlot)}
      {open && !locked && (
        <div className="modal-overlay" onClick={closeReceipt}>
          <div className="modal-surface fees-scholarships-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-surface__header">
              <span className="modal-surface__title">3. See Fees & Scholarships</span>
              <button type="button" className="modal-surface__close" onClick={closeReceipt} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="modal-surface__body">
              <SampleResultsNote treeNodeId={treeNodeId} forMerit />
              <div className="detail-panel__section detail-panel__section--fees">
                <h3 className="detail-panel__section-title">
                  <span className="detail-panel__section-icon" aria-hidden="true">💰</span>Your Fees
                </h3>
                <p className="fee-receipt__hint">Tap a shaded line to see or choose what goes into it.</p>
                {grossFeeRange && (
                  <div className="fee-receipt">
                    <div className="fee-receipt__total fee-receipt__total--gross">
                      <span>Gross Fees</span>
                      <span>{formatCost({ minMYR: grossFeeRange.min, maxMYR: grossFeeRange.max })}</span>
                    </div>
                    {(() => {
                      let n = 0;
                      const shade = () => (n++ % 2 === 0 ? ('a' as const) : ('b' as const));
                      return (
                        <>
                          {meritScholarshipApplies && (
                            <FeeLine
                              shade={shade()}
                              checkbox={
                                hasSelectedInstitution && !meritPending ? (
                                  <input
                                    type="checkbox"
                                    className="fee-breakdown__deduction-checkbox tick-checkbox"
                                    checked={meritScholarshipIncluded}
                                    onChange={(e) => onSetMeritScholarshipIncluded(e.target.checked)}
                                    aria-label="Include the merit scholarship in this card's net fees"
                                  />
                                ) : undefined
                              }
                              name={ukAuFeeBreakdown ? 'less Tuition Scholarship' : 'less Merit Scholarship'}
                              chip={
                                meritPending
                                  ? 'Enter results'
                                  : !activeFeeBreakdown || activeFeeBreakdown.deductionMYR.max <= 0
                                    ? 'None apply'
                                    : meritScholarshipIncluded
                                      ? '1 applied'
                                      : 'See scheme'
                              }
                              chipTone={
                                meritPending
                                  ? 'todo'
                                  : meritScholarshipIncluded && activeFeeBreakdown && activeFeeBreakdown.deductionMYR.max > 0
                                    ? 'done'
                                    : 'view'
                              }
                              amount={
                                meritPending
                                  ? 'RM??'
                                  : meritScholarshipIncluded && activeFeeBreakdown && activeFeeBreakdown.deductionMYR.max > 0
                                    ? `−${formatCost({ minMYR: activeFeeBreakdown.deductionMYR.min, maxMYR: activeFeeBreakdown.deductionMYR.max })}`
                                    : '—'
                              }
                              onOpen={() => setActiveBox('merit')}
                            />
                          )}
                          {hasInstantWaivers && (
                            <FeeLine
                              shade={shade()}
                              checkbox={
                                <input
                                  type="checkbox"
                                  className="fee-breakdown__deduction-checkbox tick-checkbox"
                                  checked={instantAppliedCount > 0}
                                  disabled={!instantEntries.some((e) => e.applies)}
                                  onChange={(e) =>
                                    actions.setInstantWaiversOn(treeNodeId, instantEntries.filter((w) => w.applies).map((w) => w.rule.id), e.target.checked)
                                  }
                                  aria-label="Include the instant waivers in this card's net fees"
                                />
                              }
                              name="less Instant Waivers"
                              chip={instantAppliedCount > 0 ? `${instantAppliedCount} applied` : instantEntries.some((e) => e.applies) ? 'Switched off' : 'None apply'}
                              chipTone={instantAppliedCount > 0 ? 'done' : 'view'}
                              amount={instantMYR > 0 ? `−${formatSmallMYR(instantMYR)}` : '—'}
                              onOpen={() => setActiveBox('instantWaivers')}
                            />
                          )}
                          {hasFeeWaivers && (
                            <FeeLine
                              shade={shade()}
                              checkbox={
                                hasSelectedInstitution ? (
                                  <input
                                    type="checkbox"
                                    className="fee-breakdown__deduction-checkbox tick-checkbox"
                                    checked={feeWaiversIncluded}
                                    onChange={(e) => onSetFeeWaiversIncluded(e.target.checked)}
                                    aria-label="Include conditional waivers in this card's net fees"
                                  />
                                ) : undefined
                              }
                              name="less Conditional Waivers"
                              chip={chosenCount(feeWaivers) > 0 ? `${chosenCount(feeWaivers)} of ${feeWaivers.length} chosen` : 'Choose'}
                              chipTone={chosenCount(feeWaivers) > 0 ? 'done' : 'todo'}
                              amount={stackedFeeWaiversMYR === 0 ? 'RM??' : effectiveFeeWaiversMYR > 0 ? `−${formatExactCost(effectiveFeeWaiversMYR)}` : '—'}
                              onOpen={() => setActiveBox('feeWaivers')}
                            />
                          )}
                          {hasOtherScholarships && (
                            <FeeLine
                              shade={shade()}
                              checkbox={
                                hasSelectedInstitution ? (
                                  <input
                                    type="checkbox"
                                    className="fee-breakdown__deduction-checkbox tick-checkbox"
                                    checked={otherScholarshipsIncluded}
                                    onChange={(e) => onSetOtherScholarshipsIncluded(e.target.checked)}
                                    aria-label="Include other scholarships in this card's net fees"
                                  />
                                ) : undefined
                              }
                              name="less Other Scholarships"
                              chip={chosenCount(otherScholarships) > 0 ? `${chosenCount(otherScholarships)} of ${otherScholarships.length} chosen` : 'Choose'}
                              chipTone={chosenCount(otherScholarships) > 0 ? 'done' : 'todo'}
                              amount={stackedOtherScholarshipsMYR === 0 ? 'RM??' : effectiveOtherScholarshipsMYR > 0 ? `−${formatExactCost(effectiveOtherScholarshipsMYR)}` : '—'}
                              onOpen={() => setActiveBox('otherScholarships')}
                            />
                          )}
                          <div className="fee-receipt__total fee-receipt__total--net">
                            <span className="fee-receipt__net-label">Net Fees</span>
                            <span>{netFees ? formatCost({ minMYR: netFees.min, maxMYR: netFees.max }) : '—'}</span>
                          </div>
                          {ptptnInfo && (
                            <>
                              <FeeLine
                                shade={shade()}
                                checkbox={
                                  <input
                                    type="checkbox"
                                    className="fee-breakdown__deduction-checkbox tick-checkbox"
                                    checked={ptptnInfo.includeToggle.checked}
                                    onChange={(e) => ptptnInfo.includeToggle.onChange(e.target.checked)}
                                    aria-label="Include the PTPTN loan in this card's net fees"
                                    disabled={!ptptnInfo.amountMYR}
                                  />
                                }
                                name="less PTPTN Loan"
                                chip={ptptnInfo.tierUnknown ? 'Choose' : 'Status chosen'}
                                chipTone={ptptnInfo.tierUnknown ? 'todo' : 'done'}
                                amount={
                                  ptptnInfo.amountMYR
                                    ? ptptnIncluded
                                      ? `−${formatCost({ minMYR: ptptnInfo.amountMYR.min, maxMYR: ptptnInfo.amountMYR.max })}`
                                      : '—'
                                    : ptptnInfo.tierUnknown
                                      ? 'RM??'
                                      : '—'
                                }
                                onOpen={() => setActiveBox('ptptn')}
                              />
                              <div className="fee-receipt__total fee-receipt__total--net">
                                <span>
                                  <span className="fee-receipt__net-label">Net Fees</span> after PTPTN loan
                                </span>
                                <span>{netAfterPtptn ? formatCost({ minMYR: netAfterPtptn.min, maxMYR: netAfterPtptn.max }) : '—'}</span>
                              </div>
                            </>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
            <ModalDoneFooter onClose={closeReceipt} />
          </div>
        </div>
      )}

      {activeBox === 'merit' && (
        <FeeBoxModal title={ukAuFeeBreakdown ? 'Tuition Scholarship' : 'Merit Scholarship'} onClose={closeBox}>
          <MeritScholarshipQualified
            meritTier={meritTier}
            graphNode={graphNode}
            treeNode={treeNode}
            index={index}
            meritDeduction={activeFeeBreakdown?.deductionMYR ?? null}
            grossFeeRange={grossFeeRange}
            qualificationName={qualificationName}
            openScheme
          />
          {ancestorTreeNode && !ukAuFeeBreakdown && (
            <p className="merit-qualified__results-link">
              <button type="button" className="detail-panel__hint-link" onClick={openMyEntryRequirements}>
                {meritPending ? `Enter my ${qualificationName} results` : sampleLevels.length > 0 ? `Enter my actual ${qualificationName} results` : `Change my ${qualificationName} results`} ›
              </button>
            </p>
          )}
        </FeeBoxModal>
      )}

      {activeBox === 'instantWaivers' && hasInstantWaivers && (
        <InstantWaiversModal
          entries={instantEntries}
          optOuts={instantOptOuts}
          onToggle={(waiverId) => actions.toggleInstantWaiver(treeNodeId, waiverId)}
          onClose={closeBox}
        />
      )}

      {activeBox === 'otherScholarships' && hasOtherScholarships && (
        <SpecialScholarshipListModal
          title="Other scholarships"
          items={otherScholarships}
          selections={specialScholarshipSelections}
          hasSelectedInstitution={hasSelectedInstitution}
          stackedMYR={stackedOtherScholarshipsMYR}
          onToggle={onToggleSpecialScholarship}
          onClose={closeBox}
        />
      )}

      {activeBox === 'feeWaivers' && hasFeeWaivers && (
        <SpecialScholarshipListModal
          title="Conditional waivers"
          items={feeWaivers}
          selections={specialScholarshipSelections}
          hasSelectedInstitution={hasSelectedInstitution}
          stackedMYR={stackedFeeWaiversMYR}
          onToggle={onToggleSpecialScholarship}
          onClose={closeBox}
        />
      )}

      {activeBox === 'ptptn' && ptptnInfo && (
        <FeeBoxModal title="PTPTN loan" onClose={closeBox}>
          <PtptnStatusPicker />
          {ptptnInfo.notes && ptptnInfo.notes.length > 0 && (
            <div className="ptptn-notes">
              <strong>Notes:</strong>
              <ul>
                {ptptnInfo.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          )}
          <PtptnFullStructureDisclosure
            currentStudyLevel={ptptnInfo.studyLevel}
            currentInstitutionType={ptptnInfo.institutionType}
            currentTier={ptptnInfo.currentTier}
          />
        </FeeBoxModal>
      )}
    </div>
  );
}
