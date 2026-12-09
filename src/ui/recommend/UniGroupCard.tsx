import { useId, useState } from 'react';
import type { RankedRoute, RouteStage } from '../../engines/recommendTypes';
import { formatYears, stageLabel } from '../../engines/recommendReportView';
import { groupRange, shapeOf } from '../../engines/fieldRoutesView';
import type { UniGroup } from '../../engines/fieldRoutesView';
import { formatMYR } from '../../utils/format';
import { coursesFor, isCourseLevelGraphNodeId } from '../../graph/courses';
import { fieldNameFor } from '../../graph/fieldCatalog';
import { PathwayLogo } from './PathwayCard';
import { RouteBreakdown } from './RouteBreakdown';
import type { StageWaiver } from './RouteBreakdown';

const FLAG = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' } as const;
const ENTRY = { comfortable: 'Entry met', just: 'Just meets', fail: 'Entry not met' } as const;

interface Props {
  group: UniGroup;
  selected: Map<string, RankedRoute>;
  onToggle: (route: RankedRoute) => void;
  /** Whether to say if the student meets the entry requirements: only once their results are in. */
  showEntry?: boolean;
  /** The automatic waivers each stage would get, for the Details breakdown. */
  waiversFor?: (stage: RouteStage) => StageWaiver[];
  /** Offered when students can also move on from this university: opens that list. */
  onTransfers?: () => void;
}

/** "Taylor's: Foundation 1 yr + Degree 1 yr → Coventry: Degree 2 yrs": where each part of a route is studied. */
function journeyOf(stages: RouteStage[]): string {
  const parts: { provider: string; stages: string[] }[] = [];
  for (const st of stages) {
    const text = `${stageLabel(st)} ${formatYears(st.years)}`;
    const last = parts[parts.length - 1];
    if (last && last.provider === st.providerName) last.stages.push(text);
    else parts.push({ provider: st.providerName, stages: [text] });
  }
  return parts.map((p) => `${p.provider}: ${p.stages.join(' + ')}`).join(' → ');
}

/**
 * One graduating university with every way of getting there inside it. Closed, it is a single bar (logo, university, kinds of route, cheapest
 * fee, how many ways); opened, every way is its own row with its own tick, so nothing is tucked inside another and any can be added.
 */
export function UniGroupCard({ group, selected, onToggle, showEntry = false, waiversFor, onTransfers }: Props) {
  const [expanded, setExpanded] = useState(false);
  /** The options whose fee breakdown is open. */
  const [detailed, setDetailed] = useState<ReadonlySet<string>>(new Set());
  const toggleDetails = (id: string) =>
    setDetailed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const bodyId = useId();
  const { fromYears } = groupRange(group);
  // What a route comes to after its scholarships and automatic waivers: the same final figure its Details breakdown ends on.
  const priceOf = ({ candidate: c }: RankedRoute) =>
    (c.netMYR ?? c.grossMYR) - c.stages.reduce((sum, st) => sum + (waiversFor?.(st) ?? []).reduce((n, w) => n + w.amountMYR, 0), 0);
  // The university's own Malaysian campus first (the groups already put it there), then the chosen sort.
  const options = group.partners.flatMap((p) => p.routes);
  const ways = options.length;
  const cheapest = options.reduce((a, b) => (priceOf(b) < priceOf(a) ? b : a));
  const ticked = options.filter((r) => selected.has(r.candidate.id)).length;
  // The countries the best route passes through, in order: 🇲🇾 → 🇬🇧.
  const countries = group.routes[0].candidate.stages.map((st) => st.location).filter((c, i, all) => all.indexOf(c) === i);

  return (
    <div className={`uni-group${expanded ? ' uni-group--open' : ''}`}>
      <button type="button" className="uni-bar" aria-expanded={expanded} aria-controls={bodyId} onClick={() => setExpanded(!expanded)}>
        <PathwayLogo name={group.uniName} size="md" />
        <span className="uni-bar__main">
          <span className="uni-bar__name">{group.uniName}</span>
          <span className="uni-bar__sub">
            <span className="uni-bar__flags" aria-hidden="true">
              {countries.map((c, i) => (
                <span key={c}>
                  {i > 0 && ' → '}
                  {FLAG[c]}
                </span>
              ))}
            </span>{' '}
            {ways} {ways === 1 ? 'way' : 'ways'} · from {formatYears(fromYears)}
          </span>
          {ticked > 0 && <span className="uni-group__ticked uni-bar__ticked">{ticked} ticked</span>}
        </span>
        <span className="uni-bar__price">
          <strong>
            {ways > 1 ? 'from ' : ''}
            {formatMYR(priceOf(cheapest))}
          </strong>
          {priceOf(cheapest) < cheapest.candidate.grossMYR && <small>after discounts</small>}
        </span>
        <svg className="uni-group__chevron uni-bar__chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {expanded && (
        <div className="uni-group__body" id={bodyId}>
          {options.map((route) => {
            const c = route.candidate;
            const own = group.homeCampusKey !== null && c.stages[0].providerId === group.homeCampusKey;
            const open = detailed.has(c.id);
            return (
              <div key={c.id} className={`route-opt${selected.has(c.id) ? ' route-opt--on' : ''}`}>
                {/* The tick is its own label, so reading the details never ticks the option by accident. */}
                <label className="route-opt__pick">
                  <input type="checkbox" className="tick-checkbox" checked={selected.has(c.id)} onChange={() => onToggle(route)} />
                  <span className="route-opt__main">
                    <strong>
                      {shapeOf(c)}
                      {c.split && ` · ${c.split.localYears}+${c.split.abroadYears} transfer`}
                      {own && <span className="route-opt__tag">Own campus</span>}
                    </strong>
                    <small>{journeyOf(c.stages)}</small>
                    {showEntry && <span className={`route-opt__entry route-opt__entry--${c.entry.label}`}>{ENTRY[c.entry.label]}</span>}
                  </span>
                  <span className="route-opt__facts">
                    <strong>{formatMYR(priceOf(route))}</strong>
                    {formatMYR(priceOf(route)) !== formatMYR(c.grossMYR) && <small className="route-opt__was">{formatMYR(c.grossMYR)}</small>}
                    <small>{formatYears(c.totalYears)}</small>
                  </span>
                </label>
                <button type="button" className="route-opt__details" aria-expanded={open} onClick={() => toggleDetails(c.id)}>
                  Details {open ? '▴' : '▾'}
                </button>
                {open && <RouteBreakdown route={c} waiversFor={waiversFor} needsResults={!showEntry} />}
              </div>
            );
          })}
          <CourseLine route={options[0]} />
          {onTransfers && (
            <button type="button" className="recommend-link uni-group__onward" onClick={onTransfers}>
              ↪ See where you can transfer from {group.uniName}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The course these routes end in, and the specialisations the university offers, as information rather than a choice: nothing has to be
 * picked before adding a pathway (the course is chosen later, in the card's "2. Choose Uni & Course"). Hidden when there is no degree
 * stage with a course list.
 */
function CourseLine({ route }: { route: RankedRoute }) {
  const c = route.candidate;
  const degree = [...c.stages].reverse().find((st) => isCourseLevelGraphNodeId(st.graphNodeId));
  if (!degree) return null;
  const options = coursesFor({ fieldId: c.fieldId, fieldDisplayName: fieldNameFor(c.fieldId), level: 'degree', institutionGraphNodeId: degree.providerId, institutionName: degree.providerName, offeringCourseName: degree.courseName ?? null });
  const specialisations = options.map((o) => o.modifier).filter((m): m is string => m !== null);
  return (
    <p className="uni-group__course">
      <strong>Course:</strong> {options[0].name}
      {specialisations.length > 0 && <> · {specialisations.join(', ')}</>}
    </p>
  );
}
