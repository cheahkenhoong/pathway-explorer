import { useCallback, useEffect, useRef, useState } from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { activePathwayChildId, chainFromTop, defaultPathwayLabel, ownPathwayCount, pathwayLabelFor, pathwayTopIds } from '../../graph/pathwayBranches';
import type { GraphIndex } from '../../graph/traversal';
import type { PathwayActions } from '../../hooks/useGraphState';
import { useSavedPathways } from '../../hooks/useSavedPathways';
import type { Pathway } from '../../types/pathway';
import { AskCounsellorMenu } from '../layout/AskCounsellorMenu';
import { PathwaysSummary } from '../graph/PathwaysSummary';
import { pressedInsideCardPopup } from '../graph/cardPopupPress';
import { CostSummaryButton } from '../graph/CostSummaryButton';
import { CourseDetailsButton } from '../graph/CourseDetailsButton';
import { AddPathwaySheet, ClosePathwaySheet } from './MobileSheets';
import { ASSIGNED_COUNSELLOR } from '../../data/assignedCounsellor';

const CHEVRON = (
  <svg className="m-switch__chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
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
  // A bold "i": the dot and the stem.
  info: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
      <path d="M12 7.2v.1M12 11v6.5" />
    </svg>
  ),
  // A university building: pediment, four columns, base.
  uni: icon('M3 9.5L12 4l9 5.5M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20.5h18'),
  // One bold dollar sign, as text so it reads at a glance.
  dollars: <span className="m-tool__dollars" aria-hidden="true">$</span>,
  // A small table: header row, two rows, a column divider.
  table: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9.5h18M3 14.75h18M10 4v16" />
    </svg>
  ),
};

type Tile = 'counsellor' | 'info' | 'cost' | 'compare';
const TILE_TRIGGER: Partial<Record<Tile, string>> = {
  info: '.course-details-trigger__button',
  cost: '.cost-summary-trigger__button',
};

/**
 * The pinned top of the mobile journey, in two rows sized for a phone: the pathway button (it drops down "Your pathways", a card per
 * pathway with its own Save, Share and Delete) with + beside it, then the four Discover More tools as labelled tiles for the pathway
 * on show. "Uni, Course, Life" and Cost Summary are the
 * same buttons desktop uses, mounted out of sight and pressed by the icon; Ask Counsellor opens the counsellor panel through its own
 * `forceOpenNonce`; Compare opens the list of every pathway.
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
  const [sheet, setSheet] = useState<'add' | 'close' | null>(null);
  /** The pathway the student asked to close from the summary, awaiting the confirm sheet. */
  const [closeId, setCloseId] = useState<string | null>(null);
  const [askNonce, setAskNonce] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const { snapshots, setLibraryOpen } = useSavedPathways();

  // The pathway switcher: one button with the pathway on show, opening a short list of all of them.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  // A press inside the save box a pathway card opened keeps the summary open behind it.
  const closeMenu = useCallback((event: PointerEvent) => {
    if (!pressedInsideCardPopup(event.target)) setMenuOpen(false);
  }, []);
  useClickOutside(menuRef, menuOpen, closeMenu);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  const total = tops.length + (active === null ? 1 : 0);
  const position = active === null ? total : tops.indexOf(active) + 1;

  // The icon tiles press the real buttons kept out of sight below.
  const hostRef = useRef<HTMLDivElement | null>(null);
  const openTile = (tile: Tile) => () => {
    setHint(null);
    if (tile === 'compare') return setLibraryOpen(true);
    if (!leafId) return setHint('Add your first stage to unlock this.');
    if (tile === 'counsellor') return setAskNonce((n) => n + 1);
    const trigger = hostRef.current?.querySelector<HTMLButtonElement>(TILE_TRIGGER[tile] ?? '');
    if (!trigger || trigger.disabled) return setHint('Choose a university & course for each stage first.');
    trigger.click();
  };

  // Every Discover More item is a square icon (its name in the tooltip and for screen readers). Ask Counsellor is the counsellor's
  // photo, or a green "i" when there is no photo.
  const tiles: { id: Tile; label: string; short: string; icon: React.ReactNode; className: string }[] = [
    {
      id: 'counsellor',
      label: 'Ask Counsellor',
      short: 'Counsellor',
      icon: ASSIGNED_COUNSELLOR.photoUrl ? <img className="m-tool__photo" src={ASSIGNED_COUNSELLOR.photoUrl} alt="" /> : ICONS.info,
      className: 'm-tool--counsellor',
    },
    { id: 'info', label: 'Uni, Course, Life', short: 'Uni & Life', icon: ICONS.uni, className: 'm-tool--info' },
    { id: 'cost', label: 'Cost Summary', short: 'Costs', icon: ICONS.dollars, className: 'm-tool--cost' },
    { id: 'compare', label: 'Compare', short: 'Compare', icon: ICONS.table, className: 'm-tool--compare' },
  ];

  return (
    <>
      {/* One pinned row sized for a phone: the pathway button (+ beside it), then the four Discover More tools as 40px icons. */}
      <div className="m-journey-header">
        <div className="m-pathbar">
          <div className="m-pathbar__switch" ref={menuRef}>
            <button
              type="button"
              className={`m-switch${menuOpen ? ' m-switch--open' : ''}`}
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-label={total > 1 ? `${activeName}, ${position} of ${total}. See all pathways` : `${activeName}. See pathway summary`}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="m-switch__name">{activeName}</span>
              {total > 1 && (
                <span className="m-switch__count" aria-hidden="true">
                  {position}/{total}
                </span>
              )}
              {CHEVRON}
            </button>
            <button type="button" className="m-chip-add" aria-label="Add a pathway" title="Add a pathway" onClick={() => setSheet('add')}>
              {PLUS}
            </button>
            {/* Every pathway as a card (route, length, fees, eligibility) with its own Save, Share and Delete. */}
            {menuOpen && (
              <div className="m-switch__menu m-switch__menu--summary">
                <PathwaysSummary
                  pathway={pathway}
                  actions={actions}
                  workspace={workspace}
                  activeId={active}
                  pendingName={pendingName}
                  onSelect={(id) => {
                    if (id !== active) actions.selectPathway(id);
                    setMenuOpen(false);
                  }}
                  onDelete={(id) => {
                    setMenuOpen(false);
                    setCloseId(id);
                    setSheet('close');
                  }}
                  onCancelNew={() => {
                    setMenuOpen(false);
                    const back = tops.at(-1);
                    if (back) actions.selectPathway(back);
                  }}
                />
              </div>
            )}
          </div>
          <div className="m-pathbar__tools" role="group" aria-label={`Discover more for ${activeName}`}>
            {tiles.map((t) => {
              // Compare carries how many pathways there are to compare, like desktop's red bubble.
              const count = t.id === 'compare' ? snapshots.length : 0;
              const label = t.id === 'compare' ? `${t.label} (${snapshots.length} ${snapshots.length === 1 ? 'pathway' : 'pathways'})` : t.label;
              return (
                <button key={t.id} type="button" className={`m-tool ${t.className}`} onClick={openTile(t.id)} aria-label={label} title={label}>
                  <span className="m-tool__icon">
                    {t.icon}
                    {count > 0 && (
                      <span className="m-tool__count" aria-hidden="true">
                        {count}
                      </span>
                    )}
                  </span>
                  <span className="m-tool__label" aria-hidden="true">
                    {t.short}
                  </span>
                </button>
              );
            })}
          </div>
          {hint && (
            <div className="m-pathbar__hint" role="status">
              {hint}
            </div>
          )}
        </div>
        {/* Under the bar: one dot per pathway, the one on show filled: a hint that the others are a swipe away (or a tap on their dot). */}
        {total > 1 && (
          <div className="m-dots" role="group" aria-label={`Pathway ${position} of ${total}`}>
            {Array.from({ length: total }, (_, i) => {
              const id = tops[i] ?? null;
              const on = i + 1 === position;
              return (
                <button
                  key={id ?? 'new'}
                  type="button"
                  className={`m-dot${on ? ' m-dot--on' : ''}`}
                  aria-label={`${id ? pathwayLabelFor(pathway, id) : pendingName}${on ? ', showing' : ''}`}
                  aria-current={on ? 'true' : undefined}
                  onClick={() => id && !on && actions.selectPathway(id)}
                />
              );
            })}
          </div>
        )}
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
      {sheet === 'close' && closeId && tops.includes(closeId) && (
        <ClosePathwaySheet
          name={pathwayLabelFor(pathway, closeId)}
          onConfirm={() => {
            actions.removeBranch(closeId);
            setCloseId(null);
            setSheet(null);
          }}
          onClose={() => {
            setCloseId(null);
            setSheet(null);
          }}
        />
      )}
    </>
  );
}
