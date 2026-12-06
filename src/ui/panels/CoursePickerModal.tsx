import { useState } from 'react';
import type { CourseLevel, CourseSlot } from '../../graph/courses';
import { buildCourseId, coursesFor } from '../../graph/courses';
import { formatExactCost, formatExactDuration, formatMYR } from '../../utils/format';
import type { TwinningOption } from '../../graph/twinningArrangements';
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
  /** Twinning options for this Malaysian university and field (study part here, finish at a UK/Australian partner), shown under the courses. */
  twinning?: {
    options: TwinningOption[];
    /** The option the card already has (its transfer), if any. */
    selectedKey: string | null;
    /** Why a twinning option cannot be added right now (for example the degree already has a next stage). */
    blockedReason?: string;
    onSelect: (option: TwinningOption) => void;
    onClear: () => void;
  };
}

const COUNTRY_FLAG = { UK: '🇬🇧', AU: '🇦🇺' } as const;
const COUNTRY_NAME = { UK: 'the UK', AU: 'Australia' } as const;
const TWINNING_SHOWN = 6;
const yrs = (n: number) => `${n} ${n === 1 ? 'yr' : 'yrs'}`;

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
  twinning,
}: CoursePickerModalProps) {
  const [expandedSlot, setExpandedSlot] = useState<CourseSlot | null>(null);
  const [splitFilter, setSplitFilter] = useState<string | null>(null);
  const [showAllTwinning, setShowAllTwinning] = useState(false);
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
          <button type="button" className="entry-point-selector__back course-picker__back" onClick={onClose}>
            ← Back
          </button>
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
          {twinning && twinning.options.length > 0 && (() => {
            const labels = [...new Set(twinning.options.map((o) => o.label))];
            const shownOptions = twinning.options.filter((o) => splitFilter === null || o.label === splitFilter);
            const selectedIndex = shownOptions.findIndex((o) => o.key === twinning.selectedKey);
            const expandAll = showAllTwinning || selectedIndex >= TWINNING_SHOWN;
            const visible = expandAll ? shownOptions : shownOptions.slice(0, TWINNING_SHOWN);
            return (
              <section className="twinning" aria-label="Twinning options">
                <h3 className="twinning__title">
                  🎓 Twinning options <span className="twinning__count">{twinning.options.length}</span>
                </h3>
                <p className="twinning__hint">
                  Study the first years at {institutionName}, then finish your degree at a partner in the UK or Australia. Illustrative partnerships: confirm with the university.
                </p>
                {twinning.blockedReason && <p className="twinning__blocked">{twinning.blockedReason}</p>}
                {labels.length > 1 && (
                  <div className="twinning__filters" role="group" aria-label="Years here + years abroad">
                    <button type="button" className={`twinning__chip${splitFilter === null ? ' twinning__chip--on' : ''}`} aria-pressed={splitFilter === null} onClick={() => setSplitFilter(null)}>
                      All
                    </button>
                    {labels.map((label) => (
                      <button key={label} type="button" className={`twinning__chip${splitFilter === label ? ' twinning__chip--on' : ''}`} aria-pressed={splitFilter === label} onClick={() => setSplitFilter(splitFilter === label ? null : label)}>
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                <ul className="twinning__list">
                  {visible.map((o) => {
                    const selected = o.key === twinning.selectedKey;
                    return (
                      <li key={o.key} className={`twinning__row${selected ? ' twinning__row--on' : ''}`}>
                        <span className="twinning__flag" aria-hidden="true">
                          {COUNTRY_FLAG[o.targetCountry]}
                        </span>
                        <span className="twinning__main">
                          <span className="twinning__name">
                            {o.targetName} <span className="twinning__split">{o.label}</span>
                          </span>
                          <span className="twinning__sub">
                            {yrs(o.localYears)} here + {yrs(o.yearsAbroad)} in {COUNTRY_NAME[o.targetCountry]} · about {formatMYR(o.totalMYR)} in all
                          </span>
                        </span>
                        {selected ? (
                          <button type="button" className="twinning__select twinning__select--remove" onClick={twinning.onClear}>
                            ✓ Chosen · Remove
                          </button>
                        ) : (
                          <button type="button" className="twinning__select" disabled={Boolean(twinning.blockedReason)} onClick={() => twinning.onSelect(o)}>
                            Select
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {shownOptions.length > TWINNING_SHOWN && !expandAll && (
                  <button type="button" className="recommend-link twinning__more" onClick={() => setShowAllTwinning(true)}>
                    Show all {shownOptions.length} twinning options
                  </button>
                )}
              </section>
            );
          })()}
        </div>
      <ModalDoneFooter onClose={onClose} />
</div>
    </div>
  );
}
