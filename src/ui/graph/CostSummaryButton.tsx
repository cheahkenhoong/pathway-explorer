import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { GraphIndex } from '../../graph/traversal';
import type { Pathway } from '../../types/pathway';
import { computeCostSummary } from '../../graph/costSummary';
import type { CostSummaryNote, CostSummaryStage } from '../../graph/costSummary';
import { useLeveledResults } from '../../hooks/useEligibility';
import { usePtptnSettings } from '../../hooks/usePtptn';
import type { PathwayActions } from '../../hooks/useGraphState';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';
import { UniLogo } from '../media/UniLogo';
import { openFeesScholarshipsPopup, setReturnAfterPopup } from './scrollToCard';
import { DiscoverTitleIcon } from './DiscoverTitleIcon';

const NOTE_TEXT: Record<CostSummaryNote, string> = {
  'choose-university': 'Choose a university & course to see this stage’s fees.',
  'no-fee-data': 'No fixed fee is published for this university yet, so this stage is not counted in the totals. Ask your counsellor for a quote.',
  'merit-needs-results': 'Enter your results in Step 1 to see if a merit scholarship applies.',
  'ptptn-needs-status': 'Set your PTPTN status in Step 3 to see the loan amount.',
  'ptptn-not-available': 'PTPTN does not fund this stage.',
  'ptptn-not-counted': 'PTPTN loan is switched off for this stage.',
};

const COUNTRY_FLAG = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' } as const;
const COUNTRY_NAME = { MY: 'Malaysia', UK: 'United Kingdom', AU: 'Australia' } as const;

function money(amount: number): string {
  return `RM ${Math.round(amount).toLocaleString('en-MY')}`;
}

/** A deduction is shown in brackets; nothing to deduct reads as a dash. */
function deduction(amount: number): string {
  return amount > 0 ? `(${money(amount)})` : '—';
}

interface RowProps {
  label: ReactNode;
  /** Line-item column. */
  item?: string;
  /** Subtotal / total column. */
  total?: string;
  tone?: 'deduction' | 'subtotal' | 'strong';
}

function Row({ label, item, total, tone }: RowProps) {
  return (
    <tr className={tone ? `cost-summary__row cost-summary__row--${tone}` : 'cost-summary__row'}>
      <th scope="row">{label}</th>
      <td className="cost-summary__num">{item ?? ''}</td>
      <td className="cost-summary__num cost-summary__num--total">{total ?? ''}</td>
    </tr>
  );
}

/** Instant waivers apply on their own (nothing to include or exclude here): just the label, linking to the box that lists them. */
function InstantLabel({ onOpen }: { onOpen: () => void }) {
  return (
    <>
      less{' '}
      <button type="button" className="cost-summary__link" title="See the Instant Waivers for this programme" onClick={onOpen}>
        Instant Waivers
      </button>
    </>
  );
}

/** The include boxes a stage's deductions share with the card's "3. See Fees & Scholarships" box. */
export type CostSummaryActions = Pick<
  PathwayActions,
  'setMeritScholarshipIncluded' | 'setFeeWaiversIncluded' | 'setOtherScholarshipsIncluded' | 'setPtptnLoanIncluded'
>;

interface DeductionLabelProps {
  name: string;
  title: string;
  onOpen: () => void;
  checked: boolean;
  onToggle: (included: boolean) => void;
  disabled?: boolean;
}

/** A deduction's label: the same include box the card has (untick it to see the cost without), then "less" and the
 * deduction's name, underlined, which closes the Cost Summary and opens the box on that stage's card where it is set. */
function DeductionLabel({ name, title, onOpen, checked, onToggle, disabled }: DeductionLabelProps) {
  return (
    <>
      <input
        type="checkbox"
        className="fee-breakdown__deduction-checkbox tick-checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onToggle(e.target.checked)}
        aria-label={`Include ${name} in this programme's net fees`}
      />
      less{' '}
      <button type="button" className="cost-summary__link" title={title} onClick={onOpen}>
        {name}
      </button>
    </>
  );
}

/** "By year": a collapsed, per-stage estimate of what each year costs. Closed by default so the box stays light, and left out
 * for a stage of a year or less, where it would only repeat Net Fees. */
function YearByYear({ stage }: { stage: CostSummaryStage }) {
  if (stage.years.length < 2) return null;
  const showPtptn = stage.hasPtptn && stage.ptptnMYR > 0;
  return (
    <details className="cost-summary__years">
      <summary className="cost-summary__years-toggle">By year</summary>
      <table className="cost-summary__table cost-summary__years-table">
        <colgroup>
          <col />
          <col className="cost-summary__col" />
          {showPtptn && <col className="cost-summary__col" />}
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="cost-summary__years-head" />
            <th scope="col" className="cost-summary__years-head cost-summary__num">Net Fees</th>
            {showPtptn && <th scope="col" className="cost-summary__years-head cost-summary__num">After PTPTN</th>}
          </tr>
        </thead>
        <tbody>
          {stage.years.map((y) => (
            <tr key={y.year} className="cost-summary__row">
              <th scope="row">
                Year {y.year}
                {y.months < 12 && <span className="cost-summary__years-part"> ({y.months} mo)</span>}
              </th>
              <td className="cost-summary__num">{money(y.netFeesMYR)}</td>
              {showPtptn && <td className="cost-summary__num">{money(y.netAfterPtptnMYR)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="cost-summary__years-note">Estimate: net fees split evenly across the years.</p>
    </details>
  );
}

function StageBlock({ stage, actions, onNavigate }: { stage: CostSummaryStage; actions: CostSummaryActions; onNavigate: (open: () => void) => void }) {
  const id = stage.treeNodeId;
  const ptptnUnavailable = stage.notes.includes('ptptn-needs-status') || stage.notes.includes('ptptn-not-available');
  return (
    <section className="cost-summary__stage">
      <h3 className="cost-summary__stage-title">
        <span className="cost-summary__stage-number">{stage.position}</span>
        <span className="cost-summary__stage-heading">
          <span className="cost-summary__stage-course">{stage.course}</span>
          <span className="cost-summary__stage-meta">
            <UniLogo name={stage.university} size="sm" />
            <span>
              {stage.university ?? 'University not chosen yet'}
              {stage.durationLabel && ` · ${stage.durationLabel}`}
            </span>
          </span>
        </span>
        <span className="cost-summary__stage-flag" title={COUNTRY_NAME[stage.country]} role="img" aria-label={COUNTRY_NAME[stage.country]}>
          {COUNTRY_FLAG[stage.country]}
        </span>
      </h3>
      {stage.priced && (
        <table className="cost-summary__table">
          <colgroup>
            <col />
            <col className="cost-summary__col" />
            <col className="cost-summary__col" />
          </colgroup>
          <tbody>
            <Row label="Gross Tuition Fees" item={money(stage.grossTuitionMYR)} />
            <Row label="Ancillary Fees (estimate)" item={money(stage.ancillaryMYR)} />
            <Row label="Total Fees" total={money(stage.totalFeesMYR)} tone="subtotal" />
            {stage.hasMerit && <Row label={<DeductionLabel name="Merit Scholarship" title="Open the Merit Scholarship for this programme" onOpen={() => onNavigate(() => openFeesScholarshipsPopup(id, 'merit'))} checked={stage.meritIncluded} disabled={stage.notes.includes('merit-needs-results')} onToggle={(v) => actions.setMeritScholarshipIncluded(id, v)} />} item={deduction(stage.meritMYR)} tone="deduction" />}
            {stage.hasInstantWaivers && <Row label={<InstantLabel onOpen={() => onNavigate(() => openFeesScholarshipsPopup(id, 'instantWaivers'))} />} item={deduction(stage.instantWaiversMYR)} tone="deduction" />}
            {stage.hasFeeWaivers && <Row label={<DeductionLabel name="Conditional Waivers" title="Choose Conditional Waivers for this programme" onOpen={() => onNavigate(() => openFeesScholarshipsPopup(id, 'feeWaivers'))} checked={stage.feeWaiversIncluded} onToggle={(v) => actions.setFeeWaiversIncluded(id, v)} />} item={deduction(stage.feeWaiversMYR)} tone="deduction" />}
            {stage.hasOtherScholarships && <Row label={<DeductionLabel name="Other Scholarships" title="Choose Other Scholarships for this programme" onOpen={() => onNavigate(() => openFeesScholarshipsPopup(id, 'otherScholarships'))} checked={stage.otherScholarshipsIncluded} onToggle={(v) => actions.setOtherScholarshipsIncluded(id, v)} />} item={deduction(stage.otherScholarshipsMYR)} tone="deduction" />}
            <Row label="Total Scholarships" total={deduction(stage.totalScholarshipsMYR)} tone="subtotal" />
            <Row label="Net Fees" total={money(stage.netFeesMYR)} tone="strong" />
            {stage.hasPtptn && <Row label={<DeductionLabel name="PTPTN Loan" title="Open the PTPTN Loan section for this programme" onOpen={() => onNavigate(() => openFeesScholarshipsPopup(id, 'ptptn'))} checked={stage.ptptnIncluded} disabled={ptptnUnavailable} onToggle={(v) => actions.setPtptnLoanIncluded(id, v)} />} item={deduction(stage.ptptnMYR)} tone="deduction" />}
            {stage.hasPtptn && <Row label="Net Fees after PTPTN" total={money(stage.netAfterPtptnMYR)} tone="strong" />}
          </tbody>
        </table>
      )}
      {stage.priced && <YearByYear stage={stage} />}
      {stage.notes.map((note) => (
        <p key={note} className="cost-summary__note">
          {NOTE_TEXT[note]}
          {note === 'no-fee-data' && stage.typicalRangeMYR && ` Typical range for this stage: ${money(stage.typicalRangeMYR.min)} – ${money(stage.typicalRangeMYR.max)}.`}
        </p>
      ))}
    </section>
  );
}

interface CostSummaryButtonProps {
  treeNodeId: string;
  pathway: Pathway;
  index: GraphIndex;
  actions: CostSummaryActions;
}

/** "Cost Summary" under My Student Life: opens a pop-up costing every programme in the pathway on show, stage by stage,
 * with a grand total. Worked out afresh from the pathway, results and PTPTN settings, so it moves as they change. */
export function CostSummaryButton({ treeNodeId, pathway, index, actions }: CostSummaryButtonProps) {
  const [open, setOpen] = useState(false);
  const ptptnSettings = usePtptnSettings();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const summary = useMemo(
    () =>
      open
        ? computeCostSummary(pathway, index, treeNodeId, resultsByLevel, aggregateResultsByLevel, {
            originCountry: ptptnSettings.originCountry,
            incomeCategory: ptptnSettings.incomeCategory,
          })
        : null,
    [open, pathway, index, treeNodeId, resultsByLevel, aggregateResultsByLevel, ptptnSettings.originCountry, ptptnSettings.incomeCategory],
  );
  const showPtptn = summary?.stages.some((s) => s.hasPtptn) ?? false;
  const close = () => setOpen(false);
  // Both pop-ups are full-screen overlays, so this one closes first and the card's box opens once it is gone. That box
  // brings this one back when it is closed, so the student does not have to reopen the Cost Summary each time.
  const navigateToCard = (openOnCard: () => void) => {
    close();
    window.setTimeout(() => {
      setReturnAfterPopup(() => setOpen(true));
      openOnCard();
      setReturnAfterPopup(null);
    }, 0);
  };

  return (
    <div className="cost-summary-trigger">
      <button type="button" className="cost-summary-trigger__button" onClick={() => setOpen(true)}>
        <span className="trigger-badge trigger-badge--red" aria-hidden="true">
          {/* A bold "$", the same mark as the mobile tile. */}
          <span className="trigger-badge__text">$</span>
        </span>
        Cost Summary
      </button>
      {summary &&
        createPortal(
          <div className="modal-overlay" onClick={close}>
            <div className="modal-surface cost-summary-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-surface__header">
                <span className="modal-surface__title discover-title">
                  <DiscoverTitleIcon kind="cost" />
                  Cost Summary
                </span>
                <button type="button" className="modal-surface__close" onClick={close} aria-label="Close">
                  ✕
                </button>
              </div>
              <div className="modal-surface__body">
                {summary.stages.length === 0 ? (
                  <p className="cost-summary__note">Add a programme to this pathway to see its costs.</p>
                ) : (
                  <>
                    <p className="cost-summary__intro">
                      Every programme in this pathway, in order. Figures update as you change programmes, scholarships or PTPTN.
                      Untick a deduction to see the cost without it, or click its name to change it on that programme.
                    </p>
                    {summary.stages.map((stage) => (
                      <StageBlock key={stage.treeNodeId} stage={stage} actions={actions} onNavigate={navigateToCard} />
                    ))}
                    <section className="cost-summary__stage cost-summary__stage--grand">
                      <h3 className="cost-summary__stage-title">Grand Total</h3>
                      <table className="cost-summary__table">
                        <colgroup>
                          <col />
                          <col className="cost-summary__col" />
                          <col className="cost-summary__col" />
                        </colgroup>
                        <tbody>
                          <Row label="Gross Tuition Fees" item={money(summary.totals.grossTuitionMYR)} />
                          <Row label="Ancillary Fees (estimate)" item={money(summary.totals.ancillaryMYR)} />
                          <Row label="Total Fees" total={money(summary.totals.totalFeesMYR)} tone="subtotal" />
                          <Row label="less Total Scholarships" item={deduction(summary.totals.scholarshipsMYR)} tone="deduction" />
                          <Row label="Net Fees" total={money(summary.totals.netFeesMYR)} tone="strong" />
                          {showPtptn && <Row label="less Total PTPTN Loan" item={deduction(summary.totals.ptptnMYR)} tone="deduction" />}
                          {showPtptn && <Row label="Grand Total after PTPTN" total={money(summary.totals.netAfterPtptnMYR)} tone="strong" />}
                        </tbody>
                      </table>
                      {summary.unpricedCount > 0 && (
                        <p className="cost-summary__note">
                          {summary.unpricedCount === 1 ? '1 programme has' : `${summary.unpricedCount} programmes have`} no fee figure yet and
                          {summary.unpricedCount === 1 ? ' is' : ' are'} not included in these totals.
                        </p>
                      )}
                    </section>
                    <p className="cost-summary__footnote">
                      Ancillary fees (registration, materials, student services) are placeholder estimates for this prototype.
                    </p>
                  </>
                )}
              </div>
              <ModalDoneFooter onClose={close} />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
