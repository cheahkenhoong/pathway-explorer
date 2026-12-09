import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from './ui/layout/AppShell';
import { StartingPointModal } from './ui/layout/StartingPointModal';
import { rootInstitutionState } from './graph/rootInstitution';
import { openUniversitiesCoursesPopup } from './ui/graph/scrollToCard';
import { RecommendedPathwaysModal } from './ui/layout/RecommendedPathwaysModal';
import { AskCounsellorMenu } from './ui/layout/AskCounsellorMenu';
import { ShareMenu } from './ui/layout/ShareMenu';
import { GraphCanvas } from './ui/graph/GraphCanvas';
import { MobileApplyBar } from './ui/mobile/MobileApplyBar';
import { ApplyOffersButton } from './ui/layout/ApplyOffersButton';
import { AssistantPanel } from './ui/assistant/AssistantPanel';
import type { AssistantEnv } from './assistant/tools';
import type { Proposal } from './assistant/types';
import type { ChainStep } from './graph/resolveProviderInstitution';
import { useIsMobileView } from './hooks/useViewMode';
import { ASSIGNED_COUNSELLOR } from './data/assignedCounsellor';
import { ReadyToApplyModal } from './ui/graph/ReadyToApplyModal';
import type { ReadyToApplyStage } from './ui/graph/ReadyToApplyModal';
import { UNSET_ROOT_GRAPH_NODE_ID, WorkingPathwayProvider, createPathway, useWorkingPathway } from './graph/store';
import { loadWorkingPathway, saveWorkingPathway } from './graph/workingPathwayPersistence';
import { activePathwayChildId, isOnActivePathway, pathwayLabelFor } from './graph/pathwayBranches';
import { AcademicResultsProvider, useLeveledResults } from './hooks/useEligibility';
import { usePathwayActions } from './hooks/useGraphState';
import { PtptnSettingsProvider } from './hooks/usePtptn';
import { SavedPathwaysProvider, useSavedPathways } from './hooks/useSavedPathways';
import { WallGardenProvider, useWallGarden } from './hooks/useWallGarden';
import { setDemoView } from './hooks/useDemoCounsellor';
import { StudentProfileProvider, useStudentProfile } from './hooks/useStudentProfile';
import { AnalysisReportCountProvider } from './hooks/useAnalysisReportCount';
import { RegistrationGateModal } from './ui/layout/RegistrationGateModal';
import { CreditTransferNoticeModal } from './ui/panels/CreditTransferNoticeModal';
import { collectApplicableStages } from './graph/summary';
import { SAVED_PATHWAY_VERIFIED_EVENT, findMatchingLiveLeaves } from './graph/pathwayMatching';
import type { SavedPathwayVerifiedDetail } from './graph/pathwayMatching';
import { computeSavedPathwaySync, pathwayTopOf } from './graph/savedPathwaySync';
import { ADD_COUNSELLOR_PATHWAY_EVENT } from './graph/counsellorPathways';
import { DELETE_PATHWAY_EVENT } from './graph/deletePathwayEvent';
import type { DeletePathwayDetail } from './graph/deletePathwayEvent';
import type { AddCounsellorPathwayDetail } from './graph/counsellorPathways';
import type { RecommendTarget } from './ui/recommend/recommendMenu';

function PathwayExplorer({
  onSwitchStart,
  workspace,
  recommendedPickerOpen,
  recommendedTarget,
  onOpenRecommendedPicker,
  onCloseRecommendedPicker,
  pendingAssistantChain,
  onAssistantChainApplied,
  onAssistantStartAndApply,
}: {
  onSwitchStart: (rootGraphNodeId: string) => void;
  /** A pathway the Pathway Assistant proposed for a student who had no starting point: App() sets the starting point first, and
   * this instance (the one remounted by that change) adds the chain once it exists. Lives in App() for the same reason as the picker flag. */
  pendingAssistantChain: ChainStep[] | null;
  onAssistantChainApplied: () => void;
  onAssistantStartAndApply: (rootGraphNodeId: string, chain: ChainStep[]) => void;
  workspace: Workspace;
  /** Lives in App() (see below), NOT local state — surviving the WorkingPathwayProvider remount
   * that setting a new root triggers is exactly why this is a prop, not useState here. */
  recommendedPickerOpen: boolean;
  /** The field the student searched for in Add next stage, so the picker opens on its routes (also lives in App(), for the same reason). */
  recommendedTarget: RecommendTarget | null;
  onOpenRecommendedPicker: (target?: RecommendTarget) => void;
  onCloseRecommendedPicker: () => void;
}) {
  const pathway = useWorkingPathway();
  const isMobile = useIsMobileView();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const [selectedTreeNodeId, setSelectedTreeNodeId] = useState<string | null>(pathway.rootId);
  const [startingPointOpen, setStartingPointOpen] = useState(false);
  const [canvasApplyModalOpen, setCanvasApplyModalOpen] = useState(false);
  // Desktop: the row under the Apply bar that GraphCanvas draws the pathway bar into.
  const [pathwayBarSlot, setPathwayBarSlot] = useState<HTMLElement | null>(null);
  const actions = usePathwayActions(setSelectedTreeNodeId);
  const { restart: restartWallGarden } = useWallGarden();
  const { clearIdentity: clearProfileIdentity } = useStudentProfile();
  const savedPathways = useSavedPathways();

  // Persists the live working tree every time it changes — unconditionally, regardless of the
  // walled-garden simulation's own (session-scoped, deliberately resetting) "account" state, so
  // the student's in-progress canvas survives closing the browser entirely, not just a reload,
  // and never gets silently discarded just because that simulated account reset. Separate from
  // Save Pathway (an explicit, named snapshot feature — see useSavedPathways), which stays walled
  // behind registration as before. See App()'s own restore-on-mount logic below for the read side.
  useEffect(() => {
    saveWorkingPathway(workspace, pathway);
  }, [pathway, workspace]);

  // "Vice versa" of GraphCanvas.tsx's own canvas -> saved-pathways sync: ticking Verified in Saved
  // Pathways/Compare Pathways (see pathwayMatching.ts's broadcastSavedPathwayVerified) also ticks
  // every matching branch on the canvas — but only in the workspace the snapshot was actually
  // saved from, since both workspaces' PathwayExplorer instances stay mounted at once and both
  // receive this same broadcast.
  useEffect(() => {
    const handleSavedPathwayVerified = (event: Event) => {
      const { workspace: snapshotWorkspace, verified, snapshot } = (event as CustomEvent<SavedPathwayVerifiedDetail>).detail;
      if (snapshotWorkspace !== workspace) return;
      for (const leafId of findMatchingLiveLeaves(pathway, actions.index, snapshot)) {
        actions.setVerified(leafId, verified);
      }
    };
    window.addEventListener(SAVED_PATHWAY_VERIFIED_EVENT, handleSavedPathwayVerified);
    return () => window.removeEventListener(SAVED_PATHWAY_VERIFIED_EVENT, handleSavedPathwayVerified);
  }, [pathway, actions, workspace]);

  // "+ For Student" on the counsellor's canvas sends a pathway here: it joins the student's list, after their own pathways,
  // as "Pathway N (by counsellor)". Only the student's canvas answers, and only when it starts from the same place.
  useEffect(() => {
    if (workspace !== 'student') return;
    const handleAddCounsellorPathway = (event: Event) => {
      const detail = (event as CustomEvent<AddCounsellorPathwayDetail>).detail;
      const studentRoot = pathway.nodes[pathway.rootId]?.graphNodeId;
      if (studentRoot === UNSET_ROOT_GRAPH_NODE_ID) {
        detail.result = { ok: false, reason: 'The student has not chosen a starting point yet.' };
        return;
      }
      if (studentRoot !== detail.rootGraphNodeId) {
        detail.result = { ok: false, reason: "The student's canvas starts from a different qualification, so this pathway cannot be added." };
        return;
      }
      detail.result = actions.addPathwayFromChain(detail.chain, { byCounsellor: true })
        ? { ok: true }
        : { ok: false, reason: 'This pathway has no steps to add.' };
    };
    window.addEventListener(ADD_COUNSELLOR_PATHWAY_EVENT, handleAddCounsellorPathway);
    return () => window.removeEventListener(ADD_COUNSELLOR_PATHWAY_EVENT, handleAddCounsellorPathway);
  }, [pathway, actions, workspace]);

  // Compare lists every pathway, so deleting one from the Compare list deletes the pathway itself (this workspace's only).
  useEffect(() => {
    const onDelete = (e: Event) => {
      const detail = (e as CustomEvent<DeletePathwayDetail>).detail;
      if (detail.workspace !== workspace) return;
      const top = pathway.nodes[detail.pathwayTopId];
      if (top && top.parentId === pathway.rootId) actions.removeBranch(detail.pathwayTopId);
    };
    window.addEventListener(DELETE_PATHWAY_EVENT, onDelete);
    return () => window.removeEventListener(DELETE_PATHWAY_EVENT, onDelete);
  }, [pathway, actions, workspace]);

  // Compare follows the pathways on the canvas: every pathway gets an entry automatically, rebuilt whenever it (or the
  // results/PTPTN behind its figures) changes, and dropped when the pathway is deleted. Only this workspace's entries are touched.
  const { snapshots: savedSnapshots, applySync } = savedPathways;
  useEffect(() => {
    const { updates, removeIds, additions } = computeSavedPathwaySync(savedSnapshots, workspace, pathway, actions.index, resultsByLevel, aggregateResultsByLevel);
    applySync(updates, removeIds, additions);
  }, [savedSnapshots, workspace, pathway, actions.index, resultsByLevel, aggregateResultsByLevel, applySync]);

  // Switching pathway hides the old one, so a selection inside it falls back to the starting card.
  const shownPathwayId = activePathwayChildId(pathway);
  useEffect(() => {
    if (selectedTreeNodeId && !isOnActivePathway(pathway, selectedTreeNodeId)) setSelectedTreeNodeId(pathway.rootId);
    // Only a change of the pathway on show should reset the selection, not every edit to the tree.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownPathwayId]);

  const rootGraphNodeId = pathway.nodes[pathway.rootId]?.graphNodeId;
  const rootUnset = rootGraphNodeId === UNSET_ROOT_GRAPH_NODE_ID;

  // The Pathway Assistant reads the student's canvas and results through this, always the latest render's values.
  const assistantEnv = useRef<Omit<AssistantEnv, 'routes'> | null>(null);
  assistantEnv.current = { index: actions.index, pathway, resultsByLevel, aggregateResultsByLevel };
  const getAssistantEnv = useCallback(() => ({ ...(assistantEnv.current as Omit<AssistantEnv, 'routes'>), routes: new Map() }), []);
  const applyAssistantProposal = (proposal: Proposal): { ok: boolean; message?: string } => {
    if (rootUnset) {
      onAssistantStartAndApply(proposal.startingPointId, proposal.chain);
      return { ok: true };
    }
    if (rootGraphNodeId !== proposal.startingPointId) return { ok: false, message: 'Your starting point has changed since I made this. Ask me to rebuild it.' };
    actions.addPathwayFromChain(proposal.chain);
    return { ok: true };
  };
  // Remembers which chain was already added, so React's development double-run of effects (or a quick re-render) cannot add it twice.
  const addedAssistantChain = useRef<ChainStep[] | null>(null);
  useEffect(() => {
    if (workspace !== 'student' || !pendingAssistantChain || rootUnset) return;
    if (addedAssistantChain.current === pendingAssistantChain) return;
    addedAssistantChain.current = pendingAssistantChain;
    actions.addPathwayFromChain(pendingAssistantChain);
    onAssistantChainApplied();
    // Only the arrival of a pending chain (or the starting point appearing) should trigger this, not every edit to the tree.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAssistantChain, rootUnset]);

  // Canvas-wide "Ready To Apply", opened from the floating Ask a Counsellor button — every stage
  // ACROSS EVERY BRANCH that offers a university/course choice, not just one leaf's own ancestor
  // chain (see GraphCanvas.tsx's own per-card version). A stage without a choice made yet still
  // appears, disabled, so the student can see what's blocking it (ReadyToApplyModal.tsx).
  const pathwayName = (treeNodeId: string) => {
    const topId = pathwayTopOf(pathway, treeNodeId);
    return topId ? pathwayLabelFor(pathway, topId) : undefined;
  };
  const canvasApplyStages: ReadyToApplyStage[] = collectApplicableStages(pathway, (id) => actions.institutionsFor(id).length > 0).map(
    (n): ReadyToApplyStage => {
      const hasChoice = n.selectedInstitutionId !== null || n.customInstitutionName !== null;
      return {
        treeNodeId: n.id,
        label: actions.index.graph.nodes[n.graphNodeId]?.name ?? n.graphNodeId,
        universityName: hasChoice
          ? (n.customInstitutionName ??
            (n.selectedInstitutionId ? (actions.index.graph.nodes[n.selectedInstitutionId]?.name ?? 'Unknown institution') : 'Unknown institution'))
          : null,
        applied: n.appliedForApplication,
        needsDecision: !hasChoice,
        pathwayName: pathwayName(n.id),
      };
    },
  );

  // The starting card's institution (A-Level at X, a Diploma at Y…), shown in the starting-point window with a way to change it.
  const rootNode = pathway.nodes[pathway.rootId];
  const rootInstState = rootNode ? rootInstitutionState(rootNode.graphNodeId, actions.institutionsFor(pathway.rootId).length, rootNode) : 'none';
  const rootInstitution =
    rootInstState === 'chosen' || rootInstState === 'generic' || rootInstState === 'ask'
      ? {
          asking: rootInstState === 'ask',
          name: rootNode.selectedInstitutionId ? (actions.index.graph.nodes[rootNode.selectedInstitutionId]?.name ?? null) : (rootNode.customInstitutionName ?? null),
          onChoose: () => {
            setStartingPointOpen(false);
            openUniversitiesCoursesPopup(pathway.rootId);
          },
        }
      : undefined;

  // Find and Pick from a later "Add next stage" work from that stage and add after it; otherwise from the starting point.
  const fromStage = recommendedTarget?.fromTreeNodeId ? pathway.nodes[recommendedTarget.fromTreeNodeId] : undefined;

  return (
    <>
      <main className={`app-main${!isMobile && !rootUnset ? ' app-main--dock' : ''}`}>
        <div className="app-main__canvas-column">
          {!rootUnset && (
            <div className="app-main__apply-line">
              {/* Mobile has its own floating Apply bar (this banner is hidden there); desktop's sits in the dock below the canvas. */}
              {isMobile && <ApplyOffersButton onClick={() => setCanvasApplyModalOpen(true)} />}
              {/* Desktop: the pathway bar (pathway button, Discover More, + Add Pathway) is drawn here by GraphCanvas. */}
              {!isMobile && <div className="app-main__pathway-bar" ref={setPathwayBarSlot} />}
            </div>
          )}
          <GraphCanvas
            selectedTreeNodeId={selectedTreeNodeId}
            actions={actions}
            workspace={workspace}
            onOpenStartingPoint={() => setStartingPointOpen(true)}
            onOpenRecommended={onOpenRecommendedPicker}
            onApply={() => setCanvasApplyModalOpen(true)}
            pathwayBarSlot={isMobile ? null : pathwayBarSlot}
          />
        </div>
        {/* Desktop: the Apply banner sits below the canvas, on the same line as the Share button (bottom-left) and the counsellor and
            gift buttons (bottom-right). */}
        {!isMobile && !rootUnset && (
          <div className="app-main__apply-dock">
            <ApplyOffersButton onClick={() => setCanvasApplyModalOpen(true)} />
          </div>
        )}
      </main>
      {isMobile && !rootUnset && <MobileApplyBar onClick={() => setCanvasApplyModalOpen(true)} />}
      {!rootUnset && <ShareMenu variant="floating" shareLabel="canvas" triggerTitle="Share this canvas" />}
      {workspace === 'student' && (
        <AskCounsellorMenu
          variant="floating"
          label="🧑‍💼"
          panelPosition="above-left"
          prefilledMessage="Hi, I'd like to speak with a counsellor about my pathway options."
          panelTitle="Ask a Counsellor"
          panelNote="Ask us any questions or let us check if your pathway is workable."
          triggerTitle="Ask a counsellor"
          photoUrl={isMobile ? (ASSIGNED_COUNSELLOR.photoUrl ?? undefined) : undefined}
          onReadyToApplyClick={() => setCanvasApplyModalOpen(true)}
        />
      )}
      {canvasApplyModalOpen && (
        <ReadyToApplyModal
          stages={canvasApplyStages}
          onSubmit={(appliedIds) => {
            const appliedSet = new Set(appliedIds);
            for (const stage of canvasApplyStages) {
              if (stage.needsDecision) continue;
              actions.setAppliedForApplication(stage.treeNodeId, appliedSet.has(stage.treeNodeId));
            }
          }}
          onClose={() => setCanvasApplyModalOpen(false)}
        />
      )}
      {workspace === 'student' && !isMobile && <AssistantPanel getEnv={getAssistantEnv as () => AssistantEnv} onApply={applyAssistantProposal} />}
      {startingPointOpen && (
        <StartingPointModal
          currentRootGraphNodeId={rootGraphNodeId ?? UNSET_ROOT_GRAPH_NODE_ID}
          institution={rootInstitution}
          onChange={(graphNodeId) => {
            onSwitchStart(graphNodeId);
            setStartingPointOpen(false);
          }}
          onClear={() => {
            // Clearing everything and going back to Start Here also starts the demo over: the create-account gate, its
            // 50-click budget, the registered identity and the demo counsellor view all go back to how a fresh tab begins.
            restartWallGarden();
            clearProfileIdentity();
            setDemoView('auto');
            onSwitchStart(UNSET_ROOT_GRAPH_NODE_ID);
            setStartingPointOpen(false);
          }}
          onClose={() => setStartingPointOpen(false)}
        />
      )}
      {recommendedPickerOpen && (
        <RecommendedPathwaysModal
          index={actions.index}
          rootGraphNodeId={fromStage?.graphNodeId ?? rootGraphNodeId ?? UNSET_ROOT_GRAPH_NODE_ID}
          rootInstitutionId={(fromStage ?? rootNode)?.selectedInstitutionId ?? null}
          initialTarget={recommendedTarget}
          onChangeStart={fromStage ? undefined : () => setStartingPointOpen(true)}
          onApply={(chains) => (fromStage ? actions.appendChains(fromStage.id, chains) : actions.applyRecommendedPathways(chains))}
          onClose={onCloseRecommendedPicker}
        />
      )}
    </>
  );
}

type Workspace = 'student' | 'counsellor';

function App() {
  // Restores each workspace's last working tree unconditionally — independent of the walled-
  // garden simulation's own "account" state, so the canvas comes back exactly as left even after
  // the browser was fully closed. The root-id state and its matching initial-pathway memo below
  // both derive from the same persisted source so they never disagree (WorkingPathwayProvider's
  // key= prop depends on both agreeing on the same root id) — see
  // graph/workingPathwayPersistence.ts for the actual read. A brand-new pathway (nothing
  // persisted yet) starts genuinely unset — see UNSET_ROOT_GRAPH_NODE_ID's doc comment — rather
  // than defaulting straight to SPM, so the canvas opens on the "Start Here" card.
  const [studentRootGraphNodeId, setStudentRootGraphNodeId] = useState(() => {
    const persisted = loadWorkingPathway('student');
    return persisted?.nodes[persisted.rootId]?.graphNodeId ?? UNSET_ROOT_GRAPH_NODE_ID;
  });
  const [counsellorRootGraphNodeId, setCounsellorRootGraphNodeId] = useState(() => {
    const persisted = loadWorkingPathway('counsellor');
    return persisted?.nodes[persisted.rootId]?.graphNodeId ?? UNSET_ROOT_GRAPH_NODE_ID;
  });
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace>('student');
  const [assistantChain, setAssistantChain] = useState<ChainStep[] | null>(null);
  // Set by the "Try Recommended Pathways" strip at the bottom of Add next stage — lives here, above the
  // WorkingPathwayProvider remount that setting a new root triggers, so the Recommended
  // Pathways picker still opens on the FRESH pathway once that remount completes. Both
  // workspaces stay mounted (see the display:contents/none toggle below), so the one flag is
  // handed only to the workspace on show; otherwise the hidden one opens a second, unseen picker.
  const [recommendedPickerPending, setRecommendedPickerPending] = useState(false);
  const [recommendedTarget, setRecommendedTarget] = useState<RecommendTarget | null>(null);
  const openRecommendedPicker = (target?: RecommendTarget) => {
    setRecommendedTarget(target ?? null);
    setRecommendedPickerPending(true);
  };
  const closeRecommendedPicker = () => {
    setRecommendedPickerPending(false);
    setRecommendedTarget(null);
  };

  const studentInitialPathway = useMemo(() => {
    const persisted = loadWorkingPathway('student');
    return persisted && persisted.nodes[persisted.rootId]?.graphNodeId === studentRootGraphNodeId
      ? persisted
      : createPathway(studentRootGraphNodeId, 'My pathway');
  }, [studentRootGraphNodeId]);
  const counsellorInitialPathway = useMemo(() => {
    const persisted = loadWorkingPathway('counsellor');
    return persisted && persisted.nodes[persisted.rootId]?.graphNodeId === counsellorRootGraphNodeId
      ? persisted
      : createPathway(counsellorRootGraphNodeId, "Counsellor's recommended pathway");
  }, [counsellorRootGraphNodeId]);

  return (
    <PtptnSettingsProvider>
      <AcademicResultsProvider>
        <SavedPathwaysProvider>
          <AnalysisReportCountProvider>
            <WallGardenProvider>
              <StudentProfileProvider>
                <AppShell activeWorkspace={activeWorkspace} onSwitchWorkspace={setActiveWorkspace}>
                  {/* Both workspaces stay mounted permanently — only visibility toggles (display: contents
                   * keeps these divs transparent to the .app-shell flex layout) — so switching back and
                   * forth never resets either pathway's tree/selection ("concurrent" per the user's ask). */}
                  <div style={{ display: activeWorkspace === 'student' ? 'contents' : 'none' }}>
                    <WorkingPathwayProvider key={studentRootGraphNodeId} initial={studentInitialPathway}>
                      <PathwayExplorer
                        onSwitchStart={setStudentRootGraphNodeId}
                        workspace="student"
                        pendingAssistantChain={assistantChain}
                        onAssistantChainApplied={() => setAssistantChain(null)}
                        onAssistantStartAndApply={(rootId, chain) => {
                          setAssistantChain(chain);
                          setStudentRootGraphNodeId(rootId);
                        }}
                        recommendedPickerOpen={recommendedPickerPending && activeWorkspace === 'student'}
                        recommendedTarget={recommendedTarget}
                        onOpenRecommendedPicker={openRecommendedPicker}
                        onCloseRecommendedPicker={closeRecommendedPicker}
                      />
                    </WorkingPathwayProvider>
                  </div>
                  <div style={{ display: activeWorkspace === 'counsellor' ? 'contents' : 'none' }}>
                    <WorkingPathwayProvider key={counsellorRootGraphNodeId} initial={counsellorInitialPathway}>
                      <PathwayExplorer
                        onSwitchStart={setCounsellorRootGraphNodeId}
                        workspace="counsellor"
                        pendingAssistantChain={null}
                        onAssistantChainApplied={() => undefined}
                        onAssistantStartAndApply={() => undefined}
                        recommendedPickerOpen={recommendedPickerPending && activeWorkspace === 'counsellor'}
                        recommendedTarget={recommendedTarget}
                        onOpenRecommendedPicker={openRecommendedPicker}
                        onCloseRecommendedPicker={closeRecommendedPicker}
                      />
                    </WorkingPathwayProvider>
                  </div>
                </AppShell>
                <RegistrationGateModal />
                <CreditTransferNoticeModal />
              </StudentProfileProvider>
            </WallGardenProvider>
          </AnalysisReportCountProvider>
        </SavedPathwaysProvider>
      </AcademicResultsProvider>
    </PtptnSettingsProvider>
  );
}

export default App;
