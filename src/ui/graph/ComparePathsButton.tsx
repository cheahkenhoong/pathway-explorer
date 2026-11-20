import { useSavedPathways } from '../../hooks/useSavedPathways';

/** "Save & Compare" under Ask Counsellor: opens the saved pathways list, where the pathways to compare are ticked and
 * "Compare Selected" lays them side by side. */
export function ComparePathsButton() {
  const { snapshots, setLibraryOpen } = useSavedPathways();
  return (
    <div className="compare-paths-trigger">
      <button type="button" className="compare-paths-trigger__button" onClick={() => setLibraryOpen(true)}>
        <span className="trigger-badge trigger-badge--blue" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="trigger-badge__icon">
            <path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4" />
          </svg>
        </span>
        Save &amp; Compare ({snapshots.length})
      </button>
    </div>
  );
}
