import { createContext, useContext, useReducer } from 'react';
import type { Dispatch, ReactNode } from 'react';
import { createElement } from 'react';
import type { Pathway, PathwayTreeNode, TransferSpec } from '../types/pathway';
import { chainFromTop, cloneNode, splitIntoLinearPathways } from './pathwayBranches';

/** Exported so callers that need to know a new tree node's id *before* dispatching (e.g.
 * useGraphState.ts's expand/addTransfer, which auto-select the newly created node right after
 * adding it) can generate it up front and pass it through the action, rather than the reducer
 * generating an id the caller has no way to read back from a plain useReducer dispatch. */
export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

/** A pathway root's `graphNodeId` before the student has picked a real starting qualification —
 * deliberately not a real graph node id, so `index.graph.nodes[UNSET_ROOT_GRAPH_NODE_ID]` always
 * resolves to `undefined` everywhere it's looked up (every consumer of a tree node's graph node
 * already null-guards on a missing lookup). GraphCanvas.tsx checks for this value before
 * recursing into PathwayBranch and renders the "Start Here" placeholder instead. */
export const UNSET_ROOT_GRAPH_NODE_ID = '__unset__';

export function createPathway(rootGraphNodeId: string, name = 'My pathway'): Pathway {
  const rootId = newId('ptn');
  const root: PathwayTreeNode = {
    id: rootId,
    graphNodeId: rootGraphNodeId,
    parentId: null,
    edgeId: null,
    childrenIds: [],
    collapsed: false,
    minimized: false,
    source: 'manual',
    selectedInstitutionId: null,
    customInstitutionName: null,
    selectedCourseId: null,
    transfer: null,
    meritScholarshipIncluded: true,
    ptptnLoanIncluded: true,
    otherScholarshipsIncluded: true,
    feeWaiversIncluded: true,
    specialScholarshipSelections: {},
    note: '',
    verified: false,
    appliedForApplication: false,
  };
  const now = new Date().toISOString();
  return {
    id: newId('pathway'),
    name,
    rootId,
    nodes: { [rootId]: root },
    countryOrigin: 'MY',
    countryDestination: 'MY',
    createdAt: now,
    lastModified: now,
  };
}

export type PathwayAction =
  | {
      type: 'ADD_CHILD';
      parentId: string;
      graphNodeId: string;
      edgeId: string | null;
      childId?: string;
      /** Pre-selects an institution on the new node atomically — see AddNextStepMenu's "Choose
       * by University" flow (useGraphState's expand). Omitted/null means the usual "no
       * institution chosen yet" default. */
      initialInstitutionId?: string | null;
      /** Pre-selects a course on the new node atomically, alongside initialInstitutionId — see
       * AddNextStepMenu's "Choose by University" flow, which now interposes a course-picker popup
       * before finalizing. Omitted/null means the usual "no course chosen yet" default. */
      initialCourseId?: string | null;
      /** Tags the new node's `source` — see types/pathway.ts's doc comment. Omitted means the
       * usual 'manual' (hand-built) default; only useGraphState.ts's applyRecommendedPathways
       * passes 'recommended', and only for the top node of each chain it places. */
      initialSource?: 'manual' | 'recommended';
    }
  | { type: 'ADD_TRANSFER'; parentId: string; transfer: TransferSpec; childId?: string }
  /** Replaces the spec of a student-built transfer (a different split, country or university). Anything below it is dropped when the
   * country changes, because its next steps came from the old target's degree. Official twinning transfers are left alone. */
  | { type: 'SET_TRANSFER'; pathwayTreeNodeId: string; transfer: TransferSpec }
  | { type: 'REMOVE_NODE'; pathwayTreeNodeId: string }
  /** Bulk-toggles `minimized` for every node in the root-to-`pathwayTreeNodeId` ancestor chain at
   * once (see types/pathway.ts's `minimized` doc comment) — the leaf's own "minimize this
   * pathway" control, not a per-card toggle. */
  | { type: 'TOGGLE_MINIMIZE_CHAIN'; pathwayTreeNodeId: string }
  /** Bulk-toggles `minimized` for every node in the whole tree — the canvas-wide "Collapse/Expand
   * All" control. */
  | { type: 'TOGGLE_MINIMIZE_ALL' }
  | { type: 'SET_INSTITUTION'; pathwayTreeNodeId: string; institutionId: string | null }
  | { type: 'SET_CUSTOM_INSTITUTION'; pathwayTreeNodeId: string; name: string | null }
  | { type: 'SET_COURSE'; pathwayTreeNodeId: string; courseId: string | null }
  | { type: 'SET_MERIT_SCHOLARSHIP_INCLUDED'; pathwayTreeNodeId: string; included: boolean }
  | { type: 'SET_PTPTN_LOAN_INCLUDED'; pathwayTreeNodeId: string; included: boolean }
  | { type: 'SET_OTHER_SCHOLARSHIPS_INCLUDED'; pathwayTreeNodeId: string; included: boolean }
  | { type: 'SET_FEE_WAIVERS_INCLUDED'; pathwayTreeNodeId: string; included: boolean }
  | { type: 'SET_INSTANT_WAIVERS_ON'; pathwayTreeNodeId: string; waiverIds: string[]; on: boolean }
  | {
      type: 'TOGGLE_INSTANT_WAIVER';
      pathwayTreeNodeId: string;
      /** InstantWaiverRule.id — `${institutionId}:${kind}`. */
      waiverId: string;
    }
  | {
      type: 'TOGGLE_SPECIAL_SCHOLARSHIP';
      pathwayTreeNodeId: string;
      scholarshipId: string;
      amountRangeMYR: { min: number; max: number };
    }
  | { type: 'SET_NODE_NOTE'; pathwayTreeNodeId: string; note: string }
  /** Step 2: the student pressed Done on this card's results box, so its saved results now count (see graph/confirmedResults.ts). */
  | { type: 'CONFIRM_RESULTS'; pathwayTreeNodeId: string }
  /** The starting card's "which institution?" question: true = the student chose to stay generic, false = ask again. */
  | { type: 'SET_INSTITUTION_SKIPPED'; pathwayTreeNodeId: string; skipped: boolean }
  /** "Your Progress" — Verify step (see YourProgress.tsx): toggled from the checkbox next to a
   * leaf card's own "Check Your Path" button, which also swaps that button's label to "Pathway
   * Verified". Cleared automatically once the node itself is removed (REMOVE_NODE just drops the
   * node entirely, no special-casing needed). */
  | { type: 'SET_VERIFIED'; pathwayTreeNodeId: string; verified: boolean }
  /** "Your Progress" — Apply step: set from ReadyToApplyModal.tsx's per-stage checklist, one
   * dispatch per stage the student ticked/unticked and submitted. */
  | { type: 'SET_APPLIED_FOR_APPLICATION'; pathwayTreeNodeId: string; applied: boolean }
  /** Shows one pathway (the top node under the root), or null to start a new one. */
  | { type: 'SELECT_PATHWAY'; topId: string | null }
  /** Names a pathway; an empty label goes back to the default "Pathway N". */
  | { type: 'RENAME_PATHWAY_BRANCH'; topId: string; label: string }
  /** Tags a pathway as added by a counsellor for the student: it is named "Pathway N (by counsellor)" and cannot be renamed. */
  | { type: 'MARK_COUNSELLOR_PATHWAY'; topId: string }
  /** Duplicates a pathway (every stage, with its choices) as a new one and shows it. `newIds` supplies one fresh
   * node id per stage so the caller can select the copy afterwards. */
  | { type: 'COPY_PATHWAY'; sourceTopId: string; newIds: string[] }
  | { type: 'RENAME_PATHWAY'; name: string }
  | { type: 'LOAD_PATHWAY'; pathway: Pathway };

/** Unticks every "Other scholarship" selection while keeping each one's already-generated
 * randomised amount, so re-ticking within the same session still shows the same simulated figure
 * — used when an institution is deselected (see SET_INSTITUTION/SET_CUSTOM_INSTITUTION). */
function clearedSelections(
  selections: Record<string, { selected: boolean; amountMYR: number }>,
): Record<string, { selected: boolean; amountMYR: number }> {
  const cleared: Record<string, { selected: boolean; amountMYR: number }> = {};
  for (const [id, selection] of Object.entries(selections)) {
    cleared[id] = { ...selection, selected: false };
  }
  return cleared;
}

/** Collects a node id and every descendant id beneath it (used to prune a whole subtree at once). */
function collectSubtreeIds(nodes: Record<string, PathwayTreeNode>, rootId: string): string[] {
  const ids: string[] = [rootId];
  const node = nodes[rootId];
  if (!node) return ids;
  for (const childId of node.childrenIds) {
    ids.push(...collectSubtreeIds(nodes, childId));
  }
  return ids;
}

/** Collects `treeNodeId` and every ancestor id up to (and including) the root — the root-to-leaf
 * chain TOGGLE_MINIMIZE_CHAIN flips at once. Independent duplicate of graph/summary.ts's
 * getAncestorChain (same "id-prefix/tree-walk logic duplicated per consumer" convention already
 * used elsewhere in this file/codebase) — kept local rather than imported so this reducer doesn't
 * pull in summary.ts's own (unrelated) effectiveProperties dependency chain. */
function collectAncestorIds(nodes: Record<string, PathwayTreeNode>, treeNodeId: string): string[] {
  const ids: string[] = [];
  let current: PathwayTreeNode | undefined = nodes[treeNodeId];
  while (current) {
    ids.push(current.id);
    current = current.parentId ? nodes[current.parentId] : undefined;
  }
  return ids;
}

export function pathwayReducer(state: Pathway, action: PathwayAction): Pathway {
  switch (action.type) {
    case 'ADD_CHILD': {
      const childId = action.childId ?? newId('ptn');
      const parent = state.nodes[action.parentId];
      if (!parent) return state;
      // Pathways are straight chains: only the root may have several children (one per pathway).
      if (parent.parentId !== null && parent.childrenIds.length > 0) return state;
      const child: PathwayTreeNode = {
        id: childId,
        graphNodeId: action.graphNodeId,
        parentId: action.parentId,
        edgeId: action.edgeId,
        childrenIds: [],
        collapsed: false,
        minimized: false,
        source: action.initialSource ?? 'manual',
        selectedInstitutionId: action.initialInstitutionId ?? null,
        customInstitutionName: null,
        selectedCourseId: action.initialCourseId ?? null,
        transfer: null,
        meritScholarshipIncluded: true,
        ptptnLoanIncluded: true,
        otherScholarshipsIncluded: true,
        feeWaiversIncluded: true,
        specialScholarshipSelections: {},
        note: '',
        verified: false,
        appliedForApplication: false,
      };
      return {
        ...state,
        lastModified: new Date().toISOString(),
        // A new top-level step starts a pathway, which then becomes the one on show.
        ...(parent.parentId === null ? { activePathwayChildId: childId } : {}),
        nodes: {
          ...state.nodes,
          [action.parentId]: { ...parent, childrenIds: [...parent.childrenIds, childId] },
          [childId]: child,
        },
      };
    }

    case 'ADD_TRANSFER': {
      const childId = action.childId ?? newId('ptn');
      const parent = state.nodes[action.parentId];
      if (!parent) return state;
      if (parent.parentId !== null && parent.childrenIds.length > 0) return state;
      // graphNodeId/edgeId are derived deterministically from the new tree node's own id, fixed
      // at creation — graph/summary.ts's synthesizePathwayExtras (see hooks/useGraphState.ts)
      // regenerates the same synthetic node/edge from `child.transfer` on every render using this
      // same id, so lookups by exact id (e.g. GraphCanvas's offering-edge lookup) stay stable.
      const child: PathwayTreeNode = {
        id: childId,
        graphNodeId: `synth-node-${childId}`,
        parentId: action.parentId,
        edgeId: `synth-edge-${childId}`,
        childrenIds: [],
        collapsed: false,
        minimized: false,
        source: 'manual',
        selectedInstitutionId: null,
        customInstitutionName: null,
        selectedCourseId: null,
        transfer: action.transfer,
        meritScholarshipIncluded: true,
        ptptnLoanIncluded: true,
        otherScholarshipsIncluded: true,
        feeWaiversIncluded: true,
        specialScholarshipSelections: {},
        note: '',
        verified: false,
        appliedForApplication: false,
      };
      return {
        ...state,
        lastModified: new Date().toISOString(),
        // A new top-level step starts a pathway, which then becomes the one on show.
        ...(parent.parentId === null ? { activePathwayChildId: childId } : {}),
        nodes: {
          ...state.nodes,
          [action.parentId]: { ...parent, childrenIds: [...parent.childrenIds, childId] },
          [childId]: child,
        },
      };
    }

    case 'SET_TRANSFER': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target || target.transfer?.origin !== 'custom') return state;
      const countryChanged = target.transfer.targetCountry !== action.transfer.targetCountry;
      const nodes = { ...state.nodes };
      let childrenIds = target.childrenIds;
      if (countryChanged) {
        for (const childId of target.childrenIds) for (const id of collectSubtreeIds(state.nodes, childId)) delete nodes[id];
        childrenIds = [];
      }
      nodes[action.pathwayTreeNodeId] = { ...target, childrenIds, transfer: { ...action.transfer, origin: 'custom' } };
      return { ...state, lastModified: new Date().toISOString(), nodes };
    }

    case 'REMOVE_NODE': {
      const target = state.nodes[action.pathwayTreeNodeId];
      // The root cannot be removed — it anchors the whole pathway.
      if (!target || target.parentId === null) return state;

      const idsToRemove = new Set(collectSubtreeIds(state.nodes, action.pathwayTreeNodeId));
      const remainingNodes: Record<string, PathwayTreeNode> = {};
      for (const [id, node] of Object.entries(state.nodes)) {
        if (!idsToRemove.has(id)) remainingNodes[id] = node;
      }

      const parent = remainingNodes[target.parentId];
      if (parent) {
        remainingNodes[target.parentId] = {
          ...parent,
          childrenIds: parent.childrenIds.filter((id) => id !== action.pathwayTreeNodeId),
        };
      }

      const removedActive = state.activePathwayChildId === action.pathwayTreeNodeId;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        ...(removedActive ? { activePathwayChildId: undefined } : {}),
        nodes: remainingNodes,
      };
    }

    case 'TOGGLE_MINIMIZE_CHAIN': {
      const chainIds = collectAncestorIds(state.nodes, action.pathwayTreeNodeId);
      if (chainIds.length === 0) return state;
      // Toggles based on the CHAIN's current state as a whole, not this one node's own state — if
      // any card in the chain is still expanded, clicking minimizes everything; only once every
      // card is already minimized does clicking expand the whole chain back.
      const nextMinimized = !chainIds.every((id) => state.nodes[id].minimized);
      const nodes = { ...state.nodes };
      for (const id of chainIds) nodes[id] = { ...nodes[id], minimized: nextMinimized };
      return { ...state, nodes };
    }

    case 'TOGGLE_MINIMIZE_ALL': {
      const allIds = Object.keys(state.nodes);
      const nextMinimized = !allIds.every((id) => state.nodes[id].minimized);
      const nodes = { ...state.nodes };
      for (const id of allIds) nodes[id] = { ...nodes[id], minimized: nextMinimized };
      return { ...state, nodes };
    }

    case 'SET_INSTITUTION': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: {
            ...target,
            selectedInstitutionId: action.institutionId,
            customInstitutionName: null,
            // A course catalog (graph/courses.ts) is specific to one institution — an old pick
            // doesn't necessarily exist in a newly-switched-to institution's own catalog, so it's
            // dropped on any actual change (same "no-op on same id" carve-out as the merit toggle
            // just below).
            selectedCourseId: action.institutionId !== target.selectedInstitutionId ? null : target.selectedCourseId,
            // A newly-picked (or switched-to) institution always starts with Merit Scholarship
            // ticked, even if it was unticked for a previously-selected institution — the waiver
            // itself is institution-specific, so an old opt-out shouldn't silently carry over to a
            // different one. Only resets on an actual change, not a same-id no-op.
            meritScholarshipIncluded:
              action.institutionId && action.institutionId !== target.selectedInstitutionId
                ? true
                : target.meritScholarshipIncluded,
            // Same reset-on-actual-change rule as meritScholarshipIncluded just above.
            otherScholarshipsIncluded:
              action.institutionId && action.institutionId !== target.selectedInstitutionId
                ? true
                : target.otherScholarshipsIncluded,
            feeWaiversIncluded:
              action.institutionId && action.institutionId !== target.selectedInstitutionId
                ? true
                : target.feeWaiversIncluded,
            // Other Scholarships can only be ticked once an institution is picked (DetailPanel.tsx)
            // — deselecting drops any picks made while it was selected, so the stacked total can't
            // outlive its own precondition. Amounts are kept (not deleted) so re-ticking within the
            // same session still shows the same simulated figure.
            specialScholarshipSelections: action.institutionId
              ? target.specialScholarshipSelections
              : clearedSelections(target.specialScholarshipSelections ?? {}),
          },
        },
      };
    }

    case 'SET_CUSTOM_INSTITUTION': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: {
            ...target,
            customInstitutionName: action.name,
            selectedInstitutionId: null,
            // Custom (hand-typed) institutions never get a course catalog — there's no real
            // institution id to look one up for.
            selectedCourseId: null,
            // Reset only on the transition INTO custom-institution mode (not on every keystroke
            // while typing the name), mirroring SET_INSTITUTION's reset-on-new-pick behavior.
            meritScholarshipIncluded:
              action.name !== null && target.customInstitutionName === null ? true : target.meritScholarshipIncluded,
            // Same reset-on-actual-transition rule as meritScholarshipIncluded just above.
            otherScholarshipsIncluded:
              action.name !== null && target.customInstitutionName === null ? true : target.otherScholarshipsIncluded,
            feeWaiversIncluded:
              action.name !== null && target.customInstitutionName === null ? true : target.feeWaiversIncluded,
            // action.name === '' means "just entered custom-institution mode, no name typed yet"
            // — still a selection, unlike null (left the field entirely) — so only clear on null.
            specialScholarshipSelections: action.name !== null
              ? target.specialScholarshipSelections
              : clearedSelections(target.specialScholarshipSelections ?? {}),
          },
        },
      };
    }

    case 'SET_COURSE': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: { ...target, selectedCourseId: action.courseId },
        },
      };
    }

    case 'SET_MERIT_SCHOLARSHIP_INCLUDED': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: { ...target, meritScholarshipIncluded: action.included },
        },
      };
    }

    case 'SET_OTHER_SCHOLARSHIPS_INCLUDED': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: { ...target, otherScholarshipsIncluded: action.included },
        },
      };
    }

    case 'SET_FEE_WAIVERS_INCLUDED': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: { ...target, feeWaiversIncluded: action.included },
        },
      };
    }

    case 'SET_VERIFIED': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: { ...target, verified: action.verified },
        },
      };
    }

    case 'SET_APPLIED_FOR_APPLICATION': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: { ...target, appliedForApplication: action.applied },
        },
      };
    }

    case 'SET_PTPTN_LOAN_INCLUDED': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: { ...target, ptptnLoanIncluded: action.included },
        },
      };
    }

    case 'SET_INSTANT_WAIVERS_ON': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      // The line's own tick box: switch every listed waiver on (remove its opt-out) or off (add one).
      const current = target.instantWaiverOptOuts ?? [];
      const next = action.on
        ? current.filter((id) => !action.waiverIds.includes(id))
        : [...current, ...action.waiverIds.filter((id) => !current.includes(id))];
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: { ...state.nodes, [action.pathwayTreeNodeId]: { ...target, instantWaiverOptOuts: next } },
      };
    }

    case 'TOGGLE_INSTANT_WAIVER': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      // Instant waivers count automatically; this only records the student switching one OFF (and back on). Ids carry the
      // university id, so an opt-out never carries over to a different university.
      const current = target.instantWaiverOptOuts ?? [];
      const next = current.includes(action.waiverId) ? current.filter((id) => id !== action.waiverId) : [...current, action.waiverId];
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: { ...state.nodes, [action.pathwayTreeNodeId]: { ...target, instantWaiverOptOuts: next } },
      };
    }

    case 'TOGGLE_SPECIAL_SCHOLARSHIP': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      const selections = target.specialScholarshipSelections ?? {};
      const existing = selections[action.scholarshipId];
      // The amount is generated once, on first tick, and kept even after unticking — re-ticking
      // within the same session shows the same simulated figure rather than re-rolling it.
      const amountMYR =
        existing?.amountMYR ??
        Math.round((action.amountRangeMYR.min + Math.random() * (action.amountRangeMYR.max - action.amountRangeMYR.min)) / 100) * 100;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: {
            ...target,
            specialScholarshipSelections: {
              ...selections,
              [action.scholarshipId]: { selected: !(existing?.selected ?? false), amountMYR },
            },
          },
        },
      };
    }

    case 'CONFIRM_RESULTS': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target || target.resultsConfirmed === true) return state;
      return { ...state, lastModified: new Date().toISOString(), nodes: { ...state.nodes, [action.pathwayTreeNodeId]: { ...target, resultsConfirmed: true } } };
    }

    case 'SET_INSTITUTION_SKIPPED': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target || (target.institutionSkipped === true) === action.skipped) return state;
      return { ...state, lastModified: new Date().toISOString(), nodes: { ...state.nodes, [action.pathwayTreeNodeId]: { ...target, institutionSkipped: action.skipped } } };
    }

    case 'SET_NODE_NOTE': {
      const target = state.nodes[action.pathwayTreeNodeId];
      if (!target) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: {
          ...state.nodes,
          [action.pathwayTreeNodeId]: { ...target, note: action.note },
        },
      };
    }

    case 'SELECT_PATHWAY': {
      if (action.topId !== null && state.nodes[state.rootId]?.childrenIds.includes(action.topId) !== true) return state;
      return { ...state, activePathwayChildId: action.topId };
    }

    case 'RENAME_PATHWAY_BRANCH': {
      const target = state.nodes[action.topId];
      if (!target || target.parentId !== state.rootId || target.fromCounsellor) return state;
      const label = action.label.trim();
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: { ...state.nodes, [action.topId]: { ...target, label: label === '' ? undefined : label } },
      };
    }

    case 'MARK_COUNSELLOR_PATHWAY': {
      const target = state.nodes[action.topId];
      if (!target || target.parentId !== state.rootId) return state;
      return {
        ...state,
        lastModified: new Date().toISOString(),
        nodes: { ...state.nodes, [action.topId]: { ...target, fromCounsellor: true, label: undefined } },
      };
    }

    case 'COPY_PATHWAY': {
      const root = state.nodes[state.rootId];
      const source = state.nodes[action.sourceTopId];
      if (!root || !source || source.parentId !== state.rootId) return state;
      const chain = chainFromTop(state, action.sourceTopId);
      if (action.newIds.length < chain.length) return state;
      const nodes = { ...state.nodes };
      let parentId = state.rootId;
      chain.forEach((orig, i) => {
        const id = action.newIds[i];
        const copy = cloneNode(orig, id, parentId);
        if (i === 0 && source.label?.trim()) copy.label = `${source.label.trim()} (copy)`;
        nodes[id] = copy;
        if (parentId !== state.rootId) nodes[parentId] = { ...nodes[parentId], childrenIds: [id] };
        parentId = id;
      });
      nodes[state.rootId] = { ...root, childrenIds: [...root.childrenIds, action.newIds[0]] };
      return { ...state, lastModified: new Date().toISOString(), activePathwayChildId: action.newIds[0], nodes };
    }

    case 'RENAME_PATHWAY':
      return { ...state, name: action.name, lastModified: new Date().toISOString() };

    case 'LOAD_PATHWAY':
      return splitIntoLinearPathways(action.pathway, newId);

    default:
      return state;
  }
}

const WorkingPathwayStateContext = createContext<Pathway | null>(null);
const WorkingPathwayDispatchContext = createContext<Dispatch<PathwayAction> | null>(null);

export function WorkingPathwayProvider({
  initial,
  children,
}: {
  initial: Pathway;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(pathwayReducer, initial);
  return createElement(
    WorkingPathwayStateContext.Provider,
    { value: state },
    createElement(WorkingPathwayDispatchContext.Provider, { value: dispatch }, children),
  );
}

export function useWorkingPathway(): Pathway {
  const state = useContext(WorkingPathwayStateContext);
  if (!state) throw new Error('useWorkingPathway must be used within a WorkingPathwayProvider');
  return state;
}

export function useWorkingPathwayDispatch(): Dispatch<PathwayAction> {
  const dispatch = useContext(WorkingPathwayDispatchContext);
  if (!dispatch) throw new Error('useWorkingPathwayDispatch must be used within a WorkingPathwayProvider');
  return dispatch;
}
