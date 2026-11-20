import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Pathway } from '../../types/pathway';
import type { PathwayActions } from '../../hooks/useGraphState';
import { WALL_GARDEN_EXEMPT_ATTR, useWallGarden } from '../../hooks/useWallGarden';
import { useSavedPathways } from '../../hooks/useSavedPathways';
import { useLeveledResults } from '../../hooks/useEligibility';
import { chainFromTop, pathwayLabelFor } from '../../graph/pathwayBranches';
import { chainSaveGateSatisfied } from '../../graph/buildSavedPathwaySnapshot';
import { liveSnapshotFor } from '../../graph/savedPathwaySync';
import { ConfettiBurst } from '../effects/ConfettiBurst';

const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };
const SAVED_MESSAGE_MS = 1600;

type Dialog = 'closed' | 'ask' | 'blocked' | 'remove' | 'saved';

interface Props {
  pathway: Pathway;
  actions: PathwayActions;
  /** The top card of the pathway this icon belongs to. */
  pathwayTopId: string;
  workspace: 'student' | 'counsellor';
}

/**
 * The 💾 inside a pathway's button: asks "Save Your Pathway?" and, on Yes, adds the pathway to the saved list. A saved pathway
 * stays linked to this one, so it follows every later edit and goes when the pathway is deleted (see graph/savedPathwaySync.ts).
 * On an already-saved pathway the icon is filled and the same box offers to take it off the list.
 */
export function PathwaySaveControl({ pathway, actions, pathwayTopId, workspace }: Props) {
  const { snapshots, addSnapshot, removeSnapshot } = useSavedPathways();
  const { requireAccount } = useWallGarden();
  const { resultsByLevel, aggregateResultsByLevel } = useLeveledResults();
  const [dialog, setDialog] = useState<Dialog>('closed');

  const saved = snapshots.find((s) => s.workspace === workspace && s.source?.pathwayTopId === pathwayTopId);
  const chain = chainFromTop(pathway, pathwayTopId);
  const leaf = chain[chain.length - 1];
  const name = pathwayLabelFor(pathway, pathwayTopId);

  useEffect(() => {
    if (dialog !== 'saved') return;
    const timer = setTimeout(() => setDialog('closed'), SAVED_MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [dialog]);

  const open = () => {
    if (!requireAccount()) return;
    if (saved) setDialog('remove');
    else setDialog(leaf && chainSaveGateSatisfied(pathway, actions, leaf.id) ? 'ask' : 'blocked');
  };
  const close = () => setDialog('closed');

  const confirmSave = () => {
    const snapshot = liveSnapshotFor(pathway, actions.index, pathwayTopId, resultsByLevel, aggregateResultsByLevel, workspace);
    if (snapshot) addSnapshot(snapshot);
    setDialog('saved');
  };

  return (
    <>
      <button
        type="button"
        className={`pathway-tabs__save${saved ? ' pathway-tabs__save--saved' : ''}`}
        title={saved ? 'Saved — click to remove from your saved pathways' : 'Save this pathway'}
        aria-label={saved ? `${name} is saved` : `Save ${name}`}
        onClick={open}
      >
        💾
      </button>
      {dialog !== 'closed' &&
        createPortal(
          <div className="modal-overlay" onClick={close} {...WALL_GARDEN_EXEMPT_PROPS}>
            <div className="modal-surface pathway-delete-confirm pathway-save-confirm" role="alertdialog" aria-label="Save pathway" onClick={(e) => e.stopPropagation()}>
              {dialog === 'ask' && (
                <>
                  <p className="pathway-delete-confirm__text">Save Your Pathway?</p>
                  <div className="pathway-delete-confirm__actions">
                    <button type="button" className="pathway-delete-confirm__yes pathway-save-confirm__yes" onClick={confirmSave}>
                      Yes
                    </button>
                    <button type="button" className="pathway-delete-confirm__no" autoFocus onClick={close}>
                      No
                    </button>
                  </div>
                  <p className="pathway-save-confirm__note">
                    See your saved Pathway in
                    <br />
                    <strong className="pathway-save-confirm__link-name">Save &amp; Compare</strong>
                  </p>
                </>
              )}
              {dialog === 'blocked' && (
                <>
                  <p className="pathway-save-confirm__note">University must be selected for every step before this pathway can be saved.</p>
                  <div className="pathway-delete-confirm__actions">
                    <button type="button" className="pathway-delete-confirm__no" autoFocus onClick={close}>
                      OK
                    </button>
                  </div>
                </>
              )}
              {dialog === 'remove' && saved && (
                <>
                  <p className="pathway-delete-confirm__text">{name} is saved. Remove it from your saved pathways?</p>
                  <div className="pathway-delete-confirm__actions">
                    <button
                      type="button"
                      className="pathway-delete-confirm__yes"
                      onClick={() => {
                        removeSnapshot(saved.id);
                        close();
                      }}
                    >
                      Yes
                    </button>
                    <button type="button" className="pathway-delete-confirm__no" autoFocus onClick={close}>
                      No
                    </button>
                  </div>
                  <p className="pathway-save-confirm__note">A saved pathway updates automatically as you change it here.</p>
                </>
              )}
              {dialog === 'saved' && (
                <>
                  <ConfettiBurst />
                  <p className="pathway-delete-confirm__text">Pathway saved ✓</p>
                  <p className="pathway-save-confirm__note">
                    See your saved Pathway in
                    <br />
                    <strong className="pathway-save-confirm__link-name">Save &amp; Compare</strong>
                  </p>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
