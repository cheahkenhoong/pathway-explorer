import { useState } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import { computeTransferFeeDetails } from '../../graph/transferPathways';
import { usePtptnSettings } from '../../hooks/usePtptn';
import { formatCost, formatExactCost } from '../../utils/format';
import { PtptnStatusPicker } from '../layout/PtptnStatusPicker';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';

interface TransferFeeButtonProps {
  graphNodeId: string;
  index: GraphIndex;
}

/**
 * The "3. See Fees & Scholarships" tile for a Transfer Pathways node (Categories 2-4 — see
 * transferPathways.ts's own doc comment for why these are synthetic, self-contained nodes).
 * FeesScholarshipsButton.tsx's real merit-tier/PTPTN/UK-AU-scholarship engines all key off real
 * generated node ids (`foundation-{field}` etc.) these nodes never match — so this renders the
 * SAME section layout (Fees Breakdown, PTPTN loan, Other scholarships) using
 * computeTransferFeeDetails, which draws every figure from REAL data elsewhere in the app for the
 * same institution/field (never invented), clearly labelled as an approximation since this exact
 * route has no confirmed fee of its own. Renders nothing when no real institution match exists
 * for this specific node at all (e.g. an unmatched Foreign Award home university) — same honest
 * degrade as everywhere else in this feature.
 */
export function TransferFeeButton({ graphNodeId, index }: TransferFeeButtonProps) {
  const [open, setOpen] = useState(false);
  const [ptptnPickerOpen, setPtptnPickerOpen] = useState(false);
  const ptptnSettings = usePtptnSettings();
  const details = computeTransferFeeDetails(graphNodeId, index, ptptnSettings);
  if (!details) return null;

  const isUkAu = details.definiteScholarshipPercent !== null;

  // Merit/Other scholarships have no per-node fulfillment concept here — a Transfer Pathways
  // route's institution is fixed by the route itself (see this component's own doc comment
  // above), so there's nothing a student can fill in for those. PTPTN is the one exception: it
  // stays gated on the same family-income question as the real-graph "3. See Fees & Scholarships"
  // this mirrors the label of, so it's tracked as a single checklist item when it applies (a
  // node with no PTPTN item at all just stays 1/1 — nothing to fill in).
  const ptptnFulfilled = !details.ptptn || !details.ptptn.row || details.ptptn.totalMYR !== null;
  const transferFillState = ptptnFulfilled ? 'full' : 'empty';
  const transferCounts = { filled: ptptnFulfilled ? 1 : 0, total: 1 };

  return (
    <div className="card-popup-button">
      <button
        type="button"
        className={`card-popup-button__trigger card-popup-button__trigger--${transferFillState}`}
        onClick={() => setOpen(true)}
      >
        <span>3. See Fees & Scholarships</span>
        <span className={`card-popup-button__status card-popup-button__status--${transferFillState}`} aria-hidden="true">
          {transferCounts.filled}/{transferCounts.total}
        </span>
      </button>
      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal-surface entry-requirement-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-surface__header">
              <span className="modal-surface__title">3. See Fees & Scholarships</span>
              <button type="button" className="modal-surface__close" onClick={() => setOpen(false)} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="modal-surface__body">
              <p className="detail-panel__hint detail-panel__hint--callout">
                This Transfer Pathways route has no confirmed fee of its own — the figures below are drawn from{' '}
                {details.institutionName}'s real data elsewhere in this app (the same institution's comparable
                programme), prorated to this stage. Treat as approximate.
              </p>

              <div className="detail-panel__section detail-panel__section--fees">
                <h3 className="detail-panel__section-title">
                  <span className="detail-panel__section-icon" aria-hidden="true">
                    💰
                  </span>
                  {isUkAu ? 'Tuition scholarship' : 'Fees Breakdown & Scholarships'}
                </h3>
                {isUkAu ? (
                  <dl className="fee-breakdown">
                    <div className="fee-breakdown__row">
                      <dt>Gross fee</dt>
                      <dd>{formatExactCost(details.grossFeeMYR)}</dd>
                    </div>
                    <div className="fee-breakdown__row fee-breakdown__row--deduction">
                      <dt>Tuition scholarship ({details.definiteScholarshipPercent}%)</dt>
                      <dd>−{formatExactCost(details.grossFeeMYR - (details.definiteNetFeeMYR ?? details.grossFeeMYR))}</dd>
                    </div>
                    <div className="fee-breakdown__row fee-breakdown__row--net">
                      <dt>Net fee</dt>
                      <dd>{formatExactCost(details.definiteNetFeeMYR ?? details.grossFeeMYR)}</dd>
                    </div>
                  </dl>
                ) : details.potentialSavingsRangeMYR ? (
                  <dl className="fee-breakdown">
                    <div className="fee-breakdown__row">
                      <dt>Gross fee</dt>
                      <dd>{formatExactCost(details.grossFeeMYR)}</dd>
                    </div>
                    <div className="fee-breakdown__row fee-breakdown__row--deduction">
                      <dt>Potential merit scholarship</dt>
                      <dd>
                        {formatCost({ minMYR: details.potentialSavingsRangeMYR.min, maxMYR: details.potentialSavingsRangeMYR.max })}
                      </dd>
                    </div>
                    <div className="fee-breakdown__row fee-breakdown__row--net">
                      <dt>Net fee (best–worst case)</dt>
                      <dd>
                        {formatCost({
                          minMYR: details.grossFeeMYR - details.potentialSavingsRangeMYR.max,
                          maxMYR: details.grossFeeMYR - details.potentialSavingsRangeMYR.min,
                        })}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <dl className="fee-breakdown">
                    <div className="fee-breakdown__row">
                      <dt>Gross fee</dt>
                      <dd>{formatExactCost(details.grossFeeMYR)}</dd>
                    </div>
                  </dl>
                )}
              </div>

              {details.ptptn && (
                <div className="detail-panel__section detail-panel__section--fees">
                  <h3 className="detail-panel__section-title">
                    <span className="detail-panel__section-icon" aria-hidden="true">
                      💰
                    </span>
                    PTPTN loan
                  </h3>
                  {details.ptptn.row ? (
                    <>
                      <dl className="fee-breakdown">
                        <div className="fee-breakdown__row">
                          <dt>
                            PTPTN loan — {details.ptptn.studyLevelLabel}, ~{details.ptptn.programmeYears} yr
                          </dt>
                          <dd>{details.ptptn.totalMYR !== null ? formatExactCost(details.ptptn.totalMYR) : 'RM??'}</dd>
                        </div>
                      </dl>
                      {details.ptptn.totalMYR === null ? (
                        <p className="detail-panel__hint detail-panel__hint--callout">
                          Choose your{' '}
                          <button type="button" className="detail-panel__hint-link" onClick={() => setPtptnPickerOpen(true)}>
                            status
                          </button>{' '}
                          to see your PTPTN loan estimate.
                        </p>
                      ) : (
                        <button
                          type="button"
                          className="detail-panel__hint-link detail-panel__hint-link--standalone"
                          onClick={() => setPtptnPickerOpen(true)}
                        >
                          Change PTPTN status
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="detail-panel__hint">{details.ptptn.unavailableReason}</p>
                  )}
                </div>
              )}

              {details.specialScholarships.length > 0 && (
                <div className="detail-panel__section detail-panel__section--fees">
                  <h3 className="detail-panel__section-title">
                    <span className="detail-panel__section-icon" aria-hidden="true">
                      🎗️
                    </span>
                    Other scholarships you may qualify for
                  </h3>
                  <ul className="eligibility-gap-list">
                    {details.specialScholarships.map((s) => (
                      <li key={s.id} className="eligibility-gap-list__item">
                        {s.name}
                        {s.indicativeAmountMYR
                          ? ` — ${formatCost({ minMYR: s.indicativeAmountMYR.min, maxMYR: s.indicativeAmountMYR.max })}`
                          : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          <ModalDoneFooter onClose={() => setOpen(false)} />
</div>
        </div>
      )}

      {ptptnPickerOpen && (
        <div className="modal-overlay" onClick={() => setPtptnPickerOpen(false)}>
          <div className="modal-surface ptptn-status-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-surface__header">
              <span className="modal-surface__title">Your PTPTN status</span>
              <button type="button" className="modal-surface__close" onClick={() => setPtptnPickerOpen(false)} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="modal-surface__body">
              <PtptnStatusPicker />
            </div>
          <ModalDoneFooter onClose={() => setPtptnPickerOpen(false)} />
</div>
        </div>
      )}
    </div>
  );
}
