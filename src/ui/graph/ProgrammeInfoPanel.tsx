import { useRef, useState } from 'react';
import type { GraphNode, Country } from '../../types/graph';
import type { StepOption } from '../../graph/traversal';
import type { PathwayTreeNode } from '../../types/pathway';
import { formatExactCost } from '../../utils/format';
import { computeEffectiveOffering } from '../../graph/effectiveProperties';
import { resolveInstitutionInfo } from '../../graph/institutionInfo';
import { isCourseLevelGraphNodeId, resolveSelectedCourse } from '../../graph/courses';
import { fakeProgrammeDetails, fakeUniversityProfile } from '../../graph/programmeInfoContent';
import { escapeHtml, openMockPagePreview } from '../../graph/mockPagePreview';
import { fields } from '../../graph/pathwayData';
import { universityIdFromInstitutionNodeId } from '../../graph/reelPlacement';
import { CampusTour } from './CampusTour';
import { CampusGallery } from './CampusGallery';
import { UniLogo } from '../media/UniLogo';
import { ukFields } from '../../graph/ukPathwayData';
import { auFields } from '../../graph/auPathwayData';

/** Field id -> display name, per destination country — independent duplicate of
 * UniversitiesCoursesButton.tsx's/GraphCanvas.tsx's own FIELD_NAMES_BY_COUNTRY (see this
 * codebase's "independent literal copies over coupling" convention). */
const FIELD_NAMES_BY_COUNTRY: Record<Country, Record<string, string>> = {
  MY: Object.fromEntries(fields.map((f) => [f.id, f.name])),
  UK: Object.fromEntries(ukFields.map((f) => [f.id, f.name])),
  AU: Object.fromEntries(auFields.map((f) => [f.id, f.name])),
};

/** The University Overview's sub-headers, in page order — the contents list under the university's name links to each. */
const UNIVERSITY_SECTIONS = [
  { id: 'why', label: 'Why Students Choose It' },
  { id: 'gallery', label: 'Campus Gallery' },
  { id: 'tour', label: 'Campus Tour Videos' },
];

export interface ProgrammeInfoPanelProps {
  treeNode: PathwayTreeNode;
  graphNode: GraphNode;
  institutions: StepOption[];
  creditTransferMonths: number;
  /** The "Choose University & Course" prompt was clicked: the caller closes its pop-up and opens that card's picker. */
  onChooseUniAndCourse: () => void;
  /**
   * Set by a caller that shows its own University / Course tabs (the "Uni, Course, Life" pop-up): which one to show, and
   * this panel's own tab strip is hidden. Left out, the panel has its own tabs as before (the ℹ️ pop-ups).
   */
  tab?: 'programme' | 'university';
}

/**
 * The inside of a Programme & University Details pop-up for ONE card: the Course / University tabs and what they show,
 * from a bare "nothing chosen yet" prompt up to the full course and university detail. Shared by the ℹ️ icon above a card
 * (ProgrammeInfoButton.tsx) and by the Course Details button that gathers every card of a pathway (CourseDetailsButton.tsx).
 * Renders the tab strip and the scrolling body as siblings, to sit directly inside a .modal-surface.
 */
export function ProgrammeInfoPanel({ treeNode, graphNode, institutions, creditTransferMonths, onChooseUniAndCourse, tab }: ProgrammeInfoPanelProps) {
  const [ownTab, setActiveTab] = useState<'programme' | 'university'>('university');
  const activeTab = tab ?? ownTab;
  // The University Overview's sections, so the contents list under its heading can jump to them.
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  if (institutions.length === 0) return null;

  const selectedInstitutionId = treeNode.selectedInstitutionId;
  const customInstitutionName = treeNode.customInstitutionName;
  const selectedOption = institutions.find(({ node }) => node.id === selectedInstitutionId);
  const hasSelectedInstitution = selectedInstitutionId !== null || customInstitutionName !== null;
  const institutionDisplayName = selectedOption?.node.name ?? customInstitutionName ?? null;

  const fieldDisplayName = graphNode.field ? (FIELD_NAMES_BY_COUNTRY[graphNode.countryDestination][graphNode.field] ?? graphNode.name) : graphNode.name;
  const showCoursePicker = Boolean(selectedOption && graphNode.field && isCourseLevelGraphNodeId(graphNode.id));
  const selectedCourse =
    treeNode.selectedCourseId && selectedOption && graphNode.field
      ? resolveSelectedCourse(treeNode.selectedCourseId, {
          graphNodeId: graphNode.id,
          fieldId: graphNode.field,
          fieldDisplayName,
          institutionGraphNodeId: selectedOption.node.id,
          institutionName: selectedOption.node.name,
          offeringCourseName: selectedOption.edge.offeringCourseName ?? null,
        })
      : null;

  // Still waiting on a required choice — either no university at all, or (for a course-level
  // node only) a university without a specific course picked yet. Shows a description + CTA
  // instead of rich detail in either case.
  const awaitingChoice = !hasSelectedInstitution || (showCoursePicker && !selectedCourse);

  let institutionInfo = null;
  if (selectedOption) {
    institutionInfo = resolveInstitutionInfo(selectedOption, graphNode.countryDestination, graphNode.field, creditTransferMonths);
  }

  const selectedOffering =
    selectedOption?.edge.offeringDurationMonths !== undefined && selectedOption?.edge.offeringCostMYR !== undefined
      ? computeEffectiveOffering(selectedOption.edge.offeringDurationMonths, selectedOption.edge.offeringCostMYR, creditTransferMonths)
      : null;

  const richName = selectedCourse ? selectedCourse.name : graphNode.name;
  const richIntro =
    selectedCourse?.intro ??
    graphNode.description ??
    `${richName} at ${institutionDisplayName ?? 'this institution'} covers the standard ${fieldDisplayName} curriculum.`;
  const detailsSeed = treeNode.selectedCourseId ?? `${graphNode.id}:${selectedOption?.node.id ?? customInstitutionName ?? 'unknown'}`;
  const campusLabels = institutionInfo?.campuses.map((c) => `${c.city}, ${c.state}`) ?? [];
  const details =
    !awaitingChoice && hasSelectedInstitution
      ? fakeProgrammeDetails(detailsSeed, fieldDisplayName, campusLabels, selectedOffering?.costMYR ?? null)
      : null;

  const universityProfile =
    institutionDisplayName && selectedOption
      ? fakeUniversityProfile(selectedOption.node.id, institutionDisplayName, {
          qsRank: institutionInfo?.qsRank ?? null,
          isPublic: institutionInfo?.isPublic ?? false,
          isGo8: institutionInfo?.isGo8 ?? false,
          isRussellGroup: institutionInfo?.isRussellGroup ?? false,
          isResearchUniversity: institutionInfo?.isResearchUniversity ?? false,
        })
      : null;

  const openCoursePagePreview = () => {
    if (!details) return;
    openMockPagePreview({
      eyebrow: 'Course Profile',
      title: richName,
      subtitle: institutionDisplayName ? `${fieldDisplayName} at ${institutionDisplayName}` : fieldDisplayName,
      sections: [
        {
          heading: 'About this course',
          bodyHtml: `<p>${escapeHtml(richIntro)}</p>`,
        },
        {
          heading: 'Fees & key facts',
          bodyHtml: `<dl class="fact-grid">
            <div><dt>Gross tuition fee</dt><dd>${formatExactCost(details.grossFeeMYR)}</dd></div>
            <div><dt>Registration fee</dt><dd>${formatExactCost(details.registrationFeeMYR)}</dd></div>
            <div><dt>Ancillary fees</dt><dd>${formatExactCost(details.ancillaryFeeMYR)}</dd></div>
            <div><dt>Intake periods</dt><dd>${escapeHtml(details.intakePeriods)}</dd></div>
            <div><dt>Campus</dt><dd>${escapeHtml(details.campusLabel)}</dd></div>
          </dl>`,
        },
        {
          heading: 'Key modules',
          bodyHtml: `<ul>${details.modules.map((m) => `<li>${escapeHtml(m)}</li>`).join('')}</ul>`,
        },
      ],
    });
  };

  const openUniversityPagePreview = () => {
    if (!universityProfile || !institutionDisplayName) return;
    openMockPagePreview({
      eyebrow: 'University Profile',
      title: institutionDisplayName,
      subtitle: institutionInfo?.qsRankDisplay ? `QS World Ranking 2026: ${institutionInfo.qsRankDisplay}` : 'University Profile',
      sections: [
        { heading: 'About', bodyHtml: `<p>${escapeHtml(universityProfile.description)}</p>` },
        {
          heading: 'Why students choose it',
          bodyHtml: `<ul>${universityProfile.usps.map((u) => `<li>${escapeHtml(u)}</li>`).join('')}</ul>`,
        },
      ],
    });
  };

  return (
    <>
        {hasSelectedInstitution && !tab && (
          <div className="programme-info-modal__tabs">
            <button
              type="button"
              className={`programme-info-modal__tab${activeTab === 'university' ? ' programme-info-modal__tab--active' : ''}`}
              onClick={() => setActiveTab('university')}
            >
              <span aria-hidden="true">🏫</span> University Overview
            </button>
            <button
              type="button"
              className={`programme-info-modal__tab${activeTab === 'programme' ? ' programme-info-modal__tab--active' : ''}`}
              onClick={() => setActiveTab('programme')}
            >
              <span aria-hidden="true">📖</span> Course Overview
            </button>
          </div>
        )}

        <div className="modal-surface__body">
          {(!hasSelectedInstitution || activeTab === 'programme') && (
            <>
              <h3 className="programme-info-modal__heading">{richName}</h3>
              {awaitingChoice ? (
                <>
                  <p className="detail-panel__description">
                    {graphNode.description ?? `${fieldDisplayName} — ${graphNode.name} covers the standard curriculum for this field.`}
                  </p>
                  <p className="detail-panel__hint detail-panel__hint--callout">
                    {!hasSelectedInstitution
                      ? "Choose a university to see richer details about this programme's fees, intake, and modules."
                      : 'Choose a specific course to see richer details about its fees, intake, and modules.'}
                  </p>
                  <button type="button" className="programme-info-modal__cta" onClick={onChooseUniAndCourse}>
                    {!hasSelectedInstitution ? 'Choose University & Course →' : 'Choose a Course →'}
                  </button>
                </>
              ) : (
                details && (
                  <>
                    <p className="detail-panel__description">{richIntro}</p>
                    <dl className="programme-info-modal__facts">
                      <div>
                        <dt>Gross tuition fee</dt>
                        <dd>{formatExactCost(details.grossFeeMYR)}</dd>
                      </div>
                      <div>
                        <dt>Registration fee</dt>
                        <dd>{formatExactCost(details.registrationFeeMYR)}</dd>
                      </div>
                      <div>
                        <dt>Ancillary fees</dt>
                        <dd>{formatExactCost(details.ancillaryFeeMYR)}</dd>
                      </div>
                      <div>
                        <dt>Intake periods</dt>
                        <dd>{details.intakePeriods}</dd>
                      </div>
                      <div>
                        <dt>Campus</dt>
                        <dd>{details.campusLabel}</dd>
                      </div>
                    </dl>
                    <p className="programme-info-modal__section-title">Key modules</p>
                    <ul className="programme-info-modal__modules">
                      {details.modules.map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                    <button type="button" className="programme-info-modal__link" onClick={openCoursePagePreview}>
                      View full course page ↗
                    </button>
                  </>
                )
              )}
            </>
          )}

          {hasSelectedInstitution && activeTab === 'university' && universityProfile && (
            <>
              <h3 className="programme-info-modal__heading programme-info-modal__heading--uni">
                <UniLogo name={institutionDisplayName} size="lg" />
                <span>{institutionDisplayName}</span>
              </h3>
              <nav className="programme-info-modal__toc" aria-label="On this page">
                <span className="programme-info-modal__toc-label">Jump to:</span>
                {UNIVERSITY_SECTIONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="programme-info-modal__toc-link"
                    onClick={() => sectionRefs.current[s.id]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  >
                    {s.label}
                  </button>
                ))}
              </nav>
              <p className="detail-panel__description">{universityProfile.description}</p>
              <h4 className="programme-info-modal__subheading" ref={(el) => { sectionRefs.current.why = el; }}>
                Why Students Choose It
              </h4>
              <ul className="programme-info-modal__modules">
                {universityProfile.usps.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
              <h4 className="programme-info-modal__subheading" ref={(el) => { sectionRefs.current.gallery = el; }}>
                Campus Gallery
              </h4>
              <CampusGallery universityName={institutionDisplayName} />
              <h4 className="programme-info-modal__subheading" ref={(el) => { sectionRefs.current.tour = el; }}>
                Campus Tour Videos
              </h4>
              <CampusTour key={selectedOption?.node.id} universityId={universityIdFromInstitutionNodeId(selectedOption?.node.id)} />
              <button type="button" className="programme-info-modal__link" onClick={openUniversityPagePreview}>
                View full university profile ↗
              </button>
            </>
          )}
        </div>
    </>
  );
}
