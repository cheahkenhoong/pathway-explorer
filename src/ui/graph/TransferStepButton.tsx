import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { GraphIndex } from '../../graph/traversal';
import type { PathwayActions } from '../../hooks/useGraphState';
import type { Pathway, PathwayTreeNode } from '../../types/pathway';
import { TransferForm } from './TransferForm';
import { transferOptionsFor } from './transferOptions';

/**
 * "2. Choose Uni & Course" on a card made with "+ Build a transfer". The card has no university list of its own (the university
 * is the one the transfer moves to), so this step is where that is changed: it opens the same form the transfer was built with,
 * filled in with the current choice. Drawn like the other step buttons (same trigger classes and N/M badge) so the mobile step
 * rows read it the same way. Official twinning transfers are set by the university, so they get no button.
 */
export function TransferStepButton({
  treeNode,
  pathway,
  index,
  actions,
}: {
  treeNode: PathwayTreeNode;
  pathway: Pathway;
  index: GraphIndex;
  actions: PathwayActions;
}) {
  const [open, setOpen] = useState(false);
  const transfer = treeNode.transfer;
  const parent = treeNode.parentId ? pathway.nodes[treeNode.parentId] : undefined;
  const parentGraphNode = parent ? index.graph.nodes[parent.graphNodeId] : undefined;
  if (!transfer || transfer.origin !== 'custom' || !parent || !parentGraphNode) return null;
  const { foreignGroups, offeringDurationMonths } = transferOptionsFor(parent, parentGraphNode, index);
  if (offeringDurationMonths === undefined) return null;

  const currentName = index.graph.nodes[transfer.targetInstitutionId]?.name ?? 'the new university';
  const close = () => setOpen(false);

  return (
    <div className="card-popup-button">
      <button type="button" className="card-popup-button__trigger card-popup-button__trigger--full" onClick={() => setOpen(true)}>
        <span>2. Choose Uni & Course</span>
        <span className="card-popup-button__status card-popup-button__status--full" aria-hidden="true">
          1/1
        </span>
      </button>
      {open &&
        createPortal(
          <div className="modal-overlay" onClick={close}>
            <div className="modal-surface" role="dialog" aria-label="Change your transfer" onClick={(e) => e.stopPropagation()}>
              <div className="modal-surface__header">
                <span className="modal-surface__title">2. Choose Uni & Course</span>
                <button type="button" className="modal-surface__close" onClick={close} aria-label="Close">
                  ✕
                </button>
              </div>
              <div className="modal-surface__body">
                <p className="transfer-builder__hint">
                  This stage is a transfer to <strong>{currentName}</strong>. Change the split or the university below. If you change the country, anything
                  after this stage is removed.
                </p>
                <TransferForm
                  sourceOfferingDurationMonths={offeringDurationMonths}
                  foreignGroups={foreignGroups}
                  initial={{ yearsAbroad: transfer.yearsAbroad, country: transfer.targetCountry, institutionId: transfer.targetInstitutionId }}
                  submitLabel="Save changes"
                  onSubmit={(next) => {
                    actions.updateTransfer(treeNode.id, next);
                    close();
                  }}
                  onCancel={close}
                />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
