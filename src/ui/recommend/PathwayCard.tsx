import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { Dest } from '../../engines/recommendTypes';
import { formatYears } from '../../engines/recommendReportView';
import { UniLogo } from '../media/UniLogo';

export interface PathwayStageView {
  /** The programme's own name, shown in the details ("Foundation in Business"). */
  name: string;
  /** The stage type in one or two words, shown on the stage bar ("Foundation", "Diploma", "Degree", "Master"). */
  label: string;
  /** The university running this stage; null for a generic or unnamed provider. */
  provider: string | null;
  /** Where the stage is studied. */
  country: Dest;
  years: number;
  /** Preformatted fee for this stage, e.g. "RM40k", "Est. RM40k" or "—". */
  fee: string;
}

export interface PathwayScholarship {
  pct: number;
  amount: string;
  net: string;
}

export type PathwayBadgeTone = 'ok' | 'warn' | 'info' | 'plain' | 'danger';

export interface PathwayBadge {
  label: ReactNode;
  tone: PathwayBadgeTone;
  /** Hover text, for a badge whose short label needs explaining. */
  title?: string;
}

interface Props {
  /** The university whose degree the student graduates with — the card's headline and biggest logo. */
  degreeFrom: { name: string; country: Dest };
  /** The pathway's shape in plain words: "Foundation + Degree", "Diploma + Degree" … */
  title: string;
  stages: PathwayStageView[];
  totalYears: number;
  /** Preformatted whole-pathway fee; null when unknown. */
  totalFee: string | null;
  /** Prefix the totals with "Est." (fees estimated from other programmes, not this route's own price). */
  estimated?: boolean;
  scholarship?: PathwayScholarship | null;
  /** At most a few short badges on the card face (guarantee, entry result, budget, a warning). */
  badges?: PathwayBadge[];
  /** Extra facts shown only when the details are open (requirements, notes, full warnings). */
  details?: ReactNode;
  checked: boolean;
  onToggle: () => void;
  /** Closed to one slim bar until tapped (the default, so lists fit more on a page). False when the card already sits inside an opened bar. */
  collapsible?: boolean;
}

const COUNTRY: Record<Dest, { flag: string; name: string }> = {
  MY: { flag: '🇲🇾', name: 'Malaysia' },
  UK: { flag: '🇬🇧', name: 'UK' },
  AU: { flag: '🇦🇺', name: 'Australia' },
};

const MINOR_WORDS = new Set(['of', 'the', 'and', 'for', 'de', '&']);

/** "Lancaster University" → "LU", "University of the West of England" → "UWE". */
function initials(name: string): string {
  const letters = name
    .replace(/\(.*?\)/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w && !MINOR_WORDS.has(w.toLowerCase()))
    .map((w) => w[0].toUpperCase());
  return letters.slice(0, 3).join('') || '🎓';
}

/** A university emblem, or its initials in a tinted tile when the logo pack has none, so every card keeps its visual anchor. */
export function PathwayLogo({ name, size }: { name: string | null; size: 'sm' | 'md' | 'lg' | 'xl' }) {
  const cls = `pathway-logo pathway-logo--${size}`;
  if (!name) return <span className={`${cls} pathway-logo--initials`} aria-hidden="true">🏫</span>;
  return (
    <UniLogo
      name={name}
      className={cls}
      fallback={
        <span className={`${cls} pathway-logo--initials`} aria-hidden="true">
          {initials(name)}
        </span>
      }
    />
  );
}

interface Stop {
  provider: string | null;
  country: Dest;
  years: number;
}

/** Consecutive stages at the same provider in the same country become one stop on the journey strip. */
function journeyStops(stages: PathwayStageView[]): Stop[] {
  const stops: Stop[] = [];
  for (const s of stages) {
    const last = stops[stops.length - 1];
    if (last && last.provider === s.provider && last.country === s.country) last.years += s.years;
    else stops.push({ provider: s.provider, country: s.country, years: s.years });
  }
  return stops;
}

const wholeYears = (n: number) => Math.abs(n - Math.round(n)) < 0.01;

/**
 * One bar segment per stage, sized by its years: the stage type on top, its years underneath. When a
 * stage type continues across segments (a degree started in Malaysia and finished abroad), each part
 * names its own years ("yrs 1–2", then "yr 3") instead of a duration.
 */
function stageSegments(stages: PathwayStageView[]): { label: string; when: string; country: Dest; years: number }[] {
  return stages.map((s, i) => {
    const seg = { label: s.label, country: s.country, years: s.years };
    const sameBefore = stages.slice(0, i).filter((o) => o.label === s.label);
    const continues = sameBefore.length > 0 || stages.slice(i + 1).some((o) => o.label === s.label);
    if (!continues || !stages.filter((o) => o.label === s.label).every((o) => wholeYears(o.years))) {
      return { ...seg, when: formatYears(s.years) };
    }
    const from = Math.round(sameBefore.reduce((a, o) => a + o.years, 0)) + 1;
    const to = from + Math.round(s.years) - 1;
    return { ...seg, when: from === to ? `yr ${from}` : `yrs ${from}–${to}` };
  });
}

/**
 * One recommended pathway, shared by every recommendation screen. The face answers what a student
 * compares: whose degree (big logo), where they study and for how long (logo journey strip and
 * split bar), the cost, and a few badges. The stage-by-stage breakdown, fees and notes sit behind
 * "Details". The tick and the details toggle are separate controls, so opening details never ticks.
 */
export function PathwayCard({ collapsible = true, ...card }: Props) {
  const [expanded, setExpanded] = useState(false);
  const bodyId = useId();
  if (!collapsible) return <PathwayCardBody {...card} />;
  const { degreeFrom, title, stages, totalYears, totalFee, estimated = false, scholarship, checked, onToggle } = card;
  const countries = stages.map((s) => s.country).filter((c, i, all) => all.indexOf(c) === i);
  const price = scholarship ? scholarship.net : totalFee ? `${estimated ? 'Est. ' : ''}${totalFee}` : 'Fee to be confirmed';
  return (
    <div className={`uni-group${expanded ? ' uni-group--open' : ''}${checked ? ' uni-group--checked' : ''}`}>
      <div className="uni-bar-row">
      <input type="checkbox" className="tick-checkbox uni-bar__tick" checked={checked} onChange={onToggle} aria-label={`Add ${degreeFrom.name} pathway to my canvas`} />
      <button type="button" className="uni-bar" aria-expanded={expanded} aria-controls={bodyId} onClick={() => setExpanded(!expanded)}>
        <PathwayLogo name={degreeFrom.name} size="md" />
        <span className="uni-bar__main">
          <span className="uni-bar__name">{degreeFrom.name}</span>
          <span className="uni-bar__sub">
            <span className="uni-bar__flags" aria-hidden="true">
              {countries.map((c, i) => (
                <span key={c}>
                  {i > 0 && ' → '}
                  {COUNTRY[c].flag}
                </span>
              ))}
            </span>{' '}
            {title} · {formatYears(totalYears)}
          </span>
        </span>
        <span className="uni-bar__price">
          <strong>{price}</strong>
          {scholarship && <small>after scholarship</small>}
        </span>
        <svg className="uni-group__chevron uni-bar__chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      </div>
      {expanded && (
        <div className="uni-group__body" id={bodyId}>
          <PathwayCardBody {...card} />
        </div>
      )}
    </div>
  );
}

function PathwayCardBody({ degreeFrom, title, stages, totalYears, totalFee, estimated = false, scholarship, badges = [], details, checked, onToggle }: Omit<Props, 'collapsible'>) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const stops = journeyStops(stages);
  const segments = stageSegments(stages);
  const singleStop = stops.length === 1 ? stops[0] : null;
  // A degree delivered entirely at one place but awarded by another university (a Foreign Award, 3+0).
  const awardedAt = singleStop && singleStop.provider !== degreeFrom.name ? singleStop : null;
  const est = estimated ? 'Est. ' : '';
  // Studied entirely at the university that awards the degree: the big logo already says where, so skip the strip.
  const showJourney = !(singleStop && singleStop.provider === degreeFrom.name);

  return (
    <article className={`pathway-card${checked ? ' pathway-card--checked' : ''}`}>
      <label className="pathway-card__hero">
        <input type="checkbox" className="tick-checkbox" checked={checked} onChange={onToggle} />
        <PathwayLogo name={degreeFrom.name} size="xl" />
        <span className="pathway-card__headline">
          <span className="pathway-card__eyebrow">Your degree from</span>
          <span className="pathway-card__uni">{degreeFrom.name}</span>
          <span className="pathway-card__type">
            {title} · {formatYears(totalYears)}
            {awardedAt && degreeFrom.country !== awardedAt.country && ` · ${COUNTRY[degreeFrom.country].name} degree in ${COUNTRY[awardedAt.country].name}`}
          </span>
        </span>
        <span className="pathway-card__price">
          <strong>{totalFee ? `${est}${totalFee}` : 'Fee to be confirmed'}</strong>
          {scholarship ? <span className="pathway-card__net">{scholarship.net} after scholarship</span> : totalFee && <span>whole pathway</span>}
        </span>
      </label>

      <div className="pathway-bar" role="img" aria-label={`Stages: ${segments.map((g) => `${g.label} ${g.when} in ${COUNTRY[g.country].name}`).join(', then ')}`}>
        {segments.map((g, i) => (
          <span
            key={i}
            className={`pathway-bar__seg pathway-bar__seg--${g.country === 'MY' ? 'home' : 'abroad'}`}
            style={{ flexGrow: g.years }}
            title={`${g.label} ${g.when} · ${COUNTRY[g.country].name}`}
          >
            <span className="pathway-bar__label">{g.label}</span>
            <span className="pathway-bar__when">
              {`${COUNTRY[g.country].flag} `}
              {g.when}
            </span>
          </span>
        ))}
      </div>

      {showJourney && (
      <div className={`pathway-journey${singleStop ? ' pathway-journey--single' : ''}`}>
        {stops.map((stop, i) => (
          <span key={`${stop.provider}-${i}`} className="pathway-journey__leg">
            {i > 0 && (
              <span className="pathway-journey__hop" aria-hidden="true">
                {stop.country !== stops[i - 1].country ? '✈' : '→'}
              </span>
            )}
            <span className="pathway-journey__stop">
              <PathwayLogo name={stop.provider} size="md" />
              <span className="pathway-journey__text">
                <span className="pathway-journey__name">{stop.provider ?? 'Provider to be chosen'}</span>
                <span className="pathway-journey__where">
                  {COUNTRY[stop.country].flag} {COUNTRY[stop.country].name} · {formatYears(stop.years)}
                </span>
              </span>
            </span>
          </span>
        ))}
        {awardedAt && (
          <span className="pathway-journey__award">
            🎓 Awarded by {degreeFrom.name}
            {degreeFrom.country !== awardedAt.country && `, ${COUNTRY[degreeFrom.country].name}`}
          </span>
        )}
      </div>
      )}

      <div className="pathway-card__foot">
        {badges.map((b, i) => (
          <span key={i} className={`pathway-badge pathway-badge--${b.tone}`} title={b.title}>
            {b.label}
          </span>
        ))}
        <button type="button" className={`pathway-card__toggle${open ? ' pathway-card__toggle--open' : ''}`} aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(!open)}>
          {open ? 'Hide details ▴' : 'Details ▾'}
        </button>
      </div>

      {open && (
        <div className="pathway-card__details" id={detailsId}>
          {stages.map((s, i) => (
            <div key={`${s.name}-${i}`} className="pathway-stage">
              <PathwayLogo name={s.provider} size="sm" />
              <span className="pathway-stage__text">
                <span className="pathway-stage__name">
                  {s.name} <span className="pathway-stage__years">· {formatYears(s.years)}</span>
                </span>
                <span className="pathway-stage__provider">
                  {s.provider ?? 'Provider to be chosen'}
                  {s.country !== 'MY' && `, ${COUNTRY[s.country].name}`}
                </span>
              </span>
              <strong className="pathway-stage__fee">{s.fee}</strong>
            </div>
          ))}
          <div className="pathway-totals">
            <span className="pathway-totals__row pathway-totals__row--total">
              <span>
                {estimated ? 'Est. total' : 'Total'} · {formatYears(totalYears)}
                {stages.length > 1 && <span className="pathway-stage__years"> ({stages.map((s) => Math.round(s.years * 10) / 10).join('+')})</span>}
              </span>
              <span>{totalFee ?? '—'}</span>
            </span>
            {scholarship && (
              <>
                <span className="pathway-totals__row pathway-totals__row--scholarship">
                  <span>Scholarship ({scholarship.pct}%)</span>
                  <span>−{scholarship.amount}</span>
                </span>
                <span className="pathway-totals__row pathway-totals__row--net">
                  <span>Net fees</span>
                  <span>{scholarship.net}</span>
                </span>
              </>
            )}
          </div>
          {details && <div className="pathway-card__facts">{details}</div>}
          {/* A long details panel pushes the button at the top out of view, so closing is offered at the bottom too. */}
          <button type="button" className="pathway-card__close" onClick={() => setOpen(false)}>
            Hide details ▴
          </button>
        </div>
      )}
    </article>
  );
}
