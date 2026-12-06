import { useState } from 'react';
import { useSavedPathways } from '../../hooks/useSavedPathways';
import { PathwayDeleteButton, PathwayFacts } from '../graph/PathwaysSummary';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';
import { SampleBadgeForSnapshot } from './SampleResultsNote';
import { DiscoverTitleIcon } from '../graph/DiscoverTitleIcon';
import { requestDeletePathway } from '../../graph/deletePathwayEvent';

interface SavedPathwaysLibraryProps {
  onCompare: (ids: string[]) => void;
  onClose: () => void;
}

const WORKSPACE_LABEL: Record<'student' | 'counsellor', string> = {
  student: 'Student',
  counsellor: 'Counsellor',
};

export function SavedPathwaysLibrary({ onCompare, onClose }: SavedPathwaysLibraryProps) {
  const { snapshots, removeSnapshot, moveSnapshot, selectedIds, toggleSelected } = useSavedPathways();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  /** The entry whose 🗑 was pressed, waiting for the student's yes: deleting a pathway here deletes it from the canvas too. */
  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-surface" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title discover-title">
            <DiscoverTitleIcon kind="compare" />
            Compare Your Pathways
          </span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body">
          <h3 className="saved-pathways-library__heading">
            <span className="saved-pathways-library__heading-icon" aria-hidden="true">
              📋
            </span>
            Your Pathways ({snapshots.length})
          </h3>
          {snapshots.length === 0 ? (
            <p className="saved-pathways-library__empty">No pathways yet. Every pathway you build appears here automatically, ready to compare.</p>
          ) : (
            <div className="saved-pathways-library__list">
              {snapshots.map((s) => (
                <div
                  key={s.id}
                  className={`saved-pathways-library__row${draggedId === s.id ? ' saved-pathways-library__row--dragging' : ''}`}
                  onClick={() => toggleSelected(s.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    if (draggedId && draggedId !== s.id) moveSnapshot(draggedId, s.id);
                  }}
                  onDrop={(e) => e.preventDefault()}
                >
                  <span
                    className="saved-pathways-library__drag-handle"
                    draggable
                    onClick={(e) => e.stopPropagation()}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move';
                      setDraggedId(s.id);
                    }}
                    onDragEnd={() => setDraggedId(null)}
                    title="Drag to reorder"
                    aria-label={`Drag to reorder ${s.name}`}
                  >
                    ⋮⋮
                  </span>
                  <input
                    type="checkbox"
                    className="saved-pathways-library__check"
                    checked={selectedIds.includes(s.id)}
                    onChange={() => toggleSelected(s.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div className="saved-pathways-library__row-main">
                    <div className="saved-pathways-library__row-top">
                      <span className="saved-pathways-library__row-name">{s.name}</span>
                      {s.preferenceRank !== null && (
                        <span
                          className="saved-pathways-library__rank-badge"
                          title="Your preference rank, set in Compare Pathways — edit it there, not here."
                        >
                          ⭐ #{s.preferenceRank}
                        </span>
                      )}
                      <span className={`saved-pathways-library__badge saved-pathways-library__badge--${s.workspace}`}>
                        {WORKSPACE_LABEL[s.workspace]}
                      </span>
                      <SampleBadgeForSnapshot snapshot={s} />
                    </div>
                    {/* The route and totals exactly as the "Your pathways" dropdown shows them: a crest per stage, programme and university. */}
                    <PathwayFacts snap={s} />
                    <span className="saved-pathways-library__row-date">
                      {s.source ? 'Updates automatically as you change this pathway' : `Added ${new Date(s.savedAt).toLocaleDateString()}`}
                    </span>
                  </div>
                  {confirmId === s.id ? (
                    <span className="saved-pathways-library__confirm" onClick={(e) => e.stopPropagation()}>
                      <span className="saved-pathways-library__confirm-text">{s.source ? 'Delete this pathway from your canvas too?' : 'Remove this entry?'}</span>
                      <button
                        type="button"
                        className="saved-pathways-library__confirm-yes"
                        onClick={() => {
                          setConfirmId(null);
                          // A pathway on the canvas is deleted there (its Compare entry goes with it); an older entry with no pathway is simply removed.
                          if (s.source) requestDeletePathway({ pathwayTopId: s.source.pathwayTopId, workspace: s.workspace });
                          else removeSnapshot(s.id);
                        }}
                      >
                        Yes
                      </button>
                      <button type="button" className="saved-pathways-library__confirm-no" autoFocus onClick={() => setConfirmId(null)}>
                        No
                      </button>
                    </span>
                  ) : (
                    <div className="pw-card__actions" onClick={(e) => e.stopPropagation()}>
                      <PathwayDeleteButton
                        name={s.name}
                        title={s.source ? 'Delete this pathway' : 'Remove this entry'}
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmId(s.id);
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        {snapshots.length > 0 && (
          <div className="saved-pathways-library__footer">
            <button
              type="button"
              className="saved-pathways-library__compare"
              disabled={selectedIds.length === 0}
              onClick={() => onCompare(selectedIds)}
            >
              Compare Selected ({selectedIds.length})
            </button>
          </div>
        )}
      <ModalDoneFooter onClose={onClose} />
</div>
    </div>
  );
}
