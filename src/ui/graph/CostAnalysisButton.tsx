import { useRef, useState } from 'react';
import type { GraphNode } from '../../types/graph';
import type { StepOption } from '../../graph/traversal';
import type { PathwayTreeNode } from '../../types/pathway';
import type { MeritTierInfo } from '../../graph/meritTier';
import { instantWaiverMYRAt } from '../../graph/instantWaivers';
import type { InstantWaiverStudent } from '../../graph/instantWaivers';
import type { PercentRange } from '../../engines/scholarships';
import { computeEffectiveOffering } from '../../graph/effectiveProperties';
import { resolveInstitutionInfo } from '../../graph/institutionInfo';
import { formatMYR } from '../../utils/format';
import { netFeeForRow } from './UniversitiesCoursesButton';
import { ModalDoneFooter } from '../layout/ModalDoneFooter';

interface CostAnalysisButtonProps {
  treeNode: PathwayTreeNode;
  graphNode: GraphNode;
  institutions: StepOption[];
  creditTransferMonths: number;
  meritTier: MeritTierInfo | null;
  instantStudent: InstantWaiverStudent;
  ukAuScholarshipPercent: PercentRange | null;
}

interface CostAnalysisPoint {
  id: string;
  name: string;
  grossMYR: number;
  netMYR: number | null;
  qsRank: number | null;
  subjectRank: number | null;
}

type CostSortKey = 'name' | 'cost' | 'qs' | 'subject';

/** Deterministic pastel hue from the university's own name — this prototype has no real logo
 * assets, so every university instead gets a stable colored initials badge (same name always
 * yields the same color/initials, across renders and sessions). */
function logoColorFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 360;
  return `hsl(${hash}, 60%, 42%)`;
}

/** Up to 2 initials, skipping a leading "University of"/"The" so e.g. "University of Manchester"
 * badges as "M" not "Uo", matching how a student would actually abbreviate it. */
function initialsFor(name: string): string {
  const words = name
    .replace(/^(the|university of)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Gross fee, struck through and followed by net, when a net figure resolves — otherwise just
 * the plain gross fee. Same visual convention as UniversitiesCoursesButton's own institution rows
 * (institution-picker__option-fee-gross/-net), reused here so a slashed price reads identically
 * wherever a student sees it in this app. */
function FeeDisplay({ grossMYR, netMYR }: { grossMYR: number; netMYR: number | null }) {
  if (netMYR === null) return <>{formatMYR(grossMYR)}</>;
  return (
    <>
      <s className="institution-picker__option-fee-gross">{formatMYR(grossMYR)}</s> <span className="institution-picker__option-fee-net">{formatMYR(netMYR)}</span>
    </>
  );
}

const COLUMN_WIDTH = 76;
const PLOT_HEIGHT = 240;
const Y_TICKS = 5;

/**
 * "Cost Mapping" — a visual gross/net fee comparison across every institution offering this
 * card's field of study. One column per institution (so close fees never overlap), a badge
 * ("logo") placed at each institution's own fee height, and two reference lines spanning every
 * column: the average and the median fee across the list. Reuses UniversitiesCoursesButton's own
 * netFeeForRow so a given institution's net figure here always matches what its own row shows in
 * the "2. Choose Uni & Course" list — same gross/net rule as the rest of the app: an institution
 * only shows net once its own results/scholarship actually resolve; until then it falls back to
 * gross, same as everywhere else.
 *
 * Chart <-> legend cross-navigation, per explicit user request: clicking a chart logo pins that
 * institution to the top of the legend below (and scrolls the legend there); clicking a legend
 * row scrolls the chart so that institution's column is centred in view. Both also set `activeId`,
 * which rings the chart logo and tints the legend row, so whichever one the student didn't click
 * is easy to find. Hovering a chart logo shows a small name+fee tooltip above it.
 */
export function CostAnalysisButton({ treeNode, graphNode, institutions, creditTransferMonths, meritTier, ukAuScholarshipPercent, instantStudent }: CostAnalysisButtonProps) {
  const [open, setOpen] = useState(false);
  const [sortKey, setSortKey] = useState<CostSortKey>('name');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLDivElement>(null);

  if (institutions.length === 0) return null;

  const meritScholarshipIncluded = treeNode.meritScholarshipIncluded !== false;

  const allPoints: CostAnalysisPoint[] = institutions
    .map((option): CostAnalysisPoint | null => {
      const { edge, node } = option;
      if (edge.offeringDurationMonths === undefined || edge.offeringCostMYR === undefined) return null;
      const offering = computeEffectiveOffering(edge.offeringDurationMonths, edge.offeringCostMYR, creditTransferMonths);
      const net = netFeeForRow(edge, node.id, offering.costMYR, graphNode, meritTier, ukAuScholarshipPercent, meritScholarshipIncluded, instantWaiverMYRAt(graphNode, node.id, instantStudent, treeNode.instantWaiverOptOuts));
      const info = resolveInstitutionInfo(option, graphNode.countryDestination, graphNode.field, creditTransferMonths);
      return { id: node.id, name: node.name, grossMYR: offering.costMYR, netMYR: net?.netMYR ?? null, qsRank: info.qsRank, subjectRank: info.subjectRank };
    })
    .filter((p): p is CostAnalysisPoint => p !== null);

  if (allPoints.length === 0) return null;

  const hasQsData = allPoints.some((p) => p.qsRank !== null);
  const hasSubjectData = allPoints.some((p) => p.subjectRank !== null);

  const points = [...allPoints].sort((a, b) => {
    switch (sortKey) {
      case 'cost':
        return (a.netMYR ?? a.grossMYR) - (b.netMYR ?? b.grossMYR);
      case 'qs':
        return (a.qsRank ?? Infinity) - (b.qsRank ?? Infinity);
      case 'subject':
        return (a.subjectRank ?? Infinity) - (b.subjectRank ?? Infinity);
      case 'name':
      default:
        return a.name.localeCompare(b.name);
    }
  });

  const showingNet = points.some((p) => p.netMYR !== null);
  const values = points.map((p) => p.netMYR ?? p.grossMYR);
  const averageMYR = values.reduce((sum, v) => sum + v, 0) / values.length;
  const medianMYR = median(values);
  const domainMax = Math.max(...values, averageMYR, medianMYR) * 1.15;
  const pct = (value: number) => (value / domainMax) * 100;
  const topPx = (value: number) => PLOT_HEIGHT * (1 - value / domainMax);
  const yTickValues = Array.from({ length: Y_TICKS }, (_, i) => (domainMax / (Y_TICKS - 1)) * i);

  // The average/median lines can land anywhere on the axis — including exactly on a tick (a real
  // case: with several institutions all discounted to ~RM0 net, the median lands right on the
  // RM0k tick). Resolve that two ways: drop any tick whose label would sit within MIN_GAP_PX of
  // either reference label (the reference label already states its own value, so nothing is
  // lost), then nudge the average/median labels apart from each other if they'd collide too.
  const MIN_GAP_PX = 13;
  let averageTop = topPx(averageMYR);
  let medianTop = topPx(medianMYR);
  if (Math.abs(averageTop - medianTop) < MIN_GAP_PX) {
    const mid = (averageTop + medianTop) / 2;
    const half = MIN_GAP_PX / 2;
    if (averageTop <= medianTop) {
      averageTop = mid - half;
      medianTop = mid + half;
    } else {
      medianTop = mid - half;
      averageTop = mid + half;
    }
  }
  const rawAverageTop = topPx(averageMYR);
  const rawMedianTop = topPx(medianMYR);
  const visibleTickValues = yTickValues.filter((tick) => {
    const tickTop = topPx(tick);
    return Math.abs(tickTop - rawAverageTop) >= MIN_GAP_PX && Math.abs(tickTop - rawMedianTop) >= MIN_GAP_PX;
  });

  const pinnedPoint = pinnedId ? points.find((p) => p.id === pinnedId) : undefined;
  const legendOrder = pinnedPoint ? [pinnedPoint, ...points.filter((p) => p.id !== pinnedId)] : points;

  function focusFromChart(point: CostAnalysisPoint) {
    setActiveId(point.id);
    setPinnedId(point.id);
    legendRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function focusFromLegend(point: CostAnalysisPoint) {
    setActiveId(point.id);
    const index = points.findIndex((p) => p.id === point.id);
    const scroller = scrollRef.current;
    if (index === -1 || !scroller) return;
    const target = index * COLUMN_WIDTH + COLUMN_WIDTH / 2 - scroller.clientWidth / 2;
    scroller.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }

  return (
    <div className="cost-analysis">
      <button type="button" className="cost-analysis__trigger" onClick={() => setOpen(true)}>
        📈 Cost Mapping
      </button>
      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal-surface cost-analysis-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-surface__header">
              <span className="modal-surface__title">Cost Mapping</span>
              <button type="button" className="modal-surface__close" onClick={() => setOpen(false)} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="modal-surface__body">
              <p className="detail-panel__hint">
                {showingNet ? 'Net fees' : 'Gross fees'} across every institution offering {graphNode.field ? 'this field' : graphNode.name} —{' '}
                {points.length} institution{points.length === 1 ? '' : 's'}.
                {!showingNet && ' Switches to net fees automatically once results are entered or a scholarship applies.'}
              </p>
              <label className="cost-analysis__sort-field">
                Sort
                <select value={sortKey} onChange={(e) => setSortKey(e.target.value as CostSortKey)}>
                  <option value="name">Name (A–Z)</option>
                  <option value="cost">Cost (low to high)</option>
                  {hasQsData && <option value="qs">QS World Ranking 2026</option>}
                  {hasSubjectData && <option value="subject">Subject ranking (simulated)</option>}
                </select>
              </label>
              <div className="cost-analysis-chart">
                <div className="cost-analysis-chart__axis" style={{ height: PLOT_HEIGHT }}>
                  {visibleTickValues.map((tick) => (
                    <span key={tick} className="cost-analysis-chart__tick" style={{ top: `${topPx(tick)}px` }}>
                      {formatMYR(tick)}
                    </span>
                  ))}
                  <span className="cost-analysis-chart__ref-label cost-analysis-chart__ref-label--average" style={{ top: `${averageTop}px` }}>
                    Avg {formatMYR(averageMYR)}
                  </span>
                  <span className="cost-analysis-chart__ref-label cost-analysis-chart__ref-label--median" style={{ top: `${medianTop}px` }}>
                    Median {formatMYR(medianMYR)}
                  </span>
                </div>
                <div className="cost-analysis-chart__scroll" ref={scrollRef}>
                  <div className="cost-analysis-chart__plot" style={{ height: PLOT_HEIGHT, width: points.length * COLUMN_WIDTH }}>
                    <div className="cost-analysis-chart__line cost-analysis-chart__line--average" style={{ bottom: `${pct(averageMYR)}%` }} />
                    <div className="cost-analysis-chart__line cost-analysis-chart__line--median" style={{ bottom: `${pct(medianMYR)}%` }} />
                    {points.map((p, i) => {
                      const value = p.netMYR ?? p.grossMYR;
                      return (
                        <div key={p.id} className="cost-analysis-chart__column" style={{ left: i * COLUMN_WIDTH, width: COLUMN_WIDTH }}>
                          <div
                            className={`cost-analysis-chart__logo${p.id === activeId ? ' cost-analysis-chart__logo--active' : ''}`}
                            style={{ bottom: `${pct(value)}%`, background: logoColorFor(p.name) }}
                            role="button"
                            tabIndex={0}
                            onMouseEnter={() => setHoveredId(p.id)}
                            onMouseLeave={() => setHoveredId((id) => (id === p.id ? null : id))}
                            onClick={() => focusFromChart(p)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') focusFromChart(p);
                            }}
                          >
                            {initialsFor(p.name)}
                            {hoveredId === p.id && (
                              <span className="cost-analysis-chart__tooltip">
                                <strong>{p.name}</strong>
                                <span className="cost-analysis-chart__tooltip-fee">
                                  <FeeDisplay grossMYR={p.grossMYR} netMYR={p.netMYR} />
                                </span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              <p className="cost-analysis-chart__scroll-hint">← Scroll to see every institution →</p>
              <div className="cost-analysis-legend" ref={legendRef}>
                {legendOrder.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`cost-analysis-legend__row${p.id === activeId ? ' cost-analysis-legend__row--active' : ''}`}
                    onClick={() => focusFromLegend(p)}
                  >
                    <span className="cost-analysis-legend__badge" style={{ background: logoColorFor(p.name) }} aria-hidden="true">
                      {initialsFor(p.name)}
                    </span>
                    <span className="cost-analysis-legend__name">{p.name}</span>
                    <span className="cost-analysis-legend__fee">
                      <FeeDisplay grossMYR={p.grossMYR} netMYR={p.netMYR} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          <ModalDoneFooter onClose={() => setOpen(false)} />
</div>
        </div>
      )}
    </div>
  );
}
