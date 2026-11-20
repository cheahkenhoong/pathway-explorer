import { useMemo, useState } from 'react';
import type { GraphIndex } from '../../graph/traversal';
import type { ChainStep } from '../../graph/resolveProviderInstitution';
import type { OverseasUniversityGroup, TransferCategoryMeta, TransferRouteRecord, TransferUniversityGroup } from '../../graph/transferPathways';
import type { TransferStageKind } from '../../graph/transferPathways';
import { PathwayCard, PathwayLogo } from '../recommend/PathwayCard';
import type { PathwayBadge, PathwayStageView } from '../recommend/PathwayCard';
import {
  awardingUniversityFor,
  destinationsFor,
  estimateStageForRoute,
  estimateTransferRouteCostMYR,
  fieldsOfStudyFor,
  groupTransferRoutesByLocalUniversity,
  groupTransferRoutesByOverseasUniversity,
  localStageShape,
  resolveTransferRouteChain,
  transferPathwaysMeta,
  transferRoutesFor,
} from '../../graph/transferPathways';
import { formatMYR } from '../../utils/format';
import { WALL_GARDEN_EXEMPT_ATTR } from '../../hooks/useWallGarden';
import { ModalDoneFooter } from './ModalDoneFooter';
import { TickToAddNote } from '../recommend/TickToAddNote';

/** See RecommendedPathwaysModal.tsx's identical constant — this picker's own checkbox-heavy
 * shortlist (categories 2-4) needs the same exemption from the ambient click-budget wall. */
const WALL_GARDEN_EXEMPT_PROPS = { [WALL_GARDEN_EXEMPT_ATTR]: 'true' };

/** The guarantee in plain words, on the card face: green for a contractual guarantee, blue for
 * "no transfer at all" (Foreign Award — delivered differently, nothing to hedge), amber for a
 * precedent with no formal agreement. The dataset's full wording stays in the badge's hover text. */
function guaranteeBadge(guarantee: string): PathwayBadge {
  if (guarantee.startsWith('Guaranteed')) return { tone: 'ok', label: '✓ Transfer guaranteed', title: guarantee };
  if (guarantee.startsWith('No transfer')) return { tone: 'info', label: '🏠 No move abroad', title: guarantee };
  return { tone: 'warn', label: 'Not guaranteed', title: guarantee };
}

const COUNTRY_CODE = { UK: 'UK', Australia: 'AU' } as const;

/** Short dataset notes ("Dual award", "CPA Australia accredited") fit on the card face as a badge; longer ones go in the details. */
const SHORT_NOTE = 32;

const COUNTRY_FLAG = { UK: '🇬🇧', Australia: '🇦🇺' } as const;

/** The route as ordered stages for the shared pathway card — pre-U (if any) → local stage → overseas award
 * (if any). Dataset version 0.3 dropped the short award-title field, so the overseas leg is always described
 * generically by field. Each stage's fee is the same per-stage estimate the whole-route total sums. */
/** "Foundation in Business" → "Foundation"; other Pre-U names ("A-Level", "STPM") are already short. */
function preULabel(qualification: string): string {
  return qualification.startsWith('Foundation') ? 'Foundation' : qualification;
}

function transferStages(route: TransferRouteRecord, index: GraphIndex): PathwayStageView[] {
  const fee = (stage: TransferStageKind) => {
    const value = estimateStageForRoute(route, stage, index);
    return value === null ? '—' : `Est. ${formatMYR(value)}`;
  };
  const stages: PathwayStageView[] = [];
  if (route.preU) stages.push({ name: route.preU.qualification, label: preULabel(route.preU.qualification), provider: route.preU.provider, country: 'MY', years: route.preU.years, fee: fee('preu') });
  const shape = localStageShape(route);
  const localName = /^Year\b/i.test(shape) ? `${route.fieldOfStudy} degree (${shape})` : shape;
  stages.push({ name: localName, label: route.routeType === 'Top-Up' ? 'Diploma' : 'Degree', provider: route.localStage.provider, country: 'MY', years: route.localStage.years, fee: fee('local') });
  if (route.overseasStage) {
    stages.push({
      name: `${route.fieldOfStudy} (final year${route.overseasStage.years > 1 ? 's' : ''})`,
      label: 'Degree',
      provider: route.overseasStage.university,
      country: COUNTRY_CODE[route.overseasStage.country],
      years: route.overseasStage.years,
      fee: fee('award'),
    });
  }
  return stages;
}

/** The row title — the pathway's generic SHAPE ("Foundation + Degree", "Pre-U (A-Level) +
 * Degree", "Diploma + Degree"), mirroring recommendedPathways.ts's own `variationName` title
 * (e.g. "Foundation + Degree", "Pre-U (A-Level) + Degree") so both pickers read the same way —
 * the specific programme names go in routeDetailLine below instead. Route type is reliable as of
 * dataset version 0.3 (exactly 4 values), so Top-Up is detected directly rather than sniffing the
 * local stage's own description text. */
function genericPathwayTitle(route: TransferRouteRecord): string {
  if (route.preU) {
    if (route.preU.qualification.startsWith('Foundation')) return 'Foundation + Degree';
    return `Pre-U (${route.preU.qualification}) + Degree`;
  }
  if (route.routeType === 'Top-Up') return 'Diploma + Degree';
  return `${route.fieldOfStudy} Degree`;
}

const MQA_WARNING = 'Check MQA recognition on return — affects public sector jobs, professional registration and postgraduate entry.';

/** "3 pathways · from RM92k" under a local university's name. */
function groupSummary(group: TransferUniversityGroup, index: GraphIndex): string {
  const n = group.routes.length;
  const costs = group.routes.map((r) => estimateTransferRouteCostMYR(r, index)).filter((c): c is number => c !== null);
  const count = `${n} pathway${n === 1 ? '' : 's'}`;
  return costs.length > 0 ? `${count} · from est. ${formatMYR(Math.min(...costs))}` : count;
}

interface TransferPathwayPickerProps {
  categoryMeta: TransferCategoryMeta;
  index: GraphIndex;
  onApply: (chains: ChainStep[][]) => boolean;
  onPlaced: () => void;
  onBack: () => void;
  onClose: () => void;
}

/**
 * The Field of Study + destination picker and shortlist for Guaranteed Overseas Transfer / Foreign
 * University Award / Popular Overseas Uni Transfers — the three transfer categories, shared by one
 * parameterized component since they mostly differ in dataset category (see transferPathways.ts's
 * TransferCategoryMeta). Popular Overseas Uni Transfers also leads with a strip of the overseas
 * universities most Malaysian students transfer to, and groups its results by that overseas
 * university instead of the Malaysian one. Mirrors RecommendedPathwaysModal.tsx's own Field-of-Study-recommendations
 * flow (picker chips → shortlist grouped by university → tick → confirm) so the two feel like one
 * consistent tool, but resolves through resolveTransferRouteChain instead — see that function's
 * doc comment for why the underlying node model differs.
 */
export function TransferPathwayPicker({ categoryMeta, index, onApply, onPlaced, onBack, onClose }: TransferPathwayPickerProps) {
  // null = "All": the list below shows every route until the student narrows it with the filters.
  const [fieldOfStudy, setFieldOfStudy] = useState<string | null>(null);
  const [destination, setDestination] = useState<'UK' | 'Australia' | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const byOverseas = categoryMeta.key === 'precedent';

  const fieldOptions = useMemo(() => fieldsOfStudyFor(categoryMeta.datasetCategory), [categoryMeta.datasetCategory]);
  const destinationOptions = useMemo(() => destinationsFor(categoryMeta.datasetCategory), [categoryMeta.datasetCategory]);

  const groups = useMemo<(TransferUniversityGroup | OverseasUniversityGroup)[]>(() => {
    const routes = transferRoutesFor(categoryMeta.datasetCategory, fieldOfStudy, categoryMeta.hasDestinationStep ? (destination ?? undefined) : undefined);
    return byOverseas ? groupTransferRoutesByOverseasUniversity(routes) : groupTransferRoutesByLocalUniversity(routes);
  }, [categoryMeta.datasetCategory, categoryMeta.hasDestinationStep, fieldOfStudy, destination, byOverseas]);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleGroup = (group: TransferUniversityGroup) => {
    const groupIds = group.routes.map((r) => r.id);
    const allSelected = groupIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of groupIds) {
        if (allSelected) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  };

  const confirm = () => {
    const chosenChains = groups
      .flatMap((g) => g.routes)
      .filter((r) => selectedIds.has(r.id))
      .map((r) => resolveTransferRouteChain(r, index))
      .filter((chain): chain is ChainStep[] => chain !== null);
    if (chosenChains.length === 0) return;
    if (!onApply(chosenChains)) return;
    onPlaced();
  };

  return (
    <div className="modal-overlay" onClick={onClose} {...WALL_GARDEN_EXEMPT_PROPS}>
      <div className="modal-surface recommended-pathways-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-surface__header">
          <span className="modal-surface__title">{categoryMeta.title}</span>
          <button type="button" className="modal-surface__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-surface__body">
          <div className="recommend-dashboard__toolbar">
            <button type="button" className="entry-point-selector__back" onClick={onBack}>
              ← Back
            </button>
          </div>
          <p className="detail-panel__hint">{transferPathwaysMeta.warning}</p>

          <div className="recommended-pathways-modal__pickers">
            <div className="recommended-pathways-modal__picker-group">
              <span className="entry-point-selector__label">Field of Study</span>
              <div className="entry-point-selector__options">
                <button
                  type="button"
                  className={`entry-point-selector__option${fieldOfStudy === null ? ' entry-point-selector__option--active' : ''}`}
                  onClick={() => setFieldOfStudy(null)}
                >
                  All
                </button>
                {fieldOptions.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`entry-point-selector__option${fieldOfStudy === f ? ' entry-point-selector__option--active' : ''}`}
                    onClick={() => setFieldOfStudy(fieldOfStudy === f ? null : f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            {categoryMeta.hasDestinationStep && (
              <div className="recommended-pathways-modal__picker-group">
                <span className="entry-point-selector__label">Study Destination</span>
                <div className="entry-point-selector__options">
                  <button
                    type="button"
                    className={`entry-point-selector__option${destination === null ? ' entry-point-selector__option--active' : ''}`}
                    onClick={() => setDestination(null)}
                  >
                    All
                  </button>
                  {destinationOptions.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`entry-point-selector__option${destination === d ? ' entry-point-selector__option--active' : ''}`}
                      onClick={() => setDestination(destination === d ? null : d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="recommended-pathways-modal__shortlist">
              {groups.length === 0 && <p className="detail-panel__hint">No ready-made pathways match these filters yet.</p>}
              {groups.map((group) => {
                const groupIds = group.routes.map((r) => r.id);
                const allSelected = groupIds.every((id) => selectedIds.has(id));
                const someSelected = !allSelected && groupIds.some((id) => selectedIds.has(id));
                return (
                  <div key={group.universityId} className="recommended-pathways-modal__university">
                    <label className="recommended-pathways-modal__university-header">
                      <input
                        type="checkbox"
                        className="tick-checkbox"
                        checked={allSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someSelected;
                        }}
                        onChange={() => toggleGroup(group)}
                        title={`Select every pathway offered by ${group.university}`}
                      />
                      <span className="recommended-pathways-modal__university-name">
                        <PathwayLogo name={group.university} size="lg" />
                        <span className="pathway-group__text">
                          <span>{group.university}</span>
                          <span className="pathway-group__meta">
                            {'country' in group ? `${COUNTRY_FLAG[group.country]} ${group.studentsPlaced} Malaysian students have transferred · ` : ''}
                            {groupSummary(group, index)}
                          </span>
                        </span>
                      </span>
                      <span className="pathway-group__degrees">
                        {'country' in group ? 'Start at' : 'Degrees from'}
                        {[...new Set(group.routes.map((r) => ('country' in group ? r.homeUniversity : awardingUniversityFor(r).name)))].map((name) => (
                          <PathwayLogo key={name} name={name} size="sm" />
                        ))}
                      </span>
                    </label>
                    {group.routes.map((route) => {
                      const estimatedCostMYR = estimateTransferRouteCostMYR(route, index);
                      const awarding = awardingUniversityFor(route);
                      const awardCountry = route.overseasStage?.country ?? route.country;
                      const badges: PathwayBadge[] = [guaranteeBadge(route.guarantee)];
                      if (route.category === 'Precedent' && route.studentsPlaced != null) {
                        badges.push({ tone: 'plain', label: `${route.studentsPlaced} students have transferred` });
                      }
                      if (route.note && route.note.length <= SHORT_NOTE) badges.push({ tone: 'plain', label: route.note });
                      if (route.routeType === 'Top-Up') badges.push({ tone: 'warn', label: '⚠️ Check MQA', title: MQA_WARNING });
                      return (
                        <PathwayCard
                          key={route.id}
                          degreeFrom={{ name: awarding.name, country: awardCountry ? COUNTRY_CODE[awardCountry] : 'MY' }}
                          title={genericPathwayTitle(route)}
                          stages={transferStages(route, index)}
                          totalYears={route.totalYears}
                          totalFee={estimatedCostMYR !== null ? formatMYR(estimatedCostMYR) : null}
                          estimated
                          badges={badges}
                          details={
                            <>
                              <span>
                                <b>To transfer:</b> {route.progressionRequirement}
                              </span>
                              <span>
                                <b>Guarantee:</b> {route.guarantee}
                              </span>
                              {route.category === 'Precedent' && route.studentsPlaced != null && (
                                <span>
                                  <b>Students placed:</b> {route.studentsPlaced}
                                  {route.confidence && ` · Confidence: ${route.confidence}`}
                                </span>
                              )}
                              {route.note && route.note.length > SHORT_NOTE && <span className="pathway-card__note">{route.note}</span>}
                              {route.routeType === 'Top-Up' && <span className="pathway-card__warning">⚠️ {MQA_WARNING}</span>}
                              <span className="pathway-card__note">Fees are estimated from each institution's other real programme fees, not this route's own confirmed price.</span>
                            </>
                          }
                          checked={selectedIds.has(route.id)}
                          onToggle={() => toggle(route.id)}
                        />
                      );
                    })}
                  </div>
                );
              })}
          </div>
        </div>
        <ModalDoneFooter onClose={onClose}>
          {groups.length > 0 && (
            <div className="recommend-add-group">
              <button type="button" className="recommended-pathways-modal__confirm" disabled={selectedIds.size === 0} onClick={confirm}>
                Add {selectedIds.size || ''} pathway{selectedIds.size === 1 ? '' : 's'} to canvas
              </button>
              <TickToAddNote />
            </div>
          )}
        </ModalDoneFooter>
      </div>
    </div>
  );
}
