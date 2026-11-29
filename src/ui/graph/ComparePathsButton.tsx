import { useSavedPathways } from '../../hooks/useSavedPathways';

/** "Save & Compare" under Ask Counsellor: opens the saved pathways list, where the pathways to compare are ticked and
 * "Compare Selected" lays them side by side. */
export function ComparePathsButton() {
  const { snapshots, setLibraryOpen } = useSavedPathways();
  return (
    <div className="compare-paths-trigger">
      <button type="button" className="compare-paths-trigger__button" onClick={() => setLibraryOpen(true)}>
        <span className="trigger-badge trigger-badge--blue" aria-hidden="true">
          {/* A small table, the same icon as the mobile tile. */}
          <svg viewBox="0 0 24 24" className="trigger-badge__icon">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M3 9.5h18M3 14.75h18M10 4v16" />
          </svg>
        </span>
        Save &amp; Compare
        {/* How many pathways are saved: a red corner bubble, as on the mobile icon (only once there is one). */}
        {snapshots.length > 0 && (
          <span className="trigger-count" aria-label={`${snapshots.length} saved`}>
            {snapshots.length}
          </span>
        )}
      </button>
    </div>
  );
}
