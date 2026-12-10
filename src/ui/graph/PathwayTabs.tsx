import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { activePathwayChildId, defaultPathwayLabel, ownPathwayCount, pathwayLabelFor, pathwayTopIds } from '../../graph/pathwayBranches';
import type { PathwayActions } from '../../hooks/useGraphState';
import type { Pathway } from '../../types/pathway';
import { PathwayHoverCard } from './PathwaysSummary';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

/** How long the pointer rests on a number before its details open, and how long they linger once it leaves (so it can reach the card). */
const OPEN_DELAY_MS = 120;
const CLOSE_DELAY_MS = 160;

interface Props {
  pathway: Pathway;
  actions: PathwayActions;
  workspace: 'student' | 'counsellor';
  /** Receives the empty slot drawn under the pathway on show; that pathway's My Student Life and Ask Counsellor buttons are
   * rendered into it (see PathwayActionsSlotContext.ts). */
  onActionsSlot: (element: HTMLElement | null) => void;
}

/**
 * The pathway bar (desktop): the word "Pathway", the "+" to add one, then every pathway as its own number (1 2 3), so the student
 * always sees how many there are. Resting the pointer on a number shows that pathway's details (route, length, fees, eligibility,
 * Share, Delete); clicking it shows that pathway. "+" offers to start clean or copy an existing one. (Mobile has its own header.)
 */
export function PathwayTabs({ pathway, actions, workspace, onActionsSlot }: Props) {
  const tops = pathwayTopIds(pathway);
  const active = activePathwayChildId(pathway);
  const [adding, setAdding] = useState(false);
  /** The pathway the student has asked to delete, awaiting their Yes/No. */
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const addRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!adding) return;
    // Any press outside the Add Pathway menu and its button closes it. Listened for as a pointerdown in the capture phase,
    // because the canvas cancels the mouse events of its own presses.
    const close = (e: PointerEvent) => {
      if (addRef.current && !addRef.current.contains(e.target as Node)) setAdding(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAdding(false);
    };
    document.addEventListener('pointerdown', close, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', close, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [adding]);

  if (tops.length === 0) return null;

  const label = (id: string) => pathwayLabelFor(pathway, id);
  // Every pathway is its own number. A new one shows as the next number straight away; it only becomes a saved pathway once its
  // first step is chosen, and choosing another pathway (or deleting it here) drops it.
  const numbers: { id: string | null; name: string; isNew: boolean }[] = [
    ...tops.map((id) => ({ id, name: label(id), isNew: false })),
    ...(active === null ? [{ id: null, name: defaultPathwayLabel(ownPathwayCount(pathway) + 1), isNew: true }] : []),
  ];
  const cancelNew = () => {
    const back = tops.at(-1);
    if (back) actions.selectPathway(back);
  };

  return (
    <div className="pathway-tabs" aria-label="Pathways">
      <div className="pathway-tabs__row">
        <span className="pathway-tabs__word">Your Pathways</span>
        <div className="pathway-tabs__menu-wrap" ref={addRef}>
          {/* Just "+", like mobile; its name is in the tooltip and as the title of the menu it opens. */}
          <button
            type="button"
            className="pathway-tabs__new pathway-tabs__new--icon"
            aria-haspopup="menu"
            aria-expanded={adding}
            aria-label="Add Pathway"
            title="Add Pathway"
            onClick={() => setAdding((open) => !open)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          {adding && (
            <div className="pathway-tabs__menu pathway-tabs__menu--add" role="menu" aria-label="Add Pathway">
              <div className="pathway-tabs__menu-title" aria-hidden="true">
                Add Pathway
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  actions.selectPathway(null);
                  setAdding(false);
                }}
              >
                Start clean
              </button>
              {tops.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    actions.copyPathway(id);
                    setAdding(false);
                  }}
                >
                  Copy {label(id)}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="pathway-tabs__nums" role="group" aria-label="Your pathways">
          {numbers.map((n, i) => (
            <PathwayNumber
              key={n.id ?? 'new'}
              position={i + 1}
              total={numbers.length}
              name={n.name}
              on={n.id === active}
              card={
                <PathwayHoverCard
                  pathway={pathway}
                  actions={actions}
                  workspace={workspace}
                  id={n.id}
                  name={n.name}
                  isNew={n.isNew}
                  canDelete={n.isNew ? tops.length > 0 : true}
                  onDelete={() => (n.id ? setConfirmDeleteId(n.id) : cancelNew())}
                />
              }
              onSelect={() => n.id && actions.selectPathway(n.id)}
            />
          ))}
        </div>
      </div>
      {/* This pathway's Ask Counsellor and Discover More buttons are drawn here, indented under its row. */}
      {active !== null && <div className="pathway-tabs__sub" ref={onActionsSlot} />}
      {confirmDeleteId &&
        createPortal(
          <div className="modal-overlay" onClick={() => setConfirmDeleteId(null)} {...WALL_GARDEN_EXEMPT_PROPS}>
            <div className="modal-surface pathway-delete-confirm" role="alertdialog" aria-label="Delete pathway" onClick={(e) => e.stopPropagation()}>
              <p className="pathway-delete-confirm__text">Delete {label(confirmDeleteId)}: Are you sure?</p>
              <div className="pathway-delete-confirm__actions">
                <button
                  type="button"
                  className="pathway-delete-confirm__yes"
                  onClick={() => {
                    actions.removeBranch(confirmDeleteId);
                    setConfirmDeleteId(null);
                  }}
                >
                  Yes
                </button>
                <button type="button" className="pathway-delete-confirm__no" autoFocus onClick={() => setConfirmDeleteId(null)}>
                  No
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/**
 * One pathway's number. The pointer (or keyboard focus) resting on it opens `card`, its details; the card stays open while the
 * pointer is on the number or on the card, so its Share and Delete can be reached. Clicking the number shows that pathway.
 */
function PathwayNumber({ position, total, name, on, card, onSelect }: { position: number; total: number; name: string; on: boolean; card: ReactNode; onSelect: () => void }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);
  const later = (show: boolean, ms: number) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(show), ms);
  };
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);
  return (
    <div
      className="pathway-tabs__num-wrap"
      onMouseEnter={() => later(true, OPEN_DELAY_MS)}
      onMouseLeave={() => later(false, CLOSE_DELAY_MS)}
      onFocus={() => later(true, 0)}
      onBlur={() => later(false, CLOSE_DELAY_MS)}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      <button
        type="button"
        className={`pathway-tabs__num${on ? ' pathway-tabs__num--on' : ''}`}
        aria-current={on ? 'true' : undefined}
        aria-label={`${name}, ${position} of ${total}${on ? ', showing' : ''}`}
        onClick={() => {
          onSelect();
          setOpen(false);
        }}
      >
        {position}
      </button>
      {open && card}
    </div>
  );
}
