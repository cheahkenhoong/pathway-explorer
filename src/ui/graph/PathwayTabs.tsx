import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { activePathwayChildId, defaultPathwayLabel, ownPathwayCount, pathwayLabelFor, pathwayTopIds } from '../../graph/pathwayBranches';
import type { PathwayActions } from '../../hooks/useGraphState';
import type { Pathway } from '../../types/pathway';
import { PathwaysSummary } from './PathwaysSummary';
import { pressedInsideCardPopup } from './cardPopupPress';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

interface Props {
  pathway: Pathway;
  actions: PathwayActions;
  workspace: 'student' | 'counsellor';
  /** Receives the empty slot drawn under the pathway on show; that pathway's My Student Life and Ask Counsellor buttons are
   * rendered into it (see PathwayActionsSlotContext.ts). */
  onActionsSlot: (element: HTMLElement | null) => void;
}

/**
 * The pathway bar. Only ONE pathway button is shown at a time, the one on show, with a "1/3" corner bubble once there are several.
 * Clicking it drops down "Your pathways" (PathwaysSummary): a card per pathway with its route and totals, to switch to, save,
 * share or delete. "+ Add Pathway" offers to start clean or copy an existing one.
 */
export function PathwayTabs({ pathway, actions, workspace, onActionsSlot }: Props) {
  const tops = pathwayTopIds(pathway);
  const active = activePathwayChildId(pathway);
  const [menu, setMenu] = useState<'switch' | 'new' | null>(null);
  /** The pathway the student has asked to delete, awaiting their Yes/No. */
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  /** The open menu together with the button that opens it (the pathway summary or the Add Pathway menu). */
  const switchRef = useRef<HTMLDivElement | null>(null);
  const addRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menu) return;
    // Any press outside the open menu and its own button closes it (the rest of the toolbar and the canvas included). Listened for
    // as a pointerdown in the capture phase, because the canvas cancels the mouse events of its own presses.
    const close = (e: PointerEvent) => {
      const box = menu === 'switch' ? switchRef.current : addRef.current;
      // A press inside the save box a pathway card opened keeps the summary open behind it.
      if (box && !box.contains(e.target as Node) && !pressedInsideCardPopup(e.target)) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(null);
    };
    document.addEventListener('pointerdown', close, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', close, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  if (tops.length === 0) return null;

  const label = (id: string) => pathwayLabelFor(pathway, id);

  const askDelete = (id: string) => {
    setMenu(null);
    setConfirmDeleteId(id);
  };
  const select = (id: string) => {
    actions.selectPathway(id);
    setMenu(null);
  };
  // The pathway button drops down a summary of every pathway, each with its own Save, Share and Delete.
  const summary = (
    <div className="pathway-tabs__summary">
      <PathwaysSummary
        pathway={pathway}
        actions={actions}
        workspace={workspace}
        activeId={active}
        pendingName={defaultPathwayLabel(ownPathwayCount(pathway) + 1)}
        onSelect={select}
        onDelete={askDelete}
        onCancelNew={() => {
          setMenu(null);
          const back = tops.at(-1);
          if (back) actions.selectPathway(back);
        }}
      />
    </div>
  );

  return (
    <div className="pathway-tabs" ref={rootRef} aria-label="Pathways">
      {active !== null && (
        <>
          <div className="pathway-tabs__row">
            <div className="pathway-tabs__switch" ref={switchRef}>
              <div className="pathway-tabs__tab pathway-tabs__tab--active">
                <PathwayButton name={label(active)} position={tops.indexOf(active) + 1} total={tops.length} open={menu === 'switch'} onToggle={() => setMenu(menu === 'switch' ? null : 'switch')} />
              </div>
              {menu === 'switch' && summary}
            </div>
          </div>
          {/* This pathway's Ask Counsellor and Discover More buttons are drawn here, indented under its button. */}
          <div className="pathway-tabs__sub" ref={onActionsSlot} />
        </>
      )}

      {active === null && (
        // A new pathway shows as the next numbered button straight away; it only becomes a saved pathway once its
        // first step is chosen, and choosing another pathway (or Cancel in the summary) drops it.
        <div className="pathway-tabs__switch" ref={switchRef}>
          <div className="pathway-tabs__tab pathway-tabs__tab--active">
            <PathwayButton
              name={defaultPathwayLabel(ownPathwayCount(pathway) + 1)}
              position={tops.length + 1}
              total={tops.length + 1}
              open={menu === 'switch'}
              onToggle={() => setMenu(menu === 'switch' ? null : 'switch')}
            />
          </div>
          {menu === 'switch' && summary}
        </div>
      )}

      <div className="pathway-tabs__menu-wrap" ref={addRef}>
        {/* Just "+", like mobile; its name is in the tooltip and as the title of the menu it opens. */}
        <button
          type="button"
          className="pathway-tabs__new pathway-tabs__new--icon"
          aria-haspopup="menu"
          aria-expanded={menu === 'new'}
          aria-label="Add Pathway"
          title="Add Pathway"
          onClick={() => setMenu(menu === 'new' ? null : 'new')}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        {menu === 'new' && (
          <div className="pathway-tabs__menu pathway-tabs__menu--add" role="menu" aria-label="Add Pathway">
            <div className="pathway-tabs__menu-title" aria-hidden="true">
              Add Pathway
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                actions.selectPathway(null);
                setMenu(null);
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
                  setMenu(null);
                }}
              >
                Copy {label(id)}
              </button>
            ))}
          </div>
        )}
      </div>
      {confirmDeleteId &&
        createPortal(
          <div className="modal-overlay" onClick={() => setConfirmDeleteId(null)} {...WALL_GARDEN_EXEMPT_PROPS}>
            <div className="modal-surface pathway-delete-confirm" role="alertdialog" aria-label="Delete pathway" onClick={(e) => e.stopPropagation()}>
              <p className="pathway-delete-confirm__text">
                Delete {label(confirmDeleteId)}: Are you sure?
              </p>
              <div className="pathway-delete-confirm__actions">
                <button type="button" className="pathway-delete-confirm__yes" onClick={() => {
                  actions.removeBranch(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}>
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

/** The pathway's name and a caret; it drops down the summary of every pathway. With more than one, a corner bubble says which one is
 * on show out of how many ("1/3"), as on mobile. */
function PathwayButton({ name, position, total, open, onToggle }: { name: string; position: number; total: number; open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="pathway-tabs__select"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={total > 1 ? `${name}, ${position} of ${total}. See all pathways` : `${name}. See pathway summary`}
      onClick={onToggle}
      title="See your pathways"
    >
      {name} <span className="pathway-tabs__caret" aria-hidden="true" />
      {total > 1 && (
        <span className="pathway-tabs__count" aria-hidden="true">
          {position}/{total}
        </span>
      )}
    </button>
  );
}
