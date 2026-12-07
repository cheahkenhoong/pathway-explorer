import { useId, useRef, useState } from 'react';
import type { RankedRoute } from '../../engines/recommendTypes';
import { formatYears } from '../../engines/recommendReportView';
import { groupRange } from '../../engines/fieldRoutesView';
import type { PartnerGroup, UniGroup } from '../../engines/fieldRoutesView';
import { formatMYR } from '../../utils/format';
import { coursesFor, isCourseLevelGraphNodeId } from '../../graph/courses';
import { fieldNameFor } from '../../graph/fieldCatalog';
import { UniLogo } from '../media/UniLogo';
import { PathwayLogo } from './PathwayCard';
import { RouteRow } from './RouteList';

const costOf = (r: RankedRoute) => r.candidate.netMYR ?? r.candidate.grossMYR;
const FLAG = { MY: '🇲🇾', UK: '🇬🇧', AU: '🇦🇺' } as const;

interface Props {
  group: UniGroup;
  selected: Map<string, RankedRoute>;
  onToggle: (route: RankedRoute) => void;
}

/**
 * One graduating university with every way of getting there folded inside it. Closed, it is a single bar (logo, university, cheapest
 * fee, how many ways); tapping the bar opens it in full: the best route for the chosen sort in full detail, and below it the list of
 * ways to get here, one row per Malaysian college, to swap the card to another college's route. So "Taylor's to Sunderland" and
 * "Sunway to Sunderland" are one Sunderland bar, not two cards.
 */
export function UniGroupCard({ group, selected, onToggle }: Props) {
  // Opens on the university's own Malaysian campus when it has one (Monash Malaysia for Monash), otherwise on the best route.
  const homePartner = group.partners.find((p) => p.key === group.homeCampusKey);
  const [shownId, setShownId] = useState((homePartner?.routes[0] ?? group.routes[0]).candidate.id);
  const [expanded, setExpanded] = useState(false);
  const [moreFor, setMoreFor] = useState<string | null>(null);
  const bodyId = useId();
  const shownRef = useRef<HTMLDivElement | null>(null);
  // Tapping another way to get here swaps the route shown above the list; bring that route back into view if the list pushed it off screen.
  const showWay = (id: string) => {
    setShownId(id);
    // The tick follows the choice: switching away from a ticked route ticks the new one instead, so nothing stays ticked out of sight.
    const next = group.routes.find((r) => r.candidate.id === id);
    if (next && !selected.has(id) && group.routes.some((r) => selected.has(r.candidate.id))) onToggle(next);
    requestAnimationFrame(() => {
      const el = shownRef.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  };
  const shown = group.routes.find((r) => r.candidate.id === shownId) ?? group.routes[0];
  const { fromCostMYR, fromYears, afterScholarship } = groupRange(group);
  const institutions = group.partners.filter((p) => p.name !== null).length;
  const ticked = group.routes.filter((r) => selected.has(r.candidate.id)).length;
  const ways = group.routes.length;
  const best = group.routes[0].candidate.id;
  // The countries the best route passes through, in order: 🇲🇾 → 🇬🇧.
  const countries = group.routes[0].candidate.stages.map((st) => st.location).filter((c, i, all) => all.indexOf(c) === i);
  const shape = group.routes[0].candidate.pathway === 'Degree only' ? 'Degree' : group.routes[0].candidate.pathway;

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
            {shape} · {formatYears(fromYears)}
            {ways > 1 && ` · ${ways} ways${institutions > 1 ? ` via ${institutions} institutions` : ''}`}
          </span>
        </span>
        {ticked > 0 && <span className="uni-group__ticked">{ticked} ticked</span>}
        <span className="uni-bar__price">
          <strong>
            {ways > 1 ? 'from ' : ''}
            {formatMYR(fromCostMYR)}
          </strong>
          {afterScholarship && <small>after scholarship</small>}
        </span>
        <svg className="uni-group__chevron uni-bar__chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {expanded && (
        <div className="uni-group__body" id={bodyId}>
          <div ref={shownRef} className="uni-group__shown">
            <RouteRow route={shown} checked={selected.has(shown.candidate.id)} onToggle={() => onToggle(shown)} variant="report" collapsible={false} />
            <CourseLine route={shown} />
          </div>
          {ways > 1 && (
            <div className="uni-group__ways">
              <div className="uni-group__toggle uni-group__toggle--static">
                <span className="uni-group__toggle-text">
                  <span className="uni-group__toggle-title">
                    {ways} ways to get here{institutions > 1 ? ` · via ${institutions} institutions` : ''}
                  </span>
                  <span className="uni-group__from">Tap one to see it above</span>
                </span>
              </div>
              <ul className="uni-group__list">
                {group.partners.map((p) => (
                  <PartnerRow key={p.key} partner={p} isHome={p.key === group.homeCampusKey} shownId={shown.candidate.id} bestId={best} moreOpen={moreFor === p.key} onMore={() => setMoreFor(moreFor === p.key ? null : p.key)} onShow={showWay} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PartnerRow({ partner, isHome, shownId, bestId, moreOpen, onMore, onShow }: { partner: PartnerGroup; isHome: boolean; shownId: string; bestId: string; moreOpen: boolean; onMore: () => void; onShow: (id: string) => void }) {
  const lead = partner.routes[0];
  const rest = partner.routes.slice(1);
  const here = partner.routes.some((r) => r.candidate.id === shownId);
  const row = (r: RankedRoute, label: string, sub: string, key: string) => {
    const on = r.candidate.id === shownId;
    return (
      <button key={key} type="button" className={`uni-way${on ? ' uni-way--on' : ''}`} aria-pressed={on} onClick={() => onShow(r.candidate.id)}>
        <span className="uni-way__radio" aria-hidden="true" />
        {partner.name && key === partner.key && <UniLogo name={partner.name} size="sm" />}
        <span className="uni-way__main">
          <span className="uni-way__name">
            {label}
            {isHome && key === partner.key && <span className="uni-way__best">Own campus</span>}
            {r.candidate.id === bestId && <span className="uni-way__best">Best for this sort</span>}
          </span>
          <span className="uni-way__sub">{sub}</span>
        </span>
        <span className="uni-way__facts">
          <strong>{formatMYR(costOf(r))}</strong>
          <small>{formatYears(r.candidate.totalYears)}</small>
        </span>
      </button>
    );
  };
  const subFor = (r: RankedRoute) => `${r.candidate.pathway === 'Degree only' ? 'Degree' : r.candidate.pathway}${r.candidate.split ? ` · ${r.candidate.split.localYears}+${r.candidate.split.abroadYears} transfer` : ''}`;
  return (
    <li className={`uni-way-group${here ? ' uni-way-group--on' : ''}`}>
      {row(lead, partner.name ? `Via ${partner.name}` : subFor(lead), partner.name ? subFor(lead) : 'Direct entry', partner.key)}
      {rest.length > 0 && (
        <>
          <button type="button" className="recommend-link uni-way__more" aria-expanded={moreOpen} onClick={onMore}>
            {moreOpen ? 'Hide other options' : `+ ${rest.length} other option${rest.length === 1 ? '' : 's'}${partner.name ? ` via ${partner.name}` : ''}`}
          </button>
          {moreOpen && <div className="uni-way__rest">{rest.map((r) => row(r, subFor(r), partner.name ? `Via ${partner.name}` : 'Direct entry', r.candidate.id))}</div>}
        </>
      )}
    </li>
  );
}

/**
 * The course this route ends in, and the specialisations the university offers, as information rather than a choice: nothing has to be
 * picked before adding the pathway (the course is chosen later, in the card's "2. Choose Uni & Course"). Hidden when the route has no
 * degree stage with a course list.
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
      {specialisations.length > 0 && (
        <>
          {' '}
          · specialisations you can pick after adding: {specialisations.join(', ')}
        </>
      )}
    </p>
  );
}
