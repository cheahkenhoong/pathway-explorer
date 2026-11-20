import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { activePathwayChildId, chainFromTop, defaultPathwayLabel, ownPathwayCount, pathwayLabelFor, pathwayTopIds } from '../../graph/pathwayBranches';
import type { GraphIndex } from '../../graph/traversal';
import type { PathwayActions } from '../../hooks/useGraphState';
import { useSavedPathways } from '../../hooks/useSavedPathways';
import type { Pathway } from '../../types/pathway';
import { AskCounsellorMenu } from '../layout/AskCounsellorMenu';
import { PathwaySaveControl } from '../graph/PathwaySaveControl';
import { ShareMenu } from '../layout/ShareMenu';
import { CostSummaryButton } from '../graph/CostSummaryButton';
import { CourseDetailsButton } from '../graph/CourseDetailsButton';
import { AddPathwaySheet, ClosePathwaySheet } from './MobileSheets';
import { ASSIGNED_COUNSELLOR } from '../../data/assignedCounsellor';

const CLOSE_X = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
const PLUS = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const icon = (path: string) => (
  <svg
    width="17"
    height="17"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>
);
const ICONS = {
  chat: icon('M5 5h14a2 2 0 012 2v8a2 2 0 01-2 2h-7l-5 4v-4H5a2 2 0 01-2-2V7a2 2 0 012-2z'),
  star: icon('M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9-4.3-4.1 5.9-.8z'),
  cost: (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.5.7-2.5 1.8 0 2.4 5.2 1.2 5.2 3.7 0 1.1-1.1 1.8-2.7 1.8-1.2 0-2.2-.5-2.7-1.4M12 6.5V8m0 8v1.5" />
    </svg>
  ),
  compare: (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="7" height="16" rx="2" />
      <rect x="14" y="4" width="7" height="16" rx="2" />
    </svg>
  ),
};

type Tile = 'counsellor' | 'info' | 'cost' | 'compare';
const TILE_TRIGGER: Partial<Record<Tile, string>> = {
  info: '.course-details-trigger__button',
  cost: '.cost-summary-trigger__button',
};

/**
 * The pinned top of the mobile journey: the pathway chips and, right under them, the Discover More tray. The tray belongs to
 * the pathway on show: a small notch slides under its chip. Tiles open the pathway's real pop-ups: "Uni, Course, Life" (with
 * the student-life story as its third tab) and Cost Summary are the same buttons desktop uses, mounted out of sight and pressed by the tile; Ask
 * Counsellor opens the counsellor panel through its own `forceOpenNonce`; Save & Compare opens the saved-pathways list.
 */
export function MobileJourneyHeader({
  pathway,
  index,
  actions,
  workspace,
  onApply,
}: {
  pathway: Pathway;
  index: GraphIndex;
  actions: PathwayActions;
  workspace: 'student' | 'counsellor';
  onApply: () => void;
}) {
  const tops = pathwayTopIds(pathway);
  const active = activePathwayChildId(pathway);
  // A pathway being started has no tab in the app until its first stage exists; show it here straight away as the next "Pathway N".
  const pendingName = defaultPathwayLabel(ownPathwayCount(pathway) + 1);
  const activeName = active ? pathwayLabelFor(pathway, active) : pendingName;
  const copyTargetId = active ?? tops.at(-1) ?? null;
  const leafId = active ? (chainFromTop(pathway, active).at(-1)?.id ?? null) : null;
  // Like desktop, the pathway on show can always be closed, even the only one (the mock-up kept one, the app does not).
  const canClose = active !== null;

  const [sheet, setSheet] = useState<'add' | 'close' | null>(null);
  const [askNonce, setAskNonce] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const { setLibraryOpen } = useSavedPathways();

  // --- the notch under the active chip ---
  const barRef = useRef<HTMLDivElement | null>(null);
  const chipsRef = useRef<HTMLDivElement | null>(null);
  const [caretX, setCaretX] = useState(58);
  // The Discover More tray is open to begin with. It tucks away when the student scrolls down the journey, or when they close it, and
  // comes back when they tap the Pathway pill or its arrow (or scroll back to the top), so the cards get the room.
  const [trayHidden, setTrayHidden] = useState(false);
  const toggleTray = () => setTrayHidden((hidden) => !hidden);
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      if (y < 120) setTrayHidden(false);
      else if (dy > 6) setTrayHidden(true);
      if (Math.abs(dy) > 6 || y < 120) lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const syncCaret = useCallback(() => {
    const bar = barRef.current;
    const row = chipsRef.current;
    if (!bar || !row) return;
    const chip = row.querySelector('[aria-pressed="true"]');
    if (!chip) return;
    const b = bar.getBoundingClientRect();
    const r = chip.getBoundingClientRect();
    const x = Math.max(24, Math.min(b.width - 24, r.left - b.left + r.width / 2));
    setCaretX((prev) => (Math.abs(prev - x) > 0.5 ? x : prev));
  }, []);
  useLayoutEffect(() => {
    syncCaret();
  });
  useEffect(() => {
    const t = setTimeout(syncCaret, 400);
    window.addEventListener('resize', syncCaret);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', syncCaret);
    };
  }, [syncCaret]);

  // --- the tray: drag to scroll, arrows, and a click guard so a drag never counts as a tap ---
  const trackRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const dragAt = useRef(0);
  const syncEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const next = { start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 };
    setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
  }, []);
  useEffect(() => {
    syncEdges();
  }, [syncEdges]);
  const slide = (dx: number) => () => trackRef.current?.scrollBy({ left: dx, behavior: 'smooth' });
  const guard = (fn: () => void) => () => {
    if (Date.now() - dragAt.current < 250) return;
    fn();
  };
  const openTile = (tile: Tile) => () => {
    setHint(null);
    if (tile === 'compare') return setLibraryOpen(true);
    if (!leafId) return setHint('Add your first stage to unlock this.');
    if (tile === 'counsellor') return setAskNonce((n) => n + 1);
    const trigger = hostRef.current?.querySelector<HTMLButtonElement>(TILE_TRIGGER[tile] ?? '');
    if (!trigger || trigger.disabled) return setHint('Choose a university & course for each stage first.');
    trigger.click();
  };

  const tiles: {
    id: Tile;
    label: string;
    icon: React.ReactNode;
    className: string;
  }[] = [
    {
      id: 'counsellor',
      label: 'Ask Counsellor',
      icon: ASSIGNED_COUNSELLOR.photoUrl ? <img className="m-tile__photo" src={ASSIGNED_COUNSELLOR.photoUrl} alt="" /> : ICONS.chat,
      className: 'm-tile--counsellor',
    },
    {
      id: 'info',
      label: 'Uni, Course, Life',
      icon: ICONS.star,
      className: 'm-tile--info',
    },
    {
      id: 'cost',
      label: 'Cost Summary',
      icon: ICONS.cost,
      className: 'm-tile--cost',
    },
    {
      id: 'compare',
      label: 'Save & Compare',
      icon: ICONS.compare,
      className: 'm-tile--compare',
    },
  ];

  // The arrow beside the Pathway name: down while the Discover More tray is showing, up once it is tucked away. Either way it flips the tray.
  const trayToggle = (
    <button
      type="button"
      className={`m-chip__arrow${trayHidden ? ' m-chip__arrow--up' : ''}`}
      aria-label={trayHidden ? 'Show Discover More' : 'Hide Discover More'}
      aria-expanded={!trayHidden}
      onClick={toggleTray}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
  );

  return (
    <>
      <div className="m-journey-header">
        <div className="m-pathbar" ref={barRef}>
          <div className="m-pathbar__chips" ref={chipsRef} onScroll={syncCaret}>
            {tops.map((id) => {
              const on = id === active;
              const closable = on && canClose;
              return (
                <Fragment key={id}>
                  <div className={`m-chip${on ? ' m-chip--on' : ''}`}>
                    <button
                      type="button"
                      className="m-chip__label"
                      aria-pressed={on}
                      onClick={() => (on ? toggleTray() : actions.selectPathway(id))}
                      style={{ paddingRight: on ? 2 : 14 }}
                    >
                      {pathwayLabelFor(pathway, id)}
                    </button>
                    {on && trayToggle}
                    {closable && (
                      <button type="button" className="m-chip__close" aria-label={`Close ${pathwayLabelFor(pathway, id)}`} onClick={() => setSheet('close')}>
                        {CLOSE_X}
                      </button>
                    )}
                  </div>
                  {on && (
                    <div className="m-pathbar__actions">
                      <PathwaySaveControl pathway={pathway} actions={actions} pathwayTopId={id} workspace={workspace} />
                      <ShareMenu variant="inline" className="m-share" shareLabel="pathway" triggerTitle="Share this pathway" />
                    </div>
                  )}
                </Fragment>
              );
            })}
            {active === null && (
              <div className="m-chip m-chip--on">
                <button type="button" className="m-chip__label" aria-pressed="true" onClick={toggleTray} style={{ paddingRight: 2 }}>
                  {pendingName}
                </button>
                {trayToggle}
                {tops.length > 0 && (
                  <button
                    type="button"
                    className="m-chip__close"
                    aria-label={`Cancel ${pendingName}`}
                    onClick={() => {
                      const back = tops.at(-1);
                      if (back) actions.selectPathway(back);
                    }}
                  >
                    {CLOSE_X}
                  </button>
                )}
              </div>
            )}
            <button type="button" className="m-chip-add" aria-label="Add a pathway" onClick={() => setSheet('add')}>
              {PLUS}
            </button>
          </div>
        </div>

        <div className={`m-tray${trayHidden ? ' m-tray--hidden' : ''}`} aria-hidden={trayHidden || undefined}>
          <div className="m-tray__notch" aria-hidden="true" style={{ left: Math.round(caretX - 7) }} />
          <div className="m-tray__head">
            <span>
              DISCOVER MORE FOR <span className="m-tray__name">{activeName.toUpperCase()}</span>
            </span>
            <span aria-hidden="true">SWIPE ›</span>
          </div>
          <div
            className="m-tray__track"
            ref={trackRef}
            onMouseDown={(e) => {
              const el = trackRef.current;
              if (el)
                drag.current = {
                  x: e.clientX,
                  left: el.scrollLeft,
                  moved: false,
                };
            }}
            onMouseMove={(e) => {
              const d = drag.current;
              const el = trackRef.current;
              if (!d || !el) return;
              const dx = e.clientX - d.x;
              if (Math.abs(dx) > 4) d.moved = true;
              el.scrollLeft = d.left - dx;
            }}
            onMouseUp={() => {
              if (drag.current?.moved) dragAt.current = Date.now();
              drag.current = null;
            }}
            onMouseLeave={() => {
              if (drag.current?.moved) dragAt.current = Date.now();
              drag.current = null;
            }}
          >
            {tiles.map((t) => (
              <button key={t.id} type="button" className={`m-tile ${t.className}`} onClick={guard(openTile(t.id))}>
                <span className="m-tile__icon">{t.icon}</span>
                <span className="m-tile__label">{t.label}</span>
              </button>
            ))}
          </div>
          <div className="m-tray__fade" aria-hidden="true" hidden={edges.end} />
          <button type="button" className="m-tray__arrow m-tray__arrow--left" aria-label="Slide left" hidden={edges.start} onClick={slide(-172)}>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button type="button" className="m-tray__arrow m-tray__arrow--right" aria-label="Slide right" hidden={edges.end} onClick={slide(172)}>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
          {hint && (
            <div className="m-tray__hint" role="status">
              {hint}
            </div>
          )}
        </div>
      </div>

      {/* The real buttons behind the tiles, out of sight: they own the pop-ups. Only the end of the pathway on show has them. */}
      {leafId && (
        <div className="m-hidden-host" ref={hostRef} aria-hidden="true">
          <CourseDetailsButton treeNodeId={leafId} pathway={pathway} index={index} actions={actions} />
          <CostSummaryButton treeNodeId={leafId} pathway={pathway} index={index} actions={actions} />
          <AskCounsellorMenu
            variant="compact"
            tone="positive"
            label="Ask Counsellor"
            panelPosition="below-left"
            prefilledMessage={`Hi, could a counsellor check if my pathway "${activeName}" is workable?`}
            subject={`Please check my pathway: ${activeName}`}
            panelTitle="Ask a Counsellor"
            panelNote="Ask us any questions or let us check if your pathway is workable."
            onReadyToApplyClick={onApply}
            forceOpenNonce={askNonce}
          />
        </div>
      )}
      {!leafId && (
        <div className="m-hidden-host" aria-hidden="true">
          <AskCounsellorMenu
            variant="compact"
            tone="positive"
            label="Ask Counsellor"
            panelPosition="below-left"
            prefilledMessage="Hi, I'd like to speak with a counsellor about my pathway options."
            panelTitle="Ask a Counsellor"
            panelNote="Ask us any questions or let us check if your pathway is workable."
            onReadyToApplyClick={onApply}
            forceOpenNonce={askNonce}
          />
        </div>
      )}

      {sheet === 'add' && (
        <AddPathwaySheet
          copyLabel={copyTargetId ? `Copy ${pathwayLabelFor(pathway, copyTargetId)}` : 'Copy a pathway'}
          canCopy={copyTargetId !== null}
          onNew={() => {
            actions.selectPathway(null);
            setSheet(null);
          }}
          onCopy={() => {
            if (copyTargetId) actions.copyPathway(copyTargetId);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'close' && active && (
        <ClosePathwaySheet
          name={activeName}
          onConfirm={() => {
            actions.removeBranch(active);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  );
}
