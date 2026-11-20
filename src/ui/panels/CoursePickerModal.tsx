import { useState } from 'react';
import type { CourseLevel, CourseSlot } from '../../graph/courses';
import { buildCourseId, coursesFor } from '../../graph/courses';
import { formatExactCost, formatExactDuration } from '../../utils/format';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';

const LEVEL_LABEL: Record<CourseLevel, string> = { degree: "Bachelor's", master: "Master's" };

interface CoursePickerModalProps {
  graphNodeId: string;
  fieldId: string;
  fieldDisplayName: string;
  level: CourseLevel;
  institutionGraphNodeId: string;
  institutionName: string;
  /** Same figure across every row for this mock catalog — per explicit user direction ("make the
   * programme options same"), reused as-is from the institution's own existing offering, not new
   * per-course fee data. Null when the institution has no fixed offering figures (falls back to
   * "Varies"). */
  offering: { durationMonths: number; costMYR: number } | null;
  offeringCourseName: string | null;
  onSelect: (courseId: string) => void;
  onClose: () => void;
}

/**
 * Shared by both "Choose by Field of Study" (DetailPanel's institution row) and "Choose by
 * University" (AddNextStepMenu's bubble list) flows — lists this institution's mock course
 * catalog for one field+level (see graph/courses.ts), each row expandable to reveal duration,
 * fees, entry requirements, and a short intro, with a separate Select button that finalizes.
 */
export function CoursePickerModal({
  graphNodeId,
  fieldId,
  fieldDisplayName,
  level,
  institutionGraphNodeId,
  institutionName,
  offering,
  offeringCourseName,
  onSelect,
  onClose,
}: CoursePickerModalProps) {
  const [expandedSlot, setExpandedSlot] = useState<CourseSlot | null>(null);
  const courses = coursesFor({ fieldId, fieldDisplayName, level, institutionGraphNodeId, institutionName, offeringCourseName });
  const offeringSummary = offering ? `${formatExactDuration(offering.durationMonths)} · ${formatExactCost(offering.costMYR)}` : 'Varies';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-surface course-picker-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title">Choose Course</span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body">
          <p className="detail-panel__hint">
            {institutionName} — {fieldDisplayName} ({LEVEL_LABEL[level]}). Click a course to see details, or hit Select to add it
            to your pathway.
          </p>
          <ul className="course-picker">
            {courses.map((course) => {
              const expanded = expandedSlot === course.slot;
              return (
                <li key={String(course.slot)} className="course-picker__item">
                  <div className="course-picker__row">
                    <button
                      type="button"
                      className="course-picker__name"
                      onClick={() => setExpandedSlot(expanded ? null : course.slot)}
                      aria-expanded={expanded}
                    >
                      {course.name}
                      <span
                        className={`course-picker__disclosure${expanded ? ' course-picker__disclosure--open' : ''}`}
                        aria-hidden="true"
                      >
                        ▾
                      </span>
                    </button>
                    <span className="course-picker__meta">{offeringSummary}</span>
                    <button
                      type="button"
                      className="course-picker__select"
                      onClick={() => onSelect(buildCourseId(graphNodeId, institutionGraphNodeId, course.slot))}
                    >
                      Select
                    </button>
                  </div>
                  {expanded && (
                    <div className="course-picker__details">
                      <p className="course-picker__intro">{course.intro}</p>
                      <p>
                        <strong>Duration:</strong> {offeringSummary === 'Varies' ? 'Varies' : formatExactDuration(offering!.durationMonths)}
                      </p>
                      <p>
                        <strong>Total fees:</strong> {offeringSummary === 'Varies' ? 'Varies' : formatExactCost(offering!.costMYR)}
                      </p>
                      <p>
                        <strong>Entry requirements:</strong> {course.entryRequirements}
                      </p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      <ModalDoneFooter onClose={onClose} />
</div>
    </div>
  );
}
