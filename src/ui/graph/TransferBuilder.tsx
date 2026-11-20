import { useRef, useState } from 'react';
import type { TransferSpec } from '../../types/pathway';
import { useClickOutside } from '../../hooks/useClickOutside';
import { TransferForm } from './TransferForm';
import type { ForeignInstitutionGroup } from './TransferForm';

export type { ForeignInstitutionGroup } from './TransferForm';

interface TransferBuilderProps {
  /** The source (MY) institution's own full programme duration — decides which "home + abroad"
   * splits are offered (see transferSplitsFor). The specific target institution's own duration is a further, tighter bound applied
   * later in graph/phaseSplit.ts once it's picked. */
  sourceOfferingDurationMonths: number;
  /** Institutions (Malaysian, UK, AU) offering this field's degree, grouped by country — see
   * graph/traversal.ts's foreignDegreeInstitutionsFor. Renders nothing when every group is empty. */
  foreignGroups: ForeignInstitutionGroup[];
  onBuild: (transfer: TransferSpec) => void;
}

/**
 * A speculative, student-built mid-programme transfer — "explore any combination, whether or
 * not it's doable" (unlike the rest of the graph, which only ever offers structurally real
 * edges). Lives in the same node-card/"add next step" flow as everything else, not a separate
 * modal. Not eligibility-gated (see graph/summary.ts's nearestRealAncestor and
 * eligibility/engine.ts — a synthetic id simply never matches a registered rule); the resulting
 * card is clearly marked unverified instead (see graph/syntheticTransfers.ts's
 * GraphNode.transferMeta, rendered in NodeCard.tsx). The form itself is TransferForm.tsx.
 */
export function TransferBuilder({ sourceOfferingDurationMonths, foreignGroups, onBuild }: TransferBuilderProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const closePanel = () => setOpen(false);

  useClickOutside(containerRef, open, closePanel);

  if (foreignGroups.every((group) => group.institutions.length === 0)) return null;

  return (
    <div className="transfer-builder" ref={containerRef}>
      <button type="button" className="transfer-builder__trigger" onClick={() => (open ? closePanel() : setOpen(true))}>
        + Build a transfer
      </button>
      {open && (
        <div className="transfer-builder__panel">
          <p className="transfer-builder__hint">
            Explore transferring partway through this degree to another university — in Malaysia, the UK or Australia. This is just a "what if" — check with a
            counsellor before relying on it.
          </p>
          <TransferForm
            sourceOfferingDurationMonths={sourceOfferingDurationMonths}
            foreignGroups={foreignGroups}
            submitLabel="Add transfer"
            onSubmit={(transfer) => {
              onBuild(transfer);
              closePanel();
            }}
            onCancel={closePanel}
          />
        </div>
      )}
    </div>
  );
}
