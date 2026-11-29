import { useMemo } from 'react';
import { pathwayTopIds, pathwayLabelFor } from '../../graph/pathwayBranches';
import { liveSnapshotFor } from '../../graph/savedPathwaySync';
import type { PathwayActions } from '../../hooks/useGraphState';
import { useLeveledResults } from '../../hooks/useEligibility';
import { useSavedPathways } from '../../hooks/useSavedPathways';
import type { EligibilityState } from '../../types/eligibility';
import type { Pathway } from '../../types/pathway';
import type { SavedPathwaySnapshot } from '../../types/savedPathway';
import { formatCost, formatDuration } from '../../utils/format';
import { ShareMenu } from '../layout/ShareMenu';
import { PathwaySaveControl } from './PathwaySaveControl';

/** Short eligibility wording for a pathway card (local copy, house convention: independent literal copies). */
const ELIGIBILITY: Record<EligibilityState, { text: string; tone: 'ok' | 'maybe' | 'no' | 'unknown' }> = {
  ELIGIBLE: { text: 'Eligible', tone: 'ok' },
  CONDITIONALLY_ELIGIBLE: { text: 'Conditionally eligible', tone: 'maybe' },
  POTENTIAL: { text: 'Potentially eligible', tone: 'maybe' },
  INELIGIBLE: { text: 'Not yet eligible', tone: 'no' },
  UNKNOWN: { text: 'Enter results to check', tone: 'unknown' },
};

const TRASH = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
  </svg>
);
const CHECK = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

interface Props {
  pathway: Pathway;
  actions: PathwayActions;
  workspace: 'student' | 'counsellor';
  /** The pathway on show, or null while a new one is being started (shown as `pendingName`). */
  activeId: string | null;
  pendingName: string;
  onSelect: (id: string) => void;
  /** Asks to delete a pathway (the caller confirms first). */
  onDelete: (id: string) => void;
  /** Drops the new pathway being started. */
  onCancelNew: () => void;
}

/**
 * "Your pathways": one card per pathway with its route (each stage and its university), how long it takes, its fees and
 * scholarships and whether the student meets its entry requirements, plus Save, Share and Delete for that pathway. Tapping a card
 * shows that pathway. Used by the pathway button's drop-down on desktop (PathwayTabs) and mobile (MobileJourneyHeader).
 */
export function PathwaysSummary({ pathway, actions, workspace, activeId, pendingName, onSelect, onDelete, onCancelNew }: Props) {
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const { snapshots } = useSavedPathways();
  const tops = pathwayTopIds(pathway);
  const summaries = useMemo(
    () =>
      pathwayTopIds(pathway).map((id) => ({
        id,
        name: pathwayLabelFor(pathway, id),
        snap: liveSnapshotFor(pathway, actions.index, id, resultsByLevel, aggregateResultsByLevel, workspace),
      })),
    [pathway, actions.index, resultsByLevel, aggregateResultsByLevel, workspace],
  );
  const savedCount = snapshots.filter((s) => s.workspace === workspace).length;
  const total = tops.length + (activeId === null ? 1 : 0);

  return (
    <div className="pw-sum" role="dialog" aria-label="Your pathways">
      <div className="pw-sum__head">
        <span className="pw-sum__title">Your pathways</span>
        <span className="pw-sum__counts">
          {total} {total === 1 ? 'pathway' : 'pathways'} · {savedCount} saved
        </span>
      </div>
      <div className="pw-sum__list">
        {summaries.map(({ id, name, snap }) => {
          const on = id === activeId;
          const saved = snapshots.some((s) => s.workspace === workspace && s.source?.pathwayTopId === id);
          return (
            <div key={id} className={`pw-card${on ? ' pw-card--on' : ''}`}>
              <button type="button" className="pw-card__main" aria-current={on ? 'true' : undefined} onClick={() => onSelect(id)}>
                <span className="pw-card__top">
                  <span className="pw-card__radio" aria-hidden="true">
                    {on && CHECK}
                  </span>
                  <span className="pw-card__name">{name}</span>
                  {on && <span className="pw-card__tag pw-card__tag--on">Showing</span>}
                  {saved && <span className="pw-card__tag pw-card__tag--saved">Saved</span>}
                </span>
                {snap && <PathwayFacts snap={snap} />}
              </button>
              <div className="pw-card__actions">
                <PathwaySaveControl pathway={pathway} actions={actions} pathwayTopId={id} workspace={workspace} />
                <ShareMenu variant="inline" className="share-menu--pathway pw-card__share" shareLabel="pathway" triggerTitle={`Share ${name}`} />
                <button type="button" className="pw-card__delete" title={`Delete ${name}`} aria-label={`Delete ${name}`} onClick={() => onDelete(id)}>
                  {TRASH}
                </button>
              </div>
            </div>
          );
        })}
        {activeId === null && (
          <div className="pw-card pw-card--on pw-card--new">
            <div className="pw-card__main">
              <span className="pw-card__top">
                <span className="pw-card__radio" aria-hidden="true">
                  {CHECK}
                </span>
                <span className="pw-card__name">{pendingName}</span>
                <span className="pw-card__tag pw-card__tag--on">New</span>
              </span>
              <span className="pw-card__empty">Add its first stage on the page to start this pathway.</span>
            </div>
            {tops.length > 0 && (
              <div className="pw-card__actions">
                <button type="button" className="pw-card__cancel" onClick={onCancelNew}>
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** The route (start, then each stage with its university) and the pathway's totals. */
function PathwayFacts({ snap }: { snap: SavedPathwaySnapshot }) {
  const [start, ...stages] = snap.stages;
  const gross = snap.totalCostGrossMYR;
  const scholarships = snap.scholarshipValueMYR;
  const hasScholarships = scholarships.max > 0;
  const net = hasScholarships ? { minMYR: Math.max(0, gross.minMYR - scholarships.max), maxMYR: Math.max(0, gross.maxMYR - scholarships.min) } : gross;
  const eligibility = snap.eligibility ? ELIGIBILITY[snap.eligibility] : null;
  return (
    <>
      <ol className="pw-card__route">
        {start && <li className="pw-card__stage pw-card__stage--start">{start.name}</li>}
        {stages.map((s, i) => (
          <li key={`${s.graphNodeId}-${i}`} className="pw-card__stage">
            <span className="pw-card__stage-name">{s.name}</span>
            <span className={`pw-card__uni${s.universityName ? '' : ' pw-card__uni--todo'}`}>{s.universityName ?? 'University not chosen yet'}</span>
          </li>
        ))}
      </ol>
      <span className="pw-card__facts">
        <span className="pw-card__fact">
          <span className="pw-card__fact-label">Length</span>
          {formatDuration(snap.totalDurationMonths)}
        </span>
        <span className="pw-card__fact">
          <span className="pw-card__fact-label">{hasScholarships ? 'Net fees' : 'Fees'}</span>
          {gross.maxMYR > 0 ? formatCost(net) : '—'}
        </span>
        {hasScholarships && (
          <span className="pw-card__fact pw-card__fact--good">
            <span className="pw-card__fact-label">Scholarships</span>
            {formatCost({ minMYR: scholarships.min, maxMYR: scholarships.max })}
          </span>
        )}
        {eligibility && <span className={`pw-card__elig pw-card__elig--${eligibility.tone}`}>{eligibility.text}</span>}
      </span>
    </>
  );
}
