interface StartHereCardProps {
  onClick: () => void;
}

/**
 * The landing screen's "Start Here" button, shown while the pathway's root has no real qualification chosen yet
 * (graphNodeId === UNSET_ROOT_GRAPH_NODE_ID, see graph/store.ts): a student on a laptop, with "Start Here" written on the laptop's lid.
 * The whole picture is the button. Clicking it opens StartingPointModal.
 */
export function StartHereCard({ onClick }: StartHereCardProps) {
  return (
    <button type="button" className="start-hero" onClick={onClick} aria-label="Start Here: choose where you're starting from">
      <img className="start-hero__art" src={`${import.meta.env.BASE_URL}promo/start-here-student.webp`} alt="" width={916} height={887} draggable={false} />
      {/* Positioned over the laptop's lid in the picture (see .start-hero__lid). */}
      <span className="start-hero__lid">
        <span className="start-hero__cta">Start Here</span>
        <span className="start-hero__hint">Choose where you're starting from</span>
      </span>
    </button>
  );
}
