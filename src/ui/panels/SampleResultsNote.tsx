import { useSampleLevels } from '../../hooks/useSampleLevels';
import { useLeveledResults } from '../../hooks/useEligibility';
import { snapshotUsesSample } from '../../graph/sampleFlag';
import type { SavedPathwaySnapshot } from '../../types/savedPathway';

/** A short reminder, shown wherever a card's eligibility or scholarship rests on sample results rather than the student's own. */
export function SampleResultsNote({ treeNodeId, forMerit = false }: { treeNodeId: string; /** In the fees box: name the merit scholarship, the thing that rests on the sample. */ forMerit?: boolean }) {
  const levels = useSampleLevels(treeNodeId);
  if (levels.length === 0) return null;
  const labels = levels.map((l) => l.label).join(', ');
  return (
    <p className="sample-note" role="note">
      {forMerit
        ? `🧭 Merit Scholarship based on sample results (${labels}). Enter actual results to see real outcome.`
        : `🧭 Based on sample results (${labels}). Enter your actual results to see your real outcome.`}
    </p>
  );
}

/** A small "Sample results" tag for a saved pathway that rests on sample results. */
export function SampleBadgeForSnapshot({ snapshot }: { snapshot: SavedPathwaySnapshot }) {
  const { resultsSourceByLevel } = useLeveledResults();
  if (!snapshotUsesSample(snapshot, resultsSourceByLevel)) return null;
  return (
    <span className="sample-badge" title="This pathway's eligibility and scholarships use sample results, not your own">
      Sample results
    </span>
  );
}
