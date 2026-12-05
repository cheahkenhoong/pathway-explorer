import { useSavedPathways } from '../../hooks/useSavedPathways';

/** "Compare" under Ask Counsellor: opens the list of every pathway, where the ones to compare are ticked and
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
        Compare
        {/* How many pathways there are to compare: a red corner bubble, as on the mobile icon (only once there is one). */}
        {snapshots.length > 0 && (
          <span className="trigger-count" aria-label={`${snapshots.length} ${snapshots.length === 1 ? 'pathway' : 'pathways'} to compare`}>
            {snapshots.length}
          </span>
        )}
      </button>
    </div>
  );
}
