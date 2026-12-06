import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Edge, GraphNode } from '../../types/graph';
import type { StepOption } from '../../graph/traversal';
import type { PathwayTreeNode } from '../../types/pathway';
import type { PathwayActions } from '../../hooks/useGraphState';
import { formatAUD, formatCost, formatExactCost, formatExactDuration, formatGBP, formatMYR, formatPercentRange, formatSmallMYR } from '../../utils/format';
import { computeEffectiveOffering } from '../../graph/effectiveProperties';
import { resolveInstitutionInfo } from '../../graph/institutionInfo';
import type { BudgetBand, InstitutionFilters, InstitutionListItem, InstitutionSortKey, InstitutionTypeFilter } from '../../engines/institutionFilters';
import {
  DEFAULT_INSTITUTION_FILTERS,
  computeBudgetBandCutoffs,
  distinctCities,
  distinctStates,
  filterInstitutionItems,
  hasActiveFilters,
  scholarshipCountFor,
  sortInstitutionItems,
  withNetCosts,
} from '../../engines/institutionFilters';
import { isCourseLevelGraphNodeId, resolveSelectedCourse } from '../../graph/courses';
import type { CourseLevel } from '../../graph/courses';
import { CoursePickerModal } from '../panels/CoursePickerModal';
import { buildCourseId, coursesFor } from '../../graph/courses';
import { selectedTwinningKey, transferSpecFor, twinningOptionsFor, twinningSummaryFor } from '../../graph/twinningArrangements';
import { useWorkingPathway } from '../../graph/store';
import { fields, scholarships as meritScholarshipData, universities } from '../../graph/pathwayData';
import { ukFields } from '../../graph/ukPathwayData';
import { auFields } from '../../graph/auPathwayData';
import type { Country } from '../../types/graph';
import type { MeritTierInfo } from '../../graph/meritTier';
import { instantWaiverMYRAt } from '../../graph/instantWaivers';
import type { InstantWaiverStudent } from '../../graph/instantWaivers';
import type { PercentRange } from '../../engines/scholarships';
import { computeFeeBreakdown, parseWaiverPercent, waiverFor } from '../../engines/scholarships';
import { OPEN_UNIVERSITIES_COURSES_EVENT, openEntryRequirementPopup } from './scrollToCard';
import { CostAnalysisButton } from './CostAnalysisButton';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';
import { UniLogo } from '../media/UniLogo';
import { QS_SUBJECT_LIMITS, QS_SUBJECT_TITLE, QS_WORLD_LIMITS, QS_WORLD_TITLE, qsTopLabel } from '../../data/qsRanking';

/** Field id -> display name, per destination country — independent duplicate of DetailPanel's
 * (now-deleted)/AddNextStepMenu.tsx's/GraphCanvas.tsx's own FIELD_NAMES_BY_COUNTRY (see this
 * codebase's "independent literal copies over coupling" convention). */
const FIELD_NAMES_BY_COUNTRY: Record<Country, Record<string, string>> = {
  MY: Object.fromEntries(fields.map((f) => [f.id, f.name])),
  UK: Object.fromEntries(ukFields.map((f) => [f.id, f.name])),
  AU: Object.fromEntries(auFields.map((f) => [f.id, f.name])),
};

/** MY ids are bare ('degree-'/'master-'); UK/AU are country-prefixed — mirrors
 * AddNextStepMenu.tsx's own typeBucketFor prefix-stripping convention. */
function courseLevelForNode(nodeId: string): CourseLevel {
  return nodeId.includes('master-') ? 'master' : 'degree';
}

/** Fill-completion state for a card-popup-button's tile tint/badge — independent duplicate of
 * EntryRequirementButton.tsx's / FeesScholarshipsButton.tsx's own identical fillState (see this
 * codebase's "independent literal copies over coupling" convention). */
function fillState(filled: number, total: number): 'empty' | 'partial' | 'full' {
  if (filled <= 0) return 'empty';
  if (filled >= total) return 'full';
  return 'partial';
}

/** One row's gross and net fee, with the percentage taken off and which scholarship it is (for the row's breakdown). */
export interface NetFeeForRow {
  grossMYR: number;
  netMYR: number;
  waiverPercent: PercentRange;
  /** 'tuition' = the flat UK/AU tuition scholarship; 'merit' = Malaysia's grade-tiered merit scholarship or the Diploma progression waiver;
   * null = no scholarship, only instant waivers. */
  kind: 'merit' | 'tuition' | null;
  /** What the scholarship alone takes off (0 when kind is null). */
  scholarshipMYR: number;
  /** Instant waivers (graph/instantWaivers.ts) that apply at this university, already subtracted from netMYR. */
  instantWaiverMYR: number;
}

/** Per-row net fee for one candidate institution in the list, once entered results already
 * resolve a real merit/tuition scholarship — struck-through gross next to net, same treatment
 * NodeCard/FeesScholarshipsButton give the currently-selected institution, just computed per row
 * here since each institution's own waiver can differ before one is picked. MY's merit-tier
 * waiver varies by each university's own PREMIUM/VALUE/PUBLIC profile (waiverFor) and the
 * Medicine/Dentistry exclusion is field-based (so it applies to every row alike); the Diploma→
 * Degree progression note isn't profile-specific at all, so every row reuses the same resolved
 * percent as-is; UK/AU uses each edge's own fixed offeringScholarshipPct when that specific
 * offering carries one, falling back to the aggregate range across offerings otherwise. Returns
 * null while nothing's resolved yet (pending prior-programme results, excluded field/profile, or
 * no waiver at all) — the row then just shows the plain gross figure, unchanged from before. */
export function netFeeForRow(
  edge: Edge,
  institutionGraphNodeId: string,
  grossMYR: number,
  graphNode: GraphNode,
  meritTier: MeritTierInfo | null,
  ukAuScholarshipPercent: PercentRange | null,
  meritScholarshipIncluded: boolean,
  instantWaiverMYR = 0,
): NetFeeForRow | null {
  const scholarship = meritScholarshipIncluded
    ? scholarshipNetForRow(edge, institutionGraphNodeId, grossMYR, graphNode, meritTier, ukAuScholarshipPercent)
    : null;
  if (!scholarship && instantWaiverMYR <= 0) return null;
  const afterScholarship = scholarship ? scholarship.netMYR : grossMYR;
  return {
    grossMYR,
    netMYR: Math.max(0, afterScholarship - instantWaiverMYR),
    waiverPercent: scholarship ? scholarship.waiverPercent : { min: 0, max: 0 },
    kind: scholarship ? scholarship.kind : null,
    scholarshipMYR: scholarship ? grossMYR - scholarship.netMYR : 0,
    instantWaiverMYR: Math.min(instantWaiverMYR, afterScholarship),
  };
}

type ScholarshipNet = { netMYR: number; waiverPercent: PercentRange; kind: 'merit' | 'tuition' };

function scholarshipNetForRow(
  edge: Edge,
  institutionGraphNodeId: string,
  grossMYR: number,
  graphNode: GraphNode,
  meritTier: MeritTierInfo | null,
  ukAuScholarshipPercent: PercentRange | null,
): ScholarshipNet | null {
  if (graphNode.countryDestination !== 'MY') {
    const pct =
      edge.offeringScholarshipPct !== undefined ? { min: edge.offeringScholarshipPct, max: edge.offeringScholarshipPct } : ukAuScholarshipPercent;
    if (!pct) return null;
    const breakdown = computeFeeBreakdown({ min: grossMYR, max: grossMYR }, pct);
    return { netMYR: breakdown.netMYR.min, waiverPercent: breakdown.waiverPercent, kind: 'tuition' };
  }

  if (!meritTier || meritTier.excluded) return null;

  if (meritTier.diplomaProgressionNote !== undefined) {
    if (!meritTier.waiverPercent) return null;
    const breakdown = computeFeeBreakdown({ min: grossMYR, max: grossMYR }, meritTier.waiverPercent);
    return { netMYR: breakdown.netMYR.min, waiverPercent: breakdown.waiverPercent, kind: 'merit' };
  }

  // 'below' tier is deliberately excluded from this compact treatment — some VALUE-profile
  // universities carry a flat, non-grade-based registration discount even below the merit floor,
  // and showing it here would misread as an earned merit scholarship (same exclusion GraphCanvas
  // applies to NodeCard's own struck-through display).
  if (!meritTier.tier || meritTier.tier === 'below') return null;

  const uni = universities.find((u) => `inst-${u.id}` === institutionGraphNodeId);
  if (!uni) return null;
  const applyMedDentExclusion = !graphNode.id.startsWith('foundation-');
  const result = waiverFor(uni, meritTier.tier, graphNode.field, meritScholarshipData, applyMedDentExclusion);
  if (result.excluded) return null;
  const pct = parseWaiverPercent(result.waiver);
  if (!pct) return null;
  const breakdown = computeFeeBreakdown({ min: grossMYR, max: grossMYR }, pct);
  return { netMYR: breakdown.netMYR.min, waiverPercent: breakdown.waiverPercent, kind: 'merit' };
}

/** The small "See fee breakdown" drop-down under one university row: gross fee, less the scholarship the entered results earn there,
 * net fee. Waivers, other scholarships and the PTPTN loan are not in it; they are chosen in step 3 once it unlocks. */
function FeeBreakdownToggle({
  open,
  onToggle,
  grossMYR,
  netFee,
  pendingResults,
  showPtptn,
}: {
  open: boolean;
  onToggle: () => void;
  grossMYR: number;
  netFee: NetFeeForRow | null;
  pendingResults: boolean;
  showPtptn: boolean;
}) {
  const net = netFee ? netFee.netMYR : grossMYR;
  const scholarshipLabel = netFee?.kind === 'tuition' ? 'Tuition Scholarship' : 'Merit Scholarship';
  return (
    <div className="institution-breakdown">
      <button type="button" className="institution-breakdown__toggle" aria-expanded={open} onClick={onToggle}>
        See fee breakdown <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="institution-breakdown__panel">
          <div className="institution-breakdown__row">
            <span>Gross fees</span>
            <span>{formatExactCost(grossMYR)}</span>
          </div>
          <div className="institution-breakdown__row institution-breakdown__row--deduction">
            <span>
              less {scholarshipLabel}
              {netFee?.kind && <small> ({formatPercentRange(netFee.waiverPercent)})</small>}
            </span>
            <span>{netFee?.kind ? `−${formatExactCost(netFee.scholarshipMYR)}` : '—'}</span>
          </div>
          {!netFee?.kind && (
            <p className="institution-breakdown__note">
              {pendingResults ? 'Enter your results in step 1 to see the merit scholarship.' : 'Your results do not earn a scholarship at this university.'}
            </p>
          )}
          <div className="institution-breakdown__row institution-breakdown__row--deduction">
            <span>
              less Instant waivers
              <small> (automatic)</small>
            </span>
            <span>{netFee && netFee.instantWaiverMYR > 0 ? `−${formatSmallMYR(netFee.instantWaiverMYR)}` : '—'}</span>
          </div>
          <div className="institution-breakdown__row institution-breakdown__row--net">
            <span>Net fees</span>
            <span>{formatExactCost(net)}</span>
          </div>
          <p className="institution-breakdown__note">
            Open <strong>3. See Fees &amp; Scholarships</strong> to choose: Conditional Waivers, Other Scholarships{showPtptn ? ' and PTPTN loan' : ''}.
          </p>
        </div>
      )}
    </div>
  );
}

/** Sort/filter toolbar for the institution list — pure presentation over already-resolved
 * InstitutionListItems, engines/institutionFilters.ts owns the actual sort/filter logic.
 * Independent duplicate of DetailPanel's (now-deleted) version, with one deliberate change: the
 * filter grid is shown BY DEFAULT (a `filtersVisible` toggle instead of a `<details>` disclosure)
 * per explicit user request — desktop students shouldn't have to open a disclosure to see them. */
function InstitutionListControls({
  items,
  sortKey,
  onSortKeyChange,
  filters,
  onFiltersChange,
  country,
  visibleCount,
  costAnalysisButton,
  hideFees = false,
}: {
  items: InstitutionListItem[];
  sortKey: InstitutionSortKey;
  onSortKeyChange: (key: InstitutionSortKey) => void;
  filters: InstitutionFilters;
  onFiltersChange: (filters: InstitutionFilters) => void;
  country: 'MY' | 'UK' | 'AU';
  visibleCount: number;
  /** Slotted in rather than built here — same row as "Subject ranking (simulated)", pushed to its
   * right end, per explicit user request. Lives in its own component (CostAnalysisButton.tsx)
   * since it owns real chart logic, not just another filter control. */
  costAnalysisButton: ReactNode;
  /** No fee sorting or Budget filter (the starting card, where fees do not apply). */
  hideFees?: boolean;
}) {
  const cutoffs = computeBudgetBandCutoffs(items);
  const states = distinctStates(items);
  const cities = distinctCities(items, filters.state);
  const hasQsData = items.some((i) => i.qsRank !== null);
  const hasGuardianData = items.some((i) => i.guardianRank !== null);
  const hasSubjectData = items.some((i) => i.subjectRank !== null);
  const active = hasActiveFilters(filters);
  // Only Budget, State and Specialisation show by default; the rest sit behind "More filters".
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const hiddenActiveCount = [
    filters.type !== DEFAULT_INSTITUTION_FILTERS.type,
    filters.city !== DEFAULT_INSTITUTION_FILTERS.city,
    filters.qsMaxRank !== DEFAULT_INSTITUTION_FILTERS.qsMaxRank,
    filters.guardianMaxRank !== DEFAULT_INSTITUTION_FILTERS.guardianMaxRank,
    filters.subjectMaxRank !== DEFAULT_INSTITUTION_FILTERS.subjectMaxRank,
  ].filter(Boolean).length;
  // Dummy control per explicit user request — a visual-only "further refine by specialisation"
  // filter, not wired to filterInstitutionItems or InstitutionFilters at all. Local state only, so
  // it looks and feels real (the selection sticks) without actually narrowing the results below.
  const [specialisationDummy, setSpecialisationDummy] = useState('');

  function set<K extends keyof InstitutionFilters>(key: K, value: InstitutionFilters[K]) {
    onFiltersChange({ ...filters, [key]: value });
  }

  /** Back to how the list first opened: sort by name, every filter off, search emptied. */
  function clearAll() {
    onSortKeyChange('name_asc');
    onFiltersChange(DEFAULT_INSTITUTION_FILTERS);
    setSpecialisationDummy('');
  }

  return (
    <div className="institution-controls">
      <div className="institution-controls__toolbar">
        {costAnalysisButton}
        <button type="button" className="institution-controls__clear-all" onClick={clearAll}>
          Clear All
        </button>
      </div>
      <h4 className="institution-controls__heading">Sort</h4>
      <div className="institution-controls__row">
        <label className="institution-controls__field">
          <select aria-label="Sort" value={sortKey} onChange={(e) => onSortKeyChange(e.target.value as InstitutionSortKey)}>
            <option value="name_asc">Name (A–Z)</option>
            {!hideFees && <option value="fee_asc">Fee: low to high</option>}
            {!hideFees && <option value="fee_desc">Fee: high to low</option>}
            {hasQsData && <option value="qs_rank">QS World Ranking 2026</option>}
            {hasGuardianData && <option value="guardian_rank">Guardian University Guide 2026</option>}
            {hasSubjectData && <option value="subject_rank">Subject ranking (simulated)</option>}
          </select>
        </label>
        {sortKey !== 'name_asc' && (
          <button type="button" className="institution-controls__clear" onClick={() => onSortKeyChange('name_asc')}>
            Clear sort
          </button>
        )}
        <span className="institution-controls__count">
          Showing {visibleCount} of {items.length}
        </span>
      </div>
      <div className="institution-controls__filters">
        <div className="institution-controls__filters-header">
          <h4 className="institution-controls__heading institution-controls__heading--inline">Filters{active ? ' — active' : ''}</h4>
          <button type="button" className="institution-controls__filters-toggle" aria-expanded={showMoreFilters} onClick={() => setShowMoreFilters((v) => !v)}>
            {showMoreFilters ? 'Fewer filters' : `More filters${hiddenActiveCount > 0 ? ` (${hiddenActiveCount} active)` : ''}`}
          </button>
        </div>
        <div className="institution-controls__filter-grid">
              {!hideFees && (
                <label className="institution-controls__field">
                  Budget
                  <select value={filters.budgetBand} onChange={(e) => set('budgetBand', e.target.value as BudgetBand)}>
                    <option value="any">Any</option>
                    <option value="budget">Budget{cutoffs ? ` (under ${formatMYR(cutoffs.low)})` : ''}</option>
                    <option value="mid">Mid-range{cutoffs ? ` (${formatMYR(cutoffs.low)}–${formatMYR(cutoffs.high)})` : ''}</option>
                    <option value="premium">Premium{cutoffs ? ` (${formatMYR(cutoffs.high)}+)` : ''}</option>
                  </select>
                </label>
              )}
              {states.length > 0 && (
                <label className="institution-controls__field">
                  State
                  <select value={filters.state ?? ''} onChange={(e) => onFiltersChange({ ...filters, state: e.target.value || null, city: null })}>
                    <option value="">Any</option>
                    {states.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="institution-controls__field">
                Specialisation
                <select value={specialisationDummy} onChange={(e) => setSpecialisationDummy(e.target.value)}>
                  <option value="">Any</option>
                  <option value="ai">Artificial Intelligence</option>
                  <option value="data">Data Science</option>
                  <option value="cyber">Cybersecurity</option>
                  <option value="marketing">Marketing</option>
                  <option value="finance">Finance</option>
                  <option value="sustainability">Sustainability</option>
                </select>
              </label>
        </div>
        {showMoreFilters && (
          <>
            <div className="institution-controls__filter-grid">
              {country === 'MY' && (
                <label className="institution-controls__field">
                  Type
                  <select value={filters.type} onChange={(e) => set('type', e.target.value as InstitutionTypeFilter)}>
                    <option value="any">Any</option>
                    <option value="public">Public (IPTA)</option>
                    <option value="private">Private</option>
                  </select>
                </label>
              )}
              {country === 'UK' && (
                <label className="institution-controls__field">
                  Type
                  <select value={filters.type} onChange={(e) => set('type', e.target.value as InstitutionTypeFilter)}>
                    <option value="any">Any</option>
                    <option value="russell_group">Russell Group</option>
                  </select>
                </label>
              )}
              {country === 'AU' && (
                <label className="institution-controls__field">
                  Type
                  <select value={filters.type} onChange={(e) => set('type', e.target.value as InstitutionTypeFilter)}>
                    <option value="any">Any</option>
                    <option value="go8">Go8</option>
                  </select>
                </label>
              )}
              {cities.length > 0 && (
                <label className="institution-controls__field">
                  City
                  <select value={filters.city ?? ''} onChange={(e) => set('city', e.target.value || null)}>
                    <option value="">Any</option>
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {hasQsData && (
                <label className="institution-controls__field">
                  {QS_WORLD_TITLE}
                  <select value={filters.qsMaxRank ?? ''} onChange={(e) => set('qsMaxRank', e.target.value ? Number(e.target.value) : null)}>
                    <option value="">Any</option>
                    {QS_WORLD_LIMITS.map((n) => (
                      <option key={n} value={n}>
                        {qsTopLabel(n)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {hasGuardianData && (
                <label className="institution-controls__field">
                  Guardian University Guide 2026
                  <select value={filters.guardianMaxRank ?? ''} onChange={(e) => set('guardianMaxRank', e.target.value ? Number(e.target.value) : null)}>
                    <option value="">Any</option>
                    <option value="10">Top 10</option>
                    <option value="25">Top 25</option>
                    <option value="50">Top 50</option>
                    <option value="100">Top 100</option>
                  </select>
                </label>
              )}
            </div>
            {hasSubjectData && (
              <div className="institution-controls__subject-row">
                {hasSubjectData && (
                  <label className="institution-controls__field">
                    {QS_SUBJECT_TITLE}
                    <select value={filters.subjectMaxRank ?? ''} onChange={(e) => set('subjectMaxRank', e.target.value ? Number(e.target.value) : null)}>
                      <option value="">Any</option>
                      {QS_SUBJECT_LIMITS.map((n) => (
                        <option key={n} value={n}>
                          {qsTopLabel(n)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}
          </>
        )}
        {active && (
          <button type="button" className="institution-controls__clear" onClick={() => onFiltersChange(DEFAULT_INSTITUTION_FILTERS)}>
            Clear filters
          </button>
        )}
      </div>
      <h4 className="institution-controls__heading">Search University</h4>
      <div className="institution-controls__search">
        <input
          type="text"
          value={filters.query}
          onChange={(e) => set('query', e.target.value)}
          placeholder="Search by university name…"
          className="institution-controls__search-input"
          aria-label="Search University"
        />
        {filters.query !== '' && (
          <button type="button" className="institution-controls__search-clear" onClick={() => set('query', '')} aria-label="Clear search">
            ×
          </button>
        )}
      </div>
    </div>
  );
}

interface UniversitiesCoursesButtonProps {
  treeNodeId: string;
  actions: PathwayActions;
  treeNode: PathwayTreeNode;
  graphNode: GraphNode;
  institutions: StepOption[];
  creditTransferMonths: number;
  meritTier: MeritTierInfo | null;
  ukAuScholarshipPercent: PercentRange | null;
  /** The student facts instant waivers depend on (starting qualification, country). */
  instantStudent: InstantWaiverStudent;
  /** True until step 1 (Enter Results) is complete and no university is chosen yet: shows a lock and does not open. */
  locked?: boolean;
  /** The starting card: the student is already studying there, so the list shows no fees or scholarships. */
  hideFees?: boolean;
}

/**
 * Floating pill below the Fees & Scholarships button — opens the "Where this is offered"
 * institution picker + course catalog in a popup, moved verbatim out of the old side panel. Shows
 * "?" before an institution is selected, "✓" once one is (course selection stays optional, per
 * confirmed user decision). Always mounted per card; returns null internally when this node has no
 * institutions at all.
 */
export function UniversitiesCoursesButton({
  treeNodeId,
  actions,
  treeNode,
  graphNode,
  institutions,
  creditTransferMonths,
  meritTier,
  ukAuScholarshipPercent,
  instantStudent,
  locked = false,
  hideFees = false,
}: UniversitiesCoursesButtonProps) {
  const [open, setOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [coursePickerOpen, setCoursePickerOpen] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState<ReadonlySet<string>>(new Set());
  const [institutionSortKey, setInstitutionSortKey] = useState<InstitutionSortKey>('name_asc');
  const [institutionFilters, setInstitutionFilters] = useState<InstitutionFilters>(DEFAULT_INSTITUTION_FILTERS);

  useEffect(() => {
    if (!open) {
      setPickerOpen(false);
      setCoursePickerOpen(false);
    }
  }, [open]);

  const pathway = useWorkingPathway();

  // Lets ProgrammeInfoButton's "choose a university"/"choose a course" prompts open this popup
  // remotely — same sibling-button pattern as EntryRequirementButton's own listener (see
  // scrollToCard.ts's OPEN_UNIVERSITIES_COURSES_EVENT doc comment).
  useEffect(() => {
    const handleOpenRequest = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== treeNodeId) return;
      // Results come first: while this step is locked, the prompt leads to the results box instead.
      if (locked) openEntryRequirementPopup(treeNodeId);
      else setOpen(true);
    };
    window.addEventListener(OPEN_UNIVERSITIES_COURSES_EVENT, handleOpenRequest);
    return () => window.removeEventListener(OPEN_UNIVERSITIES_COURSES_EVENT, handleOpenRequest);
  }, [treeNodeId, locked]);

  if (institutions.length === 0) return null;

  // Twinning (study part here, finish at a UK/Australian partner): only for a Malaysian degree card.
  const isMyDegree = graphNode.id.startsWith('degree-') && graphNode.countryDestination === 'MY' && Boolean(graphNode.field);
  const twinningBadge = (institutionId: string): string | null => {
    if (!isMyDegree) return null;
    const summary = twinningSummaryFor(actions.index, institutionId, graphNode.field as string);
    if (summary.count === 0) return null;
    return `🎓 Twinning options: ${summary.countries.map((c) => (c === 'UK' ? 'UK' : 'Australia')).join(' · ')} (${summary.count})`;
  };

  const selectedInstitutionId = treeNode.selectedInstitutionId;
  const customInstitutionName = treeNode.customInstitutionName;
  const selectedOption = institutions.find(({ node: i }) => i.id === selectedInstitutionId);
  const showCoursePicker = Boolean(selectedOption && graphNode.field && isCourseLevelGraphNodeId(graphNode.id));
  const twinChildren = treeNode.childrenIds.map((id) => pathway.nodes[id]).filter((c): c is NonNullable<typeof c> => Boolean(c));
  const twinningProps =
    coursePickerOpen && isMyDegree && selectedOption
      ? (() => {
          const options = twinningOptionsFor(actions.index, selectedOption.node.id, graphNode.field as string);
          return {
            options,
            selectedKey: selectedTwinningKey(options, twinChildren.find((c) => c.transfer)?.transfer),
            blockedReason: twinChildren.some((c) => !c.transfer) ? 'This degree already has a next stage. Remove it first to add a twinning option.' : undefined,
            onSelect: (option: (typeof options)[number]) => {
              if (!actions.setTwinning(treeNodeId, transferSpecFor(option))) return;
              // A twinning option is a particular programme at this university: choose its general course if none is picked yet.
              if (!treeNode.selectedCourseId) actions.setCourse(treeNodeId, buildCourseId(graphNode.id, selectedOption.node.id, 'general'));
              setCoursePickerOpen(false);
            },
            onClear: () => {
              actions.setTwinning(treeNodeId, null);
            },
          };
        })()
      : undefined;
  const fieldDisplayName = graphNode.field ? (FIELD_NAMES_BY_COUNTRY[graphNode.countryDestination][graphNode.field] ?? graphNode.name) : graphNode.name;
  // How many courses this university offers for the field, shown on the "Choose Course" button so the student sees there is a choice to make.
  const courseCount =
    showCoursePicker && selectedOption && graphNode.field
      ? coursesFor({
          fieldId: graphNode.field,
          fieldDisplayName,
          level: courseLevelForNode(graphNode.id),
          institutionGraphNodeId: selectedOption.node.id,
          institutionName: selectedOption.node.name,
          offeringCourseName: selectedOption.edge.offeringCourseName ?? null,
        }).length
      : 0;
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
  const resolvedInstitutionItems = institutions.map((option) =>
    resolveInstitutionInfo(option, graphNode.countryDestination, graphNode.field, creditTransferMonths),
  );
  // Each university's NET fee for the results entered (its own merit scheme): the list sorts and bands on that, not the sticker price.
  const meritScholarshipIncluded = treeNode.meritScholarshipIncluded !== false;
  // Instant waivers (early bird, field, starting qualification, country) apply on their own and are part of the net fee here.
  const instantAt = (institutionId: string) => instantWaiverMYRAt(graphNode, institutionId, instantStudent, treeNode.instantWaiverOptOuts);
  const netByKey = new Map<string, number>();
  for (const { edge, node: institutionNode } of institutions) {
    if (edge.offeringDurationMonths === undefined || edge.offeringCostMYR === undefined) continue;
    const offering = computeEffectiveOffering(edge.offeringDurationMonths, edge.offeringCostMYR, creditTransferMonths);
    const net = netFeeForRow(edge, institutionNode.id, offering.costMYR, graphNode, meritTier, ukAuScholarshipPercent, meritScholarshipIncluded, instantAt(institutionNode.id));
    if (net) netByKey.set(institutionNode.id, net.netMYR);
  }
  const visibleInstitutionItems = sortInstitutionItems(filterInstitutionItems(withNetCosts(resolvedInstitutionItems, netByKey), institutionFilters), institutionSortKey);
  const institutionOptionByKey = new Map(institutions.map((option) => [option.node.id, option]));
  const visibleInstitutionRows = visibleInstitutionItems
    .map((item) => {
      const option = institutionOptionByKey.get(item.key);
      return option ? { option, item } : null;
    })
    .filter((row): row is { option: StepOption; item: InstitutionListItem } => row !== null);
  const visibleInstitutions = visibleInstitutionRows.map((row) => row.option);
  const institutionsNarrowed = visibleInstitutions.length !== institutions.length;
  const scholarshipFigure = scholarshipCountFor(graphNode.scholarshipCount, resolvedInstitutionItems, visibleInstitutionItems);
  const selectedOffering =
    selectedOption?.edge.offeringDurationMonths !== undefined && selectedOption?.edge.offeringCostMYR !== undefined
      ? computeEffectiveOffering(selectedOption.edge.offeringDurationMonths, selectedOption.edge.offeringCostMYR, creditTransferMonths)
      : null;

  const hasSelectedInstitution = selectedInstitutionId !== null || customInstitutionName !== null;

  // Fill-completion count for the tile's N/M badge and background tint — 2 items (university +
  // course) for a degree/master's node where course selection actually applies, else just 1
  // (university only). Deliberately keyed off the node id alone (not `showCoursePicker`, which
  // also requires an institution to already be picked) so the denominator stays stable rather
  // than jumping from 1 to 2 the moment a university is chosen.
  const courseSelectionApplies = Boolean(graphNode.field && isCourseLevelGraphNodeId(graphNode.id));
  const uniCourseCounts = {
    filled: (hasSelectedInstitution ? 1 : 0) + (courseSelectionApplies && selectedCourse !== null ? 1 : 0),
    total: courseSelectionApplies ? 2 : 1,
  };
  const uniCourseFillState = fillState(uniCourseCounts.filled, uniCourseCounts.total);

  return (
    <div className="card-popup-button">
      <button
        type="button"
        className={`card-popup-button__trigger card-popup-button__trigger--${locked ? 'locked' : uniCourseFillState}`}
        disabled={locked}
        title={locked ? 'Complete 1. Enter your results first' : undefined}
        onClick={() => setOpen(true)}
      >
        <span className="card-popup-button__label">
          <span>2. Choose Uni & Course</span>
          {/* Once chosen, the university's name. */}
          {!locked && (selectedOption || customInstitutionName) && (
            <span className="card-popup-button__summary">{selectedOption ? selectedOption.node.name : customInstitutionName}</span>
          )}
        </span>
        <span className={`card-popup-button__status card-popup-button__status--${locked ? 'locked' : uniCourseFillState}`} aria-hidden="true">
          {locked ? '🔒' : `${uniCourseCounts.filled}/${uniCourseCounts.total}`}
        </span>
      </button>
      {open && !locked && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal-surface universities-courses-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-surface__header">
              {/* The starting card has no step numbers (hideFees is its mode), so its picker is just "Choose Uni & Course". */}
              <span className="modal-surface__title">{hideFees ? 'Choose Uni & Course' : '2. Choose Uni & Course'}</span>
              <button type="button" className="modal-surface__close" onClick={() => setOpen(false)} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="modal-surface__body">
              <div className="detail-panel__section detail-panel__section--university">
                <div className="detail-panel__hint--callout universities-courses-modal__counts" role="status" aria-live="polite">
                  <p className="universities-courses-modal__count-line">
                    <span className="universities-courses-modal__count-number">{visibleInstitutions.length}</span>
                    {institutionsNarrowed
                      ? ` of ${institutions.length} institutions match your filters.`
                      : ` institution${visibleInstitutions.length === 1 ? '' : 's'} offer${visibleInstitutions.length === 1 ? 's' : ''} this.`}
                  </p>
                  {scholarshipFigure && !hideFees && (
                    <p className="universities-courses-modal__count-line">
                      <span className="universities-courses-modal__count-number">{scholarshipFigure.shown}</span>
                      {scholarshipFigure.shown !== scholarshipFigure.total
                        ? ` of ${scholarshipFigure.total} scholarship${scholarshipFigure.total === 1 ? '' : 's'} to qualify for.`
                        : ` scholarship${scholarshipFigure.shown === 1 ? '' : 's'} to qualify for.`}
                    </p>
                  )}
                </div>
                {selectedOption && selectedOffering && (
                  <p className="institution-picker__total-cost">
                    Fixed at {selectedOption.node.name}: <strong>{formatExactDuration(selectedOffering.durationMonths)}</strong>
                    {!hideFees && (
                      <>
                        {' '}
                        · <strong>{formatExactCost(selectedOffering.costMYR)}</strong> total
                      </>
                    )}
                    {selectedOption.edge.offeringCourseName && (
                      <>
                        {' — '}
                        {selectedOption.edge.offeringCourseName}
                        {selectedOption.edge.offeringCourseName.endsWith('(approx.)') && (
                          <span title="Conventional title — not a confirmed catalogue name"> †</span>
                        )}
                      </>
                    )}
                  </p>
                )}
                {selectedOption?.edge.offeringAnnualGBP !== undefined && selectedOption?.edge.offeringCostGBP !== undefined && (
                  <p className="institution-picker__total-cost">
                    {formatGBP(selectedOption.edge.offeringAnnualGBP)}/yr · total {formatGBP(selectedOption.edge.offeringCostGBP)}
                  </p>
                )}
                {selectedOption?.edge.offeringAnnualAUD !== undefined && selectedOption?.edge.offeringCostAUD !== undefined && (
                  <p className="institution-picker__total-cost">
                    {formatAUD(selectedOption.edge.offeringAnnualAUD)}/yr · total {formatAUD(selectedOption.edge.offeringCostAUD)}
                  </p>
                )}
                {customInstitutionName !== null && (
                  <p className="institution-picker__total-cost">
                    We don't have data for this institution, so we're showing the general range above instead.
                  </p>
                )}
                {pickerOpen || (selectedInstitutionId === null && customInstitutionName === null) ? (
                  <>
                    <InstitutionListControls
                      items={resolvedInstitutionItems}
                      sortKey={institutionSortKey}
                      onSortKeyChange={setInstitutionSortKey}
                      filters={institutionFilters}
                      onFiltersChange={setInstitutionFilters}
                      country={graphNode.countryDestination}
                      visibleCount={visibleInstitutions.length}
                      hideFees={hideFees}
                      costAnalysisButton={
                        hideFees ? null : (
                          <CostAnalysisButton
                            treeNode={treeNode}
                            graphNode={graphNode}
                            institutions={institutions}
                            creditTransferMonths={creditTransferMonths}
                            meritTier={meritTier}
                            ukAuScholarshipPercent={ukAuScholarshipPercent}
                            instantStudent={instantStudent}
                          />
                        )
                      }
                    />
                    {visibleInstitutions.length === 0 && (
                      <p className="detail-panel__hint">No institutions match these filters. Try loosening or clearing them.</p>
                    )}
                    <ul className="institution-picker">
                      {visibleInstitutionRows.map(({ option: { edge, node: institutionNode }, item }) => {
                        const offering =
                          edge.offeringDurationMonths !== undefined && edge.offeringCostMYR !== undefined
                            ? computeEffectiveOffering(edge.offeringDurationMonths, edge.offeringCostMYR, creditTransferMonths)
                            : null;
                        const netFee = offering
                          ? netFeeForRow(edge, institutionNode.id, offering.costMYR, graphNode, meritTier, ukAuScholarshipPercent, meritScholarshipIncluded, instantAt(institutionNode.id))
                          : null;
                        const hasRanking = item.qsRankDisplay !== null || item.guardianRank !== null || item.subjectRank !== null;
                        return (
                          <li key={institutionNode.id}>
                            <button
                              type="button"
                              className={`institution-picker__option${institutionNode.id === selectedInstitutionId ? ' institution-picker__option--selected' : ''}`}
                              onClick={() => {
                                const nowSelected = institutionNode.id !== selectedInstitutionId;
                                actions.setInstitution(treeNodeId, nowSelected ? institutionNode.id : null);
                                if (nowSelected) setPickerOpen(false);
                              }}
                            >
                              <span className="institution-picker__option-top">
                                <span className="institution-picker__option-name">
                                  <UniLogo name={institutionNode.name} reserveSpace />
                                  <span>
                                    {institutionNode.id === selectedInstitutionId ? '✓ ' : ''}
                                    {institutionNode.name}
                                  </span>
                                </span>
                                <span className="institution-picker__option-cost">
                                  {offering && hideFees ? (
                                    formatExactDuration(offering.durationMonths)
                                  ) : offering ? (
                                    <>
                                      {formatExactDuration(offering.durationMonths)} ·{' '}
                                      {netFee ? (
                                        <>
                                          <s className="institution-picker__option-fee-gross">{formatExactCost(netFee.grossMYR)}</s>{' '}
                                          <span className="institution-picker__option-fee-net">{formatExactCost(netFee.netMYR)}</span>
                                        </>
                                      ) : (
                                        formatExactCost(offering.costMYR)
                                      )}
                                    </>
                                  ) : (
                                    !hideFees && graphNode.cost && formatCost(graphNode.cost)
                                  )}
                                </span>
                              </span>
                              {twinningBadge(institutionNode.id) && (
                                <span className="institution-picker__option-ranks">
                                  <span className="institution-picker__rank-badge institution-picker__twin-badge">{twinningBadge(institutionNode.id)}</span>
                                </span>
                              )}
                              {hasRanking && (
                                <span className="institution-picker__option-ranks">
                                  {item.qsRankDisplay !== null && <span className="institution-picker__rank-badge">QS #{item.qsRankDisplay}</span>}
                                  {item.guardianRank !== null && <span className="institution-picker__rank-badge">Guardian #{item.guardianRank}</span>}
                                  {item.subjectRank !== null && (
                                    <span className="institution-picker__rank-badge institution-picker__rank-badge--simulated">
                                      Subject #{item.subjectRank} (simulated)
                                    </span>
                                  )}
                                </span>
                              )}
                            </button>
                            {offering && !hideFees && (
                              <FeeBreakdownToggle
                                open={breakdownOpen.has(institutionNode.id)}
                                onToggle={() =>
                                  setBreakdownOpen((prev) => {
                                    const next = new Set(prev);
                                    if (!next.delete(institutionNode.id)) next.add(institutionNode.id);
                                    return next;
                                  })
                                }
                                grossMYR={offering.costMYR}
                                netFee={netFee}
                                pendingResults={Boolean(meritTier?.resultsPending)}
                                showPtptn={graphNode.countryDestination === 'MY'}
                              />
                            )}
                          </li>
                        );
                      })}
                      <li>
                        <button
                          type="button"
                          className={`institution-picker__option${customInstitutionName !== null ? ' institution-picker__option--selected' : ''}`}
                          onClick={() => actions.setCustomInstitution(treeNodeId, customInstitutionName !== null ? null : '')}
                        >
                          <span>
                            {customInstitutionName !== null ? '✓ ' : ''}
                            Others (not listed)
                          </span>
                        </button>
                      </li>
                    </ul>
                    {customInstitutionName !== null && (
                      <input
                        type="text"
                        value={customInstitutionName}
                        onChange={(e) => actions.setCustomInstitution(treeNodeId, e.target.value)}
                        placeholder="Enter the institution's name"
                        className="institution-picker__other-field"
                        autoFocus
                      />
                    )}
                  </>
                ) : (
                  <div className="institution-picker__collapsed">
                    <span className="institution-picker__collapsed-name">
                      {selectedOption && <UniLogo name={selectedOption.node.name} size="sm" />}
                      <span>✓ {selectedOption ? selectedOption.node.name : customInstitutionName || 'Others (not listed)'}</span>
                    </span>
                    <button type="button" className="institution-picker__change-btn" onClick={() => setPickerOpen(true)}>
                      Choose another
                    </button>
                  </div>
                )}
                {selectedOption && !showCoursePicker && (
                  // Stages with no course list to pick from (Foundation, Pre-U, Diploma…): the programme is shown anyway, so every stage reads the same.
                  <div className="course-picker-field">
                    <div className="course-picker-field__static">
                      <span className="course-picker-field__static-name">Course: {graphNode.name}</span>
                    </div>
                  </div>
                )}
                {showCoursePicker && (
                  <div className="course-picker-field">
                    {selectedCourse ? (
                      <div className="institution-picker__collapsed">
                        <span className="institution-picker__collapsed-name">Course: {selectedCourse.name}</span>
                        <button type="button" className="institution-picker__change-btn" onClick={() => setCoursePickerOpen(true)}>
                          Change
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="course-picker-field__prompt">Next: choose your course at {selectedOption?.node.name ?? 'this university'}</p>
                        <button type="button" className="course-picker-field__trigger" onClick={() => setCoursePickerOpen(true)}>
                          <span>Choose Course</span>
                          {courseCount > 0 && <span className="course-picker-field__count">{courseCount} courses</span>}
                          <span className="course-picker-field__arrow" aria-hidden="true">›</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          <ModalDoneFooter onClose={() => setOpen(false)} />
</div>
        </div>
      )}

      {coursePickerOpen && showCoursePicker && selectedOption && graphNode.field && (
        <CoursePickerModal
          graphNodeId={graphNode.id}
          fieldId={graphNode.field}
          fieldDisplayName={fieldDisplayName}
          level={courseLevelForNode(graphNode.id)}
          institutionGraphNodeId={selectedOption.node.id}
          institutionName={selectedOption.node.name}
          offering={selectedOffering}
          offeringCourseName={selectedOption.edge.offeringCourseName ?? null}
          onSelect={(courseId) => {
            actions.setCourse(treeNodeId, courseId);
            setCoursePickerOpen(false);
          }}
          onClose={() => setCoursePickerOpen(false)}
          twinning={twinningProps}
        />
      )}
    </div>
  );
}
