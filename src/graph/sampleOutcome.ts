import type { AcademicResult, EligibilityState, LeveledAggregateResults, LeveledResults } from '../types/eligibility';
import type { Pathway } from '../types/pathway';
import type { GraphIndex } from './traversal';
import type { MeritTierInfo } from './meritTier';
import { computeMeritTierForNode } from './meritTier';
import { computeEligibilityForNode } from '../hooks/useEligibility';
import type { Evaluate, SampleResult } from '../eligibility/sampleResults';

export interface SampleOutcome {
  /** null when nothing gates this course. */
  eligibility: EligibilityState | null;
  /** null when this course has no merit scholarship at all. */
  merit: MeritTierInfo | null;
}

export interface OutcomeContext {
  pathway: Pathway;
  index: GraphIndex;
  /** The card the student is filling results in for. */
  treeNodeId: string;
  /** The qualification whose results are being chosen (the card's parent level), e.g. 'spm'. */
  levelId: string;
  /** Everything already saved, so the other levels keep counting. */
  resultsByLevel: LeveledResults;
  aggregateResultsByLevel: LeveledAggregateResults;
}

/** The same pathway, but with this card treated as confirmed: saved results otherwise only count after Done is pressed.
 * With `anyUniversity`, the card is also treated as having no university chosen, so a merit waiver reads as the range across
 * every university rather than one university's fixed figure. */
function confirmedCopy(pathway: Pathway, treeNodeId: string, anyUniversity = false): Pathway {
  const node = pathway.nodes[treeNodeId];
  if (!node) return pathway;
  return { ...pathway, nodes: { ...pathway.nodes, [treeNodeId]: { ...node, resultsConfirmed: true, ...(anyUniversity ? { selectedInstitutionId: null } : {}) } } };
}

function withSample(ctx: OutcomeContext, sample: SampleResult): { resultsByLevel: LeveledResults; aggregateResultsByLevel: LeveledAggregateResults } {
  const aggregateResultsByLevel: LeveledAggregateResults = { ...ctx.aggregateResultsByLevel };
  if (sample.aggregate) aggregateResultsByLevel[ctx.levelId] = sample.aggregate;
  else delete aggregateResultsByLevel[ctx.levelId];
  return { resultsByLevel: { ...ctx.resultsByLevel, [ctx.levelId]: sample.results as AcademicResult[] }, aggregateResultsByLevel };
}

/** What this sample would mean for the card: eligibility and merit scholarship, from the app's own engines. */
export function sampleOutcome(ctx: OutcomeContext, sample: SampleResult, options: { anyUniversity?: boolean } = {}): SampleOutcome {
  const pathway = confirmedCopy(ctx.pathway, ctx.treeNodeId, options.anyUniversity);
  const maps = withSample(ctx, sample);
  return {
    eligibility: computeEligibilityForNode(pathway, ctx.treeNodeId, maps.resultsByLevel, maps.aggregateResultsByLevel, ctx.index),
    merit: computeMeritTierForNode(pathway, ctx.index, ctx.treeNodeId, maps.resultsByLevel, maps.aggregateResultsByLevel),
  };
}

/** The evaluator the sample builder searches with: eligibility only, for hypothetical results on this card. */
export function sampleEvaluator(ctx: OutcomeContext): Evaluate {
  const pathway = confirmedCopy(ctx.pathway, ctx.treeNodeId);
  return (sample) => {
    const maps = withSample(ctx, sample);
    return computeEligibilityForNode(pathway, ctx.treeNodeId, maps.resultsByLevel, maps.aggregateResultsByLevel, ctx.index);
  };
}
