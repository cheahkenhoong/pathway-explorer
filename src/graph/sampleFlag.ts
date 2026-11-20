import type { LeveledAggregateResults, LeveledResults, LeveledResultsSource, LeveledTranscripts, ResultType } from '../types/eligibility';
import type { Pathway } from '../types/pathway';
import type { SavedPathwaySnapshot } from '../types/savedPathway';
import { confirmedResultsFor } from './confirmedResults';
import { getAncestorChain } from './summary';

export interface SampleLevel {
  /** The qualification whose saved results are a sample, e.g. 'spm'. */
  levelId: string;
  /** The sample the student picked, e.g. "Excellent: 8A". */
  label: string;
  hasTranscript: boolean;
}

/**
 * The qualifications behind a card's eligibility and scholarship whose saved results are SAMPLES (not the student's own).
 * Only levels that actually sit on this card's path count, and only results the card really uses (see confirmedResults.ts),
 * so a sample SPM saved for another pathway never marks a card it does not feed.
 */
export function sampleLevelsFor(
  pathway: Pathway,
  treeNodeId: string,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
  sourceByLevel: LeveledResultsSource,
  transcriptsByLevel: LeveledTranscripts,
): SampleLevel[] {
  const used = confirmedResultsFor(pathway, treeNodeId, resultsByLevel, aggregateResultsByLevel);
  const onPath = new Set(getAncestorChain(pathway, treeNodeId).map((n) => n.graphNodeId));
  const levels = new Set([...Object.keys(used.resultsByLevel), ...Object.keys(used.aggregateResultsByLevel)]);
  return [...levels].flatMap((levelId) => {
    const source = sourceByLevel[levelId];
    if (!onPath.has(levelId) || source?.kind !== 'sample') return [];
    return [{ levelId, label: source.label, hasTranscript: Boolean(transcriptsByLevel[levelId]) }];
  });
}

/** Whether a saved pathway passes through a qualification whose saved results are currently samples (stages are in path order, root first). */
export function snapshotUsesSample(snapshot: Pick<SavedPathwaySnapshot, 'stages'>, sourceByLevel: LeveledResultsSource): boolean {
  return snapshot.stages.some((stage) => sourceByLevel[stage.graphNodeId]?.kind === 'sample');
}

export interface ResultsBehind {
  levelId: string;
  /** True when the saved results for this qualification are a sample. */
  isSample: boolean;
  /** The sample's name, e.g. "Strong: 6–7A"; null for the student's own results. */
  label: string | null;
  /** For the student's own results: actual, trial or mock (actual when not said); null for a sample. */
  resultType: ResultType | null;
  hasTranscript: boolean;
}

/**
 * Every qualification whose results sit behind a card's eligibility and scholarship, root first, each marked as the
 * student's own or a sample. A course with no results entered yet still names the qualification it is entered from, so
 * the transcript prompt always has something to attach to.
 */
export function resultsBehind(
  pathway: Pathway,
  treeNodeId: string,
  resultsByLevel: LeveledResults,
  aggregateResultsByLevel: LeveledAggregateResults,
  sourceByLevel: LeveledResultsSource,
  transcriptsByLevel: LeveledTranscripts,
): ResultsBehind[] {
  const used = confirmedResultsFor(pathway, treeNodeId, resultsByLevel, aggregateResultsByLevel);
  const withResults = new Set([...Object.keys(used.resultsByLevel), ...Object.keys(used.aggregateResultsByLevel)]);
  const path = getAncestorChain(pathway, treeNodeId).map((n) => n.graphNodeId);
  let levels = path.filter((id) => id !== pathway.nodes[treeNodeId]?.graphNodeId && withResults.has(id));
  if (levels.length === 0) {
    const parent = pathway.nodes[treeNodeId]?.parentId;
    const parentLevel = parent ? pathway.nodes[parent]?.graphNodeId : undefined;
    levels = parentLevel ? [parentLevel] : [];
  }
  return levels.map((levelId) => {
    const source = sourceByLevel[levelId];
    const isSample = source?.kind === 'sample' && withResults.has(levelId);
    return {
      levelId,
      isSample,
      label: isSample && source.kind === 'sample' ? source.label : null,
      resultType: isSample ? null : source?.kind === 'actual' ? (source.resultType ?? 'actual') : 'actual',
      hasTranscript: Boolean(transcriptsByLevel[levelId]),
    };
  });
}
