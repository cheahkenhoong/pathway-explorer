import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { activePathwayChildId, defaultPathwayLabel, ownPathwayCount, pathwayLabelFor, pathwayTopIds } from '../../graph/pathwayBranches';
import type { PathwayActions } from '../../hooks/useGraphState';
import type { Pathway } from '../../types/pathway';
import { PathwaySaveControl } from './PathwaySaveControl';
import { ShareMenu } from '../layout/ShareMenu';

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
 * The pathway list under the starting qualification. Only ONE pathway button is shown at a time, the one on show (it can be
 * deleted; its name is fixed). With more than one pathway, its name is followed by how many there are, "Pathway 1 (2)", and
 * clicking it opens a dropdown of every pathway to switch to. "+ Add Pathway" offers to start clean or copy an existing one.
 */
export function PathwayTabs({ pathway, actions, workspace, onActionsSlot }: Props) {
  const tops = pathwayTopIds(pathway);
  const active = activePathwayChildId(pathway);
  const [menu, setMenu] = useState<'switch' | 'new' | null>(null);
  /** The pathway the student has asked to delete, awaiting their Yes/No. */
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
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

  return (
    <div className="pathway-tabs" ref={rootRef} aria-label="Pathways">
      {active !== null && (
        <>
          {/* The save and share icons sit just outside the button, to its right, so they read as their own things to click. */}
          <div className="pathway-tabs__row">
            <div className="pathway-tabs__switch">
              <div className="pathway-tabs__tab pathway-tabs__tab--active">
                <PathwayButton name={label(active)} total={tops.length} open={menu === 'switch'} onToggle={() => setMenu(menu === 'switch' ? null : 'switch')} />
                <span className="pathway-tabs__fill" aria-hidden="true" />
                <button type="button" className="pathway-tabs__delete" title="Delete this pathway" aria-label={`Delete ${label(active)}`} onClick={() => askDelete(active)}>
                  ✕
                </button>
              </div>
              {menu === 'switch' && <SwitchMenu ids={tops} activeId={active} label={label} onSelect={select} onDelete={askDelete} />}
            </div>
            <PathwaySaveControl pathway={pathway} actions={actions} pathwayTopId={active} workspace={workspace} />
            <ShareMenu variant="inline" className="share-menu--pathway" shareLabel="pathway" triggerTitle="Share this pathway" />
          </div>
          {/* This pathway's Ask Counsellor and Discover More buttons are drawn here, indented under its button. */}
          <div className="pathway-tabs__sub" ref={onActionsSlot} />
        </>
      )}

      {active === null && (
        // A new pathway shows as the next numbered button straight away; it only becomes a saved pathway once its
        // first step is chosen, and choosing another pathway or the ✕ drops it.
        <div className="pathway-tabs__switch">
          <div className="pathway-tabs__tab pathway-tabs__tab--active">
            <PathwayButton
              name={defaultPathwayLabel(ownPathwayCount(pathway) + 1)}
              total={tops.length + 1}
              open={menu === 'switch'}
              onToggle={() => setMenu(menu === 'switch' ? null : 'switch')}
            />
            <span className="pathway-tabs__fill" aria-hidden="true" />
            <button type="button" className="pathway-tabs__delete" title="Cancel this new pathway" aria-label="Cancel this new pathway" onClick={() => actions.selectPathway(tops[tops.length - 1])}>
              ✕
            </button>
          </div>
          {menu === 'switch' && <SwitchMenu ids={tops} activeId={null} label={label} onSelect={select} onDelete={askDelete} />}
        </div>
      )}

      <div className="pathway-tabs__menu-wrap">
        <button type="button" className="pathway-tabs__new" aria-expanded={menu === 'new'} onClick={() => setMenu(menu === 'new' ? null : 'new')}>
          + Add Pathway
        </button>
        {menu === 'new' && (
          <div className="pathway-tabs__menu" role="menu">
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

/** The pathway's name, followed by how many pathways there are once there is more than one: "Pathway 1 (2) ▾". With more than one it opens the switch menu. */
function PathwayButton({ name, total, open, onToggle }: { name: string; total: number; open: boolean; onToggle: () => void }) {
  const several = total > 1;
  return (
    <button
      type="button"
      className="pathway-tabs__select"
      aria-haspopup={several ? 'menu' : undefined}
      aria-expanded={several ? open : undefined}
      onClick={several ? onToggle : undefined}
      title={several ? 'Switch pathway' : undefined}
    >
      {name}
      {several && (
        <>
          {' '}
          ({total}) <span className="pathway-tabs__caret" aria-hidden="true" />
        </>
      )}
    </button>
  );
}

/** Every pathway, to switch to; the one on show is marked. Each other pathway can also be deleted from here. */
function SwitchMenu({ ids, activeId, label, onSelect, onDelete }: { ids: string[]; activeId: string | null; label: (id: string) => string; onSelect: (id: string) => void; onDelete: (id: string) => void }) {
  return (
    <div className="pathway-tabs__menu" role="menu">
      {ids.map((id) => (
        <div key={id} className="pathway-tabs__menu-row">
          <button type="button" role="menuitem" className={id === activeId ? 'pathway-tabs__menu-item--active' : undefined} aria-current={id === activeId ? 'true' : undefined} onClick={() => onSelect(id)}>
            {id === activeId ? '✓ ' : ''}
            {label(id)}
          </button>
          {id !== activeId && (
            <button type="button" className="pathway-tabs__menu-delete" title="Delete this pathway" aria-label={`Delete ${label(id)}`} onClick={() => onDelete(id)}>
              ✕
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
