import type { RecommendCandidate, RouteStage } from '../../engines/recommendTypes';
import { formatYears, stageLabel } from '../../engines/recommendReportView';
import { formatMYR, formatSmallMYR } from '../../utils/format';
import { PathwayLogo } from './PathwayCard';

/** A waiver that applies automatically once a stage is on the canvas (see graph/instantWaivers.ts). */
export interface StageWaiver {
  label: string;
  amountMYR: number;
}

interface Props {
  route: RecommendCandidate;
  waiversFor?: (stage: RouteStage) => StageWaiver[];
  /** The student has not entered results yet, so no merit scholarship could be worked out. */
  needsResults: boolean;
}

/** Fees part by part (Foundation, local degree, overseas degree), with the scholarships and waivers on each, then the totals. */
export function RouteBreakdown({ route, waiversFor, needsResults }: Props) {
  const rows = route.stages.map((st) => ({ st, waivers: waiversFor?.(st) ?? [] }));
  const waiverTotal = rows.reduce((sum, r) => sum + r.waivers.reduce((n, w) => n + w.amountMYR, 0), 0);
  const net = route.netMYR ?? route.grossMYR;
  const anyOff = route.netMYR !== null || waiverTotal > 0;
  return (
    <div className="route-breakdown">
      {rows.map(({ st, waivers }, i) => (
        <div key={`${st.graphNodeId}-${i}`} className="route-breakdown__stage">
          <div className="route-breakdown__line route-breakdown__line--stage">
            {/* The university's crest, so the path reads at a glance: where each part is studied. */}
            <PathwayLogo name={st.providerName} size="md" />
            <span className="route-breakdown__what">
              <b>{st.providerName}</b>
              <small>
                {stageLabel(st)} · {formatYears(st.years)}
              </small>
            </span>
            <span>{formatMYR(st.costMYR)}</span>
          </div>
          {st.scholarship && (
            <div className="route-breakdown__line route-breakdown__line--off">
              <span>{st.scholarship.label}</span>
              <span>−{formatMYR(st.scholarship.amountMYR)}</span>
            </div>
          )}
          {waivers.map((w) => (
            <div key={w.label} className="route-breakdown__line route-breakdown__line--off">
              <span>{w.label}</span>
              <span>−{formatSmallMYR(w.amountMYR)}</span>
            </div>
          ))}
        </div>
      ))}
      <div className="route-breakdown__line route-breakdown__total">
        <span>Total fees</span>
        <span>{formatMYR(route.grossMYR)}</span>
      </div>
      <div className="route-breakdown__line route-breakdown__total">
        <span>{anyOff ? 'You pay' : 'You pay (no scholarship or waiver)'}</span>
        <span>{formatMYR(net - waiverTotal)}</span>
      </div>
      {needsResults && route.stages[0].location === 'MY' && <p className="route-breakdown__note">Enter your results to see merit scholarships.</p>}
    </div>
  );
}
