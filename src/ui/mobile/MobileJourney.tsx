import { useRef, useState } from 'react';
import type { TouchEvent } from 'react';
import { useWorkingPathway } from '../../graph/store';
import { activePathwayChildId, chainFromTop, pathwayTopIds } from '../../graph/pathwayBranches';
import { stageTypeLabel } from '../../graph/buildSavedPathwaySnapshot';
import type { PathwayActions } from '../../hooks/useGraphState';
import { AddNextStepMenu } from '../graph/AddNextStepMenu';
import { TransferBuilderSlot } from '../graph/TransferBuilderSlot';
import { MobileJourneyHeader } from './MobileJourneyHeader';
import { MobileStageCard } from './MobileStageCard';
import { RootInstitutionPrompt } from '../graph/RootInstitutionPrompt';
import { rootInstitutionState } from '../../graph/rootInstitution';
import type { RecommendTarget } from '../recommend/recommendMenu';

const COUNTRY_LONG = {
  MY: 'Malaysia',
  UK: 'United Kingdom',
  AU: 'Australia',
} as const;

const PIN = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 21s7-6.2 7-11a7 7 0 00-14 0c0 4.8 7 11 7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
);
const PLUS = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

/** Bachelor's level and onwards: recommended pathways no longer apply (same rule as the desktop canvas). */
function isBachelorOrBeyond(graphNodeId: string): boolean {
  return /^(uk-|au-)?(degree|master|phd)-/.test(graphNodeId) || graphNodeId.startsWith('transfer-') || graphNodeId.startsWith('synth-');
}

/** A horizontal swipe: at least this far, mostly sideways, and quick. */
const SWIPE_MIN_PX = 56;
const SWIPE_MAX_MS = 800;

/** Whether a touch began somewhere a sideways drag means something else (a field, a slider, a scrolling strip). */
function startsInSideways(target: EventTarget | null, stop: HTMLElement): boolean {
  for (let el = target instanceof HTMLElement ? target : null; el && el !== stop; el = el.parentElement) {
    if (el.matches('input, textarea, select, [data-no-swipe]')) return true;
    if (el.scrollWidth > el.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

/**
 * The mobile "Your journey" screen (handoff mock-up Main.dc.html): the pinned pathway chips + Discover More tray, then a
 * vertical timeline: the starting point, one card per stage of the pathway on show, and "Add next stage". Everything comes
 * from the same pathway tree and actions as the desktop canvas.
 */
export function MobileJourney({
  actions,
  onOpenStartingPoint,
  onOpenRecommended,
  onApply,
  workspace,
}: {
  actions: PathwayActions;
  workspace: 'student' | 'counsellor';
  onOpenStartingPoint: () => void;
  onOpenRecommended: (target?: RecommendTarget) => void;
  onApply: () => void;
}) {
  const pathway = useWorkingPathway();
  const index = actions.index;
  const root = pathway.nodes[pathway.rootId];
  const rootGraphNode = root ? index.graph.nodes[root.graphNodeId] : undefined;
  const rootLabel = rootGraphNode ? stageTypeLabel(rootGraphNode) : '';
  const activeTopId = activePathwayChildId(pathway);
  const chain = activeTopId ? chainFromTop(pathway, activeTopId) : [];
  const last = chain.at(-1) ?? root;
  const lastGraphNode = last ? index.graph.nodes[last.graphNodeId] : undefined;
  // While the starting card is still asking which institution (or generic), the next stage waits.
  const rootAsking = Boolean(root && rootGraphNode && rootInstitutionState(rootGraphNode.id, actions.institutionsFor(root.id).length, root) === 'ask');

  // Swiping the journey sideways moves to the next (swipe left) or previous (swipe right) pathway, and loops round at either end. The pathway slides in from the
  // side it came from; changing pathway any other way (the dots, the dropdown) slides it the same way.
  const tops = pathwayTopIds(pathway);
  const position = activeTopId === null ? tops.length : tops.indexOf(activeTopId);
  const [seen, setSeen] = useState(position);
  const [slide, setSlide] = useState<'next' | 'prev' | null>(null);
  /** The way a swipe went, for the slide when it wrapped round (last → first still slides in from the right). */
  const [swiped, setSwiped] = useState<'next' | 'prev' | null>(null);
  if (position !== seen) {
    setSeen(position);
    setSlide(swiped ?? (position > seen ? 'next' : 'prev'));
    setSwiped(null);
  }
  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const host = e.currentTarget;
    // Touches inside a pop-up (it is a React child but sits elsewhere in the page) are not swipes of the journey.
    if (e.touches.length !== 1 || !host.contains(e.target as Node) || startsInSideways(e.target, host)) {
      touch.current = null;
      return;
    }
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  };
  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const from = touch.current;
    touch.current = null;
    if (!from || tops.length < 2) return;
    const end = e.changedTouches[0];
    const dx = end.clientX - from.x;
    const dy = end.clientY - from.y;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.6 || Date.now() - from.t > SWIPE_MAX_MS) return;
    // Round and round: past the last pathway is the first, before the first is the last. (A pathway being started counts as after the last.)
    const step = dx < 0 ? 1 : -1;
    const target = position >= tops.length ? (step > 0 ? tops[0] : tops[tops.length - 1]) : tops[(position + step + tops.length) % tops.length];
    setSwiped(dx < 0 ? 'next' : 'prev');
    actions.selectPathway(target);
  };

  return (
    <div className="m-journey" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <MobileJourneyHeader pathway={pathway} index={index} actions={actions} workspace={workspace} onApply={onApply} />
      <div key={activeTopId ?? 'new'} className={`m-timeline${slide ? ` m-timeline--${slide}` : ''}`}>
        <div className="m-stage">
          <div className="m-rail">
            <div className="m-rail__marker m-rail__marker--start">{PIN}</div>
            <div className="m-rail__line" />
          </div>
          <div className="m-stage__body">
            <div className="m-start-card">
              <div className="m-start-card__text">
                <div className="m-start-card__kicker">STARTING POINT</div>
                <div className="m-start-card__name">{rootGraphNode?.name ?? 'Start'}</div>
                <div className="m-start-card__sub">
                  {rootGraphNode
                    ? `${COUNTRY_LONG[rootGraphNode.countryDestination]} · ${rootLabel === 'Qualification' ? 'Your starting qualification' : rootLabel}`
                    : ''}
                </div>
              </div>
              <button type="button" className="m-start-card__change" onClick={onOpenStartingPoint}>
                Change
              </button>
            </div>
            <RootInstitutionPrompt pathway={pathway} index={index} actions={actions} variant="mobile" />
          </div>
        </div>

        {chain.map((node) => (
          <MobileStageCard key={node.id} treeNodeId={node.id} pathway={pathway} index={index} actions={actions} />
        ))}

        {last && !rootAsking && (
          <div className="m-stage m-stage--add">
            <div className="m-rail">
              <div className="m-rail__marker m-rail__marker--add">{PLUS}</div>
            </div>
            <div className="m-stage__body m-add-row">
              <AddNextStepMenu
                options={actions.nextStepsFor(last.id)}
                index={index}
                onPick={(option, institutionId, courseId, twinning) => actions.expand(last.id, option, institutionId, courseId, twinning)}
                label="Add next stage"
                onRecommended={last === root && lastGraphNode && !isBachelorOrBeyond(lastGraphNode.id) ? onOpenRecommended : undefined}
                onExplore={(target) => onOpenRecommended(last === root ? target : { ...target, fromTreeNodeId: last.id })}
                fromNodeId={lastGraphNode?.id}
                onPickTopUp={(diploma, topUp, institutionId) => actions.expandTopUp(last.id, diploma, topUp, institutionId)}
              />
              {last !== root && lastGraphNode && <TransferBuilderSlot treeNode={last} graphNode={lastGraphNode} index={index} actions={actions} />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
