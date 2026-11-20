import type { GraphIndex } from '../../graph/traversal';
import type { PathwayActions } from '../../hooks/useGraphState';
import type { GraphNode } from '../../types/graph';
import type { PathwayTreeNode } from '../../types/pathway';
import { TransferBuilder } from './TransferBuilder';
import { transferOptionsFor } from './transferOptions';

/**
 * "+ Build a transfer" under the end of a pathway: the student-built mid-programme transfer (see TransferBuilder.tsx). Shared by
 * the desktop canvas and the mobile journey. Renders nothing where a transfer does not apply, a disabled trigger until a
 * university is chosen, and the real builder once one is.
 */
export function TransferBuilderSlot({ treeNode, graphNode, index, actions }: { treeNode: PathwayTreeNode; graphNode: GraphNode; index: GraphIndex; actions: PathwayActions }) {
  const { applicable: transferApplicable, foreignGroups, hasForeignOptions, offeringDurationMonths, canBuild: canBuildTransfer } = transferOptionsFor(treeNode, graphNode, index);

  if (canBuildTransfer && offeringDurationMonths !== undefined) {
    return (
      <TransferBuilder
        sourceOfferingDurationMonths={offeringDurationMonths}
        foreignGroups={foreignGroups}
        onBuild={(transfer) => actions.addTransfer(treeNode.id, transfer)}
      />
    );
  }
  if (!transferApplicable || !hasForeignOptions) return null;
  return (
    <div className="transfer-builder">
      <button type="button" className="transfer-builder__trigger transfer-builder__trigger--disabled" disabled>
        + Build a transfer
      </button>
      <p className="transfer-builder__disabled-note">Choose a university first</p>
    </div>
  );
}
