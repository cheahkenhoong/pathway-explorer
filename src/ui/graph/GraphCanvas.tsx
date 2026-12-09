import { useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { PathwayActionsSlotContext } from './PathwayActionsSlotContext';
import { RootInstitutionPrompt } from './RootInstitutionPrompt';
import { rootInstitutionState } from '../../graph/rootInstitution';
import { UNSET_ROOT_GRAPH_NODE_ID, useWorkingPathway } from '../../graph/store';
import { getAncestorChain } from '../../graph/summary';
import type { PathwayActions } from '../../hooks/useGraphState';
import { StartHereCard } from './StartHereCard';
import { PathwayTabs } from './PathwayTabs';
import { useStageCardData } from './useStageCardData';
import { useIsMobileView } from '../../hooks/useViewMode';
import { MobileJourney } from '../mobile/MobileJourney';
import { activePathwayChildId } from '../../graph/pathwayBranches';
import { removeImpact } from '../../graph/removeImpact';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { TutorialCard } from '../tutorial/TutorialCard';
import { NodeCard } from './NodeCard';
import { ProgrammeInfoButton } from './ProgrammeInfoButton';
import { EntryRequirementButton } from './EntryRequirementButton';
import { FeesScholarshipsButton } from './FeesScholarshipsButton';
import { TransferFeeButton } from './TransferFeeButton';
import { UniversitiesCoursesButton } from './UniversitiesCoursesButton';
import { AskCounsellorMenu } from '../layout/AskCounsellorMenu';
import { AddNextStepMenu } from './AddNextStepMenu';
import { TransferBuilderSlot } from './TransferBuilderSlot';
import { TransferStepButton } from './TransferStepButton';
import { CostSummaryButton } from './CostSummaryButton';
import { CourseDetailsButton } from './CourseDetailsButton';
import { ComparePathsButton } from './ComparePathsButton';
import { ForStudentButton } from './ForStudentButton';
import { openProgrammeInfoPopup } from './scrollToCard';
import { ReadyToApplyModal } from './ReadyToApplyModal';
import type { ReadyToApplyStage } from './ReadyToApplyModal';
import type { GraphIndex } from '../../graph/traversal';
import type { Pathway } from '../../types/pathway';
import type { RecommendTarget } from '../recommend/recommendMenu';
import { useReadyToApplyClaim, useSpotlightShine } from '../../hooks/useSpotlight';

interface GraphCanvasProps {
  selectedTreeNodeId: string | null;
  actions: PathwayActions;
  workspace: 'student' | 'counsellor';
  /** Opens StartingPointModal — see App.tsx. Wired to the root card's click (in either state, see
   * PathwayBranch's isRoot onSelect override below) and to the Start Here placeholder. */
  onOpenStartingPoint: () => void;
  /** Opens the Recommended Pathways picker (see App.tsx); offered at the bottom of Add next stage until Bachelor's level. */
  onOpenRecommended: (target?: RecommendTarget) => void;
  /** Opens the canvas-wide Ready To Apply box (see App.tsx); the mobile journey's Ask Counsellor panel offers it. */
  onApply: () => void;
  /** Desktop: the row under the Apply bar (see App.tsx) where the pathway button, its Discover More buttons and "+ Add Pathway"
   * are drawn. Until it exists they stay under the starting card. */
  pathwayBarSlot?: HTMLElement | null;
}

export function GraphCanvas({ selectedTreeNodeId, actions, workspace, onOpenStartingPoint, onOpenRecommended, onApply, pathwayBarSlot = null }: GraphCanvasProps) {
  const pathway = useWorkingPathway();
  const isMobile = useIsMobileView();
  const rootGraphNodeId = pathway.nodes[pathway.rootId]?.graphNodeId;

  if (rootGraphNodeId === UNSET_ROOT_GRAPH_NODE_ID) {
    return (
      // The warm backdrop belongs to this landing screen only: choosing a starting point returns the canvas to its plain background.
      <div className="graph-canvas graph-canvas--landing">
        <h1 className="start-here-title">
          Use Pathway Explorer To Discover and <em className="start-here-title__apply">Apply</em> To Universities Directly
        </h1>
        <div className="start-here-column">
          <StartHereCard onClick={onOpenStartingPoint} />
          <TutorialCard />
        </div>
      </div>
    );
  }

  if (isMobile) {
    return (
      <div className="graph-canvas graph-canvas--mobile">
        <MobileJourney
          actions={actions}
          workspace={workspace}
          onOpenStartingPoint={onOpenStartingPoint}
          onOpenRecommended={onOpenRecommended}
          onApply={onApply}
        />
      </div>
    );
  }

  return (
    <div className="graph-canvas">
      <PathwayBranch
        treeNodeId={pathway.rootId}
        pathway={pathway}
        index={actions.index}
        selectedTreeNodeId={selectedTreeNodeId}
        actions={actions}
        workspace={workspace}
        onOpenStartingPoint={onOpenStartingPoint}
        onOpenRecommended={onOpenRecommended}
        pathwayBarSlot={pathwayBarSlot}
      />
    </div>
  );
}

interface PathwayBranchProps {
  treeNodeId: string;
  pathway: Pathway;
  index: GraphIndex;
  selectedTreeNodeId: string | null;
  actions: PathwayActions;
  workspace: 'student' | 'counsellor';
  onOpenStartingPoint: () => void;
  onOpenRecommended: (target?: RecommendTarget) => void;
  /** Root only: where the pathway bar goes (see GraphCanvasProps). */
  pathwayBarSlot?: HTMLElement | null;
}

/** Bachelor's level and onwards (degree, master's, PhD, and the transfer years inside them): recommended pathways no longer apply. */
function isBachelorOrBeyond(graphNodeId: string): boolean {
  return /^(uk-|au-)?(degree|master|phd)-/.test(graphNodeId) || graphNodeId.startsWith('transfer-') || graphNodeId.startsWith('synth-');
}

function PathwayBranch({
  treeNodeId,
  pathway,
  index,
  selectedTreeNodeId,
  actions,
  workspace,
  onOpenStartingPoint,
  onOpenRecommended,
  pathwayBarSlot = null,
}: PathwayBranchProps) {
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // The starting card owns the slot under the pathway button; the pathway's last card draws its action buttons into it.
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);
  const slotFromContext = useContext(PathwayActionsSlotContext);
  const treeNode = pathway.nodes[treeNodeId];
  const graphNode = treeNode ? index.graph.nodes[treeNode.graphNodeId] : undefined;
  const data = useStageCardData(treeNodeId, pathway, index, actions);
  // "Check Your Pathway" in the Your Progress dropdown points here — called unconditionally,
  // before this component's own !treeNode/!graphNode early return below, so every leaf card that
  // DOES render its own "Check Your Path" button subscribes and shines together (Rules of Hooks:
  // this must run every render regardless of what the early return decides).
  const checkYourPathShining = useSpotlightShine('check-your-path');
  // Where this card's "You Saved" / "Potential Savings" text is drawn: a slot between the programme card and
  // its first button (see FeesScholarshipsButton's savingsSlot). A state, not a ref, so the button re-renders
  // once the slot exists.
  const [savingsSlot, setSavingsSlot] = useState<HTMLElement | null>(null);
  // "Ready To Apply" in the Your Progress dropdown opens exactly ONE leaf card's popover — every
  // leaf card calls this, but only the first ELIGIBLE instance to see a given trigger actually
  // claims it (see useReadyToApplyClaim's own doc comment). `eligible` mirrors the exact
  // `!hasChildren && !isRoot` condition the actual "Check Your Path" block renders under, below —
  // computed safely here (treeNode may still be undefined) so a branch/root node can never claim
  // the trigger and silently swallow it. Also called unconditionally, before the early return
  // below, for the same Rules-of-Hooks reason as checkYourPathShining above.
  const canClaimReadyToApply = Boolean(treeNode && treeNode.childrenIds.length === 0 && treeNode.parentId !== null);
  const readyToApplyOpenNonce = useReadyToApplyClaim(canClaimReadyToApply);

  if (!data || !treeNode || !graphNode) return null;
  const {
    edge,
    isRoot,
    hasChildren,
    eligibility,
    meritTier,
    nextOptions,
    institutions,
    feesTreeNode,
    feesInstitutions,
    uniStepLocked,
    feesStepLocked,
    institutionName,
    transferTargetId,
    exemptMonths,
    displayNode,
    finalDisplayNode,
    fixedOffering,
    ukAuScholarshipPercent,
    instantStudent,
    feeBreakdown,
  } = data;
  // Each direct child of the starting card is a separate pathway and only the one on show is drawn; below that
  // every pathway is a single chain. A new next step can start a pathway (starting card with nothing on show) or
  // extend the end of a chain, never fork it.
  const activeTopId = isRoot ? activePathwayChildId(pathway) : null;
  const visibleChildIds = isRoot ? (activeTopId ? [activeTopId] : []) : treeNode.childrenIds;
  const canAddNextStep = isRoot ? activeTopId === null : !hasChildren;

  const costSummaryButton = !hasChildren && !isRoot ? <CostSummaryButton treeNodeId={treeNodeId} pathway={pathway} index={index} actions={actions} /> : null;
  const verifyBlock =
    !hasChildren && !isRoot ? (
      <div className={`verify-your-path${checkYourPathShining ? ' spotlight-shine' : ''}`}>
        <AskCounsellorMenu
          variant="compact"
          tone="positive"
          label={treeNode.verified ? '✓ Pathway Verified' : 'Ask Counsellor'}
          panelPosition="below-left"
          prefilledMessage={`Hi, could a counsellor check if my pathway ending at "${finalDisplayNode.name}" is workable?`}
          panelTitle="Ask a Counsellor"
          panelNote="Ask us any questions or let us check if your pathway is workable."
          onReadyToApplyClick={() => setApplyModalOpen(true)}
          forceOpenNonce={readyToApplyOpenNonce}
        />
      </div>
    ) : null;
  const leafActions = (
    <>
      {workspace === 'counsellor' ? !hasChildren && !isRoot && <ForStudentButton pathway={pathway} leafTreeNodeId={treeNodeId} /> : verifyBlock}
      {/* Listed openly under Ask Counsellor (there used to be a Discover More menu hiding them), so students see them. */}
      {!hasChildren && !isRoot && (
        <>
          <CourseDetailsButton treeNodeId={treeNodeId} pathway={pathway} index={index} actions={actions} />
          {costSummaryButton}
          <ComparePathsButton />
        </>
      )}
    </>
  );
  // Once a university or course has been chosen, clicking the card opens the same details popup as its "i" icon.
  const hasChosenInstitution = treeNode.selectedInstitutionId !== null || treeNode.customInstitutionName !== null;
  const handleCardClick = () => {
    actions.selectNode(treeNodeId);
    if (hasChosenInstitution && institutions.length > 0 && !treeNode.minimized) openProgrammeInfoPopup(treeNodeId);
  };
  // The arrow into this card turns into a plane when the study country changes from the previous card's.
  const parentGraphNode = treeNode.parentId ? index.graph.nodes[pathway.nodes[treeNode.parentId]?.graphNodeId ?? ''] : undefined;
  const crossesCountry = Boolean(parentGraphNode && graphNode && parentGraphNode.countryDestination !== graphNode.countryDestination);
  const impact = removeImpact(pathway, treeNodeId);
  const removeConfirm =
    confirmRemove &&
    createPortal(
      <div className="modal-overlay" onClick={() => setConfirmRemove(false)} {...{ [WALL_GARDEN_EXEMPT_ATTR]: 'true' }}>
        <div className="modal-surface pathway-delete-confirm" role="alertdialog" aria-label="Remove" onClick={(e) => e.stopPropagation()}>
          <p className="pathway-delete-confirm__text">
            Remove this stage and the ones after it: Are you sure?
          </p>
          <div className="pathway-delete-confirm__actions">
            <button
              type="button"
              className="pathway-delete-confirm__yes"
              onClick={() => {
                setConfirmRemove(false);
                actions.removeStage(treeNodeId);
              }}
            >
              Yes
            </button>
            <button type="button" className="pathway-delete-confirm__no" autoFocus onClick={() => setConfirmRemove(false)}>
              No
            </button>
          </div>
        </div>
      </div>,
      document.body,
    );
  const branch = (
    <div className={`pathway-branch${crossesCountry ? ' pathway-branch--abroad' : ''}`}>
      {removeConfirm}
      <div className="pathway-branch__card-column" data-tree-node-id={treeNodeId}>
        <NodeCard
          node={finalDisplayNode}
          edgeKind={edge?.kind}
          eligibility={eligibility}
          selected={selectedTreeNodeId === treeNodeId}
          isRoot={isRoot}
          hideFees={isRoot}
          institutionName={institutionName}
          institutionIsReal={!treeNode.customInstitutionName && Boolean(treeNode.selectedInstitutionId ?? transferTargetId)}
          fixedOffering={fixedOffering}
          feeBreakdown={feeBreakdown}
          minimized={treeNode.minimized ?? false}
          onSelect={isRoot ? onOpenStartingPoint : handleCardClick}
          onRemove={() => (impact.kind === 'stage' ? actions.removeStage(treeNodeId) : setConfirmRemove(true))}
        />
        <div ref={setSavingsSlot} className="card-savings-slot" />
        {/* The pathway bar (pathway button, its Discover More buttons, "+ Add Pathway") is drawn in the row under the Apply bar. */}
        {isRoot &&
          (pathwayBarSlot ? (
            createPortal(<PathwayTabs pathway={pathway} actions={actions} workspace={workspace} onActionsSlot={setActionsSlot} />, pathwayBarSlot)
          ) : (
            <PathwayTabs pathway={pathway} actions={actions} workspace={workspace} onActionsSlot={setActionsSlot} />
          ))}
        {!treeNode.minimized && (
          <>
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
            {/* The starting card has no step box: a student who studies at an institution (A-Level, a Diploma…) is asked ONE question instead. */}
            {isRoot ? (
              <RootInstitutionPrompt pathway={pathway} index={index} actions={actions} />
            ) : treeNode.transfer ? (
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
            {/* The starting point is where the student already is: its fees are settled, so it has no fees step. */}
            {isRoot ? null : graphNode.id.startsWith('transfer-') ? (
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
                savingsSlot={savingsSlot}
                locked={feesStepLocked}
                pathway={pathway}
                index={index}
                graphNode={graphNode}
                instantStudent={instantStudent}
              />
            )}
            {applyModalOpen && (
              <ReadyToApplyModal
                stages={getAncestorChain(pathway, treeNodeId)
                  .filter((n) => actions.institutionsFor(n.id).length > 0)
                  .map((n): ReadyToApplyStage => {
                    const hasChoice = n.selectedInstitutionId !== null || n.customInstitutionName !== null;
                    return {
                      treeNodeId: n.id,
                      label: index.graph.nodes[n.graphNodeId]?.name ?? n.graphNodeId,
                      universityName: hasChoice
                        ? (n.customInstitutionName ??
                          (n.selectedInstitutionId ? (index.graph.nodes[n.selectedInstitutionId]?.name ?? 'Unknown institution') : 'Unknown institution'))
                        : null,
                      applied: n.appliedForApplication,
                      needsDecision: !hasChoice,
                    };
                  })}
                onSubmit={(appliedIds) => {
                  const appliedSet = new Set(appliedIds);
                  for (const stage of getAncestorChain(pathway, treeNodeId)) {
                    if (stage.selectedInstitutionId === null && stage.customInstitutionName === null) continue;
                    actions.setAppliedForApplication(stage.id, appliedSet.has(stage.id));
                  }
                }}
                onClose={() => setApplyModalOpen(false)}
              />
            )}
          </>
        )}
        {/* The tutorial video stays under the starting card (below its steps) until the first stage is added. */}
        {isRoot && workspace === 'student' && !hasChildren && <TutorialCard />}
      </div>
      <div className="pathway-branch__children">
        {visibleChildIds.map((childId) => (
          <PathwayBranch
            key={childId}
            treeNodeId={childId}
            pathway={pathway}
            index={index}
            selectedTreeNodeId={selectedTreeNodeId}
            actions={actions}
            workspace={workspace}
            onOpenStartingPoint={onOpenStartingPoint}
            onOpenRecommended={onOpenRecommended}
          />
        ))}
        {canAddNextStep && !(isRoot && rootInstitutionState(graphNode.id, institutions.length, treeNode) === 'ask') && (
          <AddNextStepMenu
            options={nextOptions}
            index={index}
            onPick={(option, institutionId, courseId, twinning) => actions.expand(treeNodeId, option, institutionId, courseId, twinning)}
            label="+ Add next stage"
            onRecommended={isRoot && !isBachelorOrBeyond(graphNode.id) ? onOpenRecommended : undefined}
            onExplore={(target) => onOpenRecommended(isRoot ? target : { ...target, fromTreeNodeId: treeNodeId })}
            fromNodeId={graphNode.id}
            onPickTopUp={(diploma, topUp, institutionId) => actions.expandTopUp(treeNodeId, diploma, topUp, institutionId)}
          />
        )}
        {!hasChildren && <TransferBuilderSlot treeNode={treeNode} graphNode={graphNode} index={index} actions={actions} />}
        {/* My Student Life and Ask Counsellor belong to a pathway, so they are not shown on the starting card before a first step. */}
        {!isRoot && (slotFromContext ? createPortal(leafActions, slotFromContext) : leafActions)}
      </div>
    </div>
  );
  return isRoot ? <PathwayActionsSlotContext.Provider value={actionsSlot}>{branch}</PathwayActionsSlotContext.Provider> : branch;
}
