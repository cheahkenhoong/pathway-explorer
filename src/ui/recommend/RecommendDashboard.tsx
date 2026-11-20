import { useCallback, useMemo, useState } from 'react';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import fields from '../../pathway-data/fields.json';
import type { GraphIndex } from '../../graph/traversal';
import { buildCandidateIndex } from '../../graph/recommendCandidates';
import { useLeveledResults } from '../../hooks/useEligibility';
import { useRecommendForm } from '../../hooks/useRecommendForm';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { CITY_COORDS } from '../../data/recommendPlaceholders';
import { entrySummary, formProblems, tierRangeHints, togglePriority, toProfile } from '../../engines/recommendForm';
import type { RecommendForm } from '../../engines/recommendForm';
import type { ConditionKey } from '../../engines/recommendTypes';
import { liveCount, rankCandidates } from '../../engines/recommendRanking';
import { EligibilitySection } from './EligibilitySection';
import { BudgetSection } from './BudgetSection';
import { FieldSection } from './FieldSection';
import { PreferencesSection } from './PreferencesSection';
import { PrioritySection } from './PrioritySection';
import { RecommendReport } from './RecommendReport';
import { StickyPreview } from './StickyPreview';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

interface Props {
  index: GraphIndex;
  rootGraphNodeId: string;
  onBack: () => void;
  onClose: () => void;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
}

export function RecommendDashboard({ index, rootGraphNodeId, onBack, onClose, onApply, onPlaced }: Props) {
  const [view, setView] = useState<'form' | 'report'>('form');
  const { form, update, reset } = useRecommendForm();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const now = useMemo(() => new Date(), []);

  const candidateIndex = useMemo(
    () =>
      form.fieldId
        ? buildCandidateIndex({ index, fieldId: form.fieldId, rootNodeId: rootGraphNodeId, resultsByLevel, aggregateResultsByLevel })
        : null,
    [index, form.fieldId, rootGraphNodeId, resultsByLevel, aggregateResultsByLevel],
  );

  const patch = useCallback((p: Partial<RecommendForm>) => update((f) => ({ ...f, ...p })), [update]);
  const toggleKey = useCallback((key: ConditionKey) => update((f) => togglePriority(f, key)), [update]);

  const candidates = useMemo(() => candidateIndex?.candidates ?? [], [candidateIndex]);
  const entry = useMemo(() => (candidateIndex ? entrySummary(candidates, form) : null), [candidateIndex, candidates, form]);
  const hints = useMemo(() => tierRangeHints(candidates, form.fieldId), [candidates, form.fieldId]);
  const profile = useMemo(() => toProfile(form, (city, state) => CITY_COORDS[`${city}|${state}`] ?? null), [form]);
  const env = useMemo(() => (candidateIndex ? { uni: candidateIndex.uni, now } : null), [candidateIndex, now]);

  const ready = !!profile && !!env && form.dests.length > 0 && !entry?.allFail;
  const count = useMemo(() => (profile && env && ready ? liveCount(candidates, profile, env) : null), [profile, env, candidates, ready]);
  const report = useMemo(() => (profile && env && ready ? rankCandidates(candidates, profile, env) : null), [profile, env, candidates, ready]);
  const problems = formProblems(form, entry);
  const idleMessage = !form.fieldId
    ? 'Choose a field of study to see how many options match you.'
    : entry?.allFail
      ? 'None of the routes match your results yet.'
      : 'Choose a destination to see how many options match you.';

  return (
    <div className="modal-overlay" onClick={onClose} {...WALL_GARDEN_EXEMPT_PROPS}>
      <div className="modal-surface recommend-dashboard" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title">Find My Best-Fit Pathways</span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {view === 'report' && report && candidateIndex ? (
          <RecommendReport
            onClose={onClose}
            report={report}
            profile={profile!}
            form={form}
            uni={candidateIndex.uni}
            fieldName={fields.find((f) => f.id === form.fieldId)?.name ?? ''}
            onEdit={() => setView('form')}
            onApply={onApply}
            onPlaced={onPlaced}
          />
        ) : (
          <>
            <StickyPreview count={count} report={report} dests={form.dests} activePriorities={form.priorities.length} idle={idleMessage} />
            <div className="modal-surface__body recommend-dashboard__body">
              <div className="recommend-dashboard__toolbar">
                <button type="button" className="entry-point-selector__back" onClick={onBack}>
                  ← Back
                </button>
                <button type="button" className="recommend-link" onClick={reset}>
                  Start over
                </button>
              </div>
              <div className="recommend-intro">
                <h2 className="recommend-intro__title">My Study Preferences</h2>
                <p className="recommend-intro__text">Complete the steps below to unlock your report. Preferences are optional.</p>
                <p className={`recommend-intro__status${problems.length === 0 ? ' recommend-intro__status--ready' : ''}`} role="status">
                  {problems.length === 0 ? '✓ Ready. Tap View recommendations.' : `To do: ${problems.join(' · ')}`}
                </p>
              </div>
              <FieldSection index={index} form={form} onChange={patch} />
              {form.fieldId && <EligibilitySection index={index} rootNodeId={rootGraphNodeId} form={form} entry={entry} />}
              {form.fieldId && !entry?.allFail && <BudgetSection form={form} hints={hints} onChange={patch} />}
              {form.fieldId && form.dests.length > 0 && !entry?.allFail && <PreferencesSection form={form} now={now} onChange={patch} />}
              {form.fieldId && form.dests.length > 0 && !entry?.allFail && <PrioritySection form={form} onToggle={toggleKey} />}
            </div>
            <ModalDoneFooter onClose={onClose} className="recommend-dashboard__footer">
              {problems.length > 0 && <span className="recommend-dashboard__problems">{problems[0]}</span>}
              <button type="button" className="recommended-pathways-modal__confirm" disabled={problems.length > 0 || !report} onClick={() => setView('report')}>
                View recommendations
              </button>
            </ModalDoneFooter>
          </>
        )}
      </div>
    </div>
  );
}
