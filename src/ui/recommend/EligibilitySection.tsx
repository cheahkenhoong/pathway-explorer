import type { GraphIndex } from '../../graph/traversal';
import { rootKindOf } from '../../graph/recommendCandidates';
import type { EntrySummary, RecommendForm } from '../../engines/recommendForm';
import { ResultsEditor } from '../panels/ResultsEditor';
import { SectionCard } from './controls';

interface Props {
  index: GraphIndex;
  rootNodeId: string;
  form: RecommendForm;
  entry: EntrySummary | null;
}

export function EligibilitySection({ index, rootNodeId, form, entry }: Props) {
  const rootName = index.graph.nodes[rootNodeId]?.name ?? rootNodeId;
  const supported = rootKindOf(rootNodeId) !== null;

  return (
    <SectionCard
      step={2}
      title="Your results"
      done={!!entry && entry.total > 0 && !entry.allFail}
      hint={`Enter your ${rootName} results.`}
    >
      {!supported && (
        <p className="recommend-note recommend-note--warn">Not available yet for {rootName}. Choose another starting point on the canvas.</p>
      )}
      {supported && <ResultsEditor levelId={rootNodeId} levelName={rootName} />}
      {supported && form.fieldId && entry && entry.total > 0 && (
        <div className="recommend-entry-summary" role="status">
          <span className="recommend-entry-pill recommend-entry-pill--comfortable">{entry.comfortable} comfortable</span>
          <span className="recommend-entry-pill recommend-entry-pill--just">{entry.just} just meets</span>
          <span className="recommend-entry-pill recommend-entry-pill--fail">{entry.fail} fail</span>
        </div>
      )}
      {entry?.allFail && (
        <p className="recommend-note recommend-note--warn">No route matches your results yet. Update them or pick another specialisation.</p>
      )}
      {supported && form.fieldId && (
        <p className="recommend-note">Routes you fail are hidden. Subject grade bars are indicative.</p>
      )}
    </SectionCard>
  );
}
