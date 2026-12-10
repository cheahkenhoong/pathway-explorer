import { useMemo } from 'react';
import { activePathwayChildId, pathwayTopIds, pathwayLabelFor } from '../../graph/pathwayBranches';
import { liveSnapshotFor } from '../../graph/savedPathwaySync';
import type { PathwayActions } from '../../hooks/useGraphState';
import { useLeveledResults } from '../../hooks/useEligibility';
import type { EligibilityState } from '../../types/eligibility';
import type { Pathway } from '../../types/pathway';
import type { SavedPathwaySnapshot } from '../../types/savedPathway';
import { formatCost, formatDuration } from '../../utils/format';
import { ShareMenu } from '../layout/ShareMenu';
import { PathwayLogo } from '../recommend/PathwayCard';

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
/** The red "Delete" pill (trash icon and label) used for a pathway in the dropdown and in the Compare box's list. It styles itself inside a
 * `.pw-card__actions` wrapper. */
export function PathwayDeleteButton({ name, onClick, title }: { name: string; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; title?: string }) {
  return (
    <button type="button" className="pw-card__delete" title={title ?? `Delete ${name}`} aria-label={`Delete ${name}`} onClick={onClick}>
      {TRASH}
    </button>
  );
}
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
  const total = tops.length + (activeId === null ? 1 : 0);

  return (
    <div className="pw-sum" role="dialog" aria-label="Your pathways">
      <div className="pw-sum__head">
        <span className="pw-sum__title">Your pathways</span>
        <span className="pw-sum__counts">
          {total} {total === 1 ? 'pathway' : 'pathways'}
        </span>
      </div>
      <div className="pw-sum__list">
        {summaries.map(({ id, name, snap }) => {
          const on = id === activeId;
          return (
            <div key={id} className={`pw-card${on ? ' pw-card--on' : ''}`}>
              <button type="button" className="pw-card__main" aria-current={on ? 'true' : undefined} onClick={() => onSelect(id)}>
                <span className="pw-card__top">
                  <span className="pw-card__radio" aria-hidden="true">
                    {on && CHECK}
                  </span>
                  <span className="pw-card__name">{name}</span>
                  {on && <span className="pw-card__tag pw-card__tag--on">Showing</span>}
                </span>
                {snap && <PathwayFacts snap={snap} />}
              </button>
              <div className="pw-card__actions">
                <ShareMenu variant="inline" className="share-menu--pathway pw-card__share" shareLabel="pathway" triggerTitle={`Share ${name}`} />
                <PathwayDeleteButton name={name} onClick={() => onDelete(id)} />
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
                {/* An empty pathway has nothing to lose, so Delete drops it at once and goes back to the last pathway. */}
                <PathwayDeleteButton name={pendingName} onClick={onCancelNew} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** The route as a timeline: the starting point, then each stage with its university crest, programme and university. */
function PathwayRoute({ snap }: { snap: SavedPathwaySnapshot }) {
  const [start, ...stages] = snap.stages;
  return (
    <ol className="pw-card__route">
      {start && <li className="pw-card__stage pw-card__stage--start">{start.name}</li>}
      {stages.map((s, i) => (
        <li key={`${s.graphNodeId}-${i}`} className="pw-card__stage pw-card__stage--uni">
          {/* The stage's university crest (a school placeholder until one is chosen), beside its course and university. */}
          <PathwayLogo name={s.universityName ?? null} size="md" />
          <span className="pw-card__stage-text">
            <span className="pw-card__stage-name">{s.name}</span>
            <span className={`pw-card__uni${s.universityName ? '' : ' pw-card__uni--todo'}`}>{s.universityName ?? 'University not chosen yet'}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The route (start, then each stage with its university) and the pathway's totals: how a pathway reads in the "Your pathways" dropdown
 * and in the Compare box's list. */
export function PathwayFacts({ snap }: { snap: SavedPathwaySnapshot }) {
  const gross = snap.totalCostGrossMYR;
  const scholarships = snap.scholarshipValueMYR;
  const hasScholarships = scholarships.max > 0;
  const net = hasScholarships ? { minMYR: Math.max(0, gross.minMYR - scholarships.max), maxMYR: Math.max(0, gross.maxMYR - scholarships.min) } : gross;
  const eligibility = snap.eligibility ? ELIGIBILITY[snap.eligibility] : null;
  return (
    <>
      <PathwayRoute snap={snap} />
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

/**
 * One pathway's details, shown when the pointer rests on its number in the desktop pathway bar: its route, length, fees and eligibility,
 * with Share and Delete. Clicking the number (not this card) is what shows the pathway.
 */
export function PathwayHoverCard({ pathway, actions, workspace, id, name, isNew = false, canDelete, onDelete }: { pathway: Pathway; actions: PathwayActions; workspace: 'student' | 'counsellor'; id: string | null; name: string; isNew?: boolean; canDelete: boolean; onDelete: () => void }) {
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const snap = useMemo(
    () => (id ? liveSnapshotFor(pathway, actions.index, id, resultsByLevel, aggregateResultsByLevel, workspace) : null),
    [pathway, actions.index, id, resultsByLevel, aggregateResultsByLevel, workspace],
  );
  return (
    <div className="pw-hover" role="tooltip">
      <div className={`pw-card pw-card--hover${id === activePathwayChildId(pathway) ? ' pw-card--on' : ''}`}>
        <div className="pw-card__main">
          <span className="pw-card__top">
            <span className="pw-card__name">{name}</span>
            {isNew && <span className="pw-card__tag pw-card__tag--on">New</span>}
          </span>
          {snap && <PathwayFacts snap={snap} />}
          {isNew && <span className="pw-card__empty">Add its first stage on the page to start this pathway.</span>}
        </div>
        <div className="pw-card__actions">
          {id && <ShareMenu variant="inline" className="share-menu--pathway pw-card__share" shareLabel="pathway" triggerTitle={`Share ${name}`} />}
          {canDelete && <PathwayDeleteButton name={name} onClick={onDelete} />}
        </div>
      </div>
    </div>
  );
}
