import { createContext, createElement, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  AcademicResult,
  AggregateResult,
  EligibilityContext,
  EligibilityState,
  LeveledAggregateResults,
  LeveledResults,
  LeveledResultsSource,
  LeveledTranscripts,
  ResultsSource,
  ResultsTranscript,
} from '../types/eligibility';
import type { EligibilityCheck, SpmFloor } from '../engines/types';
import { evaluateNodeEligibility, explainNodeEligibility, findRule } from '../eligibility/engine';
import { preuQualificationForParent } from '../eligibility/rules.dataDriven';
import { allEligibilityRules, allUkEligibilityRules, allAuEligibilityRules } from '../eligibility/allRules';
import { RESEARCH_FIELD_NAME_BY_ID } from '../graph/researchData';
import { findNearestSecondaryAncestor, requiresSecondaryFloorRecheck } from '../eligibility/secondaryPrerequisite';
import { nearestRealAncestor } from '../graph/summary';
import { confirmedResultsFor } from '../graph/confirmedResults';
import { loadFromStorage, saveToStorage } from '../persistence/localStorageAdapter';
import { useWorkingPathway } from '../graph/store';
import { useGraphIndex } from './useGraphState';
import type { GraphIndex } from '../graph/traversal';
import { entryRules } from '../graph/pathwayData';
import type { Country } from '../types/graph';
import type { Pathway } from '../types/pathway';

export { allEligibilityRules, allUkEligibilityRules, allAuEligibilityRules };

function rulesFor(countryDestination: Country | undefined) {
  if (countryDestination === 'UK') return allUkEligibilityRules;
  if (countryDestination === 'AU') return allAuEligibilityRules;
  return allEligibilityRules;
}

const LEVELED_RESULTS_KEY = 'leveledAcademicResults';
const LEVELED_AGGREGATE_RESULTS_KEY = 'leveledAggregateResults';
const RESULTS_SOURCE_KEY = 'leveledResultsSource';
const RESULTS_TRANSCRIPT_KEY = 'leveledResultsTranscripts';

interface LeveledResultsContextValue {
  resultsByLevel: LeveledResults;
  setLevelResults: (levelId: string, results: AcademicResult[]) => void;
  aggregateResultsByLevel: LeveledAggregateResults;
  setLevelAggregateResult: (levelId: string, result: AggregateResult | undefined) => void;
  /** Sample or actual, per qualification (missing = actual: results typed in before this existed were the student's own). */
  resultsSourceByLevel: LeveledResultsSource;
  setLevelResultsSource: (levelId: string, source: ResultsSource | undefined) => void;
  transcriptsByLevel: LeveledTranscripts;
  setLevelTranscript: (levelId: string, transcript: ResultsTranscript | undefined) => void;
}

const LeveledResultsContext = createContext<LeveledResultsContextValue | null>(null);

export function AcademicResultsProvider({ children }: { children: ReactNode }) {
  const [resultsByLevel, setResultsByLevelState] = useState<LeveledResults>(() =>
    loadFromStorage<LeveledResults>(LEVELED_RESULTS_KEY, {}),
  );
  const [aggregateResultsByLevel, setAggregateResultsByLevelState] = useState<LeveledAggregateResults>(() =>
    loadFromStorage<LeveledAggregateResults>(LEVELED_AGGREGATE_RESULTS_KEY, {}),
  );

  const [resultsSourceByLevel, setResultsSourceState] = useState<LeveledResultsSource>(() => loadFromStorage<LeveledResultsSource>(RESULTS_SOURCE_KEY, {}));
  const [transcriptsByLevel, setTranscriptsState] = useState<LeveledTranscripts>(() => loadFromStorage<LeveledTranscripts>(RESULTS_TRANSCRIPT_KEY, {}));

  const setLevelResultsSource = useCallback((levelId: string, source: ResultsSource | undefined) => {
    setResultsSourceState((prev) => {
      const next = { ...prev };
      if (source === undefined) delete next[levelId];
      else next[levelId] = source;
      saveToStorage(RESULTS_SOURCE_KEY, next);
      return next;
    });
  }, []);

  const setLevelTranscript = useCallback((levelId: string, transcript: ResultsTranscript | undefined) => {
    setTranscriptsState((prev) => {
      const next = { ...prev };
      if (transcript === undefined) delete next[levelId];
      else next[levelId] = transcript;
      saveToStorage(RESULTS_TRANSCRIPT_KEY, next);
      return next;
    });
  }, []);

  /** Results typed in by hand (anywhere) are the student's own: a sample label never outlives them. The sample picker saves its numbers first and sets its label after, so its label wins. */
  const markOwn = useCallback((levelId: string) => {
    setResultsSourceState((prev) => {
      if (prev[levelId]?.kind !== 'sample') return prev;
      const next = { ...prev, [levelId]: { kind: 'actual' as const } };
      saveToStorage(RESULTS_SOURCE_KEY, next);
      return next;
    });
  }, []);

  const setLevelResults = useCallback((levelId: string, results: AcademicResult[]) => {
    markOwn(levelId);
    setResultsByLevelState((prev) => {
      const next = { ...prev, [levelId]: results };
      saveToStorage(LEVELED_RESULTS_KEY, next);
      return next;
    });
  }, [markOwn]);

  const setLevelAggregateResult = useCallback((levelId: string, result: AggregateResult | undefined) => {
    markOwn(levelId);
    setAggregateResultsByLevelState((prev) => {
      const next = { ...prev };
      if (result === undefined) delete next[levelId];
      else next[levelId] = result;
      saveToStorage(LEVELED_AGGREGATE_RESULTS_KEY, next);
      return next;
    });
  }, [markOwn]);

  const value = useMemo(
    () => ({ resultsByLevel, setLevelResults, aggregateResultsByLevel, setLevelAggregateResult, resultsSourceByLevel, setLevelResultsSource, transcriptsByLevel, setLevelTranscript }),
    [resultsByLevel, setLevelResults, aggregateResultsByLevel, setLevelAggregateResult, resultsSourceByLevel, setLevelResultsSource, transcriptsByLevel, setLevelTranscript],
  );
  return createElement(LeveledResultsContext.Provider, { value }, children);
}

export function useLeveledResults(): LeveledResultsContextValue {
  const ctx = useContext(LeveledResultsContext);
  if (!ctx) throw new Error('useLeveledResults must be used within an AcademicResultsProvider');
  return ctx;
}

/** Results (and a setter) for one specific qualification/programme level, e.g. 'spm'. */
export function useResultsForLevel(
  levelId: string,
): [AcademicResult[], (results: AcademicResult[]) => void] {
  const { resultsByLevel, setLevelResults } = useLeveledResults();
  const results = resultsByLevel[levelId] ?? [];
  const setResults = useCallback(
    (next: AcademicResult[]) => setLevelResults(levelId, next),
    [levelId, setLevelResults],
  );
  return [results, setResults];
}

/** The directly-entered CGPA/points/ATAR/% for one level (and a setter), e.g. 'stpm'. */
export function useAggregateResultForLevel(
  levelId: string,
): [AggregateResult | undefined, (result: AggregateResult | undefined) => void] {
  const { aggregateResultsByLevel, setLevelAggregateResult } = useLeveledResults();
  const result = aggregateResultsByLevel[levelId];
  const setResult = useCallback(
    (next: AggregateResult | undefined) => setLevelAggregateResult(levelId, next),
    [levelId, setLevelAggregateResult],
  );
  return [result, setResult];
}

/** Whether one qualification's results are the student's own or a sample, and the transcript attached for it (if any). */
export function useResultsSourceForLevel(levelId: string): {
  source: ResultsSource | undefined;
  setSource: (source: ResultsSource | undefined) => void;
  transcript: ResultsTranscript | undefined;
  setTranscript: (transcript: ResultsTranscript | undefined) => void;
} {
  const { resultsSourceByLevel, setLevelResultsSource, transcriptsByLevel, setLevelTranscript } = useLeveledResults();
  const setSource = useCallback((next: ResultsSource | undefined) => setLevelResultsSource(levelId, next), [levelId, setLevelResultsSource]);
  const setTranscript = useCallback((next: ResultsTranscript | undefined) => setLevelTranscript(levelId, next), [levelId, setLevelTranscript]);
  return { source: resultsSourceByLevel[levelId], setSource, transcript: transcriptsByLevel[levelId], setTranscript };
}

/** Shared by useEligibility/useEligibilityExplanation so both build the exact same context.
 * Returns null for a missing node or the pathway's root (see useEligibility's docs). */
function buildEligibilityContext(
  pathway: Pathway,
  pathwayTreeNodeId: string,
  allResultsByLevel: LeveledResults,
  allAggregateResultsByLevel: LeveledAggregateResults,
): { graphNodeId: string; ctx: EligibilityContext } | null {
  // Saved results count only once the student has confirmed them on this card (see graph/confirmedResults.ts).
  const { resultsByLevel, aggregateResultsByLevel } = confirmedResultsFor(pathway, pathwayTreeNodeId, allResultsByLevel, allAggregateResultsByLevel);
  const treeNode = pathway.nodes[pathwayTreeNodeId];
  if (!treeNode || !treeNode.parentId) return null;
  const parent = nearestRealAncestor(pathway, pathwayTreeNodeId);

  return {
    graphNodeId: treeNode.graphNodeId,
    ctx: {
      resultsByLevel,
      parentLevelResults: parent ? (resultsByLevel[parent.graphNodeId] ?? []) : [],
      parentNodeId: parent ? parent.graphNodeId : null,
      parentAggregateResult: parent ? aggregateResultsByLevel[parent.graphNodeId] : undefined,
      nearestSecondaryAncestorId: findNearestSecondaryAncestor(pathway, pathwayTreeNodeId),
    },
  };
}

/**
 * Eligibility for one tree-node *instance* — not just its graph node — because the same
 * qualification (e.g. Foundation) is evaluated differently depending on which secondary
 * track actually precedes it in this student's pathway (spec §8, and the SPM compulsory-
 * subject gate specifically). Returns null when this node isn't eligibility-gated at all, and
 * always null for the pathway's root node — a root represents a qualification the student has
 * already completed (that's the point of declaring it as their starting point), so there's
 * nothing to check entry into.
 */
/** The non-hook core of useEligibility below — pulled out so a top-level aggregate (e.g. the
 * "Your Progress" bar's Qualify count) can compute this for every leaf node in the tree without
 * violating the Rules of Hooks, while staying byte-for-byte the same logic a single card's own
 * eligibility badge uses. */
export function computeEligibilityForNode(
  pathway: Pathway,
  pathwayTreeNodeId: string,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
  index: GraphIndex,
): EligibilityState | null {
  const built = buildEligibilityContext(pathway, pathwayTreeNodeId, resultsByLevel, aggregateResultsByLevel);
  if (!built) return null;
  const rules = rulesFor(index.graph.nodes[built.graphNodeId]?.countryDestination);
  return evaluateNodeEligibility(built.graphNodeId, built.ctx, rules);
}

export function useEligibility(pathwayTreeNodeId: string): EligibilityState | null {
  const pathway = useWorkingPathway();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const index = useGraphIndex();

  return useMemo(
    () => computeEligibilityForNode(pathway, pathwayTreeNodeId, resultsByLevel, aggregateResultsByLevel, index),
    [pathway, pathwayTreeNodeId, resultsByLevel, aggregateResultsByLevel, index],
  );
}

/**
 * The rule's requirement text for this pathway *instance* — not just its graph node, since
 * research-sourced MY rules (rules.research.ts) show different real, sourced text depending on
 * which qualification actually precedes this node in *this* student's tree (e.g. an SPM-rooted
 * vs an IB MYP-rooted pathway must never show the same static blurb on the same Degree node).
 * Mirrors useEligibility's own buildEligibilityContext-based pattern.
 */
export function useEligibilityDescription(pathwayTreeNodeId: string): string | null {
  const pathway = useWorkingPathway();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const index = useGraphIndex();

  return useMemo(() => {
    const built = buildEligibilityContext(pathway, pathwayTreeNodeId, resultsByLevel, aggregateResultsByLevel);
    if (!built) return null;
    const rule = findRule(built.graphNodeId, rulesFor(index.graph.nodes[built.graphNodeId]?.countryDestination));
    if (!rule) return null;
    return typeof rule.description === 'function' ? rule.description(built.ctx) : rule.description;
  }, [pathway, pathwayTreeNodeId, resultsByLevel, aggregateResultsByLevel, index]);
}

export interface EligibilityExplanation {
  checks: EligibilityCheck[];
}

/**
 * The per-condition breakdown behind this node's eligibility badge (see explainNodeEligibility) —
 * feeds the gap-analysis list under the main badge, always populated (each item starts "not yet
 * entered" until the student fills it in) rather than hidden until some result exists. Returns
 * null when there's nothing to explain (no rule matched, or the rule has no `explain` — e.g. the
 * simple pre-U BM/Sejarah gate, which is a single pass/fail already covered by its description
 * text).
 */
export function useEligibilityExplanation(pathwayTreeNodeId: string): EligibilityExplanation | null {
  const pathway = useWorkingPathway();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const index = useGraphIndex();

  return useMemo(() => {
    const built = buildEligibilityContext(pathway, pathwayTreeNodeId, resultsByLevel, aggregateResultsByLevel);
    if (!built) return null;
    const rules = rulesFor(index.graph.nodes[built.graphNodeId]?.countryDestination);
    const checks = explainNodeEligibility(built.graphNodeId, built.ctx, rules);
    if (checks.length === 0) return null;
    return { checks };
  }, [pathway, pathwayTreeNodeId, resultsByLevel, aggregateResultsByLevel, index]);
}

export interface SecondaryPrerequisiteInfo {
  /** The compulsory floor this node's field still requires from a secondary qualification. */
  floor: SpmFloor;
  /** The in-tree secondary-qualification ancestor id, when one exists. */
  ancestorId: string | null;
  /** Display name of that ancestor node, for the read-only "based on your X results" label. */
  ancestorName: string | null;
}

/**
 * Detects a compound secondary-floor requirement on a degree-{field} node — e.g. Medicine's
 * Foundation route still needs the SPM 5B floor even though the immediate parent is Foundation,
 * not SPM (entry_rules.json signals this with a `note` on the matched preu rule). Returns null
 * when this node has no such requirement, so DetailPanel can skip rendering the section entirely.
 * Also returns null for every research-covered field (RESEARCH_FIELD_NAME_BY_ID) — rules.research
 * .ts's degree rule already folds the equivalent, correctly-sourced compound recheck into its own
 * explain() checks (shown in the main eligibility gap list), so this older, entry_rules.json-based
 * SPM-only widget would otherwise show stale, wrongly-labelled duplicate text alongside it.
 */
export function useSecondaryPrerequisiteCheck(pathwayTreeNodeId: string): SecondaryPrerequisiteInfo | null {
  const pathway = useWorkingPathway();
  const index = useGraphIndex();

  return useMemo(() => {
    const treeNode = pathway.nodes[pathwayTreeNodeId];
    if (!treeNode) return null;
    const graphNode = index.graph.nodes[treeNode.graphNodeId];
    if (!graphNode?.field || !graphNode.id.startsWith('degree-')) return null;
    if (RESEARCH_FIELD_NAME_BY_ID[graphNode.field]) return null;

    const parent = nearestRealAncestor(pathway, pathwayTreeNodeId);
    const qualification = preuQualificationForParent(parent ? parent.graphNodeId : null);
    if (!qualification) return null;

    const entryRule = entryRules[graphNode.field];
    if (!requiresSecondaryFloorRecheck(entryRule, qualification)) return null;

    const ancestorId = findNearestSecondaryAncestor(pathway, pathwayTreeNodeId);
    const ancestorName = ancestorId ? (index.graph.nodes[ancestorId]?.name ?? null) : null;

    return { floor: entryRule.spm_floor, ancestorId, ancestorName };
  }, [pathway, index, pathwayTreeNodeId]);
}
