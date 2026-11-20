interface StartHereCardProps {
  onClick: () => void;
}

/**
 * Placeholder root card shown in place of a normal NodeCard while the pathway's root has no real
 * qualification chosen yet (graphNodeId === UNSET_ROOT_GRAPH_NODE_ID, see graph/store.ts) — a
 * brand-new pathway starts here, not on SPM. There's no real GraphNode to hand NodeCard while
 * unset, so this is its own small component rather than a NodeCard variant. Styled to match
 * .node-card's shape (same width/border-radius) so the canvas doesn't jump once a real
 * qualification replaces it. Clicking it (in this state, or the real card once configured —
 * see GraphCanvas.tsx's root onSelect override) opens StartingPointModal.
 */
export function StartHereCard({ onClick }: StartHereCardProps) {
  return (
    <div className="start-here-card">
      <button type="button" className="start-here-card__button" onClick={onClick}>
        <span className="start-here-card__icon" aria-hidden="true">
          🚀
        </span>
        <span className="start-here-card__title">Start Here</span>
        <span className="start-here-card__hint">Choose where you're starting from</span>
      </button>
    </div>
  );
}
