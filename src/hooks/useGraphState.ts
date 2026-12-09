import { getAncestorChain } from '../graph/summary';
import { useMemo } from 'react';
import { graph } from '../data/seed';
import { buildIndex, validNextSteps } from '../graph/traversal';
import type { GraphIndex, StepOption } from '../graph/traversal';
import { mergeSyntheticTransfers } from '../graph/syntheticTransfers';
import { officialTwinningTransferFor } from '../graph/officialTwinning';
import { officialChildrenToRemove, planTwinningChange } from '../graph/twinningArrangements';
import {
  newId,
  useWorkingPathway,
  useWorkingPathwayDispatch,
} from '../graph/store';
import type { Pathway, PathwayTreeNode, TransferSpec } from '../types/pathway';
import type { ChainStep } from '../graph/recommendedPathways';
import { chainFromTop } from '../graph/pathwayBranches';
import { useEventTracker } from './useEventTracker';
import { isDegreeOrAbove, needsCreditTransferNotice, priorUniversity } from '../graph/creditTransfer';
import type { UniKey } from '../graph/creditTransfer';
import { requestCreditTransferNotice } from './useCreditTransferNotice';

/** The static seeded graph, indexed once — deliberately empty-deps: this graph is large (32
 * fields x 26 institutions x 5 levels, plus the full UK generation), and rebuilding it on every
 * pathway change would redo that O(edges) work on every dispatch in the app. Any per-student
 * synthetic nodes (mid-programme transfers) are merged in separately — see
 * usePathwayActions'/useMergedGraphIndex's cheap `[pathway]`-scoped step below, not here. */
export function useGraphIndex(): GraphIndex {
  return useMemo(() => buildIndex(graph), []);
}

/** The base static index, extended with any of this pathway's own synthetic transfer nodes.
 * Cheap — only walks `pathway.nodes` (a few dozen entries at most) — kept separate from
 * `useGraphIndex()`'s empty-deps memo so that expensive base-graph work never reruns. */
export function useMergedGraphIndex(pathway: Pathway): GraphIndex {
  const baseIndex = useGraphIndex();
  return useMemo(() => mergeSyntheticTransfers(pathway, baseIndex), [pathway, baseIndex]);
}

export interface PathwayActions {
  index: GraphIndex;
  /** Next-step options excluding institutions — those are picked in the detail panel instead. */
  nextStepsFor: (pathwayTreeNodeId: string) => StepOption[];
  institutionsFor: (pathwayTreeNodeId: string) => StepOption[];
  /** `institutionId`, when passed, pre-selects that institution on the new node atomically (see
   * AddNextStepMenu's "Choose by University" flow) — applying the same official-twinning
   * auto-attach rule setInstitution applies post-hoc (officialTwinningTransferFor), since a
   * brand-new node never has an existing twinning child to reconcile against. `courseId`, when
   * passed alongside `institutionId`, pre-selects a course from that institution's catalog in the
   * same atomic dispatch (see AddNextStepMenu's course-picker popup). */
  expand: (parentTreeNodeId: string, option: StepOption, institutionId?: string, courseId?: string, twinning?: TransferSpec) => void;
  /** Adds a synthesized mid-programme transfer as a new child of `parentTreeNodeId` — see
   * types/pathway.ts's TransferSpec and graph/syntheticTransfers.ts. */
  addTransfer: (parentTreeNodeId: string, transfer: TransferSpec) => void;
  /** Picks (or, with null, clears) a twinning option on a Malaysian degree card: replaces its transfer child. Returns false, changing nothing, when the card already has an ordinary next stage. */
  setTwinning: (treeNodeId: string, spec: TransferSpec | null) => boolean;
  /** Changes a student-built transfer's split, country or university (see graph/store.ts's SET_TRANSFER). */
  updateTransfer: (transferTreeNodeId: string, transfer: TransferSpec) => void;
  /** "Diploma + UK Top-Up Degree": adds the Diploma under the node (skipped when the student is already on it) and then the UK final year,
   * with its university when one was chosen. */
  expandTopUp: (parentTreeNodeId: string, diploma: StepOption | null, topUp: StepOption, institutionId?: string) => void;
  removeBranch: (pathwayTreeNodeId: string) => void;
  /** The ✕ on a stage card: takes the stage and everything after it off. When it is a pathway's first card the pathway is not deleted; it
   * stays on as an empty new pathway (back to the starting card with "Add next stage"). */
  removeStage: (pathwayTreeNodeId: string) => void;
  /** Bulk-toggles `minimized` for every node in the root-to-`pathwayTreeNodeId` (a leaf) ancestor
   * chain at once — see types/pathway.ts's `minimized` doc comment. */
  toggleMinimizeChain: (pathwayTreeNodeId: string) => void;
  /** Bulk-toggles `minimized` for every node in the whole tree. */
  toggleMinimizeAll: () => void;
  selectNode: (pathwayTreeNodeId: string) => void;
  /** Shows the pathway whose top node is `topId`; null starts a new one (the first step is chosen next). */
  selectPathway: (topId: string | null) => void;
  renamePathway: (topId: string, label: string) => void;
  /** Duplicates a pathway with all its choices and shows the copy. */
  copyPathway: (topId: string) => void;
  setInstitution: (pathwayTreeNodeId: string, institutionId: string | null) => void;
  setCustomInstitution: (pathwayTreeNodeId: string, name: string | null) => void;
  setCourse: (pathwayTreeNodeId: string, courseId: string | null) => void;
  setMeritScholarshipIncluded: (pathwayTreeNodeId: string, included: boolean) => void;
  setPtptnLoanIncluded: (pathwayTreeNodeId: string, included: boolean) => void;
  setOtherScholarshipsIncluded: (pathwayTreeNodeId: string, included: boolean) => void;
  setFeeWaiversIncluded: (pathwayTreeNodeId: string, included: boolean) => void;
  toggleInstantWaiver: (pathwayTreeNodeId: string, waiverId: string) => void;
  setInstantWaiversOn: (pathwayTreeNodeId: string, waiverIds: string[], on: boolean) => void;
  toggleSpecialScholarship: (pathwayTreeNodeId: string, scholarshipId: string, amountRangeMYR: { min: number; max: number }) => void;
  setNodeNote: (pathwayTreeNodeId: string, note: string) => void;
  /** Step 2 done: this card's saved results now count toward its eligibility and scholarship. */
  confirmResults: (pathwayTreeNodeId: string) => void;
  /** The starting card's "which institution?" question: stay generic (true) or ask again (false). */
  setInstitutionSkipped: (pathwayTreeNodeId: string, skipped: boolean) => void;
  /** "Your Progress" — Verify step (see YourProgress.tsx / types/pathway.ts's `verified` field). */
  setVerified: (pathwayTreeNodeId: string, verified: boolean) => void;
  /** "Your Progress" — Apply step (see ReadyToApplyModal.tsx / types/pathway.ts's
   * `appliedForApplication` field). */
  setAppliedForApplication: (pathwayTreeNodeId: string, applied: boolean) => void;
  /** Adds each chosen recommended route as its own new pathway under the starting card, beside whatever is already on the
   * canvas (earlier recommended routes and hand-built ones are never removed). A route already on the canvas is not
   * added a second time. Returns true; see graph/recommendedPathways.ts's resolveRecommendedChain for the chains. */
  /** Adds the chosen stages after a stage already on the canvas (Find and Pick from a later "Add next stage"). The first extends this
   * pathway; any others become pathways of their own with the same earlier stages. */
  appendChains: (treeNodeId: string, chains: ChainStep[][]) => boolean;
  applyRecommendedPathways: (chains: ChainStep[][]) => boolean;
  /** Adds one chain of steps as a new, hand-built pathway (named "Pathway N (by counsellor)" when `byCounsellor`), and shows it. Returns false for an empty chain. */
  addPathwayFromChain: (chain: ChainStep[], options?: { byCounsellor?: boolean }) => boolean;
}

/**
 * Ties the graph index, the working pathway tree, and behavioural event tracking together
 * so UI components dispatch a single semantic action (expand, fork, prune, select) rather
 * than juggling reducer + tracker calls themselves.
 *
 * `nextStepsFor`/`institutionsFor` return every structurally valid next step regardless of
 * country (MY and UK share the same entry-qualification nodes; see
 * graph/generateUkFieldGraph.ts) — there is no country filter here. `AddNextStepMenu` groups a
 * mixed-country options array by country/type in the UI instead, so a student can build e.g.
 * "local Foundation → UK degree" or "local degree → UK Master's" in one continuous flow.
 */
export function usePathwayActions(onSelect?: (pathwayTreeNodeId: string) => void): PathwayActions {
  const pathway = useWorkingPathway();
  const index = useMergedGraphIndex(pathway);
  const dispatch = useWorkingPathwayDispatch();
  const track = useEventTracker(pathway.id);

  const stepsFor = (pathwayTreeNodeId: string): StepOption[] => {
    const treeNode = pathway.nodes[pathwayTreeNodeId];
    if (!treeNode) return [];
    return validNextSteps(index, treeNode.graphNodeId);
  };

  /** Display name of a university key: a listed one by its graph node, a typed-in one as typed. */
  const uniName = (uni: UniKey | null): string | null => (uni ? (uni.kind === 'real' ? (index.graph.nodes[uni.key]?.name ?? null) : uni.key) : null);

  /** The credit-transfer heads-up, when a stage lands on a different university from the one before it (see graph/creditTransfer.ts). */
  const noticeIfCrossUniversity = (parentTreeNodeId: string | null, graphNodeId: string, next: UniKey | null) => {
    if (!needsCreditTransferNotice(pathway, parentTreeNodeId, graphNodeId, next)) return;
    requestCreditTransferNotice({ from: uniName(priorUniversity(pathway, parentTreeNodeId)), to: uniName(next) });
  };

  const nextStepsFor = (pathwayTreeNodeId: string): StepOption[] =>
    stepsFor(pathwayTreeNodeId).filter((step) => step.node.type !== 'institution');

  const institutionsFor = (pathwayTreeNodeId: string): StepOption[] =>
    stepsFor(pathwayTreeNodeId).filter((step) => step.node.type === 'institution');

  /** Generates the new child's id up front (rather than letting the reducer generate one
   * internally) so it can be auto-selected immediately after dispatch — otherwise the DetailPanel
   * would keep showing whatever was selected before, and picking "+ Add next step" wouldn't
   * actually open the node it just created (confirmed as the desired behaviour with the user). */
  const expand = (parentTreeNodeId: string, option: StepOption, institutionId?: string, courseId?: string, twinning?: TransferSpec) => {
    const parent = pathway.nodes[parentTreeNodeId];
    const isForking = Boolean(parent && parent.childrenIds.length > 0);
    const childId = newId('ptn');
    dispatch({
      type: 'ADD_CHILD',
      parentId: parentTreeNodeId,
      graphNodeId: option.node.id,
      edgeId: option.edge.id,
      childId,
      initialInstitutionId: institutionId ?? null,
      initialCourseId: courseId ?? null,
    });
    track(isForking ? 'branch_created' : 'node_expanded', option.node.id, option.node.type);
    if (institutionId) noticeIfCrossUniversity(parentTreeNodeId, option.node.id, { kind: 'real', key: institutionId });
    if (institutionId) {
      track('node_opened', institutionId, 'institution'); // mirrors setInstitution's own tracking
      // A twinning option picked in the course box wins over the one auto-attached arrangement.
      const transfer = twinning ?? officialTwinningTransferFor(option.node, institutionId);
      if (transfer) dispatch({ type: 'ADD_TRANSFER', parentId: childId, transfer });
    }
    onSelect?.(childId);
  };

  const expandTopUp = (parentTreeNodeId: string, diploma: StepOption | null, topUp: StepOption, institutionId?: string) => {
    let parentId = parentTreeNodeId;
    if (diploma) {
      parentId = newId('ptn');
      dispatch({ type: 'ADD_CHILD', parentId: parentTreeNodeId, graphNodeId: diploma.node.id, edgeId: diploma.edge.id, childId: parentId });
      track('node_expanded', diploma.node.id, diploma.node.type);
    }
    const childId = newId('ptn');
    dispatch({ type: 'ADD_CHILD', parentId, graphNodeId: topUp.node.id, edgeId: topUp.edge.id, childId, initialInstitutionId: institutionId ?? null });
    track('node_expanded', topUp.node.id, topUp.node.type);
    if (institutionId) {
      track('node_opened', institutionId, 'institution');
      // Only a Diploma already on the pathway can have a university to move from.
      if (!diploma) noticeIfCrossUniversity(parentId, topUp.node.id, { kind: 'real', key: institutionId });
    }
    onSelect?.(childId);
  };

  const addTransfer = (parentTreeNodeId: string, transfer: TransferSpec) => {
    const childId = newId('ptn');
    dispatch({ type: 'ADD_TRANSFER', parentId: parentTreeNodeId, transfer, childId });
    track('branch_created', transfer.targetInstitutionId, 'programme');
    // A built transfer moves from the parent degree's university to another one; an official twinning has its credits agreed already.
    const parentGraphNodeId = pathway.nodes[parentTreeNodeId]?.graphNodeId;
    if (transfer.origin === 'custom' && parentGraphNodeId) noticeIfCrossUniversity(parentTreeNodeId, parentGraphNodeId, { kind: 'real', key: transfer.targetInstitutionId });
    onSelect?.(childId);
  };

  const setTwinning = (treeNodeId: string, spec: TransferSpec | null): boolean => {
    const plan = planTwinningChange(pathway, treeNodeId, spec);
    if (!plan.ok) return false;
    for (const childId of plan.removeChildIds) dispatch({ type: 'REMOVE_NODE', pathwayTreeNodeId: childId });
    if (plan.add) {
      dispatch({ type: 'ADD_TRANSFER', parentId: treeNodeId, transfer: plan.add, childId: newId('ptn') });
      track('branch_created', plan.add.targetInstitutionId, 'programme');
    }
    return true;
  };

  const updateTransfer = (transferTreeNodeId: string, transfer: TransferSpec) => {
    dispatch({ type: 'SET_TRANSFER', pathwayTreeNodeId: transferTreeNodeId, transfer });
    track('branch_created', transfer.targetInstitutionId, 'programme');
    const node = pathway.nodes[transferTreeNodeId];
    const parentGraphNodeId = node?.parentId ? pathway.nodes[node.parentId]?.graphNodeId : undefined;
    if (node?.parentId && parentGraphNodeId && node.transfer?.targetInstitutionId !== transfer.targetInstitutionId) {
      noticeIfCrossUniversity(node.parentId, parentGraphNodeId, { kind: 'real', key: transfer.targetInstitutionId });
    }
  };

  const removeBranch = (pathwayTreeNodeId: string) => {
    dispatch({ type: 'REMOVE_NODE', pathwayTreeNodeId });
  };

  const removeStage = (pathwayTreeNodeId: string) => {
    const isFirstStage = pathway.nodes[pathwayTreeNodeId]?.parentId === pathway.rootId;
    dispatch({ type: 'REMOVE_NODE', pathwayTreeNodeId });
    // Show the empty pathway (the "new pathway" state) rather than another pathway.
    if (isFirstStage) dispatch({ type: 'SELECT_PATHWAY', topId: null });
  };

  const toggleMinimizeChain = (pathwayTreeNodeId: string) => {
    dispatch({ type: 'TOGGLE_MINIMIZE_CHAIN', pathwayTreeNodeId });
  };

  const toggleMinimizeAll = () => {
    dispatch({ type: 'TOGGLE_MINIMIZE_ALL' });
  };

  const selectPathway = (topId: string | null) => {
    dispatch({ type: 'SELECT_PATHWAY', topId });
  };

  const renamePathway = (topId: string, label: string) => {
    dispatch({ type: 'RENAME_PATHWAY_BRANCH', topId, label });
  };

  const copyPathway = (topId: string) => {
    const chain = chainFromTop(pathway, topId);
    if (chain.length === 0) return;
    const newIds = chain.map(() => newId('ptn'));
    dispatch({ type: 'COPY_PATHWAY', sourceTopId: topId, newIds });
    onSelect?.(newIds[newIds.length - 1]);
  };

  const selectNode = (pathwayTreeNodeId: string) => {
    const treeNode = pathway.nodes[pathwayTreeNodeId];
    if (treeNode) track('node_opened', treeNode.graphNodeId, index.graph.nodes[treeNode.graphNodeId]?.type ?? null);
    onSelect?.(pathwayTreeNodeId);
  };

  /**
   * Selecting an institution can also auto-add/auto-remove an OFFICIAL twinning transfer child
   * (e.g. Southampton's "2+2 UK") — this is a deliberate exception to the app's usual "nothing
   * auto-creates a tree node" rule, since an official arrangement is one real programme, not an
   * optional branch (confirmed with the user). A student-BUILT transfer (origin 'custom') is
   * never touched here — only 'official' children get reconciled against the current selection.
   */
  const setInstitution = (pathwayTreeNodeId: string, institutionId: string | null) => {
    dispatch({ type: 'SET_INSTITUTION', pathwayTreeNodeId, institutionId });
    if (institutionId) track('node_opened', institutionId, 'institution');

    const treeNode = pathway.nodes[pathwayTreeNodeId];
    if (!treeNode) return;
    if (institutionId && institutionId !== treeNode.selectedInstitutionId) noticeIfCrossUniversity(treeNode.parentId, treeNode.graphNodeId, { kind: 'real', key: institutionId });
    const graphNode = index.graph.nodes[treeNode.graphNodeId];
    const transfer = graphNode && institutionId ? officialTwinningTransferFor(graphNode, institutionId) : null;

    // Official transfers go only when the university really changes (or is cleared): a twinning option the student picked stays when
    // the same university is selected again.
    for (const childId of officialChildrenToRemove(pathway, pathwayTreeNodeId, institutionId, transfer)) {
      dispatch({ type: 'REMOVE_NODE', pathwayTreeNodeId: childId });
    }

    if (transfer) {
      const alreadyPresent = treeNode.childrenIds.some(
        (childId) => pathway.nodes[childId]?.transfer?.targetInstitutionId === transfer.targetInstitutionId,
      );
      if (!alreadyPresent) {
        dispatch({ type: 'ADD_TRANSFER', parentId: pathwayTreeNodeId, transfer });
      }
    }
  };

  const setCustomInstitution = (pathwayTreeNodeId: string, name: string | null) => {
    dispatch({ type: 'SET_CUSTOM_INSTITUTION', pathwayTreeNodeId, name });
    const treeNode = pathway.nodes[pathwayTreeNodeId];
    if (treeNode && name && name !== treeNode.customInstitutionName) noticeIfCrossUniversity(treeNode.parentId, treeNode.graphNodeId, { kind: 'custom', key: name });
  };

  const setCourse = (pathwayTreeNodeId: string, courseId: string | null) => {
    dispatch({ type: 'SET_COURSE', pathwayTreeNodeId, courseId });
  };

  const setMeritScholarshipIncluded = (pathwayTreeNodeId: string, included: boolean) => {
    dispatch({ type: 'SET_MERIT_SCHOLARSHIP_INCLUDED', pathwayTreeNodeId, included });
  };

  const setPtptnLoanIncluded = (pathwayTreeNodeId: string, included: boolean) => {
    dispatch({ type: 'SET_PTPTN_LOAN_INCLUDED', pathwayTreeNodeId, included });
  };

  const setOtherScholarshipsIncluded = (pathwayTreeNodeId: string, included: boolean) => {
    dispatch({ type: 'SET_OTHER_SCHOLARSHIPS_INCLUDED', pathwayTreeNodeId, included });
  };

  const setFeeWaiversIncluded = (pathwayTreeNodeId: string, included: boolean) => {
    dispatch({ type: 'SET_FEE_WAIVERS_INCLUDED', pathwayTreeNodeId, included });
  };

  const setInstantWaiversOn = (pathwayTreeNodeId: string, waiverIds: string[], on: boolean) => {
    dispatch({ type: 'SET_INSTANT_WAIVERS_ON', pathwayTreeNodeId, waiverIds, on });
  };

  const toggleInstantWaiver = (pathwayTreeNodeId: string, waiverId: string) => {
    dispatch({ type: 'TOGGLE_INSTANT_WAIVER', pathwayTreeNodeId, waiverId });
  };

  const toggleSpecialScholarship = (pathwayTreeNodeId: string, scholarshipId: string, amountRangeMYR: { min: number; max: number }) => {
    dispatch({ type: 'TOGGLE_SPECIAL_SCHOLARSHIP', pathwayTreeNodeId, scholarshipId, amountRangeMYR });
  };

  const setVerified = (pathwayTreeNodeId: string, verified: boolean) => {
    dispatch({ type: 'SET_VERIFIED', pathwayTreeNodeId, verified });
  };

  const setAppliedForApplication = (pathwayTreeNodeId: string, applied: boolean) => {
    dispatch({ type: 'SET_APPLIED_FOR_APPLICATION', pathwayTreeNodeId, applied });
  };

  const confirmResults = (pathwayTreeNodeId: string) => {
    dispatch({ type: 'CONFIRM_RESULTS', pathwayTreeNodeId });
  };

  const setInstitutionSkipped = (pathwayTreeNodeId: string, skipped: boolean) => {
    dispatch({ type: 'SET_INSTITUTION_SKIPPED', pathwayTreeNodeId, skipped });
  };

  const setNodeNote = (pathwayTreeNodeId: string, note: string) => {
    dispatch({ type: 'SET_NODE_NOTE', pathwayTreeNodeId, note });
  };

  /** Places one chain of steps as a new pathway under the starting card (every step a child of the one before) and returns
   * the id of its top node, or null for an empty chain. */
  const placeChain = (chain: ChainStep[], source: 'manual' | 'recommended', startId: string = pathway.rootId): string | null => {
    let parentId = startId;
    let parentGraphNodeId = pathway.nodes[startId]?.graphNodeId;
    let topId: string | null = null;
    // The university of the stage before, walked along the chain as it is placed, to spot a move to a different one.
    const startUni = pathway.nodes[startId]?.selectedInstitutionId;
    let priorUni: UniKey | null = startUni ? { kind: 'real', key: startUni } : null;
    let crossesUniversity: { from: UniKey; to: UniKey } | null = null;
    for (const step of chain) {
      const childId = newId('ptn');
      if (parentId === pathway.rootId) topId = childId;
      // The real edge between the two qualification nodes (when one exists) carries
      // advancedStandingMonths — e.g. the Diploma→Degree credit-transfer exemption V3's whole
      // "Year 2 entry" framing depends on — so it must be looked up and passed like any DIY
      // "+ Add next step" pick would, not left null.
      const realEdge = parentGraphNodeId
        ? index.graph.edges.find((e) => e.from === parentGraphNodeId && e.to === step.graphNodeId)
        : undefined;
      dispatch({
        type: 'ADD_CHILD',
        parentId,
        graphNodeId: step.graphNodeId,
        edgeId: realEdge?.id ?? null,
        childId,
        initialInstitutionId: step.institution.kind === 'real' ? step.institution.instId : null,
        initialCourseId: step.courseId ?? null,
        initialSource: source,
      });
      track('branch_created', step.graphNodeId, index.graph.nodes[step.graphNodeId]?.type ?? null);
      if (step.institution.kind === 'custom') {
        dispatch({ type: 'SET_CUSTOM_INSTITUTION', pathwayTreeNodeId: childId, name: step.institution.name });
      }
      if (step.transfer) dispatch({ type: 'ADD_TRANSFER', parentId: childId, transfer: { origin: 'custom', ...step.transfer } });
      const stepUni: UniKey | null = step.institution.kind === 'real' ? { kind: 'real', key: step.institution.instId } : step.institution.kind === 'custom' ? { kind: 'custom', key: step.institution.name } : null;
      if (!crossesUniversity && stepUni && priorUni && isDegreeOrAbove(step.graphNodeId) && !(stepUni.kind === priorUni.kind && stepUni.key === priorUni.key)) crossesUniversity = { from: priorUni, to: stepUni };
      if (stepUni) priorUni = stepUni;
      if (!crossesUniversity && step.transfer && priorUni && step.transfer.targetInstitutionId !== priorUni.key) crossesUniversity = { from: priorUni, to: { kind: 'real', key: step.transfer.targetInstitutionId } };
      if (step.transfer) priorUni = { kind: 'real', key: step.transfer.targetInstitutionId };
      parentId = childId;
      parentGraphNodeId = step.graphNodeId;
    }
    if (crossesUniversity) requestCreditTransferNotice({ from: uniName(crossesUniversity.from), to: uniName(crossesUniversity.to) });
    return topId;
  };

  const addPathwayFromChain = (chain: ChainStep[], options?: { byCounsellor?: boolean }): boolean => {
    const topId = placeChain(chain, 'manual');
    if (!topId) return false;
    if (options?.byCounsellor) dispatch({ type: 'MARK_COUNSELLOR_PATHWAY', topId });
    dispatch({ type: 'SELECT_PATHWAY', topId });
    return true;
  };

  /** One line per step of a chain, so a route already on the canvas can be told from a new one. */
  const chainSignature = (steps: { graphNodeId: string; institution: string; courseId: string; transfer?: { targetInstitutionId: string; yearsAbroad: number } | null }[]): string =>
    steps
      .flatMap((s) => [`${s.graphNodeId}|${s.institution}|${s.courseId}`, ...(s.transfer ? [`transfer|${s.transfer.targetInstitutionId}|${s.transfer.yearsAbroad}`] : [])])
      .join('>');

  const existingChainSignatures = (): Map<string, string> => {
    const out = new Map<string, string>();
    for (const topId of pathway.nodes[pathway.rootId]?.childrenIds ?? []) {
      const steps: Parameters<typeof chainSignature>[0] = [];
      let node: PathwayTreeNode | undefined = pathway.nodes[topId];
      while (node) {
        if (node.transfer) {
          // A transfer node stands for the move abroad of the step before it.
          const last = steps[steps.length - 1];
          if (last) last.transfer = node.transfer;
        } else {
          steps.push({ graphNodeId: node.graphNodeId, institution: node.selectedInstitutionId ?? node.customInstitutionName ?? '', courseId: node.selectedCourseId ?? '' });
        }
        node = node.childrenIds[0] ? pathway.nodes[node.childrenIds[0]] : undefined;
      }
      out.set(chainSignature(steps), topId);
    }
    return out;
  };

  /** Adds each recommended route as its own pathway beside whatever is already on the canvas; nothing is removed.
   * A route that is already there is not added twice (it is shown instead). */
  const appendChains = (treeNodeId: string, chains: ChainStep[][]): boolean => {
    if (chains.length === 0 || !pathway.nodes[treeNodeId]) return false;
    // The stages already there, so a second or third choice can become its own pathway beside this one.
    const prior: ChainStep[] = [];
    let topId: string | null = null;
    for (const node of getAncestorChain(pathway, treeNodeId)) {
      if (node.parentId === null) continue;
      if (node.parentId === pathway.rootId) topId = node.id;
      const last = prior[prior.length - 1];
      if (node.transfer) {
        if (last) last.transfer = node.transfer;
        continue;
      }
      prior.push({
        graphNodeId: node.graphNodeId,
        institution: node.selectedInstitutionId ? { kind: 'real', instId: node.selectedInstitutionId } : node.customInstitutionName ? { kind: 'custom', name: node.customInstitutionName } : { kind: 'none' },
        courseId: node.selectedCourseId ?? undefined,
      });
    }
    chains.forEach((chain, i) => {
      if (i === 0) placeChain(chain, 'recommended', treeNodeId);
      else placeChain([...prior, ...chain], 'recommended');
    });
    if (topId) dispatch({ type: 'SELECT_PATHWAY', topId });
    return true;
  };

  const applyRecommendedPathways = (chains: ChainStep[][]): boolean => {
    const present = existingChainSignatures();
    let firstTopId: string | null = null;
    for (const chain of chains) {
      const signature = chainSignature(
        chain.map((step) => ({
          graphNodeId: step.graphNodeId,
          institution: step.institution.kind === 'real' ? step.institution.instId : step.institution.kind === 'custom' ? step.institution.name : '',
          courseId: step.courseId ?? '',
          transfer: step.transfer ?? null,
        })),
      );
      const already = present.get(signature);
      const topId = already ?? placeChain(chain, 'recommended');
      if (!already && topId) present.set(signature, topId);
      if (firstTopId === null) firstTopId = topId;
    }
    // Every recommended route becomes its own pathway; show the first one.
    if (firstTopId) dispatch({ type: 'SELECT_PATHWAY', topId: firstTopId });
    return true;
  };

  return {
    index,
    nextStepsFor,
    institutionsFor,
    expand,
    addTransfer,
    setTwinning,
    updateTransfer,
    expandTopUp,
    removeBranch,
    removeStage,
    toggleMinimizeChain,
    toggleMinimizeAll,
    selectNode,
    selectPathway,
    renamePathway,
    copyPathway,
    setInstitution,
    setCustomInstitution,
    setCourse,
    setMeritScholarshipIncluded,
    setPtptnLoanIncluded,
    setOtherScholarshipsIncluded,
    setFeeWaiversIncluded,
    toggleInstantWaiver,
    setInstantWaiversOn,
    toggleSpecialScholarship,
    setNodeNote,
    confirmResults,
    setInstitutionSkipped,
    setVerified,
    setAppliedForApplication,
    appendChains,
    applyRecommendedPathways,
    addPathwayFromChain,
  };
}
