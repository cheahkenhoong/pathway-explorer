import { removeImpact } from '../../graph/removeImpact';
import { useLayoutEffect, useRef, useState } from 'react';
import { nearestRealAncestor } from '../../graph/summary';
import { stageTypeLabel } from '../../graph/buildSavedPathwaySnapshot';
import type { GraphIndex } from '../../graph/traversal';
import type { PathwayActions } from '../../hooks/useGraphState';
import type { Pathway } from '../../types/pathway';
import { formatDuration, formatExactDuration, formatMYR } from '../../utils/format';
import { ProgrammeInfoButton } from '../graph/ProgrammeInfoButton';
import { UniversitiesCoursesButton } from '../graph/UniversitiesCoursesButton';
import { EntryRequirementButton } from '../graph/EntryRequirementButton';
import { FeesScholarshipsButton } from '../graph/FeesScholarshipsButton';
import { TransferFeeButton } from '../graph/TransferFeeButton';
import { TransferStepButton } from '../graph/TransferStepButton';
import { openProgrammeInfoPopup } from '../graph/scrollToCard';
import { useStageCardData } from '../graph/useStageCardData';
import { MobileCardBanner } from './MobileCardBanner';
import { MobileSheet } from './MobileSheet';

const COUNTRY_LONG = {
  MY: 'Malaysia',
  UK: 'United Kingdom',
  AU: 'Australia',
} as const;

type StepState = 'done' | 'partial' | 'current' | 'locked';

/** What a step's real (hidden) trigger button says about itself: its fill state (empty / partial / full / locked) and its
 * "N/M" badge. The desktop card decides each step's colour from exactly this, so mobile reads it rather than re-deriving it. */
interface TriggerReading {
  state: StepState;
  counts: string | null;
  /** What the step's real button says was given: "5A 2B", the university, "RM4,200 in scholarships". */
  summary: string | null;
}
const FILL_TO_STATE: Record<string, StepState> = { full: 'done', partial: 'partial', empty: 'current', locked: 'locked' };

function readTriggers(root: HTMLElement): Partial<Record<1 | 2 | 3, TriggerReading>> {
  const out: Partial<Record<1 | 2 | 3, TriggerReading>> = {};
  for (const n of [1, 2, 3] as const) {
    const trigger = root.querySelector(`[data-step="${n}"] .card-popup-button__trigger`);
    if (!trigger) continue;
    const fill = /card-popup-button__trigger--(empty|partial|full|locked)/.exec(trigger.className)?.[1];
    if (!fill) continue;
    const badge = trigger.querySelector('.card-popup-button__status')?.textContent?.trim() ?? '';
    const summary = trigger.querySelector('.card-popup-button__summary')?.textContent?.trim() || null;
    out[n] = { state: FILL_TO_STATE[fill], counts: /^\d+\/\d+$/.test(badge) ? badge : null, summary };
  }
  return out;
}

const rangeText = (r: { min: number; max: number }) => (r.min === r.max ? formatMYR(r.min) : `${formatMYR(r.min)}–${formatMYR(r.max)}`);

const CHEVRON = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M9 5l7 7-7 7" />
  </svg>
);
const TICK = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12.5l4.5 4.5L19 7" />
  </svg>
);
const LOCK = (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 018 0v3" />
  </svg>
);
const ARROW = (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
);
const PLANE = (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <g transform="rotate(180 12 12)">
      <path fill="currentColor" d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
    </g>
  </svg>
);

/** One stage of the journey in the mobile mock-up's style: the marker on the timeline rail, an optional "Moving abroad" tag,
 * and the card (banner, title, price, three step rows). The step rows open the card's real pop-ups: the buttons that own
 * them stay mounted, hidden, and a row simply presses the right one, so desktop and mobile run the same flows. */
export function MobileStageCard({
  treeNodeId,
  pathway,
  index,
  actions,
}: {
  treeNodeId: string;
  pathway: Pathway;
  index: GraphIndex;
  actions: PathwayActions;
}) {
  const data = useStageCardData(treeNodeId, pathway, index, actions);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [readings, setReadings] = useState<Partial<Record<1 | 2 | 3, TriggerReading>> | null>(null);
  const hasData = data !== null;
  // The hidden step buttons own their own fill counts (and re-render on their own), so watch them instead of recomputing.
  useLayoutEffect(() => {
    const root = stageRef.current;
    const host = root?.querySelector('.m-hidden-host');
    if (!root || !host) return;
    const read = () => {
      const next = readTriggers(root);
      setReadings((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(host, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, [treeNodeId, hasData]);
  if (!data) return null;
  const {
    treeNode,
    graphNode,
    edge,
    eligibility,
    meritTier,
    institutions,
    feesTreeNode,
    feesInstitutions,
    resultsStepComplete,
    uniStepComplete,
    uniStepLocked,
    feesStepLocked,
    institutionName,
    exemptMonths,
    displayNode,
    finalDisplayNode,
    fixedOffering,
    grossFeeRange,
    ukAuScholarshipPercent,
    instantStudent,
    feeBreakdown,
  } = data;

  const impact = removeImpact(pathway, treeNodeId);
  const parentGraphNode = treeNode.parentId ? index.graph.nodes[pathway.nodes[treeNode.parentId]?.graphNodeId ?? ''] : undefined;
  const crossesCountry = Boolean(parentGraphNode && parentGraphNode.countryDestination !== graphNode.countryDestination);
  const country = graphNode.countryDestination;
  const chosen = treeNode.selectedInstitutionId !== null || treeNode.customInstitutionName !== null || Boolean(treeNode.transfer);

  const previous = nearestRealAncestor(pathway, treeNodeId);
  const previousName = previous ? (index.graph.nodes[previous.graphNodeId]?.name ?? 'previous') : 'previous';

  // Each step takes the state its real button shows (so it matches desktop); until that has been read, the order rules decide.
  const s1: StepState = readings?.[1]?.state ?? (resultsStepComplete ? 'done' : 'current');
  const s2: StepState = readings?.[2]?.state ?? (uniStepLocked ? 'locked' : uniStepComplete ? 'done' : 'current');
  const s3: StepState = readings?.[3]?.state ?? (feesStepLocked ? 'locked' : 'current');

  const pill = !chosen
    ? { text: 'Not started', tone: 'grey' }
    : eligibility === 'ELIGIBLE' || eligibility === 'CONDITIONALLY_ELIGIBLE'
      ? { text: 'Eligible', tone: 'green' }
      : { text: 'Check entry', tone: 'grey' };

  const duration = fixedOffering ? formatExactDuration(fixedOffering.durationMonths) : displayNode.duration ? formatDuration(displayNode.duration) : '';
  const net = feeBreakdown?.netMYR ?? grossFeeRange;
  const price = net ? rangeText(net) : '';
  const saving = chosen && feeBreakdown && feeBreakdown.deductionMYR.max > 0 ? feeBreakdown : null;

  /** Presses a hidden real trigger, so its own pop-up opens. */
  const press = (step: 1 | 2 | 3) => (e: React.MouseEvent<HTMLElement>) => {
    const host = e.currentTarget.closest('.m-stage')?.querySelector(`[data-step="${step}"] .card-popup-button__trigger`) as HTMLButtonElement | null;
    host?.click();
  };

  const rows: {
    n: 1 | 2 | 3;
    label: string;
    sub: string;
    right: string;
    state: StepState;
  }[] = [
    {
      n: 1,
      label: `Enter ${previousName} results`,
      sub: s1 === 'done' ? (readings?.[1]?.summary ?? 'Results saved') : s1 === 'partial' ? 'Some results still missing' : 'Or pick a sample to start',
      right: s1 === 'done' ? 'Done' : s1 === 'partial' ? (readings?.[1]?.counts ?? 'Open') : 'Start',
      state: s1,
    },
    {
      n: 2,
      label: 'Choose uni & course',
      sub:
        s2 === 'done'
          ? (readings?.[2]?.summary ?? institutionName ?? 'Chosen')
          : s2 === 'partial'
            ? 'Almost there: finish your choice'
            : s2 === 'current'
              ? 'See net fees for each uni'
              : 'Unlocks after step 1',
      right: s2 === 'done' ? 'Done' : s2 === 'partial' ? (readings?.[2]?.counts ?? 'Open') : s2 === 'current' ? 'Start' : 'Locked',
      state: s2,
    },
    {
      n: 3,
      label: 'See fees & scholarships',
      sub:
        s3 === 'done'
          ? (readings?.[3]?.summary ?? 'Scholarships & fees reviewed')
          : s3 === 'partial'
            ? readings?.[3]?.summary
              ? `${readings[3].summary} so far`
              : 'Some items still to review'
            : s3 === 'current'
              ? 'Review scholarships & fees'
              : 'Unlocks after step 2',
      right: s3 === 'done' ? 'Done' : s3 === 'partial' ? (readings?.[3]?.counts ?? 'Open') : s3 === 'current' ? 'Open' : 'Locked',
      state: s3,
    },
  ];

  // A card only has the steps whose real button exists: a transfer built with "Build a transfer" has no university list or fees
  // box of its own (its university is fixed by the transfer), so it only has the results step, exactly as on desktop.
  const visibleRows = readings === null ? rows : rows.filter((r) => readings[r.n] !== undefined);
  const doneCount = visibleRows.filter((r) => r.state === 'done').length;
  const transferInfo = readings !== null && !readings[2] && treeNode.transfer ? (institutionName ?? 'the new university') : null;

  return (
    <div className="m-stage" data-tree-node-id={treeNodeId} ref={stageRef}>
      <div className="m-rail">
        <div className={`m-rail__marker${crossesCountry ? ' m-rail__marker--plane' : ''}`}>{crossesCountry ? PLANE : ARROW}</div>
        <div className="m-rail__line" />
      </div>
      <div className="m-stage__body">
        {crossesCountry && <div className="m-abroad-tag">Moving abroad: {COUNTRY_LONG[country]}</div>}
        {/* Everywhere on the card except the three step rows, the photo controls and the ✕ opens the university's info box (or, before a university is chosen, the picker). */}
        <div
          className={`m-card m-card--tappable${chosen ? '' : ' m-card--pending'}`}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('.m-step, .m-card__close, .m-card__arrow, .m-card__open')) return;
            if (chosen) openProgrammeInfoPopup(treeNodeId);
            else (e.currentTarget.closest('.m-stage')?.querySelector(`[data-step="${resultsStepComplete ? 2 : 1}"] .card-popup-button__trigger`) as HTMLButtonElement | null)?.click();
          }}
        >
          <MobileCardBanner
            institutionName={institutionName}
            chosen={chosen}
            country={country}
            level={stageTypeLabel(graphNode)}
            pill={pill}
            onOpen={() => openProgrammeInfoPopup(treeNodeId)}
          />
          <div className="m-card__content">
            <div className="m-card__title">{finalDisplayNode.name}</div>
            <div className="m-card__meta">
              {duration && <span className="m-card__duration">{duration}</span>}
              {price && <span className="m-card__price">{price}</span>}
              {saving && <span className="m-card__gross">{rangeText(saving.grossMYR)}</span>}
              {saving && <span className="m-card__saved">You saved {rangeText(saving.deductionMYR)}</span>}
            </div>
            <div className="m-card__steps-head">
              YOUR {visibleRows.length} STEP{visibleRows.length === 1 ? '' : 'S'} · {doneCount} of {visibleRows.length} done
            </div>
            <div className="m-steps">
              {transferInfo && (
                <div className="m-step m-step--info">
                  <span className="m-step__circle">{TICK}</span>
                  <span className="m-step__text">
                    <span className="m-step__label">Transfer to {transferInfo}</span>
                    <span className="m-step__sub">Set by your transfer. To change it, remove this stage and build the transfer again.</span>
                  </span>
                </div>
              )}
              {visibleRows.map((r) => (
                <button key={r.n} type="button" className={`m-step m-step--${r.state}`} disabled={r.state === 'locked'} onClick={press(r.n)}>
                  <span className="m-step__circle">{r.state === 'done' ? TICK : r.state === 'locked' ? LOCK : r.n}</span>
                  <span className="m-step__text">
                    <span className="m-step__label">{r.label}</span>
                    <span className="m-step__sub">{r.sub}</span>
                  </span>
                  <span className="m-step__right">
                    {r.right}
                    {CHEVRON}
                  </span>
                </button>
              ))}
            </div>
            {/* The ✕ at the bottom right, as on the desktop card: it takes the stage off the pathway. Removing a stage with later stages takes those too, so that asks first. */}
            <div className="m-card__footer">
              <button
                type="button"
                className="m-card__close"
                aria-label={impact.kind === 'pathway' ? `Remove ${impact.pathwayName}` : impact.kind === 'later-stages' ? 'Remove this stage and the ones after it' : 'Remove this stage'}
                onClick={() => (impact.kind === 'stage' ? actions.removeBranch(treeNodeId) : setConfirmRemove(true))}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          </div>
        </div>
        {confirmRemove && (
          <MobileSheet label="Remove this stage" onClose={() => setConfirmRemove(false)}>
            <div className="m-sheet__title">{impact.kind === 'pathway' ? `Remove ${impact.pathwayName}?` : 'Remove this stage?'}</div>
            <div className="m-sheet__text">
              {impact.kind === 'pathway'
                ? `This takes the whole pathway with it${treeNode.childrenIds.length > 0 ? ', including every stage in it' : ''}. This can't be undone.`
                : 'The stages after it in this pathway will be removed too.'}
            </div>
            <button
              type="button"
              className="m-btn m-btn--danger"
              onClick={() => {
                setConfirmRemove(false);
                actions.removeBranch(treeNodeId);
              }}
            >
              Remove
            </button>
            <button type="button" className="m-btn m-btn--quiet" onClick={() => setConfirmRemove(false)}>
              Keep it
            </button>
          </MobileSheet>
        )}
        {/* The buttons that own the pop-ups behind the three steps. Their own triggers are hidden (see mobile-journey.css). */}
        <div className="m-hidden-host" aria-hidden="true">
          <div data-step="0">
            <ProgrammeInfoButton
              treeNodeId={treeNodeId}
              treeNode={treeNode}
              graphNode={graphNode}
              institutions={institutions}
              creditTransferMonths={exemptMonths}
              pathway={pathway}
              index={index}
              actions={actions}
            />
          </div>
          <div data-step="1">
            <EntryRequirementButton
              treeNodeId={treeNodeId}
              pathway={pathway}
              index={index}
              graphNode={graphNode}
              edge={edge}
              eligibility={eligibility}
              treeNode={treeNode}
              onConfirmResults={() => actions.confirmResults(treeNodeId)}
            />
          </div>
          <div data-step="2">
            {treeNode.transfer ? (
              <TransferStepButton treeNode={treeNode} pathway={pathway} index={index} actions={actions} />
            ) : (
              <UniversitiesCoursesButton
                treeNodeId={treeNodeId}
                actions={actions}
                treeNode={treeNode}
                graphNode={graphNode}
                institutions={institutions}
                creditTransferMonths={exemptMonths}
                meritTier={meritTier}
                ukAuScholarshipPercent={ukAuScholarshipPercent}
                instantStudent={instantStudent}
                locked={uniStepLocked}
              />
            )}
          </div>
          <div data-step="3">
            {graphNode.id.startsWith('transfer-') ? (
              <TransferFeeButton graphNodeId={graphNode.id} index={index} />
            ) : (
              <FeesScholarshipsButton
                treeNodeId={treeNodeId}
                actions={actions}
                treeNode={feesTreeNode}
                node={displayNode}
                institutions={feesInstitutions}
                creditTransferMonths={exemptMonths}
                meritTier={meritTier}
                savingsSlot={null}
                locked={feesStepLocked}
                pathway={pathway}
                index={index}
                graphNode={graphNode}
                instantStudent={instantStudent}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
