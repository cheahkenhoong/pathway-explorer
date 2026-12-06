import { useState } from 'react';
import { fieldNameFor } from '../../graph/fieldCatalog';
import type { RankedRoute } from '../../engines/recommendTypes';
import { INTENT_LABEL, stageLabel } from '../../engines/recommendReportView';
import { formatMYR } from '../../utils/format';
import { PathwayCard } from './PathwayCard';
import type { PathwayBadge } from './PathwayCard';
import { TIER_LABEL } from './recommendLabels';

const ENTRY_BADGE: Record<'comfortable' | 'just' | 'fail', PathwayBadge> = {
  comfortable: { tone: 'ok', label: '✓ Meets Comfortably' },
  just: { tone: 'warn', label: 'Just Meets' },
  fail: { tone: 'danger', label: 'Fails' },
};
const ROUTES_SHOWN = 10;
const fieldName = fieldNameFor;

/** 'report' is the personalised Report (generic wording, entry result shown); 'list' is a listicle (programme names, no entry result). */
export type RouteVariant = 'report' | 'list';

export function RouteGroupList({ heading, routes, selected, onToggle, variant = 'report', showField = false }: { heading: string | null; routes: RankedRoute[]; selected: Map<string, RankedRoute>; onToggle: (r: RankedRoute) => void; variant?: RouteVariant; showField?: boolean }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? routes : routes.slice(0, ROUTES_SHOWN);
  return (
    <div className="recommend-route-group">
      {heading && (
        <h5 className="recommend-route-group__heading">
          {heading} <span className="recommend-route-group__count">{routes.length}</span>
        </h5>
      )}
      <div className="recommend-routes">
        {shown.map((route) => (
          <RouteRow key={route.candidate.id} route={route} checked={selected.has(route.candidate.id)} onToggle={() => onToggle(route)} variant={variant} showField={showField} />
        ))}
      </div>
      {routes.length > ROUTES_SHOWN && (
        <button type="button" className="recommend-link" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer pathways' : `Show all ${routes.length} pathways`}
        </button>
      )}
    </div>
  );
}

/** `showField` names the field of study on the card, for lists that mix fields (the "All" views). */
export function RouteRow({ route, checked, onToggle, variant = 'report', showField = false, collapsible = true }: { route: RankedRoute; checked: boolean; onToggle: () => void; variant?: RouteVariant; showField?: boolean; collapsible?: boolean }) {
  const c = route.candidate;
  const entry = c.entry;
  const entryNotes = variant === 'report' ? [...(entry.progressionNote ? [entry.progressionNote] : []), ...entry.caveats] : [];
  const notes = [...c.dataFlags, ...(c.partnerNote ? [c.partnerNote] : []), ...entryNotes];
  const stages = c.stages.map((st) => ({
    name: st.courseName ?? stageLabel(st),
    label: stageLabel(st),
    provider: st.providerName,
    country: st.location,
    years: st.years,
    fee: formatMYR(st.costMYR),
  }));
  const scholarship =
    c.netMYR !== null && c.waiverPct !== null ? { pct: c.waiverPct, amount: formatMYR(c.grossMYR - c.netMYR), net: formatMYR(c.netMYR) } : null;
  const badges: PathwayBadge[] = [];
  if (variant === 'report') badges.push(ENTRY_BADGE[entry.label]);
  if (c.tier) badges.push({ tone: 'plain', label: `${TIER_LABEL[c.tier]} budget` });
  return (
    <PathwayCard
      degreeFrom={{ name: c.finalUniName, country: c.dest }}
      title={`${showField ? `${fieldName(c.fieldId)} · ` : ''}${c.pathway === 'Degree only' ? 'Degree' : c.pathway}`}
      stages={stages}
      totalYears={c.totalYears}
      totalFee={formatMYR(c.grossMYR)}
      scholarship={scholarship}
      badges={badges}
      details={
        <>
          <span>
            <b>Route:</b> {INTENT_LABEL[c.intent]}
          </span>
          {notes.map((n) => (
            <span key={n} className="pathway-card__note">
              {n}
            </span>
          ))}
        </>
      }
      checked={checked}
      onToggle={onToggle}
      collapsible={collapsible}
    />
  );
}
